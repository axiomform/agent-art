import { type Box3, MathUtils, PerspectiveCamera, Vector3 } from 'three'
import { centerProjection, defaultFov, type Projection, type ViewerCamera } from './camera.ts'

export type Triple = [number, number, number]

// Scene files, numeric controls and exported cameras all use recipe coordinates.
export interface CameraPreset {
  id: string
  name?: string
  target: Triple
  position?: Triple
  yaw_deg?: number
  pitch_deg?: number
  distance?: number
  projection?: Projection
  fov_deg?: number
  ortho_height?: number
}

export interface CameraSettings {
  projection?: Projection
  fov_deg?: number
  cameras?: CameraPreset[]
  default_camera?: string
  reference_size?: [number, number]
}

export type ResolvedCamera = CameraPreset & {
  position: Triple
  yaw_deg: number
  pitch_deg: number
  distance: number
  projection: Projection
}

const fields = new Set(['id', 'name', 'target', 'position', 'yaw_deg', 'pitch_deg', 'distance',
  'projection', 'fov_deg', 'ortho_height'])
const label = (v: unknown) => typeof v === 'string' && v.trim().length > 0
const point = (v: unknown) => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite)

// Mirror the scene validator for files imported directly in the browser.
export function resolveCamera(preset: CameraPreset, settings: CameraSettings = {}): ResolvedCamera {
  if (!preset || !label(preset.id)) throw new Error('相机需要非空的 id')
  const error = (reason: string) => new Error(`相机「${preset.id}」${reason}`)
  for (const key of Object.keys(preset)) {
    if (!fields.has(key)) throw error(`包含未知字段「${key}」`)
  }
  if (preset.name !== undefined && !label(preset.name)) throw error('名称不能为空')
  if (!point(preset.target)) throw error('需要目标坐标 [x, y, z]')
  const { target } = preset
  let { position, yaw_deg, pitch_deg, distance } = preset
  if (position !== undefined) {
    if (!point(position)) throw error('位置应为 [x, y, z]')
    if (yaw_deg !== undefined || pitch_deg !== undefined || distance !== undefined) {
      throw error('不能同时指定位置和角度或距离')
    }
    const dx = target[0] - position[0], dy = position[1] - target[1], dz = target[2] - position[2]
    const horizontal = Math.hypot(dx, dz)
    distance = Math.hypot(horizontal, dy)
    if (!distance || !Number.isFinite(distance)) throw error('位置与目标之间需要有效的距离')
    yaw_deg = horizontal ? MathUtils.radToDeg(Math.atan2(dx, dz)) : 0
    pitch_deg = MathUtils.radToDeg(Math.atan2(dy, horizontal))
  } else {
    if (yaw_deg === undefined || !Number.isFinite(yaw_deg)) throw error('需要有效的偏航角')
    if (pitch_deg === undefined || !Number.isFinite(pitch_deg) || Math.abs(pitch_deg) > 90) {
      throw error('俯角需在 −90° 至 90° 之间')
    }
    if (distance === undefined || !Number.isFinite(distance) || distance <= 0) throw error('距离必须大于零')
    const yaw = MathUtils.degToRad(yaw_deg % 360), pitch = MathUtils.degToRad(pitch_deg)
    const horizontal = Math.abs(pitch_deg) === 90 ? 0 : distance * Math.cos(pitch)
    position = [
      target[0] - horizontal * Math.sin(yaw),
      target[1] + distance * Math.sin(pitch),
      target[2] - horizontal * Math.cos(yaw),
    ]
    if (!point(position) || position.every((v, i) => v === target[i])) throw error('位置超出有效范围')
  }
  const projection = preset.projection === undefined ? settings.projection ?? 'orthographic' : preset.projection
  const pose = { ...preset, position, yaw_deg, pitch_deg, distance, projection }
  if (projection === 'perspective') {
    if (preset.ortho_height !== undefined) throw error('透视投影不能指定正交高度')
    const fov_deg = preset.fov_deg === undefined ? settings.fov_deg ?? defaultFov : preset.fov_deg
    if (!Number.isFinite(fov_deg) || fov_deg < 15 || fov_deg > 100) throw error('视野角需在 15° 至 100° 之间')
    return { ...pose, fov_deg }
  }
  if (projection !== 'orthographic') throw error('投影方式无效')
  if (preset.fov_deg !== undefined) throw error('正交投影不能指定视野角')
  const height = preset.ortho_height
  if (height === undefined || !Number.isFinite(height) || height <= 0) throw error('正交高度必须大于零')
  return pose
}

