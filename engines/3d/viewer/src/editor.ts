import { Group, MathUtils, Quaternion, type Scene } from 'three'
import { TransformControls, type TransformControlsMode } from 'three/addons/controls/TransformControls.js'
import type { ViewerCamera } from './camera.ts'
import { download } from './capture-panel.ts'
import { toolPanel } from './panel.ts'
import type { SceneDocument, SceneRow } from './scene.ts'
import { applyTransform, readTransform, TransformHistory, type Pose } from './transforms.ts'

const element = (id: string) => document.getElementById(id)!
const button = (id: string) => element(id) as HTMLButtonElement
const select = (id: string) => element(id) as HTMLSelectElement
const fields = { position: '局部位置', rotation_deg: '局部旋转', scale: '局部缩放' }
const keys = Object.keys(fields) as (keyof Pose)[]
const steps = {
  translate: { unit: ' m', values: [.01, .05, .1, .5, 1, 5, 10] },
  rotate: { unit: '°', values: [1, 5, 15, 30, 45, 90] },
  scale: { unit: '×', values: [.01, .05, .1, .25, .5, 1] },
}

export type SceneEditor = ReturnType<typeof createEditor>

export function createEditor(scene: Scene, canvas: HTMLCanvasElement, camera: ViewerCamera,
  invalidate: () => void, onDrag: (value: boolean) => void) {
  const gizmo = new TransformControls(camera, canvas)
  // Keep the handles outside the asset tree. A rotated child of a stretched
  // parent can have shear, so use the full inverse matrix for world movement
  // and compose only authored rotations for the orientation of the handles.
  const pivot = new Group()
  const parentRotation = new Quaternion()
  scene.add(pivot, gizmo.getHelper())
  gizmo.enabled = false
  gizmo.size = .85
  gizmo.setColors(0xff626a, 0x54db83, 0x4d90ff, 0xffdf75)
  const menu = select('edit-node')
  const space = select('edit-space')
  const snap = select('edit-snap')
  const form = element('edit-form') as HTMLFormElement
  const status = element('edit-status')
  const modes = element('edit-modes').querySelectorAll<HTMLButtonElement>('button')
  const snaps = { translate: 0, rotate: 0, scale: 0 }
  let preferredSpace: 'world' | 'local' = 'world'
  let source: string
  let history: TransformHistory
  let rows: Map<string, SceneRow>
  let current: SceneRow | undefined
  let pick: (row?: SceneRow) => void
  let refresh: () => void
  let open = false
  let isolated = false
  let cancelled = false

  const inputs = keys.map(key => ['X', 'Y', 'Z'].map(axis => {
    const label = document.createElement('label')
    label.textContent = axis
    const input = document.createElement('input')
    input.type = 'number'
    input.step = 'any'
    input.required = true
    input.setAttribute('aria-label', fields[key] + ' ' + axis)
    label.append(input)
    element('edit-' + key).append(label)
    return input
  }))
  function fill(pose: Pose) {
    keys.forEach((key, k) => inputs[k].forEach((input, i) => {
      input.value = input.defaultValue = String(Number(pose[key][i].toPrecision(10)))
    }))
  }
  function message(text = '') {
    status.textContent = text
    status.hidden = !text
  }
  function attach() {
    gizmo.enabled = !!(open && !isolated && current?.visible)
    if (gizmo.enabled && current) {
      const { group } = current
      group.getWorldPosition(pivot.position)
      parentRotation.identity()
      for (let p = group.parent; p; p = p.parent) parentRotation.premultiply(p.quaternion)
      pivot.quaternion.multiplyQuaternions(parentRotation, group.quaternion)
      pivot.scale.copy(group.scale)
      gizmo.attach(pivot)
    } else gizmo.detach()
    invalidate()
  }
  function sync() {
    const id = current?.node.id
    const pose = id ? history.get(id) : undefined
    const edits = history.changes()
    menu.value = id ?? ''
    form.hidden = isolated || !pose
    if (pose) fill(pose)
    element('edit-help').textContent = isolated ? '请先退出隔离，再调整布局。'
      : !current ? '单击场景中的物体或从上方选择节点。'
      : !current.visible ? '此节点已隐藏，可通过局部参数调整。'
      : '拖动手柄 · W 移动 / E 旋转 / R 缩放 · Esc 取消拖动'
    button('edit-toggle').classList.toggle('dirty', history.dirty)
    element('edit-count').textContent = edits.length ? edits.length + ' 个节点已调整' : '无变更'
    button('undo-edit').disabled = isolated || !history.canUndo
    button('redo-edit').disabled = isolated || !history.canRedo
    button('reset-node').disabled = !edits.some(e => e.id === id)
    button('discard-edits').disabled = isolated || !history.dirty
    button('export-edits').disabled = !history.dirty
    attach()
    return pose
  }
  function pending() {
    return open && !form.hidden && inputs.some(group => group.some(i => i.value !== i.defaultValue))
  }
  form.oninput = () => {
    const draft = pending()
    button('export-edits').disabled = draft || !history.dirty
    button('reset-node').disabled = !draft && !history.changes().some(e => e.id === current?.node.id)
    message(draft ? '应用参数后，调整将加入导出文件。' : '')
  }
  function commit(id?: string) {
    message()
    if (!id) return sync()
    applyTransform(rows.get(id)!.group, history.get(id))
    refresh()
  }
  function mode(next: TransformControlsMode) {
    gizmo.setMode(next)
    for (const item of modes) item.setAttribute('aria-pressed', String(item.dataset.transform === next))
    space.disabled = next === 'scale'
    gizmo.space = next === 'scale' ? 'local' : preferredSpace
    space.value = gizmo.space
    const { values, unit } = steps[next]
    snap.replaceChildren(new Option('不吸附', '0'), ...values.map(v => new Option('吸附 ' + v + unit, String(v))))
    snap.value = String(snaps[next])
    invalidate()
  }
  for (const item of modes) item.onclick = () => mode(item.dataset.transform as TransformControlsMode)
  space.onchange = () => {
    preferredSpace = space.value as 'world' | 'local'
    mode(gizmo.mode)
  }
  snap.onchange = () => {
    snaps[gizmo.mode] = Number(snap.value)
    gizmo.translationSnap = snaps.translate || null
    gizmo.rotationSnap = MathUtils.degToRad(snaps.rotate) || null
    gizmo.scaleSnap = snaps.scale || null
  }
  mode('translate')
  menu.onchange = () => pick(rows.get(menu.value))
  form.onsubmit = event => {
    event.preventDefault()
    if (!current || isolated) return
    const id = current.node.id
    const pose = history.get(id)
    // Never round untouched components to their shorter display strings.
    keys.forEach((key, k) => inputs[k].forEach((input, i) => {
      if (input.value !== input.defaultValue) pose[key][i] = input.valueAsNumber
    }))
    try {
      // Values beyond the drawing buffer's floating point range would
      // invalidate the bounds used by picking, framing and shadow maps.
      if ([...pose.position, ...pose.scale].some(n => !Number.isFinite(Math.fround(n)))) {
        throw new Error('位置或缩放超出了可渲染范围。')
      }
      commit(history.edit(id, pose))
    } catch (error) { message((error as Error).message) }
  }
  button('undo-edit').onclick = () => commit(history.undo())
  button('redo-edit').onclick = () => commit(history.redo())
  button('reset-node').onclick = () => commit(history.reset(current!.node.id))
  button('discard-edits').onclick = () => {
    if (!confirm('放弃全部布局变更并清空撤销记录？')) return
    const edits = history.changes()
    history.clear()
    for (const { id } of edits) applyTransform(rows.get(id)!.group, history.get(id))
    message()
    refresh()
  }
  button('export-edits').onclick = () => {
    const json = JSON.stringify(history.patch(source), null, 2)
    download('layout.patch.json', new Blob([json], { type: 'application/json' }))
    message('已导出 layout.patch.json，源文件尚未修改。')
  }

  gizmo.addEventListener('change', invalidate)
  gizmo.addEventListener('dragging-changed', () => onDrag(gizmo.dragging))
  gizmo.addEventListener('mouseDown', () => { cancelled = false; message() })
  gizmo.addEventListener('objectChange', () => {
    const { group } = current!
    if (gizmo.mode === 'translate') group.parent!.worldToLocal(group.position.copy(pivot.position))
    if (gizmo.mode === 'rotate') group.quaternion.copy(parentRotation).invert().multiply(pivot.quaternion)
    if (gizmo.mode === 'scale') {
      if (!pivot.scale.toArray().every(n => Number.isFinite(n) && n > 0)) {
        message('缩放必须大于零，保留上一次有效缩放。')
        return
      }
      group.scale.copy(pivot.scale)
      message()
    }
    fill(readTransform(group))
  })
  gizmo.addEventListener('mouseUp', () => {
    const { group, node } = current!
    const pose = readTransform(group)
    const before = history.get(node.id)
    // The world-to-local inverse can add a tiny offset on an untouched axis.
    // Suppress that noise only for handle drags, never for typed coordinates.
    before.position.forEach((value, i) => {
      if (Math.abs(pose.position[i] - value) < 1e-12) pose.position[i] = value
    })
    applyTransform(group, before)
    const id = !cancelled && history.edit(node.id, pose)
    if (id) commit(id)
    else pick(current)
  })
  function cancelDrag() {
    if (!gizmo.dragging) return
    cancelled = true
    gizmo.pointerUp(null)
    invalidate()
  }
  canvas.addEventListener('pointercancel', cancelDrag)
  window.addEventListener('blur', cancelDrag)
  toolPanel('edit', active => {
    cancelDrag()
    open = active
    sync()
  })
  document.addEventListener('keydown', event => {
    if (!open || event.altKey || document.querySelector('dialog[open]')) return
    if (gizmo.dragging) {
      if (event.key === 'Escape') { event.preventDefault(); cancelDrag() }
      return
    }
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement) return
    const key = event.key.toLowerCase()
    if (event.ctrlKey || event.metaKey) {
      if (key !== 'z' && key !== 'y') return
      event.preventDefault()
      button(key === 'y' || event.shiftKey ? 'redo-edit' : 'undo-edit').click()
    } else if (key === 'w' || key === 'e' || key === 'r') {
      mode(key === 'w' ? 'translate' : key === 'e' ? 'rotate' : 'scale')
    }
  })
  window.addEventListener('beforeunload', event => {
    if (history?.dirty || pending()) event.preventDefault()
  })

  return {
    get dragging() { return gizmo.dragging },
    setCamera(next: ViewerCamera) { gizmo.camera = next },
    select(row?: SceneRow, inIsolation = false) {
      if (current !== row) message()
      current = row
      isolated = inIsolation
      return sync()
    },
    pauseReason(doc: SceneDocument) {
      if (gizmo.dragging) return '拖动结束后将继续同步。'
      if (pending()) return '请应用参数或还原节点以继续同步。'
      if (!history?.dirty || doc.source_sha256 === source) return
      // The CLI may just have published this exact patch. Otherwise keep
      // the working tree visible and exportable until the user resolves it.
      const incoming = new TransformHistory(doc.nodes)
      const ids = new Set(doc.nodes.map(node => node.id))
      for (const { id } of history.changes()) {
        if (!ids.has(id) || incoming.edit(id, history.get(id))) {
          return '场景文件已更改，同步暂停。请先导出布局变更，再在编辑面板全部还原。'
        }
      }
    },
    bind(doc: SceneDocument, next: SceneRow[], onPick: typeof pick, onCommit: typeof refresh) {
      pick = onPick
      refresh = onCommit
      rows = new Map(next.map(row => [row.node.id, row]))
      menu.replaceChildren(new Option('选择节点…', ''), ...next.map(({ node, depth }) =>
        new Option('　'.repeat(Math.min(depth, 5)) + (node.name ? node.name + ' · ' : '') + node.id, node.id)))
      if (source !== doc.source_sha256) {
        history = new TransformHistory(doc.nodes)
        source = doc.source_sha256
      }
      for (const { id } of history.changes()) applyTransform(rows.get(id)!.group, history.get(id))
      return history.dirty
    },
  }
}
