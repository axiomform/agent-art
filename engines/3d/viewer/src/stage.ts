import {
  type Box3, MathUtils, OrthographicCamera, PerspectiveCamera, Scene, Vector2, Vector3,
} from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import type { Asset } from './assets.ts'
import {
  applyFrame, changeFov, defaultFov, fitSlopes, matchProjection, project,
  referenceFrame, restoreCamera, snapshot,
  type Framing, type Projection, type ViewerCamera,
} from './camera.ts'
import { cameraPanel } from './camera-panel.ts'
import { createEditor } from './editor.ts'
import { directions, measure, type View } from './framing.ts'
import { createGuides } from './guides.ts'
import { toolPanel } from './panel.ts'
import { hasGeometry, pickRow, selectionBox } from './picking.ts'
import { applyPreset, prepareOrbit, projectPreset, toPreset, type ResolvedCamera } from './presets.ts'
import type { sceneDrawOrder, SceneDocument, SceneRow } from './scene.ts'
import { drawAxes, studioLighting, studioRenderer, type Lighting, type Mode } from './studio.ts'
import { SceneViews } from './views.ts'

const element = (id: string) => document.getElementById(id)!
function pressed(group: string, value: string) {
  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-' + group + ']')) {
    button.setAttribute('aria-pressed', String(button.dataset[group] === value))
  }
}

type SceneView = SceneDocument['view'] & Pick<SceneDocument, 'guides'> &
  { bounds: Box3, drawOrder: ReturnType<typeof sceneDrawOrder> }
type Layout = SceneView & { rows: SceneRow[], onPick: (row?: SceneRow) => void }

