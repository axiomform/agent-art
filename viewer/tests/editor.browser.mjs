// Run from tests/test_capture.ps1 against its disposable triangle scene.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { openBrowser } from '../browser.mjs'

const [url, layout, cli] = process.argv.slice(2)
const browser = await openBrowser()
try {
  const errors = []
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  page.setDefaultTimeout(12000)
  page.on('pageerror', error => errors.push(error.message))
  const click = selector => page.locator(selector).click()
  const field = (name, i) => page.locator('#edit-' + name + ' input').nth(i)
  const download = async selector => {
    const [file] = await Promise.all([page.waitForEvent('download'), click(selector)])
    return readFileSync(await file.path())
  }
  await page.goto(url)
  await page.locator('#fit').waitFor()
  await click('#camera-toggle')
  await page.check('#lock-camera')
  const baseline = await download('#capture-current')
  await click('#guides-toggle')
  assert.equal(await page.textContent('#guide-count'), '1')
  await page.check('#guide-grid')
  await click('[data-tool=distance]')
  const viewport = await page.locator('#viewport').boundingBox()
  const x = viewport.x + viewport.width / 2, y = viewport.y + viewport.height / 2
  const unit = viewport.height / 4
  await page.mouse.click(x - unit / 4, y)
  await page.mouse.click(x + unit / 4, y)
  const readings = await page.locator('#guide-readout dd').allTextContents()
  assert.equal(readings.length, 5)
  assert.ok(Math.abs(parseFloat(readings[2]) - .5) < .01)
  assert.equal(readings[3], readings[2])
  assert.equal(readings[4], '0 m')
  await page.uncheck('#guide-file')
  await click('#camera-toggle')
  assert.ok(baseline.equals(await download('#capture-current')), 'helpers leaked into the screenshot')

  await click('#edit-toggle')
  await page.selectOption('#edit-node', 'marker')
  await page.selectOption('#edit-snap', '0.1')
  // The X handle is about a tenth of the frame height from the pivot.
  const drag = async cancel => {
    await page.mouse.move(x + unit * .4, y)
    await page.mouse.down()
    await page.mouse.move(x + unit * .7, y, { steps: 5 })
    assert.ok(Math.abs(Number(await field('position', 0).inputValue()) - .3) < 1e-6)
    if (cancel) await page.keyboard.press('Escape')
    await page.mouse.up()
  }
  await drag(true)
  assert.equal(await field('position', 0).inputValue(), '0')
  await drag(false)
  await field('scale', 2).fill('1.5')
  await field('rotation_deg', 0).fill('12')
  await click('#edit-form button[type=submit]')
  await click('#undo-edit')
  assert.equal(await field('scale', 2).inputValue(), '1')
  await click('#redo-edit')
  assert.equal(await field('scale', 2).inputValue(), '1.5')
  const patch = await download('#export-edits')
  const [change] = JSON.parse(patch).changes
  assert.equal(change.id, 'marker')
  assert.deepEqual(change.rotation_deg, [12, 0, 0])
  assert.deepEqual(change.scale, [1, 1, 1.5])
  const file = layout + '.patch.json'
  writeFileSync(file, patch, { flag: 'wx' })
  execFileSync('pwsh', ['-NoProfile', '-File', cli, 'scene', 'apply', layout, '-Patch', file, '-Json'])
  await page.locator('#export-edits:disabled').waitFor()
  assert.ok(await page.isChecked('#lock-camera'))
  assert.equal(await field('rotation_deg', 0).inputValue(), '12')
  const published = JSON.parse(readFileSync(layout, 'utf8'))
  assert.deepEqual(published.nodes[0].scale, change.scale)
  // An unrelated external edit cannot silently discard a working transform.
  await field('position', 1).fill('0.2')
  await click('#edit-form button[type=submit]')
  published.nodes[0].position[1] = -.4
  writeFileSync(layout, JSON.stringify(published))
  await page.locator('#notice').filter({ hasText: '同步暂停' }).waitFor()
  assert.equal(await field('position', 1).inputValue(), '0.2')
  assert.equal(await page.isEnabled('#export-edits'), true)
  await click('#undo-edit')
  await page.waitForFunction(() => document.querySelectorAll('#edit-position input')[1].value === '-0.4')
  assert.deepEqual(errors, [])
  console.log('Verified measurement, clean capture, locked-camera dragging, undo and live patch application.')
} finally {
  await browser.close()
}
