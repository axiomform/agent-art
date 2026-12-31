import type { Vector3 } from 'three'
import { dimensionsLabel } from './framing.ts'
import type { SceneDocument, SceneRow } from './scene.ts'
import type { SceneEditor } from './editor.ts'
import type { Pose } from './transforms.ts'

const element = (id: string) => document.getElementById(id)!
const button = (id: string) => element(id) as HTMLButtonElement
const panel = element('scene-panel')
const tree = element('scene-nodes')
const toggle = button('scene-toggle')
const focus = button('focus-selection')
const isolate = button('isolate-selection')
const reset = button('reset-visibility')
const narrow = matchMedia('(max-width: 899px)')

type Sidebar = 'scene' | 'camera' | 'edit' | 'guides'
const listeners = new Map<Sidebar, (open: boolean) => void>()
export function toolPanel(id: 'edit' | 'guides', onToggle: (open: boolean) => void) {
  listeners.set(id, onToggle)
  const toggle = button(id + '-toggle')
  toggle.hidden = false
  toggle.onclick = () => sidebar(element(id + '-panel').hidden ? id : undefined)
  button('close-' + id).onclick = () => sidebar()
}

export function sidebar(active?: Sidebar) {
  for (const id of ['scene', 'camera', 'edit', 'guides'] as const) {
    if (element(id + '-panel').hidden === (id !== active)) continue
    element(id + '-panel').hidden = id !== active
    button(id + '-toggle').setAttribute('aria-expanded', String(id === active))
    listeners.get(id)?.(id === active)
  }
}

// Keep only IDs across live replacements. Each version owns a fresh graph.
const collapsed = new Set<string>()
const visibility = new Map<string, boolean>()
let selectedId: string | undefined

// A child can be mounted under a mesh that must itself disappear. Temporarily
// lift the subtree out of that mesh, retaining its world pose while isolated.
function isolateRow(rows: SceneRow[], row: SceneRow) {
  const { parent, group } = row
  const target = group.parent!
  for (const other of rows) if (!other.parent && other !== row) other.group.visible = false
  if (parent) {
    // A rotated child of a non-uniformly scaled parent can have world shear.
    // Leave its local TRS intact and use the full matrix during isolation.
    group.updateWorldMatrix(true, false)
    group.matrixAutoUpdate = false
    group.matrix.copy(group.matrixWorld)
    rows[0].group.parent!.add(group)
    row.parent = undefined
  }
  return () => {
    if (parent) {
      target.add(group)
      group.matrixAutoUpdate = true
      group.updateMatrix()
      row.parent = parent
    }
    for (const { node, group } of rows) group.visible = visibility.get(node.id) ?? node.visible ?? true
  }
}

function info(doc: SceneDocument, row?: SceneRow, extent?: Vector3, pose?: Pose) {
  const list = element('node-info')
  list.replaceChildren()
  list.hidden = !row
  if (!row || !pose) return
  const { node } = row
  function add(title: string, text: string) {
    const key = document.createElement('dt')
    const value = document.createElement('dd')
    key.textContent = title
    value.textContent = text
    list.append(key, value)
  }
  add('节点 ID', node.id)
  if (node.asset) {
    const revision = doc.assets[node.asset].meta.revision
    add('模型', node.asset + (revision ? ' · R' + revision : ''))
  }
  if (node.parent_mount) add('挂点', node.parent_mount)
  const triple = (v: number[]) => v.map(n => Number(n.toPrecision(6))).join(', ')
  add('局部位置', triple(pose.position) + ' m')
  add('旋转 XYZ', triple(pose.rotation_deg) + ' °')
  add('缩放 XYZ', triple(pose.scale))
  if (extent) add('可见尺寸', dimensionsLabel(extent.toArray()))
}