export function createStage(sessionId: string | undefined, unavailable: (reason: Error) => void,
  sceneView?: SceneView) {
  const viewport = element('viewport') as HTMLCanvasElement
  const axes = element('axes') as HTMLCanvasElement
  const tools = element('tools')
  const stage = element('stage')
  const main = document.querySelector('main')!
  const renderer = studioRenderer(viewport)
  viewport.addEventListener('webglcontextlost', () => unavailable(new Error('图形上下文已丢失，请刷新页面。')))

  const scene = new Scene()
  const orthographic = new OrthographicCamera()
  const perspective = new PerspectiveCamera(sceneView?.fov_deg ?? defaultFov)
  const lens = element('fov') as HTMLSelectElement
  let camera: ViewerCamera = sceneView?.projection === 'perspective' ? perspective : orthographic
  let requested = false
  // Register the transform handles before OrbitControls so a handle press
  // can claim the gesture without also starting a camera rotation.
  const editor = sceneView && createEditor(scene, viewport, camera, invalidate, dragging => {
    if (dragging) {
      rotate(false)
      box?.()
    }
    stage.classList.toggle('moving', dragging)
    controls.enabled = !dragging && !views?.locked
  })
  const controls = new OrbitControls<ViewerCamera>(camera, viewport)
  const guides = sceneView && createGuides(scene, element('guides'), stage, invalidate)
  if (guides) toolPanel('guides', open => { if (!open) guides.stop() })
  const box = sceneView && selectionBox(scene)
  const views = sceneView && new SceneViews(sceneView)
  const syncPanel = views && cameraPanel(views, currentPreset, usePreset, refreshView, () => ({
    camera, asset: assets[0], bounds: layout!.bounds, drawOrder: layout!.drawOrder, lighting: selector.value as Lighting,
  }))
  let layout: Layout | undefined
  controls.minZoom = .1
  controls.maxZoom = 20
  controls.rotateSpeed = .65
  controls.autoRotateSpeed = 1.5
  const lighting = studioLighting(renderer, scene, camera, sceneView?.bounds)
  const spin = element('spin')
  const selector = element('lighting') as HTMLSelectElement
  selector.value = sceneView?.lighting ?? 'studio'
  lighting(selector.value as Lighting)
  const storageKey = sessionId && 'agentart.camera.' + sessionId
  let frame: Framing
  let fitted: { eye: Vector3, view: View, row?: SceneRow } | undefined
  let assets: Asset[] = []
  let mode: Mode = 'original'
  let last = 0
  let panes: { x: number, y: number, w: number, h: number }[] = []
  let labels: { node: HTMLElement, point: Vector3, index: number }[] = []
  const direction = new Vector3()
  const screen = new Vector3()
  function currentPreset() {
    const selected = views?.selected
    if (views && selected && !views.adjusted) return views.portable(selected)
    return toPreset(camera, controls.target, selected?.id ?? 'camera', selected?.name)
  }
  function saveCamera() {
    if (!storageKey || !frame) return
    try {
      sessionStorage.setItem(storageKey, JSON.stringify({
        ...snapshot(camera, controls.target, frame), review: views?.snapshot(currentPreset()),
      }))
    } catch { /* Storage may be disabled. Live updates still share this camera. */ }
  }
  function invalidate() {
    if (!requested) requestAnimationFrame(render)
    requested = true
  }
  function render(now: number) {
    requested = false
    if (!assets.length || !panes.length) return
    if (controls.autoRotate) {
      controls.update(Math.min((now - last) / 1000, .1))
      invalidate()
    }
    last = now
    // One canvas, camera, lighting setup and controls for both scissored views.
    renderer.setScissorTest(true)
    panes.forEach(({ x, y, w, h }, index) => {
      const { root, floor } = assets[index]
      renderer.setViewport(x, viewport.clientHeight - y - h, w, h)
      renderer.setScissor(x, viewport.clientHeight - y - h, w, h)
      scene.add(root)
      if (floor) scene.add(floor)
      renderer.render(scene, camera)
      scene.remove(root)
      if (floor) scene.remove(floor)
    })
    renderer.setScissorTest(false)
    drawAxes(axes, camera.matrixWorldInverse)
    guides?.render(camera)
    if (frame.view !== 'free' && camera.getWorldDirection(direction).dot(directions[frame.view]) > -.99999) {
      frame.view = 'free'
      pressed('view', frame.view)
    }
    for (const { node, point, index } of labels) {
      screen.copy(point).project(camera)
      const { x, y, w, h } = panes[index]
      node.hidden = Math.max(Math.abs(screen.x), Math.abs(screen.y), Math.abs(screen.z)) > 1
      node.style.left = x + (.5 + .5 * screen.x) * w + 'px'
      node.style.top = y + (.5 - .5 * screen.y) * h + 'px'
      node.classList.toggle('flip', screen.x > 0)
    }
  }

  function layoutPanes() {
    const reference = views?.reference
    stage.classList.toggle('framed', !!reference)
    if (reference) {
      // Keep the full review image between the controls, including on small screens.
      const bounds = main.getBoundingClientRect()
      const top = element('views').getBoundingClientRect().bottom - bounds.top + 8
      const bottom = element('appearance').getBoundingClientRect().top - bounds.top - 8
      const side = bounds.right - element('navigation').getBoundingClientRect().left + 8
      const size = referenceFrame(reference, bounds.width - 2 * side, bottom - top)
      stage.style.width = size.width + 'px'
      stage.style.height = size.height + 'px'
      stage.style.top = (top + bottom - size.height) / 2 + 'px'
      panes = [{ x: 0, y: 0, w: viewport.clientWidth, h: viewport.clientHeight }]
      return [reference[0], reference[1], 0, 0, 0] as const
    }
    stage.style.width = stage.style.height = stage.style.top = ''
    const { clientWidth: width, clientHeight: height } = viewport
    const top = viewport.getBoundingClientRect().top
    const upper = element('views').getBoundingClientRect().bottom - top
    const lower = height - (element('appearance').getBoundingClientRect().top - top)
    const side = element('navigation').getBoundingClientRect().width + 12
    const split = assets.length === 2
    const stacked = split && width < 680 && height > width
    const w = Math.max(1, split && !stacked ? Math.floor(width / 2) : width)
    const h = Math.max(1, stacked ? Math.floor((height - upper - lower) / 2) : height)
    panes = assets.map((_, i) => ({ x: stacked ? 0 : w * i, y: stacked ? upper + i * h : 0, w, h }))
    stage.classList.toggle('stacked', stacked)
    stage.classList.toggle('split', split)
    stage.style.setProperty('--division', stacked ? upper + h + 'px' : w + 'px')
    stage.style.setProperty('--labels-top', upper + 6 + 'px')
    return [w, h, Math.min(side, w * .22), stacked ? 0 : upper, stacked ? 0 : lower] as const
  }
  function resize() {
    if (!assets.length || !frame) return
    const pane = layoutPanes()
    const { clientWidth: width, clientHeight: height } = viewport
    if (!width || !height) return
    const span = frame.extent.length()
    const distance = controls.getDistance()
    // Focus may select a small prop in a much larger room.
    controls.minDistance = views?.exact ? Math.min(span * .01, distance * .1) : span * .01
    controls.maxDistance = Math.max(span * 30, distance)
    if (views?.exact) {
      projectPreset(camera, controls.target, layout!.bounds, pane[0] / pane[1])
    } else {
      const sceneSpan = layout?.bounds.getSize(new Vector3()).length() ?? span
      camera.near = camera === perspective ? Math.min(span, distance) * .001 : span * .01
      camera.far = Math.max(span * 8, distance * 2 + sceneSpan * 2)
      project(camera, frame.extent, ...pane)
    }
    const ratio = MathUtils.clamp(window.devicePixelRatio, 1.5, 2)
    if (ratio !== renderer.getPixelRatio()) renderer.setPixelRatio(ratio)
    if (viewport.width !== Math.floor(width * ratio) || viewport.height !== Math.floor(height * ratio)) {
      renderer.setSize(width, height, false)
    }
    invalidate()
  }

  function rotate(enabled: boolean) {
    controls.autoRotate = enabled
    spin.setAttribute('aria-pressed', String(enabled))
    invalidate()
  }
  function fit(eye: Vector3, view: View, row?: SceneRow) {
    if (views?.locked) return
    rotate(false)
    if (row && !hasGeometry(row)) return
    views?.clear()
    const roots = row ? row.group : assets.map(a => a.root)
    const result = measure(roots, eye, sceneView && !assets[0].meta.triangles, fitSlopes(camera, ...layoutPanes()))
    frame = { extent: result.extent, view }
    applyFrame(camera, controls.target, result, eye)
    resize()
    controls.update()
    fitted = { eye, view, row }
    pressed('view', view)
    syncPanel?.()
    saveCamera()
  }
  function initial() {
    if (sceneView) return new Vector3(.7, 1.1, -1)
    return assets.at(-1)!.meta.overview ? new Vector3(.7, 1.45, -1) : directions.free
  }
  function fitCurrent(row?: SceneRow) {
    if (views?.locked || row && !hasGeometry(row)) return
    prepareOrbit(camera, controls.target)
    fit(camera.position.clone().sub(controls.target), frame.view, row)
  }
  function updateLens() {
    lens.hidden = camera !== perspective
    const choices = new Set([15, 25, 35, defaultFov, 60, 75, 90, 100, sceneView?.fov_deg ?? defaultFov, perspective.fov])
    lens.replaceChildren(...Array.from(choices).sort((a, b) => a - b)
      .map(value => new Option(Number(value.toFixed(1)) + '°', String(value))))
    lens.value = String(perspective.fov)
  }
  function activate(next: ViewerCamera) {
    if (camera !== next) {
      // The studio fill lights follow the active camera.
      next.add(...camera.children)
      scene.remove(camera)
      scene.add(next)
      controls.object = camera = next
      editor?.setCamera(camera)
    }
    updateLens()
    pressed('projection', camera === perspective ? 'perspective' : 'orthographic')
  }
  function refreshView() {
    if (!views) return
    const locked = views.locked
    if (views.exact) fitted = undefined
    if (locked) rotate(false)
    controls.enabled = !locked && !editor?.dragging
    for (const button of tools.querySelectorAll<HTMLButtonElement>('#views button, #navigation button')) {
      button.disabled = locked
    }
    lens.disabled = locked
    viewport.classList.toggle('locked', locked)
    const isolate = element('isolate-selection') as HTMLButtonElement
    const focusButton = element('focus-selection') as HTMLButtonElement
    focusButton.disabled = locked || isolate.disabled
    resize()
    syncPanel?.()
    saveCamera()
  }
  function usePreset(pose: ResolvedCamera) {
    rotate(false)
    views!.exact = true
    frame = { extent: layout!.bounds.getSize(new Vector3()), view: 'free' }
    const next = pose.projection === 'perspective' ? perspective : orthographic
    const [width, height] = layoutPanes()
    applyPreset(next, controls.target, pose, width / height)
    activate(next)
    pressed('view', '')
    refreshView()
  }
  function adjusted() {
    if (views?.active) views.adjusted = true
  }
  lens.onchange = () => {
    if (views?.exact) {
      perspective.fov = Number(lens.value)
      adjusted()
      return refreshView()
    }
    changeFov(perspective, controls.target, Number(lens.value))
    if (fitted) return fit(fitted.eye, fitted.view, fitted.row)
    resize()
    controls.update()
    syncPanel?.()
    saveCamera()
  }
  function switchTo(projection: Projection) {
    const next = projection === 'perspective' ? perspective : orthographic
    if (next === camera) return
    rotate(false)
    if (views?.exact) {
      if (next === orthographic) {
        const height = 2 * controls.getDistance() * Math.tan(MathUtils.degToRad(perspective.fov) / 2)
        orthographic.top = height / 2
        orthographic.bottom = -orthographic.top
      }
      next.position.copy(camera.position)
      next.quaternion.copy(camera.quaternion)
      next.zoom = 1
      activate(next)
      adjusted()
      return refreshView()
    }
    project(next, frame.extent, ...layoutPanes())
    matchProjection(camera, next, controls.target, frame.extent)
    activate(next)
    if (fitted) return fit(fitted.eye, fitted.view, fitted.row)
    resize()
    controls.update()
    syncPanel?.()
    saveCamera()
  }
  function zoom(factor: number) {
    if (views?.exact) {
      if (camera === perspective) {
        const distance = MathUtils.clamp(controls.getDistance() / factor, controls.minDistance, controls.maxDistance)
        camera.position.sub(controls.target).setLength(distance).add(controls.target)
      } else camera.zoom = MathUtils.clamp(camera.zoom * factor, controls.minZoom, controls.maxZoom)
      adjusted()
    } else controls.dollyIn(1 / factor)
    resize()
    syncPanel?.()
    saveCamera()
  }
  controls.addEventListener('change', () => {
    fitted = undefined
    adjusted()
    invalidate()
  })
  // OrbitControls can suppress a repeated change after an external preset
  // reset. Check the actual gesture, even for one wheel step or a small pan.
  let gesture: { eye: Vector3, target: Vector3, zoom: number } | undefined
  controls.addEventListener('start', () => {
    rotate(false)
    if (views?.active) gesture = { eye: camera.position.clone(), target: controls.target.clone(), zoom: camera.zoom }
  })
  controls.addEventListener('end', () => {
    if (frame) {
      if (gesture && (!camera.position.equals(gesture.eye) || !controls.target.equals(gesture.target) ||
          camera.zoom !== gesture.zoom)) adjusted()
      gesture = undefined
      resize()
      syncPanel?.()
      saveCamera()
    }
  })
  window.addEventListener('pagehide', saveCamera)
  spin.onclick = () => {
    prepareOrbit(camera, controls.target)
    rotate(!controls.autoRotate)
    if (!controls.autoRotate) {
      syncPanel?.()
      saveCamera()
    }
  }
  element('fit').onclick = () => fitCurrent()
  element('zoom-in').onclick = () => zoom(1.25)
  element('zoom-out').onclick = () => zoom(.8)
  window.addEventListener('keydown', event => {
    if (!frame || views?.locked || editor?.dragging || event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement ||
        document.querySelector('dialog[open]') || event.ctrlKey || event.altKey ||
        event.metaKey || (event.target instanceof HTMLSelectElement && event.target !== lens)) return
    if (event.key.toLowerCase() === 'f') fitCurrent()
    if (event.key.toLowerCase() === 'p' && !event.repeat) {
      switchTo(camera === perspective ? 'orthographic' : 'perspective')
    }
  })
  tools.addEventListener('click', event => {
    const button = (event.target as Element).closest('button')
    if (!button) return
    const { view, mode: next, bg, projection } = button.dataset
    if (projection) switchTo(projection as Projection)
    if (view) fit(view === 'free' ? initial() : directions[view as View], view as View)
    if (next) {
      mode = next as Mode
      pressed('mode', mode)
      assets.forEach(a => a.setMode(mode))
    }
    if (bg) {
      pressed('bg', bg)
      main.dataset.background = bg
      for (const asset of assets) if (asset.floor) asset.floor.visible = bg !== 'black'
    }
    invalidate()
  })
  selector.onchange = () => {
    lighting(selector.value as Lighting)
    invalidate()
  }
  const mounts = element('mounts')
  mounts.onclick = () => {
    const show = mounts.getAttribute('aria-pressed') !== 'true'
    mounts.setAttribute('aria-pressed', String(show))
    element('markers').hidden = !show
    invalidate()
  }
  new ResizeObserver(() => {
    if (!viewport.clientWidth || !viewport.clientHeight) return
    if (fitted && camera === perspective) fit(fitted.eye, fitted.view, fitted.row)
    else resize()
  }).observe(main)

  // A stationary click on a vertical view must leave its exact pose intact.
  viewport.addEventListener('pointermove', event => {
    if (event.buttons && controls.enabled) prepareOrbit(camera, controls.target)
  }, true)
  viewport.addEventListener('wheel', () => {
    if (controls.enabled) prepareOrbit(camera, controls.target)
  }, true)

  let down: Vector2 | undefined
  viewport.addEventListener('pointerdown', event => {
    down = layout && !editor?.dragging && event.button === 0 && event.isPrimary
      ? new Vector2(event.clientX, event.clientY) : undefined
  })
  viewport.addEventListener('pointercancel', () => { down = undefined })
  viewport.addEventListener('click', event => {
    const point = new Vector2(event.clientX, event.clientY)
    if (!layout || !down || down.distanceTo(point) > 4) return
    down = undefined
    const rect = viewport.getBoundingClientRect()
    point.set(2 * (point.x - rect.left) / rect.width - 1, 1 - 2 * (point.y - rect.top) / rect.height)
    if (guides?.pick(assets[0].root, camera, point)) return
    const row = pickRow(layout.rows, assets[0].root, camera, point)
    layout.onPick(row)
    if (event.detail === 2 && row) fitCurrent(row)
  })

  function requestedView() {
    const id = new URLSearchParams(location.hash.slice(1)).get('camera')
    // The fragment is a launch instruction. Subsequent reloads should resume
    // the user's latest view, even after switching to a temporary preset.
    if (id) history.replaceState(null, '', location.pathname)
    return id
  }
  if (views) window.addEventListener('hashchange', () => {
    const id = requestedView()
    if (id && frame && views.cameras.some(p => p.id === id)) usePreset(views.select(id))
  })

  function show(models: Asset[], next?: Layout) {
    const first = !assets.length
    const paneCountChanged = assets.length !== models.length
    // Keep automatic fit available for subsequent lens and window changes.
    // An ordinary layout edit must leave the current pose untouched.
    if (fitted?.row) {
      const id = fitted.row.node.id
      const row = next?.rows.find(item => item.node.id === id)
      fitted = row && hasGeometry(row) ? { ...fitted, row } : undefined
    }
    if (next && models[0] !== assets[0]) renderer.setOpaqueSort(next.drawOrder)
    if (next) guides?.update(next.guides, next.bounds)
    assets = models
    layout = next
    labels = []
    const markers = element('markers')
    markers.replaceChildren()
    assets.forEach((asset, index) => {
      asset.setMode(mode)
      if (asset.floor) asset.floor.visible = main.dataset.background !== 'black'
      for (const { name, position: [x, y, z] } of asset.meta.mounts) {
        const node = document.createElement('span')
        node.textContent = name
        markers.append(node)
        labels.push({ node, point: new Vector3(x, y, -z), index })
      }
    })
    mounts.hidden = !labels.length
    tools.hidden = false
    element('status').hidden = true
    if (first) {
      let raw = null
      try { if (storageKey) raw = sessionStorage.getItem(storageKey) } catch { /* Disabled storage */ }
      const pose = views?.initial(requestedView(), raw)
      if (pose) return usePreset(pose)
      const savedPerspective = restoreCamera(perspective, controls.target, raw)
      const restored = savedPerspective ?? restoreCamera(orthographic, controls.target, raw)
      activate(savedPerspective ? perspective : restored ? orthographic : camera)
      if (!restored) return fit(initial(), 'free')
      frame = restored
      controls.update()
      pressed('view', frame.view)
    } else if (next && sceneView) {
      const previous = sceneView
      sceneView = next
      if (next.lighting !== previous.lighting) selector.value = next.lighting ?? 'studio'
      lighting(selector.value as Lighting, next.bounds)
      const pose = views!.update(next)
      if (pose) return usePreset(pose)
      if (views!.exact) return refreshView()
      if (next.fov_deg !== previous.fov_deg) {
        const value = next.fov_deg ?? defaultFov
        if (camera === perspective) changeFov(perspective, controls.target, value)
        else perspective.fov = value
        updateLens()
      }
      if (next.projection !== previous.projection &&
          (next.projection === 'perspective') !== (camera === perspective)) {
        return switchTo(next.projection ?? 'orthographic')
      }
      if (next.fov_deg !== previous.fov_deg && camera === perspective) {
        if (fitted) return fit(fitted.eye, fitted.view, fitted.row)
        saveCamera()
      }
    }
    if (paneCountChanged && fitted && camera === perspective) return fit(fitted.eye, fitted.view, fitted.row)
    resize()
    syncPanel?.()
  }
  function highlight(row?: SceneRow) {
    invalidate()
    return box?.(row)
  }
  return Object.assign(show, { highlight, focus: fitCurrent, isLocked: () => !!views?.locked, editor })
}
