import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Box3, DirectionalLight, OrthographicCamera, PerspectiveCamera, Vector3 } from 'three'
import { imageName } from '../src/capture-panel.ts'
import { captureLenses } from '../src/capture.ts'
import { applyPreset, projectPreset, resolveCamera } from '../src/presets.ts'

test('batch views match live presets after free zoom, a new layout and a change of aspect', () => {
  const lens = captureLenses()
  const bounds = new Box3(new Vector3(-2, 0, -5), new Vector3(3, 2, 4))
  const target = new Vector3()
  for (const [live, pose] of [
    [new PerspectiveCamera(), resolveCamera({ id: 'door', target: [0, 1, 0], position: [-2, 2, -5],
      projection: 'perspective', fov_deg: 36 })],
    [new OrthographicCamera(), resolveCamera({ id: 'plan', target: [0, 0, 0], distance: 10,
      yaw_deg: 83, pitch_deg: 90, ortho_height: 4 })],
  ]) {
    live.add(new DirectionalLight())
    live.zoom = 1.7
    live.setViewOffset(600, 480, 0, 18, 600, 480)
    const copy = lens(live, bounds, 600 / 480)
    assert.notEqual(copy, live)
    assert.equal(copy.children.length, 0)
    assert.deepEqual(copy.projectionMatrix, live.projectionMatrix)
    const extent = bounds.clone().expandByScalar(40)
    const shot = lens(pose, extent, 16 / 9)
    assert.equal(shot, copy)
    assert.equal(live.zoom, 1.7)
    assert.equal(live.view.enabled, true)
    applyPreset(live, target, pose, 16 / 9)
    projectPreset(live, target, extent, 16 / 9)
    assert.deepEqual(shot.projectionMatrix, live.projectionMatrix)
    assert.deepEqual(shot.matrixWorldInverse, live.matrixWorldInverse)
    for (const point of [extent.min, extent.max]) {
      assert.ok(point.clone().applyMatrix4(shot.matrixWorldInverse).z > -shot.far)
    }
  }
})

test('interactive archive names remain flat and distinct for arbitrary camera IDs', () => {
  const ids = ['../视角 #1', 'CON', 'con', '..\\视角 #1', 'A'.repeat(500), 'L:*.png']
  const files = ids.map((id, i) => imageName(id, String(i + 1)))
  assert.deepEqual(files.slice(0, 3), ['1-_视角_1.png', '2-CON.png', '3-con.png'])
  assert.equal(new Set(files.map(name => name.toLowerCase())).size, ids.length)
  for (const file of files) assert.match(file, /^\d+-[\p{L}\p{N}_-]{1,60}\.png$/u)
})
