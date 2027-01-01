import { zipSync } from 'fflate'
import type { ViewerCamera } from './camera.ts'
import { captureRenderer, type Background, type CaptureSource } from './capture.ts'
import { resolveCamera } from './presets.ts'
import type { SceneViews } from './views.ts'

export type CurrentView = CaptureSource & { camera: ViewerCamera }

export function download(name: string, blob: Blob) {
  const link = document.createElement('a')
  link.download = name
  link.href = URL.createObjectURL(blob)
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}

// IDs are arbitrary, case-sensitive labels. Prefix each member to avoid
// reserved device names and collisions on case-insensitive filesystems.
export function imageName(id: string, prefix: string) {
  const label = id.replace(/[^\p{L}\p{N}_-]+/gu, '_')
  return prefix + '-' + Array.from(label).slice(0, 60).join('') + '.png'
}

function bytes(png: string) {
  const data = atob(png.slice(png.indexOf(',') + 1))
  const result = new Uint8Array(data.length)
  for (let i = 0; i < data.length; ++i) result[i] = data.charCodeAt(i)
  return result
}

export function capturePanel(views: SceneViews, source: () => CurrentView,
  message: (text: string, warning?: boolean) => void) {
  const element = (id: string) => document.getElementById(id)!
  const viewport = element('viewport')
  const all = element('capture-all') as HTMLButtonElement
  const size = () => views.reference ?? [viewport.clientWidth, viewport.clientHeight]
  const sync = () => {
    element('capture-size').textContent = size().join(' × ') + ' px'
    all.disabled = !views.cameras.length
  }
  new ResizeObserver(sync).observe(viewport)
  let capture: ReturnType<typeof captureRenderer> | undefined
  function save(batch: boolean) {
    try {
      const scene = source()
      const [width, height] = size()
      const selected = (element('capture-background') as HTMLSelectElement).value
      const background = (selected || document.querySelector('main')!.dataset.background) as Background
      const mounts = (element('capture-mounts') as HTMLInputElement).checked
      capture ??= captureRenderer(scene.bounds)
      const draw = capture.prepare(scene, { width, height, background, mounts })
      if (batch) {
        // Finish the whole set before the live viewer can swap the layout.
        const files: Record<string, Uint8Array> = {}
        views.cameras.forEach((preset, i) => {
          const pose = resolveCamera(preset, views.settings)
          const file = imageName(preset.id, String(i + 1).padStart(3, '0'))
          files[file] = bytes(draw(pose))
        })
        // PNG streams are compressed already.
        download('views.zip', new Blob([zipSync(files, { level: 0 })], { type: 'application/zip' }))
        message('已打包 ' + views.cameras.length + ' 个预设视角')
      } else {
        const png = draw(scene.camera)
        download(imageName(views.active || 'current', 'view'), new Blob([bytes(png)], { type: 'image/png' }))
        message('已导出当前截图')
      }
    } catch (e) { message((e as Error).message, true) }
  }
  element('capture-current').onclick = () => save(false)
  all.onclick = () => save(true)
  return sync
}
