import { Box3, type Camera, GridHelper, type Object3D, type Scene, type Vector2, Vector3 } from 'three'
import { Line2 } from 'three/addons/lines/Line2.js'
import { LineGeometry } from 'three/addons/lines/LineGeometry.js'
import { LineMaterial } from 'three/addons/lines/LineMaterial.js'
import { surfaceHit } from './picking.ts'
import { recipePoint, type Vec3 } from './transforms.ts'

export type SceneGuide = { id: string, name?: string } & (
  { type: 'circle', center: Vec3, radius: number } |
  { type: 'distance', from: Vec3, to: Vec3 }
)

export function distances(a: Vec3, b: Vec3) {
  const horizontal = Math.hypot(b[0] - a[0], b[2] - a[2])
  const height = b[1] - a[1]
  return { horizontal, height, length: Math.hypot(horizontal, height) }
}

const point = ([x, y, z]: Vec3) => new Vector3(x, y, -z)
const metres = (value: number) => Number(value.toFixed(4)) + ' m'

export function guidePath(guide: SceneGuide) {
  if (guide.type === 'distance') return [point(guide.from), point(guide.to)]
  const center = point(guide.center)
  const ring = Array.from({ length: 128 }, (_, i) => {
    const angle = i * Math.PI / 64
    return new Vector3(Math.cos(angle), 0, Math.sin(angle)).multiplyScalar(guide.radius).add(center)
  })
  return [...ring, ring[0]]
}

// Keep lines on multiples of the requested spacing, even on an off-origin
// layout. Bound the number of segments independently of the size of the map.
export function worldGrid(bounds: Box3, step: number) {
  const size = bounds.getSize(new Vector3())
  const center = bounds.getCenter(new Vector3())
  const divisions = Math.min(2048, Math.max(16, 2 * Math.ceil(Math.max(size.x, size.z) / step)))
  const grid = new GridHelper(divisions * step, divisions, 0xb9d9ed, 0xb9d9ed)
  grid.position.set(Math.round(center.x / step) * step, 0, Math.round(center.z / step) * step)
  Object.assign(grid.material, { transparent: true, opacity: .25, depthWrite: false, depthTest: false })
  grid.renderOrder = 2
  return grid
}

