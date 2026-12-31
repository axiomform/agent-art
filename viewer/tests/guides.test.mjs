import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  Box3, BoxGeometry, Group, Mesh, OrthographicCamera, PerspectiveCamera, Vector2, Vector3,
} from 'three'
import { distances, guidePath, worldGrid } from '../src/guides.ts'
import { surfaceHit } from '../src/picking.ts'
import { recipePoint } from '../src/transforms.ts'

test('distances are in metres, use the horizontal XZ plane and retain the sign of B − A', () => {
  const a = [-2, 1, -1], b = [1, 13, 3]
  assert.deepEqual(distances(a, b), { horizontal: 5, height: 12, length: 13 })
  assert.deepEqual(distances(b, a), { horizontal: 5, height: -12, length: 13 })
  assert.deepEqual(guidePath({ id: 'ab', type: 'distance', from: a, to: b }).map(recipePoint), [a, b])
})

test('a radius guide is a closed horizontal circle at the picked world height', () => {
  const center = [2, -1, 3], radius = 6
  const points = guidePath({ id: 'range', type: 'circle', center, radius })
  assert.deepEqual(points[0], points.at(-1))
  assert.deepEqual(points[0].toArray(), [8, -1, -3])
  for (const p of points) {
    const { horizontal, height } = distances(center, recipePoint(p))
    assert.equal(height, 0)
    assert.ok(Math.abs(horizontal - radius) < 1e-10)
  }
})

test('world grid remains on metre multiples for an off-center room', () => {
  const bounds = new Box3(new Vector3(65.2, -1, -203.1), new Vector3(81.4, 7, -196.8))
  for (const step of [.5, 1, 5, 10]) {
    const grid = worldGrid(bounds, step)
    const points = grid.geometry.attributes.position
    for (let i = 0; i < points.count; ++i) {
      const p = new Vector3().fromBufferAttribute(points, i).add(grid.position)
      assert.equal(p.y, 0)
      assert.ok(Number.isInteger(p.x / step) && Number.isInteger(p.z / step))
    }
    assert.equal(points.getZ(4) - points.getZ(0), step)
    grid.dispose()
  }
})

test('surface picking returns the nearest visible, unclipped model in scene coordinates', () => {
  const root = new Group()
  root.position.set(5, 1, -4)
  const cube = new Mesh(new BoxGeometry(2, 2, 2))
  const hidden = cube.clone()
  hidden.position.z = 4
  hidden.visible = false
  const clipped = cube.clone()
  clipped.position.z = 8
  root.add(cube, hidden, clipped)
  root.updateMatrixWorld()
  for (const camera of [new PerspectiveCamera(60, 1, 3.5, 30), new OrthographicCamera(-5, 5, 5, -5, 3.5, 30)]) {
    camera.position.set(5, 1, 6)
    camera.updateMatrixWorld()
    const hit = surfaceHit(root, camera, new Vector2())
    assert.equal(hit.object, cube)
    assert.deepEqual(recipePoint(hit.point), [5, 1, 3])
    assert.equal(surfaceHit(root, camera, new Vector2(.9, .9)), undefined)
  }
})