export function parsePresets(raw: unknown, settings?: CameraSettings): CameraPreset[] {
  const list = Array.isArray(raw) ? raw
    : raw && typeof raw === 'object' && 'cameras' in raw ? raw.cameras : [raw]
  if (!Array.isArray(list)) throw new Error('请选择包含相机预设的 JSON 文件')
  const ids = new Set<string>()
  for (const preset of list) {
    resolveCamera(preset, settings)
    if (ids.has(preset.id)) throw new Error(`相机 id「${preset.id}」重复`)
    ids.add(preset.id)
  }
  return list
}

// Recompute clipping from the full layout, including hidden nodes. A live
// replacement and a fresh capture must use the same depth precision.
export function projectPreset(camera: ViewerCamera, target: Vector3, bounds: Box3, aspect: number) {
  const span = bounds.getSize(new Vector3()).length()
  const distance = camera.position.distanceTo(target)
  camera.near = camera instanceof PerspectiveCamera
    ? Math.min(span, distance) * .001 : Math.min(span * .01, distance * .1)
  camera.far = Math.max(span * 8, distance * 2 + span * 2,
    bounds.getCenter(new Vector3()).distanceTo(camera.position) + span)
  centerProjection(camera, aspect)
}

export function applyPreset(camera: ViewerCamera, target: Vector3, preset: ResolvedCamera, aspect: number) {
  const [x, y, z] = preset.position
  camera.position.set(x, y, -z)
  target.set(preset.target[0], preset.target[1], -preset.target[2])
  // The Z reflection reverses yaw. Explicit angles also give a stable, exact
  // downwards view where lookAt's forward and up vectors would be parallel.
  camera.rotation.set(-MathUtils.degToRad(preset.pitch_deg), -MathUtils.degToRad(preset.yaw_deg % 360), 0, 'YXZ')
  camera.zoom = 1
  if (camera instanceof PerspectiveCamera) {
    camera.fov = preset.fov_deg!
  } else {
    camera.top = preset.ortho_height! / 2
    camera.bottom = -camera.top
  }
  centerProjection(camera, aspect)
  camera.updateMatrixWorld()
}

const recipe = (v: Vector3): Triple => [v.x, v.y, -v.z]

function rightAxis(camera: ViewerCamera) {
  return new Vector3(1, 0, 0).applyQuaternion(camera.quaternion)
}

// Call only when starting interactive navigation. OrbitControls nudges the
// polar angle away from 0/π but cannot infer the azimuth from a vertical eye.
export function prepareOrbit(camera: ViewerCamera, target: Vector3) {
  const eye = camera.position
  if (eye.x !== target.x || eye.z !== target.z) return
  const right = rightAxis(camera)
  const horizontal = Math.abs(eye.y - target.y) * 1e-6
  eye.x -= right.z * horizontal
  eye.z += right.x * horizontal
}

export function toPreset(camera: ViewerCamera, target: Vector3, id: string, name?: string): CameraPreset {
  const result: CameraPreset = { id, target: recipe(target) }
  if (name !== undefined) result.name = name
  if (camera instanceof PerspectiveCamera) {
    result.projection = 'perspective'
    result.fov_deg = camera.zoom === 1 ? camera.fov : camera.getEffectiveFOV()
  } else {
    result.projection = 'orthographic'
    result.ortho_height = (camera.top - camera.bottom) / camera.zoom
  }
  const eye = camera.position
  if (eye.x === target.x && eye.z === target.z) {
    const right = rightAxis(camera)
    const yaw = Math.atan2(right.z, right.x)
    if (yaw) {
      // Eye and target alone lose the heading of a rotated plan view.
      return { ...result, yaw_deg: MathUtils.radToDeg(yaw), pitch_deg: eye.y > target.y ? 90 : -90,
        distance: Math.abs(eye.y - target.y) }
    }
  }
  return { ...result, position: recipe(eye) }
}
