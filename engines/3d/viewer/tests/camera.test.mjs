import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  BoxGeometry, Group, Mesh, OrthographicCamera, PerspectiveCamera, Vector2, Vector3,
} from 'three'
import {
  applyFrame, changeFov, fitSlopes, matchProjection, project, restoreCamera, snapshot,
} from '../src/camera.ts'
import { directions, measure } from '../src/framing.ts'
import { pickRow } from '../src/picking.ts'

test('perspective fit includes near and far vertices inside the unobstructed viewport', () => {
  const room = new Group()
  room.position.set(13, -1, 7)
  room.rotation.y = .47
  const wall = new Mesh(new BoxGeometry(6, 3, .1))
  const chair = new Mesh(new BoxGeometry(.7, 1, .6))
  chair.position.set(-2, -.8, -4)
  room.add(wall, chair)
  for (const size of [[1100, 680, 60, 62, 78], [340, 750, 46, 54, 101]]) {
    const [width, height, side, upper, lower] = size
    for (const eye of Object.values(directions)) for (const fov of [15, 45, 100]) {
      const camera = new PerspectiveCamera(fov)
      const view = measure(room, eye, false, fitSlopes(camera, ...size))
      applyFrame(camera, new Vector3(), view, eye)
      project(camera, view.extent, ...size)
      camera.updateMatrixWorld()
      let fill = 0
      for (const mesh of room.children) {
        const positions = mesh.geometry.attributes.position
        for (let i = 0; i < positions.count; i++) {
          const point = new Vector3().fromBufferAttribute(positions, i).applyMatrix4(mesh.matrixWorld).project(camera)
          assert.ok(Math.abs(point.z) < 1)
          const x = point.x * width / (width - 2 * side)
          const y = (point.y * height + upper - lower) / (height - upper - lower)
          fill = Math.max(fill, Math.abs(x), Math.abs(y))
        }
      }
      assert.ok(fill > .82 && fill < .94, 'unexpected viewport fill ' + fill)
    }
  }
})

test('switching projection and lens preserves the target plane after panning and zooming', () => {
  const ortho = new OrthographicCamera()
  const perspective = new PerspectiveCamera(45)
  const target = new Vector3(2, .5, 3)
  const extent = new Vector3(4, 3, 2)
  const frame = { extent, view: 'free' }
  const position = target.clone().add(new Vector3(.7, 1.1, -1).normalize().multiplyScalar(3 * extent.length()))
  ortho.position.copy(position)
  ortho.lookAt(target)
  ortho.zoom = 1.8
  const point = new Vector3(.5, -.5, 0).applyQuaternion(ortho.quaternion).add(target)
  function screen(camera) {
    project(camera, extent, 850, 620, 54, 50, 94)
    camera.updateMatrixWorld()
    const { x, y } = point.clone().project(camera)
    return new Vector2(x, y)
  }
  const start = screen(ortho)
  matchProjection(ortho, perspective, target, extent)
  assert.ok(start.distanceTo(screen(perspective)) < 1e-8)
  const distance = perspective.position.distanceTo(target)
  changeFov(perspective, target, 70)
  assert.ok(perspective.position.distanceTo(target) < distance)
  assert.ok(start.distanceTo(screen(perspective)) < 1e-8)
  const saved = snapshot(perspective, target, frame)
  const restored = new PerspectiveCamera()
  const pivot = new Vector3()
  const state = restoreCamera(restored, pivot, JSON.stringify(saved))
  assert.deepEqual(snapshot(restored, pivot, state), saved)
  assert.equal(restoreCamera(ortho, pivot, JSON.stringify(saved)), undefined)
  assert.equal(restoreCamera(restored, pivot, JSON.stringify({ ...saved, fov_deg: 101 })), undefined)
  matchProjection(perspective, ortho, target, extent)
  assert.ok(start.distanceTo(screen(ortho)) < 1e-8)
  assert.ok(ortho.position.distanceTo(position) < 1e-8)
})

test('picking finds the closest mounted instance and skips hidden subtrees in either projection', () => {
  const parent = new Group(), child = new Group()
  const table = new Mesh(new BoxGeometry())
  parent.add(table)
  table.add(child)
  child.position.z = 2
  child.add(new Mesh(new BoxGeometry()))
  parent.updateMatrixWorld()
  const rows = [{ group: parent }, { group: child }]
  for (const camera of [new OrthographicCamera(), new PerspectiveCamera()]) {
    camera.position.z = 6
    camera.updateMatrixWorld()
    const pick = () => pickRow(rows, parent, camera, new Vector2())
    parent.visible = child.visible = true
    assert.equal(pick(), rows[1])
    child.visible = false
    assert.equal(pick(), rows[0])
    parent.visible = false
    assert.equal(pick(), undefined)
  }
})
