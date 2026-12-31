import { test } from 'node:test'
import assert from 'node:assert/strict'
import { BoxGeometry, Euler, Group, MathUtils, Mesh, Vector3 } from 'three'
import { loadScene } from '../src/scene.ts'
import { applyTransform, readTransform, recipePoint, TransformHistory } from '../src/transforms.ts'

test('local YXZ rotations and non-uniform scales compose before reflecting world Z', () => {
  const parent = new Group(), child = new Group()
  parent.add(child)
  const a = { position: [1, 3, -2], scale: [2, .5, 3], rotation_deg: [25, -70, 15] }
  const b = { position: [-3, 4, 8], scale: [.7, 4, 2], rotation_deg: [5, 30, -16] }
  applyTransform(parent, a)
  applyTransform(child, b)
  const point = new Vector3(5, 6, -2)
  const world = child.localToWorld(new Vector3(...recipePoint(point)))
  for (const node of [b, a]) {
    const angles = node.rotation_deg.map(MathUtils.degToRad)
    point.multiply(new Vector3(...node.scale)).applyEuler(new Euler(...angles, 'YXZ'))
      .add(new Vector3(...node.position))
  }
  assert.ok(point.distanceTo(new Vector3(...recipePoint(world))) < 1e-12)
  const local = readTransform(child)
  assert.deepEqual(local.position, b.position)
  assert.deepEqual(local.scale, b.scale)
  assert.ok(local.rotation_deg.every((n, i) => Math.abs(n - b.rotation_deg[i]) < 1e-12))

  applyTransform(parent, { yaw_deg: 90, scale: 3 })
  assert.ok(parent.localToWorld(new Vector3(0, 0, -1)).distanceTo(new Vector3(3, 0, 0)) < 1e-12)
  applyTransform(parent, {})
  assert.deepEqual(readTransform(parent), { position: [0, 0, 0], rotation_deg: [0, 0, 0], scale: [1, 1, 1] })
})

test('scene metrics, bounds and mount labels follow edited layout without changing its source', async () => {
  const mesh = new Mesh(new BoxGeometry())
  const socket = new Group()
  socket.name = 'Top'
  socket.position.y = 1
  mesh.add(socket)
  const node = { id: 'block', asset: 'box', rotation_deg: [0, 0, 90], scale: [2, 3, 4] }
  const doc = { view: {}, nodes: [node],
    assets: { box: { path: 'Box', meta: { warnings: [], mounts: [{ name: 'Top' }] } } } }
  const { asset, fullBounds, refresh, rows } = await loadScene(doc, async () => new Group().add(mesh))
  const history = new TransformHistory(doc.nodes)
  const check = (size, label) => {
    assert.ok(fullBounds.getSize(new Vector3()).distanceTo(new Vector3(...size)) < 1e-12)
    const { width, height, depth } = asset.meta.dimensions
    assert.ok(new Vector3(width, height, depth).distanceTo(new Vector3(...size)) < 1e-12)
    assert.ok(new Vector3(...asset.meta.mounts[0].position).distanceTo(new Vector3(...label)) < 1e-12)
  }
  check([3, 2, 4], [-3, 0, 0])
  history.edit('block', { position: [1, 2, 3], rotation_deg: [90, 0, 0] })
  applyTransform(rows[0].group, history.get('block'))
  refresh(true)
  check([2, 4, 3], [1, 2, 6])
  assert.deepEqual(node.rotation_deg, [0, 0, 90])
  assert.equal(node.position, undefined)
  asset.dispose()
})

