import { test } from 'node:test'
import assert from 'node:assert/strict'
import { OrthographicCamera, PerspectiveCamera, Plane, Raycaster, Vector2, Vector3 } from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { centerProjection, referenceFrame } from '../src/camera.ts'
import { applyPreset, parsePresets, prepareOrbit, resolveCamera, toPreset } from '../src/presets.ts'

const lens = { projection: 'perspective', fov_deg: 30 }
const orbit = { id: 'entry', target: [0, 1, 0], yaw_deg: 0, pitch_deg: 50, distance: 24 }
const plan = { id: 'plan', position: [1, 8, 4], target: [1, 0, 4], ortho_height: 6 }

function close(actual, expected, tolerance = 1e-9) {
  assert.ok(Math.abs(actual - expected) < tolerance, `expected ${expected}, received ${actual}`)
}

test('portrait and landscape windows fit the reference rectangle without reframing either lens', () => {
  const size = [1920, 1080]
  for (const [camera, preset] of [
    [new PerspectiveCamera(), resolveCamera(orbit, lens)],
    [new OrthographicCamera(), resolveCamera(plan)],
  ]) {
    const target = new Vector3()
    applyPreset(camera, target, preset, 16 / 9)
    const point = new Vector3(2, 0, -3)
    const start = point.clone().project(camera)
    for (const [w, h] of [[389, 820], [1201, 500], [1920, 1080]]) {
      const { width, height } = referenceFrame(size, w, h)
      close(Math.min(w - width, h - height), 0)
      close(width / height, 16 / 9)
      centerProjection(camera, width / height)
      close(point.clone().project(camera).distanceTo(start), 0)
    }
  }
})

test('a precise view clears old zoom and toolbar offsets and keeps the reference composition', () => {
  const camera = new PerspectiveCamera()
  const target = new Vector3()
  const ground = new Plane(new Vector3(0, 1, 0))
  const ray = new Raycaster()
  function edge(y) {
    ray.setFromCamera(new Vector2(0, y), camera)
    return -ray.ray.intersectPlane(ground, new Vector3()).z
  }
  for (const [distance, foot, front, back] of [
    [22, 596.901, 11.36, -5.82], [24, 592.306, 12.26, -6.39], [28, 585.033, 14.06, -7.53],
  ]) {
    camera.zoom = 2
    camera.setViewOffset(900, 800, 0, 22, 900, 800)
    applyPreset(camera, target, resolveCamera({ ...orbit, distance }, lens), 16 / 9)
    assert.equal(camera.fov, 30)
    close(camera.position.distanceTo(target), distance)
    const center = target.clone().project(camera)
    close((1 + center.x) * 960, 960)
    close((1 - center.y) * 540, 540)
    close((1 - new Vector3().project(camera).y) * 540, foot, .001)
    close(edge(1), front, .01)
    close(edge(-1), back, .01)
  }
  applyPreset(camera, target, resolveCamera({ ...orbit, fov_deg: 45 }, lens), 16 / 9)
  close(camera.position.y, 19.385067, 1e-6)
  close(camera.position.z, 15.426903, 1e-6)
  close(camera.position.distanceTo(target), 24)
})

test('both pose forms share recipe axes and round trip through a real camera', () => {
  const camera = new PerspectiveCamera()
  const target = new Vector3()
  for (const yaw_deg of [-135, 0, 90, 183]) for (const pitch_deg of [-25, 0, 40]) {
    const pose = resolveCamera({ ...orbit, yaw_deg, pitch_deg, target: [6, 1, 4] }, lens)
    applyPreset(camera, target, pose, 1.6)
    assert.deepEqual(target.toArray(), [6, 1, -4])
    if (yaw_deg === 90 && !pitch_deg) close(camera.position.x, 6 - orbit.distance)
    const direction = target.clone().sub(camera.position).normalize()
    close(camera.getWorldDirection(new Vector3()).distanceTo(direction), 0)
    const saved = toPreset(camera, target, 'copy', '视角')
    assert.deepEqual(saved, { ...lens, id: 'copy', name: '视角', target: pose.target, position: pose.position })
    const restored = resolveCamera(saved)
    close(restored.distance, pose.distance)
    close(restored.pitch_deg, pitch_deg)
    close(restored.yaw_deg, yaw_deg > 180 ? yaw_deg - 360 : yaw_deg)
  }
})

test('orthographic height is fixed, independent of distance, and includes interactive zoom on export', () => {
  const camera = new OrthographicCamera()
  const target = new Vector3()
  for (const y of [8, 23]) {
    camera.setViewOffset(900, 800, 0, 22, 900, 800)
    applyPreset(camera, target, resolveCamera({ ...plan, position: [1, y, 4] }), 2)
    close(new Vector3(1, 0, -7).project(camera).y, 1)
    close(new Vector3(7, 0, -4).project(camera).x, 1)
    camera.zoom = 3
    const restored = resolveCamera(toPreset(camera, target, 'copy'))
    close(restored.ortho_height, 2)
    close(restored.yaw_deg, 0)
    close(restored.pitch_deg, 90)
  }
})

test('vertical heading survives export and starting an orbit from either pole', () => {
  const camera = new PerspectiveCamera()
  const controls = new OrbitControls(camera)
  for (const pitch_deg of [-90, 90]) {
    const preset = resolveCamera({ ...orbit, yaw_deg: 70, pitch_deg }, lens)
    applyPreset(camera, controls.target, preset, 1)
    close(camera.position.x, 0)
    close(camera.position.z, 0)
    const expected = camera.quaternion.clone()
    const saved = toPreset(camera, controls.target, 'vertical')
    applyPreset(camera, controls.target, resolveCamera(saved), 1)
    close(camera.quaternion.angleTo(expected), 0, 1e-7)
    prepareOrbit(camera, controls.target)
    controls.update()
    close(camera.quaternion.angleTo(expected), 0, 2e-6)
  }
})

test('imports accept portable presets, lists or wrapped lists with unique case-sensitive ids', () => {
  assert.deepEqual(parsePresets(plan), [plan])
  assert.deepEqual(parsePresets([orbit], lens), [orbit])
  const cameras = [plan, { ...plan, id: 'Plan' }, { ...orbit, ...lens }]
  assert.deepEqual(parsePresets({ cameras }), cameras)
  assert.equal(resolveCamera(orbit, { projection: 'perspective' }).fov_deg, 45)
  assert.equal(resolveCamera({ ...plan, projection: 'orthographic' }, lens).ortho_height, 6)
})

test('imports reject invalid or ambiguous cameras before applying any of the list', () => {
  for (const bad of [null, {}, { cameras: {} }, [plan, plan], [plan, null],
    ...[{ id: ' ' }, { name: null }, { target: [1, 2] }, { target: [0, 1, Infinity] },
      { target: plan.position }, { position: '1,2,3' }, { distance: 3 }, { yaw_deg: 0 },
      { extra: true }, { ortho_height: 0 }, { fov_deg: 30 }, { projection: null },
      { projection: 'fisheye' }].map(values => ({ ...plan, ...values })),
  ]) assert.throws(() => parsePresets(bad))
  for (const values of [{ pitch_deg: 91 }, { pitch_deg: -91 }, { yaw_deg: '0' },
    { distance: 0 }, { distance: -3 }, { pitch_deg: undefined }, { fov_deg: 14 },
    { fov_deg: 101 }, { fov_deg: null }, { ortho_height: 2 }]) {
    assert.throws(() => parsePresets({ ...orbit, ...values }, lens))
  }
  assert.throws(() => parsePresets(orbit))
})
