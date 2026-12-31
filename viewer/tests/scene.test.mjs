import { test } from 'node:test'
import assert from 'node:assert/strict'
import { BoxGeometry, Group, Mesh, MeshStandardMaterial, Texture, Vector3 } from 'three'
import { loadScene, sceneDrawOrder, sceneSlot } from '../src/scene.ts'

function model() {
  const root = new Group()
  root.add(new Mesh(new BoxGeometry(1, 2, 3), new MeshStandardMaterial({ map: new Texture() })))
  return root
}

function source(path, mounts = []) {
  return { path, meta: { warnings: [], mounts, bind_pose: false } }
}

test('opaque contacts keep the same draw order when GLBs finish in a different order', () => {
  const chair = model(), floor = model()
  const root = new Group().add(floor, chair, chair.clone())
  const compare = sceneDrawOrder(root)
  const items = root.children.map(({ children: [mesh] }, index) => ({
    material: mesh.material, id: mesh.id, renderOrder: 0, groupOrder: 0, materialVariant: 0, z: 2 - index,
  }))
  const [ground, first, second] = items
  assert.ok(first.material.id < ground.material.id)
  assert.deepEqual([first, ground, second].sort(compare), [ground, second, first])
  ground.renderOrder = 1
  assert.ok(compare(ground, first) > 0)
})

test('a child follows the full GLB mount pose, parent yaw and scale in recipe space', async () => {
  const table = model()
  const mount = new Group()
  mount.userData.name = 'Top.L'
  mount.name = 'TopL'
  mount.position.set(0, .75, -1)
  mount.rotation.y = Math.PI / 2
  table.children[0].add(mount)
  const doc = {
    name: 'Dining', view: {},
    assets: { table: source('desk'), lamp: source('lamp') },
    nodes: [
      { id: 'lamp', asset: 'lamp', parent: 't', parent_mount: 'Top.L', position: [0, 0, .5] },
      { id: 't', asset: 'table', parent: 'group' },
      { id: 'group', position: [5, 1, 4], yaw_deg: 90, scale: 2 },
    ],
  }
  const { rows, asset, refresh } = await loadScene(doc, async key => key === 'desk' ? table : model())
  assert.deepEqual(rows.map(r => r.depth), [0, 1, 2])
  assert.equal(asset.meta.triangles, 24)
  assert.equal(asset.meta.vertices, 48)
  assert.equal(asset.floor, undefined)
  const light = rows[2].group
  assert.ok(light.getWorldPosition(new Vector3()).distanceTo(new Vector3(7, 2.5, -5)) < 1e-8)
  assert.ok(light.getWorldDirection(new Vector3()).distanceTo(new Vector3(0, 0, 1)) < 1e-8)
  assert.deepEqual(asset.meta.mounts, [{ name: 't · Top.L', position: [7, 2.5, 4] }])
  rows[1].group.visible = false
  refresh()
  assert.equal(rows[2].visible, false)
  assert.equal(asset.meta.triangles, 0)
  assert.deepEqual(asset.meta.mounts, [])
  asset.dispose()
})

test('chairs share one GLB, count per visible instance and release shared resources once', async () => {
  const chair = model()
  const mesh = chair.children[0]
  const disposed = []
  for (const item of [mesh.geometry, mesh.material, mesh.material.map]) {
    item.addEventListener('dispose', () => disposed.push(item))
  }
  const calls = []
  const { asset, rows, refresh } = await loadScene({
    name: 'Row', view: {},
    assets: { chair: source('chair'), alias: source('chair'), unused: source('unused') },
    nodes: [0, 1, 2, 3].map(i => ({
      id: String(i), asset: i ? 'chair' : 'alias', position: [i * 2, 0, 0], visible: i < 3,
    })),
  }, async key => { calls.push(key); return chair })
  assert.deepEqual(calls, ['chair'])
  assert.deepEqual(asset.meta.dimensions, { width: 5, height: 2, depth: 3 })
  assert.equal(asset.meta.triangles, 36)
  asset.setMode('wire')
  rows[3].group.visible = true
  refresh()
  assert.equal(asset.meta.dimensions.width, 7)
  assert.equal(asset.meta.triangles, 48)
  asset.setMode('clay')
  assert.deepEqual(disposed, [])
  asset.dispose()
  assert.deepEqual(disposed, [mesh.geometry, mesh.material, mesh.material.map])
})

test('mount names resolve within one instance and errors release all loaded models', async () => {
  const doc = {
    name: 'Test', view: {}, assets: { a: source('a'), b: source('b') },
    nodes: [
      { id: 'table', asset: 'a' }, { id: 'other', asset: 'b' },
      { id: 'lamp', asset: 'b', parent: 'table', parent_mount: 'Top' },
    ],
  }
  for (const error of ['missing', 'duplicate', 'failed']) {
    const disposed = []
    const load = async key => {
      if (key === 'a' && error === 'failed') throw Error('broken GLB')
      const root = model()
      root.children[0].geometry.addEventListener('dispose', () => disposed.push(key))
      if (key === 'b' || error === 'duplicate') root.add(Object.assign(new Group(), { name: 'Top' }))
      if (error === 'duplicate') root.add(Object.assign(new Group(), { name: 'Top' }))
      return root
    }
    await assert.rejects(loadScene(doc, load), error === 'failed' ? /a.*broken GLB/ : /lamp.*table.*Top/)
    assert.deepEqual(disposed.sort(), error === 'failed' ? ['b'] : ['a', 'b'])
  }
})

