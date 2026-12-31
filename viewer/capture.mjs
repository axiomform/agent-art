// A fresh headless page for a whole frozen scene. Every request is intercepted
// in-process, so the driver never starts or polls the user's live viewer.
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { gunzipSync } from 'node:zlib'
import { chromium } from 'playwright-core'

const [work, output] = process.argv.slice(2)
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex').toUpperCase()

function browserPath() {
  if (process.env.AGENT_ART_BROWSER) return process.env.AGENT_ART_BROWSER
  for (const relative of ['Microsoft/Edge/Application/msedge.exe', 'Google/Chrome/Application/chrome.exe']) {
    for (const root of [process.env['ProgramFiles(x86)'], process.env.ProgramFiles, process.env.LOCALAPPDATA]) {
      if (root && existsSync(join(root, relative))) return join(root, relative)
    }
  }
  if (existsSync(chromium.executablePath())) return chromium.executablePath()
  throw new Error('Install Edge or Chrome, or set AGENT_ART_BROWSER to a Chromium executable.')
}

async function capture() {
  const request = JSON.parse(readFileSync(join(work, 'request.json'), 'utf8'))
  const script = gunzipSync(readFileSync(new URL('./dist/viewer.js.gz', import.meta.url)))
  request.viewer_sha256 = sha256(script)
  const browser = await chromium.launch({ executablePath: browserPath(), chromiumSandbox: true, headless: true })
  try {
    const page = await browser.newPage({ serviceWorkers: 'block' })
    const base = 'http://127.0.0.1/'
    await page.route('**/*', route => {
      const url = route.request().url()
      if (url === base) return route.fulfill({
        contentType: 'text/html', body: '<!doctype html><meta charset="utf-8"><script type="module" src="viewer.js"></script>',
      })
      if (url === base + 'viewer.js') return route.fulfill({ contentType: 'text/javascript', body: script })
      if (url === base + 'model.json') return route.fulfill({ path: join(work, 'model.json') })
      const asset = url.slice(base.length)
      if (url.startsWith(base) && /^assets\/\d+\/Model\.glb$/.test(asset)) {
        return route.fulfill({ path: join(work, asset), contentType: 'model/gltf-binary' })
      }
      return route.abort()
    })
    await page.goto(base + '#capture')
    const [width, height] = request.resolution
    for (const shot of request.captures) {
      const options = { camera: shot.camera, width, height, background: request.background, mode: request.mode }
      const { png, pose, renderer } = await page.evaluate(async input => {
        const render = await window.agentArtCapture
        return render(input)
      }, options)
      if (pose.id !== shot.camera || !png.startsWith('data:image/png;base64,')) {
        throw new Error('Invalid rendered frame for camera ' + shot.camera)
      }
      const bytes = Buffer.from(png.slice(png.indexOf(',') + 1), 'base64')
      if (bytes.readUInt32BE(16) !== width || bytes.readUInt32BE(20) !== height) {
        throw new Error('Renderer could not allocate the requested capture size.')
      }
      writeFileSync(join(output, shot.file), bytes, { flag: 'wx' })
      request.renderer = renderer + ' / Chromium ' + browser.version()
      const { id, ...fields } = pose
      Object.assign(shot, fields, { sha256: sha256(bytes) })
    }
    writeFileSync(join(output, 'Capture.json'), JSON.stringify(request, null, 2) + '\n')
  } finally {
    await browser.close()
  }
}

capture().catch(error => {
  console.error(error.message)
  process.exitCode = 1
})
