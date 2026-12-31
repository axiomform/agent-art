import {
  type Box3, Group, OrthographicCamera, PerspectiveCamera, REVISION, Scene, Vector3,
} from 'three'
import type { Asset } from './assets.ts'
import type { ViewerCamera } from './camera.ts'
import { applyPreset, projectPreset, resolveCamera, type ResolvedCamera } from './presets.ts'
import { loadScene, type sceneDrawOrder, type SceneDocument } from './scene.ts'
import { resource } from './session.ts'
import { studioLighting, studioRenderer, type Lighting, type Mode } from './studio.ts'

export type Background = 'slate' | 'light' | 'black' | 'transparent'
interface Options {
  width: number
  height: number
  background: Background
  mounts?: boolean
}

export interface CaptureSource {
  asset: Asset
  bounds: Box3
  drawOrder: ReturnType<typeof sceneDrawOrder>
  lighting: Lighting
}

// Three caches transmission targets by camera ID. Reuse one lens per
// projection and never copy lights from the live camera into the capture.
export function captureLenses() {
  const perspective = new PerspectiveCamera()
  const orthographic = new OrthographicCamera()
  const target = new Vector3()
  return (source: ViewerCamera | ResolvedCamera, bounds: Box3, aspect: number) => {
    if (source instanceof PerspectiveCamera) return perspective.copy(source, false)
    if (source instanceof OrthographicCamera) return orthographic.copy(source, false)
    const camera = source.projection === 'perspective' ? perspective : orthographic
    applyPreset(camera, target, source, aspect)
    projectPreset(camera, target, bounds, aspect)
    return camera
  }
}

// Match the CSS farthest-corner ellipse inside the output frame.
function backdrop(ctx: CanvasRenderingContext2D, { width, height, background }: Options) {
  ctx.clearRect(0, 0, width, height)
  if (background === 'transparent') return
  ctx.save()
  if (background === 'black') {
    ctx.fillStyle = '#090a0c'
    ctx.fillRect(0, 0, width, height)
  } else {
    ctx.translate(width * .5, height * .45)
    ctx.scale(width * .5, height * .55)
    const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, Math.SQRT2)
    if (background === 'light') {
      gradient.addColorStop(0, '#fafbfc')
      gradient.addColorStop(.9, '#d5dae2')
    } else {
      gradient.addColorStop(0, '#4c586a')
      gradient.addColorStop(.52, '#2d3541')
      gradient.addColorStop(1, '#202631')
    }
    ctx.fillStyle = gradient
    ctx.fillRect(-1, -1, 2, 2)
  }
  ctx.restore()
}

function markers(ctx: CanvasRenderingContext2D, asset: Asset, camera: ViewerCamera) {
  const { width, height } = ctx.canvas
  const size = Math.max(12, height / 65)
  ctx.font = size + 'px sans-serif'
  ctx.textBaseline = 'middle'
  const point = new Vector3()
  for (const { name, position: [x, y, z] } of asset.meta.mounts) {
    point.set(x, y, -z).project(camera)
    if (Math.max(Math.abs(point.x), Math.abs(point.y), Math.abs(point.z)) > 1) continue
    const px = (.5 + point.x / 2) * width, py = (.5 - point.y / 2) * height
    const w = ctx.measureText(name).width + size
    const left = point.x > 0 ? px - w : px
    ctx.fillStyle = '#0c2a2be0'
    ctx.fillRect(left, py - size, w, size * 2)
    ctx.fillStyle = '#f3fffc'
    ctx.fillText(name, left + size / 2, py)
    ctx.fillStyle = '#85e8bb'
    ctx.beginPath()
    ctx.arc(px, py, size / 4, 0, 2 * Math.PI)
    ctx.fill()
  }
}

// One dedicated drawing buffer per page. Borrow the assembled meshes only
// for a synchronous render, never resize the viewport or touch OrbitControls.
export function captureRenderer(bounds: Box3) {
  const renderer = studioRenderer(document.createElement('canvas'))
  const gl = renderer.getContext()
  const scene = new Scene()
  const rig = new Group()
  const lighting = studioLighting(renderer, scene, rig, bounds)
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')!
  const lens = captureLenses()

  function prepare({ asset, bounds, drawOrder, lighting: light }: CaptureSource, options: Options) {
    const { width, height, background } = options
    if (![width, height].every(n => Number.isInteger(n) && n > 0 && n <= 8192) || width * height > 16777216) {
      throw new Error('截图宽高需为 1 至 8192 的整数，总像素数不能超过 16,777,216')
    }
    if (width !== gl.drawingBufferWidth || height !== gl.drawingBufferHeight) renderer.setSize(width, height, false)
    if (width !== gl.drawingBufferWidth || height !== gl.drawingBufferHeight) throw new Error('显卡不支持此截图尺寸')
    if (canvas.width !== width) canvas.width = width
    if (canvas.height !== height) canvas.height = height
    const { root, floor } = asset
    lighting(light, bounds)
    return (source: ViewerCamera | ResolvedCamera) => {
      const camera = lens(source, bounds, width / height)
      const visible = floor?.visible
      try {
        rig.position.copy(camera.position)
        rig.quaternion.copy(camera.quaternion)
        scene.add(root)
        if (floor) {
          floor.visible = background !== 'black'
          scene.add(floor)
        }
        renderer.setOpaqueSort(drawOrder)
        renderer.render(scene, camera)
        if (gl.isContextLost()) throw new Error('图形上下文已丢失，请刷新后重试')
        backdrop(ctx, options)
        ctx.drawImage(renderer.domElement, 0, 0)
        if (options.mounts) markers(ctx, asset, camera)
        const png = canvas.toDataURL('image/png')
        if (!png.startsWith('data:image/png;base64,')) throw new Error('无法生成 PNG，请尝试较小的尺寸')
        return png
      } finally {
        // An idle screenshot renderer must not retain a replaced layout.
        renderer.setOpaqueSort(null)
        renderer.renderLists.dispose()
        scene.remove(root)
        if (floor) {
          scene.remove(floor)
          floor.visible = visible!
        }
      }
    }
  }
  const info = gl.getExtension('WEBGL_debug_renderer_info')
  const device = gl.getParameter(info?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER)
  return { prepare, renderer: 'three@' + REVISION + ' · ' + device }
}

// The CLI supplies a frozen manifest and immutable resources. No live
// polling, DOM layout, session storage or animation affects these renders.
export async function startCapture() {
  const doc: SceneDocument = await (await resource('./model.json')).json()
  const { asset, fullBounds: bounds, drawOrder } = await loadScene(doc)
  const { prepare, renderer } = captureRenderer(bounds)
  const source = { asset, bounds, drawOrder, lighting: doc.view.lighting ?? 'studio' }
  return ({ camera, mode, ...options }: Options & { camera: string, mode: Mode }) => {
    const preset = doc.view.cameras?.find(p => p.id === camera)
    if (!preset) throw new Error('Unknown camera: ' + camera)
    const pose = resolveCamera(preset, doc.view)
    asset.setMode(mode)
    const png = prepare(source, options)(pose)
    return { png, pose, renderer }
  }
}
