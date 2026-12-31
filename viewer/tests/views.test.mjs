import { test } from 'node:test'
import assert from 'node:assert/strict'
import { SceneViews } from '../src/views.ts'

const table = { id: 'table', target: [0, 1, 0], yaw_deg: 20, pitch_deg: 45, distance: 6 }
const plan = { id: 'plan', target: [0, 0, 0], position: [0, 5, 0], projection: 'orthographic', ortho_height: 8 }
const view = { projection: 'perspective', fov_deg: 35, cameras: [table, plan],
  reference_size: [1600, 1200], default_camera: 'table' }

test('initial view uses explicit selection, then saved work, then the authored default', () => {
  const views = new SceneViews(view)
  assert.equal(views.initial(null, null).id, 'table')
  assert.deepEqual(views.reference, [1600, 1200])
  views.select('plan')
  views.framed = false
  views.locked = views.adjusted = true
  const raw = JSON.stringify({ review: views.snapshot({ ...plan, ortho_height: 5 }) })
  const restored = new SceneViews(view)
  assert.equal(restored.initial(null, raw).ortho_height, 5)
  assert.equal(restored.reference, undefined)
  assert.ok(restored.locked)
  assert.equal(restored.select(restored.active).ortho_height, 8)
  const link = new SceneViews(view)
  assert.equal(link.initial('table', raw).id, 'table')
  assert.deepEqual(link.reference, view.reference_size)
  assert.equal(new SceneViews(view).initial(null, 'not JSON').id, 'table')
  assert.equal(new SceneViews({}).initial(null, null), undefined)
})

test('live edits change only the relevant preset and preserve any unsaved unlocked adjustments', () => {
  const views = new SceneViews(view)
  views.select('table')
  views.locked = true
  assert.equal(views.update({ ...view, cameras: [table, { ...plan, ortho_height: 9 }] }), undefined)
  const reordered = { distance: table.distance, ...table, name: 'Reading table' }
  assert.equal(views.update({ ...view, cameras: [reordered] }), undefined)
  assert.equal(views.update({ ...view, fov_deg: 48 }).fov_deg, 48)
  views.locked = false
  views.adjusted = true
  const next = { ...view, cameras: [{ ...table, distance: 4 }] }
  assert.equal(views.update(next), undefined)
  assert.ok(views.adjusted)
  assert.equal(views.select(views.active).distance, 4)
  assert.equal(views.adjusted, false)
  views.locked = true
  views.update({})
  assert.equal(views.active, '')
  assert.equal(views.locked, false)
  assert.ok(views.exact && views.message)
})

test('imports are atomic and preserve inherited lenses, independent of the receiving scene', () => {
  const views = new SceneViews({})
  assert.throws(() => views.import({ ...view, cameras: [table, { ...plan, ortho_height: -1 }] }))
  assert.deepEqual(views.drafts, [])
  assert.equal(views.import(view), 'table')
  assert.equal(views.select('table').fov_deg, 35)
  const snapshot = JSON.stringify({ review: views.snapshot(views.selected) })
  const restored = new SceneViews(view)
  assert.equal(restored.initial(null, snapshot).id, 'table_2')
  assert.deepEqual(restored.cameras.map(c => c.id), ['table', 'plan', 'table_2', 'plan_2'])
  views.update({ ...view, fov_deg: 65 })
  assert.equal(views.active, 'table_2')
  assert.equal(views.select(views.active).fov_deg, 35)
  assert.equal(views.select('table').fov_deg, 65)
  assert.equal(table.projection, undefined)
})

test('custom frames round trip with presets, then defer to an explicit scene frame edit', () => {
  const source = new SceneViews(view)
  source.setFrame([1200, 900])
  const target = new SceneViews({})
  const data = source.export()
  assert.throws(() => target.import({ ...data, reference_size: [1024, -1] }))
  assert.deepEqual(target.drafts, [])
  target.import(data)
  assert.deepEqual(target.reference, [1200, 900])
  target.update({})
  assert.deepEqual(target.reference, [1200, 900])
  target.update({ reference_size: [800, 600] })
  assert.deepEqual(target.reference, [800, 600])
  target.import({ ...view, reference_size: null })
  assert.deepEqual(target.reference, [800, 600])
})
