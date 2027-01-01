import { loadAsset } from './assets.ts'
import { startCapture } from './capture.ts'
import { describe, scenePanel } from './inspection.ts'
import { sceneSlot, type SceneDocument, type SceneRow } from './scene.ts'
import { createStage } from './stage.ts'
import {
  modelSlots, resource, revisionPath, select, type ModelInfo, type Selection, type Session,
} from './session.ts'

interface SceneState {
  version: string
  status: Session['status']
  message?: string
}

const element = (id: string) => document.getElementById(id)!
const historyBar = element('history')
const follow = element('follow')
const compare = element('compare') as HTMLButtonElement
const a = element('a') as HTMLSelectElement
const b = element('b') as HTMLSelectElement
const notice = element('notice')
const status = element('status')
const slots = modelSlots(loadAsset)
let first: ModelInfo | undefined
let session: Session
let sceneState: SceneState | undefined
let selected: Selection
let displayed: Selection | undefined
let show: ReturnType<typeof createStage>
let offline = false
let loading = false
let failed = ''

function unavailable(error: unknown) {
  console.error(error)
  element('tools').hidden = true
  status.hidden = false
  status.textContent = error instanceof Error ? error.message : '无法显示三维模型'
  if (first?.preview) {
    const img = new Image()
    img.alt = 'Blender 四视图'
    img.src = displayed ? revisionPath(displayed.b) + 'Preview.png' : './Preview.png'
    status.append(img)
  }
}

function updateNotice() {
  const state = sceneState?.status ?? session?.status
  const message = offline ? '暂时无法同步预览，正在重试。若链接已失效，请用项目内的 agent-art.ps1 重新运行 3d view。'
    : failed || sceneState?.message || (loading && displayed ? '正在载入版本…'
      : state === 'failed' ? '上次构建失败，仍显示已发布的版本。'
      : state === 'running' ? '正在构建新版本…' : '')
  notice.hidden = !message
  notice.textContent = message
  notice.classList.toggle('warning', Boolean(offline || failed || state === 'failed'))
}

function historyOptions() {
  for (const menu of [a, b]) {
    menu.replaceChildren()
    for (const r of [...session.revisions].reverse()) {
      const message = r.unavailable ? '不可用' : r.message || '未填写说明'
      const option = new Option('R' + r.number + ' · ' + message, String(r.number))
      option.disabled = Boolean(r.unavailable)
      if (r.unavailable) option.dataset.unavailable = 'true'
      option.title = message
      menu.add(option)
    }
  }
  compare.disabled = session.revisions.filter(r => !r.unavailable).length < 2
  compare.title = compare.disabled ? '发布两个版本后可对比' : '同步视角对比两个版本'
}

function updateMenu() {
  const split = selected.a !== null
  historyBar.hidden = false
  historyBar.classList.toggle('comparing', split)
  element('baseline').hidden = element('current-label').hidden = !split
  compare.setAttribute('aria-pressed', String(split))
  compare.querySelector('span')!.textContent = split ? '结束对比' : '对比'
  follow.setAttribute('aria-pressed', String(selected.follow))
  follow.textContent = (selected.follow ? '实时 R' : '跟随 R') + session.current
  b.value = String(selected.b)
  a.value = String(selected.a)
  for (const option of Array.from(a.options)) {
    option.disabled = option.value === b.value || !!option.dataset.unavailable
  }
  for (const menu of [a, b]) menu.title = menu.selectedOptions[0]?.text ?? ''
}

async function display(next: Selection) {
  const previous = selected
  selected = next
  updateMenu()
  if (loading && previous?.a === next.a && previous.b === next.b) return
  if (!loading && displayed?.a === next.a && displayed.b === next.b) {
    failed = ''
    displayed = selected
    updateNotice()
    return
  }
  loading = true
  failed = ''
  updateNotice()
  const paths = next.a === null ? [revisionPath(next.b)] : [revisionPath(next.a), revisionPath(next.b)]
  try {
    const assets = await slots(paths)
    if (!assets) return // A newer request owns the UI.
    displayed = selected
    describe(assets, session)
    show(assets)
  } catch (error) {
    console.error(error)
    failed = '版本读取失败，请检查版本文件。'
    if (displayed) {
      selected = displayed
      updateMenu()
    } else unavailable(error)
  }
  loading = false
  updateNotice()
}