test('quaternion drag near vertical tilt survives export without adding rotation to a later move', () => {
  for (const tilt of [-150, -90, -89.999, 0, 89.999, 90, 155]) {
    const initial = { id: 'lamp', rotation_deg: [tilt, 275, 32] }
    const group = new Group(), copy = new Group()
    const history = new TransformHistory([initial])
    applyTransform(group, initial)
    group.quaternion.copy(group.quaternion) // refresh Three's Euler values as a gizmo does
    applyTransform(copy, readTransform(group))
    group.updateMatrix()
    copy.updateMatrix()
    assert.ok(group.matrix.elements.every((n, i) => Math.abs(n - copy.matrix.elements[i]) < 1e-12))
    group.position.z = 1.2345678912345
    history.edit('lamp', readTransform(group))
    assert.deepEqual(history.changes(), [{ id: 'lamp', position: [0, 0, -1.2345678912345] }])
    assert.deepEqual(history.get('lamp').rotation_deg, initial.rotation_deg)
  }
})

test('history exports only changed fields and handles reset, undo, redo and branching across nodes', () => {
  const nodes = [{ id: 'rock', name: 'R', yaw_deg: 45, scale: 3 }, { id: 'tree', parent: 'rock' }]
  const history = new TransformHistory(nodes)
  const hash = 'A3'.repeat(32)
  assert.equal(history.dirty, false)
  assert.equal(history.edit('rock', { scale: [3, 3, 3], rotation_deg: [0, 405, 0] }), undefined)
  assert.equal(history.canUndo, false)
  assert.equal(history.edit('rock', { rotation_deg: [5, 10, 0] }), 'rock')
  const change = { scale: [1, .5, 3] }
  history.edit('rock', change)
  change.scale[2] = 7
  history.edit('tree', { yaw_deg: 30 })
  const patch = history.patch(hash)
  assert.deepEqual(patch, { schema_version: 1, source_sha256: hash, changes: [
    { id: 'rock', rotation_deg: [5, 10, 0], scale: [1, .5, 3] },
    { id: 'tree', yaw_deg: 30 },
  ] })
  patch.changes[0].scale[1] = 9
  history.get('rock').scale[0] = 4
  assert.deepEqual(history.get('rock').scale, [1, .5, 3])
  assert.equal(history.reset('rock'), 'rock')
  assert.deepEqual(history.changes(), [{ id: 'tree', yaw_deg: 30 }])
  assert.equal(history.undo(), 'rock')
  assert.equal(history.undo(), 'tree')
  assert.equal(history.undo(), 'rock')
  assert.deepEqual(history.changes(), [{ id: 'rock', rotation_deg: [5, 10, 0] }])
  assert.equal(history.redo(), 'rock')
  assert.equal(history.canRedo, true)
  history.edit('tree', { scale: [2, 2, 2] })
  assert.equal(history.canRedo, false)
  assert.deepEqual(history.changes()[1], { id: 'tree', scale: 2 })
  history.clear()
  assert.equal(history.canUndo || history.canRedo || history.dirty, false)
  assert.deepEqual(history.get('rock'), { position: [0, 0, 0], rotation_deg: [0, 45, 0], scale: [3, 3, 3] })
  assert.deepEqual(nodes[0], { id: 'rock', name: 'R', yaw_deg: 45, scale: 3 })
})

test('invalid edits preserve the current pose and undo history', () => {
  const history = new TransformHistory([{ id: 'object' }])
  const group = new Group()
  for (const input of [{ yaw_deg: 23, rotation_deg: [0, 23, 0] }, { yaw_deg: Infinity }, { scale: 0 },
    { scale: [0, 1, 2] }, { scale: [1, 2, -1] }, { position: [1, 2] }, { position: [1, 2, NaN] },
    { rotation_deg: null }, { rotation_deg: [0, '10', 0] }]) {
    assert.throws(() => history.edit('object', input))
    assert.throws(() => applyTransform(group, input))
  }
  assert.throws(() => history.edit('unknown', { scale: 3 }))
  assert.equal(history.dirty || history.canUndo, false)
  assert.throws(() => history.patch('f'.repeat(64)))
  group.scale.y = -2
  assert.throws(() => readTransform(group))
  history.edit('object', { position: [1, 2, 3] })
  assert.throws(() => history.patch('bad'))
})