export function scenePanel(doc: SceneDocument, rows: SceneRow[], changed: () => void,
  stage: { highlight(row?: SceneRow): Vector3 | undefined, focus(row: SceneRow): void, isLocked(): boolean,
    editor?: SceneEditor }) {
  toggle.hidden = false
  const viewport = element('viewport')
  viewport.setAttribute('aria-label', '三维场景。单击选择，双击聚焦，左键旋转，右键平移，滚轮缩放')
  element('details').setAttribute('aria-label', '场景详情')
  element('details').querySelector('h2')!.textContent = '场景详情 · 可见实例'
  const count = element('instance-count')
  count.hidden = false
  const total = rows.filter(row => row.node.asset).length
  const byId = new Map(rows.map(row => [row.node.id, row]))
  const branches = new Set(rows.map(row => row.node.parent))
  for (const id of collapsed) if (!branches.has(id)) collapsed.delete(id)
  for (const [id, override] of visibility) {
    const row = byId.get(id)
    if (!row || row.group.visible === override) visibility.delete(id)
    else row.group.visible = override
  }
  if (visibility.size) changed()
  let selected = selectedId ? byId.get(selectedId) : undefined
  selectedId = selected?.node.id
  let restore: (() => void) | undefined
  const template = element('scene-row') as HTMLTemplateElement
  const scroll = tree.scrollTop
  tree.replaceChildren()
  const controls = rows.map(row => {
    const { node, group, depth } = row
    const line = template.content.firstElementChild!.cloneNode(true) as HTMLElement
    line.style.paddingLeft = Math.min(depth, 7) * 14 + 'px'
    const branch = line.querySelector<HTMLButtonElement>('.branch')!
    const select = line.querySelector<HTMLButtonElement>('.select-node')!
    const input = line.querySelector('input')!
    const name = node.name ?? node.id
    branch.setAttribute('aria-label', '展开或折叠 ' + name)
    branch.onclick = () => {
      if (!collapsed.delete(node.id)) collapsed.add(node.id)
      sync()
    }
    select.title = node.id + (node.parent_mount ? ' · ' + node.parent_mount : '')
    select.querySelector('span')!.textContent = name
    const revision = node.asset && doc.assets[node.asset].meta.revision
    select.querySelector('small')!.textContent = node.asset ? node.asset + (revision ? ' · R' + revision : '') : '分组'
    select.onclick = () => pick(row)
    select.ondblclick = () => focus.click()
    input.setAttribute('aria-label', '显示 ' + name)
    input.onchange = () => {
      group.visible = input.checked
      if (group.visible === (node.visible ?? true)) visibility.delete(node.id)
      else visibility.set(node.id, group.visible)
      changed()
      sync()
    }
    tree.append(line)
    return { line, branch, select, input }
  })
  function sync() {
    const hidden = new Set<string>()
    rows.forEach(({ node, group, visible, parent }, i) => {
      const { line, branch, select, input } = controls[i]
      line.hidden = !!node.parent && hidden.has(node.parent)
      line.classList.toggle('dim', !visible)
      const expanded = !collapsed.has(node.id)
      if (!expanded || line.hidden) hidden.add(node.id)
      if (branches.has(node.id)) branch.setAttribute('aria-expanded', String(expanded))
      input.checked = group.visible
      input.disabled = !!restore || !!parent && !parent.visible
      select.setAttribute('aria-pressed', String(node.id === selectedId))
    })
    const visible = rows.filter(row => row.node.asset && row.visible).length
    element('scene-count').textContent = `${visible} / ${total} 个实例可见`
    count.textContent = visible ? visible + ' 个实例' : '所有实例已隐藏'
    reset.disabled = !restore && !visibility.size
    element('selection').hidden = !selected
    element('selected-name').textContent = selected?.node.name ?? selectedId ?? ''
    const extent = stage.highlight(selected)
    const pose = stage.editor!.select(selected, !!restore)
    info(doc, selected, extent, pose)
    focus.disabled = !extent || stage.isLocked()
    isolate.disabled = !extent
    isolate.setAttribute('aria-pressed', String(!!restore))
    isolate.title = restore ? '退出隔离' : '仅显示选中节点和子节点'
  }
  function pick(row?: SceneRow) {
    if (restore && selected !== row) {
      restore()
      restore = undefined
      changed()
    }
    selected = row
    selectedId = row?.node.id
    for (let id = row?.node.parent; id; id = byId.get(id)?.node.parent) collapsed.delete(id)
    sync()
    if (row) controls[rows.indexOf(row)].line.scrollIntoView({ block: 'nearest' })
  }
  toggle.onclick = () => {
    sidebar(panel.hidden ? 'scene' : undefined)
    if (!panel.hidden && selected) pick(selected)
  }
  button('close-scene').onclick = () => sidebar()
  button('selected-name').onclick = () => { sidebar('scene'); pick(selected) }
  button('clear-selection').onclick = () => pick()
  viewport.onpointerdown = () => {
    if (narrow.matches && (!panel.hidden || !element('camera-panel').hidden)) sidebar()
  }
  document.onkeydown = event => {
    if (event.defaultPrevented || event.key !== 'Escape' || document.querySelector('dialog[open]')) return
    if (document.querySelector('aside:not([hidden])')) sidebar()
    else pick()
  }
  focus.onclick = () => {
    if (narrow.matches) sidebar()
    if (selected) stage.focus(selected)
  }
  isolate.onclick = () => {
    if (restore) {
      restore()
      restore = undefined
    } else if (selected) restore = isolateRow(rows, selected)
    changed()
    sync()
  }
  reset.onclick = () => {
    visibility.clear()
    restore?.()
    restore = undefined
    for (const { group, node } of rows) group.visible = node.visible ?? true
    changed()
    sync()
  }
  sync()
  tree.scrollTop = scroll
  return { pick, sync }
}
