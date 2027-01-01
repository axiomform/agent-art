import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright-core'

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

export function openBrowser() {
  return chromium.launch({ executablePath: browserPath(), chromiumSandbox: true, headless: true })
}
