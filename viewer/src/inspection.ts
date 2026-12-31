import { dimensionsLabel } from './framing.ts'
import type { SceneDocument, SceneRow } from './scene.ts'
import type { ModelInfo, Session } from './session.ts'

const element = (id: string) => document.getElementById(id)!
const sheets = element('sheets') as HTMLDialogElement
const details = element('details') as HTMLDialogElement
const count = (n: number) => n.toLocaleString('zh-CN', { maximumFractionDigits: 3 })
const signed = (n: number) => (n > 0 ? '+' : '') + count(n)

export function scenePanel(doc: SceneDocument, rows: SceneRow[], changed: () => void) {
  element('scene-toggle').hidden = false
  element('viewport').setAttribute('aria-label', '三维场景。左键旋转，右键平移，滚轮缩放')
  details.setAttribute('aria-label', '场景详情')
  details.querySelector('h2')!.textContent = '场景详情 · 可见实例'
  const count = element('instance-count')
  count.hidden = false
  const total = rows.filter(row => row.node.asset).length
  const reset = element('reset-visibility') as HTMLButtonElement
  const inputs = rows.map(({ node, group, depth }) => {
    const label = document.createElement('label')
    label.style.paddingLeft = 9 + Math.min(depth, 7) * 15 + 'px'
    label.title = node.id + (node.parent_mount ? ' · ' + node.parent_mount : '')
    const input = document.createElement('input')
    input.type = 'checkbox'
    input.onchange = () => {
      group.visible = input.checked
      changed()
      sync()
    }
    const name = document.createElement('span')
    name.textContent = node.name ?? node.id
    const source = document.createElement('small')
    const revision = node.asset && doc.assets[node.asset].meta.revision
    source.textContent = node.asset ? node.asset + (revision ? ' · R' + revision : '') : '分组'
    label.append(input, name, source)
    element('scene-nodes').append(label)
    return input
  })
  function sync() {
    rows.forEach(({ group, parent }, i) => {
      inputs[i].checked = group.visible
      inputs[i].disabled = !!parent && !parent.visible
    })
    const visible = rows.filter(row => row.node.asset && row.visible).length
    element('scene-count').textContent = `${visible} / ${total} 个实例可见`
    count.textContent = visible ? visible + ' 个实例' : '所有实例已隐藏'
    reset.disabled = rows.every(({ group, node }) => group.visible === (node.visible ?? true))
  }
  reset.onclick = () => {
    for (const { group, node } of rows) group.visible = node.visible ?? true
    changed()
    sync()
  }
  sync()
}