// Polling continues during GLB decoding so a newer edit can supersede a slow
// load. Fetch the small state document first, then only changed manifests.
async function watch<T>(sync: (index: T) => void | Promise<void>) {
  let timer = 0
  let polling = false
  async function poll() {
    if (polling) return
    polling = true
    clearTimeout(timer)
    try {
      const response = await resource('./state.json', AbortSignal.timeout(8000))
      offline = false
      await sync(await response.json())
    } catch (error) {
      if (session && !show) {
        document.removeEventListener('visibilitychange', onVisibility)
        unavailable(error)
        return
      }
      offline = true
    } finally {
      polling = false
      updateNotice()
    }
    timer = window.setTimeout(poll, document.hidden ? 30000 : 1500)
  }
  function onVisibility() { if (!document.hidden) void poll() }
  document.addEventListener('visibilitychange', onVisibility)
  await poll()
}

function startScene(initial: SceneDocument) {
  status.textContent = '正在组装场景…'
  const slot = sceneSlot((doc, { asset, rows, refresh, fullBounds, drawOrder }) => {
    const view = { ...doc.view, guides: doc.guides, bounds: fullBounds, drawOrder }
    show ??= createStage(doc.scene_id, unavailable, view)
    let panel: ReturnType<typeof scenePanel>
    function render() {
      describe([asset])
      show([asset], { ...view, rows, onPick: row => panel.pick(row) })
    }
    // Recheck after asynchronous GLB decoding. A drag or edit may have begun
    // while the next layout was loading.
    const reason = show.editor!.pauseReason(doc)
    if (reason) throw new Error(reason)
    const reapplied = show.editor!.bind(doc, rows, row => panel.pick(row), () => {
      refresh(true)
      render()
      panel.sync()
    })
    if (reapplied) refresh(true)
    render()
    panel = scenePanel(doc, rows, () => {
      refresh()
      render()
    }, show)
  })
  async function displayScene(doc: SceneDocument) {
    try {
      const reason = show?.editor?.pauseReason(doc)
      if (reason) {
        failed = reason
        return updateNotice()
      }
      await slot.update(doc)
      if (slot.requested === doc.version) failed = ''
    } catch (error) {
      const reason = error instanceof Error ? error.message : '无法组装场景。'
      if (status.hidden) failed = reason + ' 仍显示上一次成功加载的场景。'
      else status.textContent = reason
    }
    updateNotice()
  }
  void displayScene(initial)
  return watch<SceneState>(async state => {
    sceneState = state
    if (slot.requested === state.version) return
    const response = await resource('./model.json', AbortSignal.timeout(8000))
    const doc: SceneDocument = await response.json()
    if (doc.version !== slot.requested) void displayScene(doc)
  })
}

async function start() {
  const doc: ModelInfo | SceneDocument = await (await resource('./model.json')).json()
  if (!('kind' in doc)) {
    first = doc
    describe([{ meta: first, path: './' }])
  }
  const fullscreen = element('fullscreen')
  fullscreen.hidden = !document.fullscreenEnabled
  fullscreen.onclick = () => {
    if (document.fullscreenElement) void document.exitFullscreen()
    else void document.documentElement.requestFullscreen()
  }
  document.onfullscreenchange = () => {
    fullscreen.title = document.fullscreenElement ? '退出全屏' : '全屏'
    fullscreen.setAttribute('aria-label', fullscreen.title)
  }
  if ('kind' in doc) return startScene(doc)
  if (!doc.live) {
    setInterval(() => {
      if (!document.hidden) void fetch('./model.json', { method: 'HEAD' }).catch(() => {})
    }, 60000)
    show = createStage(undefined, unavailable)
    const assets = await slots(['./'])
    if (assets) {
      describe(assets)
      show(assets)
    }
    return
  }

  compare.onclick = () => void display(select(session, selected, 'compare'))
  follow.onclick = () => void display(select(session, selected, 'follow'))
  a.onchange = () => void display(select(session, selected, { a: Number(a.value) }))
  b.onchange = () => void display(select(session, selected, { b: Number(b.value) }))
  await watch<Session>(index => {
    const changed = !session || session.current !== index.current || session.revisions.length !== index.revisions.length
    session = index
    if (!show) show = createStage(session.session_id, unavailable)
    if (changed) historyOptions()
    // Retry a failed live update, but don't reset the menus or dismiss a
    // history error every poll when the last good model is already current.
    if (changed || !displayed || (failed && selected.follow && displayed.b !== index.current)) {
      void display(select(session, selected))
    }
  })
}

if (location.hash === '#capture' && !status) Object.assign(window, { agentArtCapture: startCapture() })
else start().catch(unavailable)
