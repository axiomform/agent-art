import { MathUtils, OrthographicCamera, PerspectiveCamera, Vector3 } from 'three'
import { directions, measure, unitsPerPixel, type View } from './framing.ts'

export type ViewerCamera = OrthographicCamera | PerspectiveCamera
export type Projection = 'orthographic' | 'perspective'
export const defaultFov = 45

export interface Framing {
  extent: Vector3
  view: View
}

// Slopes of the usable frustum after reserving screen space for the controls.
export function fitSlopes(camera: ViewerCamera, width: number, height: number,
  side: number, upper: number, lower: number) {
  if (camera instanceof OrthographicCamera) return
  const unit = Math.tan(MathUtils.degToRad(camera.fov) / 2) / (1.12 * height)
  return { x: unit * Math.max(1, width - 2 * side), y: unit * Math.max(1, height - upper - lower) }
}

export function applyFrame(camera: ViewerCamera, target: Vector3,
  frame: ReturnType<typeof measure>, eye: Vector3) {
  camera.near = frame.span * (camera instanceof PerspectiveCamera ? .001 : .01)
  camera.far = Math.max(frame.span * 8, frame.distance + frame.span)
  camera.zoom = 1
  camera.position.copy(frame.target).addScaledVector(eye.clone().normalize(), frame.distance)
  target.copy(frame.target)
  camera.lookAt(target)
}

// A projection change after panning or zooming keeps the same orbit center
// and the same world units per pixel on the plane through that center.
export function matchProjection(from: ViewerCamera, to: ViewerCamera, target: Vector3, extent: Vector3) {
  const direction = from.position.clone().sub(target).normalize()
  const visibleHeight = from instanceof PerspectiveCamera
    ? 2 * from.position.distanceTo(target) * Math.tan(MathUtils.degToRad(from.getEffectiveFOV()) / 2)
    : (from.top - from.bottom) / from.zoom
  let distance = extent.length() * 3
  if (to instanceof PerspectiveCamera) {
    to.zoom = 1
    distance = visibleHeight / (2 * Math.tan(MathUtils.degToRad(to.fov) / 2))
  } else {
    to.zoom = MathUtils.clamp((to.top - to.bottom) / visibleHeight, .1, 20)
  }
  to.position.copy(target).addScaledVector(direction, distance)
  to.lookAt(target)
}

// Change the lens and dolly together to keep the subject the same size.
export function changeFov(camera: PerspectiveCamera, target: Vector3, fov: number) {
  const old = Math.tan(MathUtils.degToRad(camera.fov) / 2)
  camera.fov = fov
  camera.position.sub(target).multiplyScalar(old / Math.tan(MathUtils.degToRad(fov) / 2)).add(target)
}

// One world scale for A and B. Only a fit or a preset changes the reference
// extent. In particular a larger replacement model should actually look larger.
export function project(camera: ViewerCamera, extent: Vector3,
  width: number, height: number, side: number, upper: number, lower: number) {
  if (camera instanceof OrthographicCamera) {
    const unit = unitsPerPixel(extent, width - 2 * side, height - upper - lower)
    camera.left = -width * .5 * unit
    camera.right = width * .5 * unit
    camera.top = height * .5 * unit
    camera.bottom = -height * .5 * unit
  }
  // Offset in screen pixels so zoom does not shift the orbit target.
  camera.setViewOffset(width, height, 0, (lower - upper) / 2, width, height)
}

// The whole image is visible inside the reference frame. Neither toolbar
// offsets nor rounded CSS pixel dimensions should change the projection.
export function centerProjection(camera: ViewerCamera, aspect: number) {
  if (camera instanceof PerspectiveCamera) camera.aspect = aspect
  else {
    camera.right = camera.top * aspect
    camera.left = -camera.right
  }
  camera.clearViewOffset()
}

export function referenceFrame(size: [number, number], width: number, height: number) {
  const scale = Math.min(Math.max(1, width) / size[0], Math.max(1, height) / size[1])
  return { width: size[0] * scale, height: size[1] * scale }
}

export function snapshot(camera: ViewerCamera, target: Vector3, frame: Framing) {
  return {
    projection: camera instanceof PerspectiveCamera ? 'perspective' : 'orthographic',
    fov_deg: camera instanceof PerspectiveCamera ? camera.fov : undefined,
    eye: camera.position.toArray(), target: target.toArray(), zoom: camera.zoom,
    extent: frame.extent.toArray(), view: frame.view,
  }
}

export function restoreCamera(camera: ViewerCamera, target: Vector3, raw: string | null): Framing | undefined {
  if (!raw) return
  try {
    const saved = JSON.parse(raw)
    const vector = (v: unknown) => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite)
    const perspective = camera instanceof PerspectiveCamera
    if ((saved.projection ?? 'orthographic') !== (perspective ? 'perspective' : 'orthographic') ||
        (perspective && (!Number.isFinite(saved.fov_deg) || saved.fov_deg < 15 || saved.fov_deg > 100)) ||
        !vector(saved.eye) || !vector(saved.target) || !vector(saved.extent) ||
        !Number.isFinite(saved.zoom) || saved.zoom < .1 || saved.zoom > 20 ||
        !Object.hasOwn(directions, saved.view)) return
    const extent = new Vector3().fromArray(saved.extent)
    const span = extent.length()
    if (!span || !Number.isFinite(span) || saved.extent.some((n: number) => n < 0) ||
        new Vector3().fromArray(saved.eye).equals(new Vector3().fromArray(saved.target))) return
    if (perspective) camera.fov = saved.fov_deg
    camera.position.fromArray(saved.eye)
    target.fromArray(saved.target)
    camera.near = span * (perspective ? .001 : .01)
    camera.far = Math.max(span * 8, camera.position.distanceTo(target) + span)
    camera.zoom = saved.zoom
    return { extent, view: saved.view }
  } catch { return }
}