export function describe(models: { meta: ModelInfo, path: string }[], session?: Session) {
  const compare = models.length === 2
  const last = models.at(-1)!.meta
  const name = last.name
  document.title = name + ' · agent-art'
  element('name').textContent = element('name').title = name
  element('revision').hidden = !last.revision
  element('revision').textContent = models.map(m => 'R' + m.meta.revision).join(' / ')
  element('pose').hidden = !models.some(m => m.meta.bind_pose)
  const summary = element('summary')
  summary.replaceChildren()
  const label = (index: number) => (index === 0 ? 'A' : 'B') + ' · R' + models[index].meta.revision
  models.forEach(({ meta }, i) => {
    const line = document.createElement('div')
    if (compare) {
      const tag = document.createElement('b')
      tag.textContent = i ? 'B' : 'A'
      element(i ? 'label-b' : 'label-a').textContent = label(i)
      line.append(tag)
    }
    const triangles = document.createElement('span')
    const size = document.createElement('span')
    if (meta.triangles !== null) triangles.textContent = count(meta.triangles) + ' 三角面'
    if (meta.dimensions) {
      const { width, height, depth } = meta.dimensions
      size.textContent = dimensionsLabel([width, height, depth])
    }
    size.title = '宽 × 高 × 深'
    if (i === models.length - 1) {
      triangles.id = 'triangles'
      size.id = 'dimensions'
    }
    line.append(triangles, size)
    summary.append(line)
  })

  function showImages() {
    const images = element('images')
    images.replaceChildren()
    models.forEach(({ meta, path }, i) => {
      if (!meta.preview) return
      const figure = document.createElement('figure')
      if (compare) {
        const caption = document.createElement('figcaption')
        caption.textContent = label(i)
        figure.append(caption)
      }
      const img = new Image()
      img.src = path + 'Preview.png'
      img.alt = (compare ? label(i) + ' ' : '') + 'Blender 四视图'
      figure.append(img)
      images.append(figure)
    })
  }
  const sheet = element('sheet')
  sheet.hidden = !models.some(m => m.meta.preview)
  sheet.onclick = () => { showImages(); sheets.showModal() }
  if (sheets.open) showImages()
  for (const dialog of [sheets, details]) {
    dialog.onclick = event => { if (event.target === dialog) dialog.close() }
  }

  const metrics = element('metrics')
  const table = document.createElement('table')
  metrics.replaceChildren(table)
  function row(title: string, values: string[], heading = false) {
    const tr = table.insertRow()
    for (const [i, value] of [title, ...values].entries()) {
      const cell = document.createElement(!i || heading ? 'th' : 'td')
      cell.textContent = value
      tr.append(cell)
    }
  }
  function note(text: string, warning = false) {
    const p = document.createElement('p')
    p.textContent = text
    if (warning) p.className = 'warning'
    metrics.append(p)
  }
  row('模型', compare ? [label(0), label(1), 'B − A'] : [last.revision ? 'R' + last.revision : '数值'], true)
  function metric(title: string, read: (meta: ModelInfo) => number | null) {
    const values = models.map(m => read(m.meta))
    if (values.some(n => n === null)) return
    const cells = values.map(n => count(n!))
    if (compare) cells.push(signed(values[1]! - values[0]!))
    row(title, cells)
  }
  metric('三角面', m => m.triangles)
  metric('渲染顶点', m => m.vertices)
  metric('宽 (mm)', m => m.dimensions && m.dimensions.width * 1000)
  metric('高 (mm)', m => m.dimensions && m.dimensions.height * 1000)
  metric('深 (mm)', m => m.dimensions && m.dimensions.depth * 1000)
  metric('挂点', m => m.mounts.length)
  if (compare) {
    const [a, b] = models.map(m => m.meta.textures)
    const channels = { BaseColor: '基础色', MetallicSmoothness: '金属度与光滑度', Emission: '自发光' }
    for (const [key, title] of Object.entries(channels)) {
      if (!(key in a || key in b)) continue
      const change = !(key in a) ? '新增' : !(key in b) ? '移除'
        : !a[key] || !b[key] ? '未知' : a[key] === b[key] ? '相同' : '已改动'
      row(title, [key in a ? '有' : '无', key in b ? '有' : '无', change])
    }
  }
  models.forEach(({ meta }, i) => {
    const entry = session?.revisions.find(r => r.number === meta.revision)
    const prefix = compare ? label(i) + '  ' : ''
    if (entry) {
      const date = new Date(entry.created_utc).toLocaleString('zh-CN')
      note(prefix + [entry.message, entry.parent && '基于 R' + entry.parent, date].filter(Boolean).join(' · '))
    }
    if (meta.variant) note(prefix + '配色 · ' + meta.variant)
    if (meta.mounts.length) note(prefix + '挂点 · ' + meta.mounts.map(m => m.name).join(' / '))
    for (const warning of meta.warnings) note(prefix + warning, true)
  })
  const inspect = element('inspect')
  inspect.hidden = false
  const warnings = models.reduce((n, m) => n + m.meta.warnings.length, 0)
  inspect.textContent = (compare ? '对比详情' : '详情') + (warnings ? ' · ' + warnings + ' 条警告' : '')
  inspect.onclick = () => details.showModal()
}
