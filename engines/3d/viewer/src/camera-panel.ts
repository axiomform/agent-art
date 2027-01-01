import { sidebar } from './panel.ts'
import { capturePanel, download, type CurrentView } from './capture-panel.ts'
import { resolveCamera, type CameraPreset, type ResolvedCamera, type Triple } from './presets.ts'
import type { SceneViews } from './views.ts'

const element = (id: string) => document.getElementById(id)!
const button = (id: string) => element(id) as HTMLButtonElement
const input = (id: string) => element(id) as HTMLInputElement
const select = (id: string) => element(id) as HTMLSelectElement

export function cameraPanel(views: SceneViews, current: () => CameraPreset,
  apply: (pose: ResolvedCamera) => void, refresh: () => void, source: () => CurrentView) {
  const panel = element('camera-panel')
  const toggle = button('camera-toggle')
  const menu = select('preset')
  const lock = input('lock-camera')
  const reference = input('reference-frame')
  const size = element('frame-control') as HTMLFormElement
  const form = element('camera-editor') as HTMLFormElement
  const kind = select('pose-kind')
  const projection = select('camera-projection')
  const save = element('save-camera') as HTMLFormElement
  const status = element('camera-status')
  const file = input('camera-file')
  const field = (key: string) => form.elements.namedItem(key) as HTMLInputElement
  const axes = ['X', 'Y', 'Z']
  for (const key of ['target', 'position']) {
    const row = element('camera-' + key)
    for (const axis of axes) {
      const label = document.createElement('label')
      label.textContent = axis
      const number = document.createElement('input')
      number.type = 'number'
      number.name = key + axis
      number.step = 'any'
      number.required = true
      number.setAttribute('aria-label', (key === 'target' ? '目标 ' : '位置 ') + axis)
      label.append(number)
      row.append(label)
    }
  }

  function message(text: string, warning = false) {
    status.textContent = text
    status.hidden = !text
    status.classList.toggle('warning', warning)
  }
  const syncCapture = capturePanel(views, source, message)

  function fields() {
    const perspective = projection.value === 'perspective'
    const orbit = kind.value === 'orbit'
    function visible(container: HTMLElement, show: boolean) {
      container.hidden = !show
      container.querySelectorAll('input').forEach(input => input.disabled = !show)
    }
    visible(element('camera-position'), !orbit)
    visible(element('camera-orbit'), orbit)
    visible(field('fov_deg').parentElement!, perspective)
    visible(field('ortho_height').parentElement!, !perspective)
  }

  function sync() {
    element('hint').textContent = views.message || (views.locked ? '相机已锁定 · 单击选择 · 在相机面板解锁'
      : '单击选择 · 双击聚焦 · P 切换投影 · F 适合窗口')
    const preset = views.selected
    const temporary = !!preset && views.drafts.includes(preset)
    const label = preset?.name ?? preset?.id ?? '自由观察'
    toggle.title = (views.locked ? '已锁定 · ' : '相机 · ') + label
    toggle.querySelector('span')!.textContent = (views.locked ? '已锁定' : '相机') + (preset ? ' · ' + label : '')
    menu.replaceChildren(new Option('自由观察', ''), ...views.cameras.map(p =>
      new Option((p.name ?? p.id) + (views.drafts.includes(p) ? ' · 临时' : ''), p.id)))
    menu.value = views.active
    menu.options[0].disabled = views.locked
    element('camera-id').textContent = [preset?.id, views.adjusted ? '已调整' : ''].filter(Boolean).join('  ·  ')
    button('reset-camera').disabled = !preset
    button('update-camera').disabled = !temporary
    button('update-camera').title = temporary ? '用当前镜头更新此临时视角' : '仅可更新临时视角'
    button('export-cameras').disabled = menu.options.length < 2
    syncCapture()
    lock.checked = views.locked
    reference.checked = !!views.reference
    reference.disabled = views.locked
    size.hidden = !views.reference
    if (views.reference) {
      input('frame-width').value = String(views.reference[0])
      input('frame-height').value = String(views.reference[1])
      size.querySelectorAll<HTMLInputElement | HTMLButtonElement>('input, button').forEach(e => e.disabled = views.locked)
    }
    form.querySelector('fieldset')!.disabled = views.locked
    const pose = resolveCamera(current())
    projection.value = pose.projection
    if (preset && !views.adjusted) kind.value = preset.position ? 'position' : 'orbit'
    for (const key of ['position', 'target'] as const) {
      axes.forEach((axis, i) => field(key + axis).value = String(pose[key][i]))
    }
    for (const key of ['yaw_deg', 'pitch_deg', 'distance'] as const) {
      field(key).value = String(Number(pose[key].toPrecision(14)))
    }
    const fov = pose.fov_deg ?? views.settings.fov_deg ?? 45
    field('fov_deg').value = String(fov)
    field('ortho_height').value = String(pose.ortho_height ?? 2 * pose.distance * Math.tan(fov * Math.PI / 360))
    fields()
    message(views.message, true)
  }

  toggle.hidden = false
  toggle.onclick = () => sidebar(panel.hidden ? 'camera' : undefined)
  button('close-camera').onclick = () => sidebar()
  menu.onchange = () => {
    if (menu.value) apply(views.select(menu.value))
    else {
      // Release the association without jumping to another perspective.
      views.active = ''
      views.adjusted = false
      views.message = ''
      refresh()
    }
  }
  button('reset-camera').onclick = () => apply(views.select(views.active))
  lock.onchange = () => {
    views.locked = lock.checked
    if (views.locked) views.exact = true
    refresh()
  }
  reference.onchange = () => {
    views.framed = reference.checked
    if (reference.checked && !views.reference) views.setFrame([1920, 1080])
    refresh()
  }
  size.onsubmit = event => {
    event.preventDefault()
    try {
      views.setFrame([input('frame-width').valueAsNumber, input('frame-height').valueAsNumber])
      refresh()
    } catch (e) { message((e as Error).message, true) }
  }
  projection.onchange = kind.onchange = fields
  form.onsubmit = event => {
    event.preventDefault()
    const vector = (key: string) => axes.map(axis => field(key + axis).valueAsNumber) as Triple
    const number = (key: string) => field(key).valueAsNumber
    const camera: CameraPreset = {
      id: views.active || 'camera', target: vector('target'),
      ...kind.value === 'orbit'
        ? { yaw_deg: number('yaw_deg'), pitch_deg: number('pitch_deg'), distance: number('distance') }
        : { position: vector('position') },
      ...projection.value === 'perspective'
        ? { projection: 'perspective', fov_deg: number('fov_deg') }
        : { projection: 'orthographic', ortho_height: number('ortho_height') },
    }
    try {
      const pose = resolveCamera(camera)
      views.adjusted = !!views.active
      views.message = ''
      apply(pose)
    } catch (e) { message((e as Error).message, true) }
  }

  button('new-camera').onclick = () => {
    save.hidden = !save.hidden
    if (!save.hidden) save.querySelector('input')!.focus()
  }
  save.onsubmit = event => {
    event.preventDefault()
    const data = new FormData(save)
    const id = String(data.get('id')).trim()
    const name = String(data.get('name')).trim() || undefined
    if (!id || views.cameras.some(p => p.id === id)) return message('请输入未使用的视角 ID', true)
    views.drafts.push({ ...current(), id, name })
    save.reset()
    save.hidden = true
    apply(views.select(id))
  }
  button('update-camera').onclick = () => {
    const index = views.drafts.findIndex(p => p.id === views.active)
    views.drafts[index] = current()
    apply(views.select(views.active))
    message('已更新临时视角')
  }
  button('copy-camera').onclick = async () => {
    const json = JSON.stringify(current(), null, 2)
    try {
      await navigator.clipboard.writeText(json)
      message('已复制当前视角')
    } catch {
      message('请手动复制以下配置')
      const text = document.createElement('textarea')
      text.readOnly = true
      text.value = json
      status.append(text)
      text.select()
    }
  }
  button('import-cameras').onclick = () => file.click()
  file.onchange = async () => {
    const source = file.files?.[0]
    if (!source) return
    file.value = ''
    try {
      const id = views.import(JSON.parse((await source.text()).replace(/^\uFEFF/, '')))
      apply(views.select(id))
      message('已导入临时视角')
    } catch (e) { message(e instanceof SyntaxError ? '无法解析 JSON 文件' : (e as Error).message, true) }
  }
  button('export-cameras').onclick = () => {
    const json = JSON.stringify(views.export(), null, 2)
    download('cameras.json', new Blob([json], { type: 'application/json' }))
  }
  return sync
}