// Helpers are siblings of the assembled asset, separate from scene bounds,
// model picking, material overrides, shadows and the capture renderer.
export function createGuides(scene: Scene, host: HTMLElement, stage: HTMLElement, invalidate: () => void) {
  const find = <T extends HTMLElement = HTMLElement>(id: string) => host.querySelector<T>('#' + id)!
  const gridToggle = find<HTMLInputElement>('guide-grid')
  const spacing = find<HTMLSelectElement>('guide-spacing')
  const fileToggle = find<HTMLInputElement>('guide-file')
  const radius = find<HTMLInputElement>('guide-radius')
  const copy = find<HTMLButtonElement>('guide-copy')
  const clear = find<HTMLButtonElement>('guide-clear')
  const tools = host.querySelectorAll<HTMLButtonElement>('[data-tool]')
  const hint = find('guide-hint')
  const status = find('guide-status')
  const readout = find('guide-readout')
  const overlay = document.createElement('div')
  overlay.className = 'guide-overlay'
  stage.append(overlay)
  const bounds = new Box3()
  let grid: GridHelper | undefined
  let guides: SceneGuide[] | undefined | null = null
  let tool: string | undefined
  let picking = false
  let sequence = 0
  let a: Vec3 | undefined, b: Vec3 | undefined
  let draft: SceneGuide | undefined
  const lines: Line2[] = []
  const labels: { at: Vector3, node: HTMLElement }[] = []
  const material = (color: number, width = 1.5, opacity = 1) => {
    const ink = new LineMaterial({
      color, opacity, depthTest: false, depthWrite: false, transparent: true, toneMapped: false,
    })
    ink.linewidth = width
    return ink
  }
  const outline = material(0x09141e, 3.5, .6)
  const stored = material(0x79e6cd), temporary = material(0xffd38c)

  function gridChanged() {
    grid?.removeFromParent()
    grid?.dispose()
    grid = gridToggle.checked ? worldGrid(bounds, Number(spacing.value)) : undefined
    if (grid) scene.add(grid)
    invalidate()
  }
  function mark(text: string, at: Vector3, className = '') {
    const node = document.createElement('span')
    node.className = className
    node.textContent = text
    overlay.append(node)
    labels.push({ at, node })
  }
  function draw(guide: SceneGuide) {
    const path = guidePath(guide)
    // Constant pixel widths keep the measurement legible against light
    // surfaces and on high-DPI displays, regardless of scene scale.
    const geometry = new LineGeometry().setPositions(path.flatMap(p => p.toArray()))
    const line = new Line2(geometry, outline)
    const stroke = new Line2(geometry, guide === draft ? temporary : stored)
    line.renderOrder = 3
    stroke.renderOrder = 4
    line.add(stroke)
    scene.add(line)
    lines.push(line)
    const circle = guide.type === 'circle'
    const text = circle ? 'R ' + metres(guide.radius) : metres(distances(guide.from, guide.to).length)
    const at = circle ? path[0] : path[0].clone().lerp(path[1], .5)
    const prefix = guide === draft ? '' : (guide.name ?? guide.id) + ' · '
    mark(prefix + text, at, guide === draft ? 'draft' : '')
  }
  function row(label: string, value: string) {
    const key = document.createElement('dt'), result = document.createElement('dd')
    key.textContent = label
    result.textContent = value
    readout.append(key, result)
  }
  function sync() {
    status.replaceChildren()
    readout.replaceChildren()
    overlay.replaceChildren()
    labels.length = 0
    for (const line of lines) {
      line.removeFromParent()
      line.geometry.dispose()
    }
    lines.length = 0
    if (fileToggle.checked) guides?.forEach(draw)
    for (const button of tools) button.setAttribute('aria-pressed', String(picking && button.dataset.tool === tool))
    stage.classList.toggle('guide-picking', picking)
    radius.parentElement!.hidden = tool !== 'circle'
    hint.textContent = picking
      ? '单击可见表面拾取' + (tool === 'circle' ? '圆心' : tool === 'distance' ? (a ? '终点 B' : '起点 A') : '坐标')
      : a ? '世界坐标（X, Y, Z） · 米' : '选择工具后，单击模型表面。'
    draft = undefined
    const coordinates = (v: Vec3) => v.map(n => Number(n.toFixed(4))).join(', ')
    if (a) {
      mark('A', point(a), 'draft pin')
      row('A', coordinates(a))
      let id = tool + '_' + sequence
      while (guides?.some(guide => guide.id === id)) id = tool + '_' + (++sequence)
      if (b) {
        mark('B', point(b), 'draft pin')
        row('B', coordinates(b))
        const { length, height, horizontal } = distances(a, b)
        row('直线距离', metres(length))
        row('水平距离', metres(horizontal))
        row('高度差 B − A', metres(height))
        draft = { id, type: 'distance', from: a, to: b }
      } else if (tool === 'circle') {
        if (radius.valueAsNumber > 0) draft = { id, type: 'circle', center: a, radius: radius.valueAsNumber }
        else hint.textContent = '请输入大于零的半径'
      }
    }
    if (draft) draw(draft)
    copy.textContent = draft ? '复制标记 JSON' : '复制坐标'
    copy.disabled = !a
    clear.disabled = !a && !picking
    invalidate()
  }

  gridToggle.onchange = gridChanged
  spacing.onchange = () => { gridToggle.checked = true; gridChanged() }
  fileToggle.onchange = radius.oninput = sync
  function reset(next?: string) {
    a = b = undefined
    tool = next
    picking = !!next
    if (picking) sequence++
    sync()
  }
  for (const button of tools) button.onclick = () => reset(picking && tool === button.dataset.tool ? undefined : button.dataset.tool)
  clear.onclick = () => reset()
  copy.onclick = async () => {
    const json = JSON.stringify(draft ?? a)
    try {
      await navigator.clipboard.writeText(json)
      status.textContent = draft ? '已复制标记，可加入场景的 guides 数组。' : '已复制世界坐标'
    } catch {
      const text = document.createElement('textarea')
      text.value = json
      text.readOnly = true
      status.replaceChildren('请手动复制', text)
      text.select()
    }
  }
  return {
    stop() { if (picking) { picking = false; sync() } },
    update(next: SceneGuide[] | undefined, nextBounds: Box3) {
      if (!bounds.equals(nextBounds)) {
        bounds.copy(nextBounds)
        if (grid) gridChanged()
      }
      if (guides === next) return
      guides = next
      find('guide-count').textContent = String(guides?.length ?? 0)
      fileToggle.disabled = !guides?.length
      sync()
    },
    pick(root: Object3D, camera: Camera, pointer: Vector2) {
      if (!picking) return false
      const hit = surfaceHit(root, camera, pointer)
      if (!hit) { hint.textContent = '未选中模型，请重新单击表面'; return true }
      const picked = recipePoint(hit.point)
      if (a) {
        if (!distances(a, picked).length) { hint.textContent = '请拾取与 A 不同的终点'; return true }
        b = picked
      } else a = picked
      picking = tool === 'distance' && !b
      sync()
      return true
    },
    render(camera: Camera) {
      const screen = new Vector3()
      for (const { at, node } of labels) {
        screen.copy(at).project(camera)
        node.hidden = Math.max(Math.abs(screen.x), Math.abs(screen.y), Math.abs(screen.z)) > 1
        node.style.left = (50 + 50 * screen.x) + '%'
        node.style.top = (50 - 50 * screen.y) + '%'
      }
    },
  }
}