test('an initially hidden layout can be revealed without rebuilding instances', async () => {
  const doc = {
    name: 'Hidden', view: {},
    assets: { chair: source('chair', [{ name: 'Seat', position: [0, .45, 0] }]) },
    nodes: [{ id: 'one', asset: 'chair', visible: false }],
  }
  const chair = model()
  const seat = new Group()
  seat.name = 'Seat'
  seat.position.y = .45
  chair.add(seat)
  const { asset, rows, refresh } = await loadScene(doc, async () => chair)
  assert.equal(asset.meta.triangles, 0)
  assert.equal(asset.meta.dimensions, null)
  rows[0].group.visible = true
  refresh()
  assert.equal(asset.meta.triangles, 12)
  assert.equal(asset.meta.mounts[0].name, 'one · Seat')
  asset.dispose()
})

function layout(version, table, x = 0) {
  return {
    name: 'Dining', version, live: true, view: { projection: 'perspective' },
    assets: { chair: source('chair'), table: source(table) },
    nodes: [
      { id: 'left', asset: 'chair', position: [x, 0, 0] },
      { id: 'right', asset: 'chair' },
      { id: 'desk', asset: 'table' },
    ],
  }
}

test('live edits reuse immutable templates and release only superseded resources', async () => {
  const loads = []
  const disposed = []
  const shown = []
  const slot = sceneSlot((doc, scene) => shown.push(scene), async key => {
    loads.push(key)
    const root = model()
    root.children[0].material.map.addEventListener('dispose', () => disposed.push(key))
    return root
  })
  const first = layout('a', 'table-r1')
  await slot.update(first)
  await slot.update(first)
  shown[0].asset.setMode('wire')
  await slot.update(layout('b', 'table-r1', 3))
  assert.equal(shown.length, 2)
  assert.deepEqual(loads, ['chair', 'table-r1'])
  assert.deepEqual(disposed, [])
  assert.equal(shown[1].asset.meta.dimensions.width, 4)
  assert.equal(shown[1].asset.meta.triangles, 36)
  await slot.update(layout('c', 'table-r2', 3))
  assert.deepEqual(loads, ['chair', 'table-r1', 'table-r2'])
  assert.deepEqual(disposed, ['table-r1'])
  shown[2].asset.dispose()
  assert.deepEqual(disposed.sort(), ['chair', 'table-r1', 'table-r2'])
})

test('a rebuilt table moves the existing lamp to its new mount without fetching the lamp again', async () => {
  let lampFetches = 0
  const heights = []
  const slot = sceneSlot((doc, scene) => {
    const lamp = scene.rows.find(row => row.node.id === 'lamp')
    heights.push(lamp.group.getWorldPosition(new Vector3()).y)
  }, async path => {
    const root = model()
    if (path === 'lamp') lampFetches++
    else {
      const mount = new Group()
      mount.name = 'Top'
      mount.position.y = path === 'low' ? .75 : .85
      root.add(mount)
    }
    return root
  })
  for (const table of ['low', 'high', 'low']) {
    const doc = layout(table, table)
    doc.assets.lamp = source('lamp')
    doc.nodes.push({ id: 'lamp', asset: 'lamp', parent: 'desk', parent_mount: 'Top' })
    await slot.update(doc)
  }
  assert.deepEqual(heights, [.75, .85, .75])
  assert.equal(lampFetches, 1)
})

test('failed attachment, retry and late GLBs never replace the last complete scene', async () => {
  const versions = []
  const disposed = []
  let finish
  const slot = sceneSlot(doc => versions.push(doc.version), async key => {
    const root = model()
    root.children[0].geometry.addEventListener('dispose', () => disposed.push(key))
    if (key === 'slow') await new Promise(resolve => { finish = resolve })
    return root
  })
  const first = layout('a', 'table-r1')
  await slot.update(first)
  const bad = layout('b', 'bad')
  Object.assign(bad.nodes[0], { parent: 'desk', parent_mount: 'missing' })
  await assert.rejects(slot.update(bad), /desk.*missing/)
  assert.deepEqual(versions, ['a'])
  assert.deepEqual(disposed, ['bad'])
  await slot.update(layout('b', 'table-r2'))
  const late = slot.update(layout('c', 'slow'))
  await slot.update(layout('d', 'table-r3'))
  finish()
  await late
  assert.equal(slot.requested, 'd')
  assert.deepEqual(versions, ['a', 'b', 'd'])
  assert.deepEqual(disposed, ['bad', 'table-r1', 'table-r2', 'slow'])
})
