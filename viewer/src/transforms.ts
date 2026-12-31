import { Euler, MathUtils, type Object3D, Quaternion, type Vector3 } from 'three'

export type Vec3 = [number, number, number]
export interface NodeTransform {
  position?: Vec3
  yaw_deg?: number
  rotation_deg?: Vec3
  scale?: number | Vec3
}
export interface Pose {
  position: Vec3
  rotation_deg: Vec3
  scale: Vec3
}

type NodeEdit = NodeTransform & { id: string }
type Step = { id: string, before: Pose, after: Pose }
const identity: Pose = { position: [0, 0, 0], rotation_deg: [0, 0, 0], scale: [1, 1, 1] }

function vector(value: Vec3, label: string): Vec3 {
  if (!Array.isArray(value) || value.length !== 3 || ![...value].every(Number.isFinite)) {
    throw new Error(label + '需要三个有效数字')
  }
  return [...value]
}

// Expand compact scene fields into independent triples for numeric editing.
function pose(node: NodeTransform, base = identity): Pose {
  const { position = base.position, yaw_deg, rotation_deg = base.rotation_deg, scale = base.scale } = node
  if (yaw_deg !== undefined && node.rotation_deg !== undefined) {
    throw new Error('不能同时指定 yaw_deg 和 rotation_deg')
  }
  const angles: Vec3 = yaw_deg === undefined ? rotation_deg : [0, yaw_deg, 0]
  const factor = vector(typeof scale === 'number' ? [scale, scale, scale] : scale, '缩放')
  if (factor.some(n => n <= 0)) throw new Error('缩放的每一轴都必须大于零')
  return { position: vector(position, '位置'), rotation_deg: vector(angles, '旋转'), scale: factor }
}

export function recipePoint(v: Vector3): Vec3 {
  return [v.x, v.y, v.z === 0 ? 0 : -v.z]
}

// Conjugating a rotation by the Z reflection negates the X and Y angles.
function rotation([x, y, z]: Vec3) {
  return new Euler(-MathUtils.degToRad(x % 360), -MathUtils.degToRad(y % 360), MathUtils.degToRad(z % 360), 'YXZ')
}

export function applyTransform(group: Object3D, node: NodeTransform) {
  const { position: [x, y, z], rotation_deg, scale } = pose(node)
  group.position.set(x, y, -z)
  group.rotation.copy(rotation(rotation_deg))
  group.scale.fromArray(scale)
}

export function readTransform(group: Object3D): Pose {
  // Read local values so a non-uniformly scaled parent cannot introduce shear
  // into an edit. Gizmo rotations are quaternions. Recover YXZ half-angle
  // sums/differences directly to keep roll even very close to a vertical tilt.
  const { x, y, z, w } = group.quaternion
  const a = Math.hypot(w + x, y - z), b = Math.hypot(w - x, y + z)
  const halfDifference = a < 1e-14 ? 0 : Math.atan2(y - z, w + x)
  const halfSum = b < 1e-14 ? 0 : Math.atan2(y + z, w - x)
  const degrees = (n: number) => MathUtils.radToDeg(n === 0 ? 0 : n)
  return pose({
    position: recipePoint(group.position),
    rotation_deg: [degrees(-2 * Math.atan2(a - b, a + b)), degrees(-halfSum - halfDifference),
      degrees(halfSum - halfDifference)],
    scale: group.scale.toArray(),
  })
}

const equal = (a: Vec3, b: Vec3) => a.every((n, i) => n === b[i])

// A quaternion and its negation represent the same orientation. A readback,
// including at a gimbal singularity, must not rewrite unrelated angles.
function sameRotation(a: Vec3, b: Vec3) {
  if (equal(a, b)) return true
  const p = new Quaternion().setFromEuler(rotation(a))
  const q = new Quaternion().setFromEuler(rotation(b))
  const sign = p.dot(q) < 0 ? -1 : 1
  const components = q.toArray()
  return p.toArray().every((n, i) => Math.abs(n - sign * components[i]) < 1e-13)
}

function difference(base: Pose, value: Pose): NodeTransform | undefined {
  const change: NodeTransform = {}
  if (!equal(base.position, value.position)) change.position = [...value.position]
  if (!sameRotation(base.rotation_deg, value.rotation_deg)) {
    const [x, y, z] = value.rotation_deg
    if (x === 0 && z === 0) change.yaw_deg = y
    else change.rotation_deg = [x, y, z]
  }
  if (!equal(base.scale, value.scale)) {
    const [x, y, z] = value.scale
    change.scale = x === y && y === z ? x : [x, y, z]
  }
  return Object.keys(change).length ? change : undefined
}

// One committed drag or numeric edit is one step. Keep the source document
// untouched so a fresh asset revision can reuse the same set of local edits.
export class TransformHistory {
  private baseline = new Map<string, Pose>()
  private edited = new Map<string, Pose>()
  private past: Step[] = []
  private future: Step[] = []

  constructor(nodes: readonly NodeEdit[]) {
    for (const node of nodes) {
      if (this.baseline.has(node.id)) throw new Error('节点 id 重复「' + node.id + '」')
      this.baseline.set(node.id, pose(node))
    }
  }

  get dirty() { return this.edited.size > 0 }
  get canUndo() { return this.past.length > 0 }
  get canRedo() { return this.future.length > 0 }

  private original(id: string) {
    const value = this.baseline.get(id)
    if (!value) throw new Error('找不到节点「' + id + '」')
    return value
  }

  get(id: string) { return pose(this.edited.get(id) ?? this.original(id)) }

  private set(id: string, value: Pose) {
    if (difference(this.original(id), value)) this.edited.set(id, value)
    else this.edited.delete(id)
    return id
  }

  edit(id: string, update: NodeTransform) {
    const before = this.get(id)
    const after = pose(update, before)
    if (sameRotation(before.rotation_deg, after.rotation_deg)) after.rotation_deg = before.rotation_deg
    if (!difference(before, after)) return
    this.past.push({ id, before, after })
    this.future.length = 0
    return this.set(id, after)
  }

  undo() {
    const step = this.past.pop()
    if (!step) return
    this.future.push(step)
    return this.set(step.id, step.before)
  }

  redo() {
    const step = this.future.pop()
    if (!step) return
    this.past.push(step)
    return this.set(step.id, step.after)
  }

  reset(id: string) { return this.edit(id, this.original(id)) }

  clear() {
    this.edited.clear()
    this.past.length = this.future.length = 0
  }

  changes(): NodeEdit[] {
    return Array.from(this.edited, ([id, value]) => ({ id, ...difference(this.original(id), value) }))
  }

  patch(source_sha256: string) {
    if (!/^[0-9a-f]{64}$/i.test(source_sha256)) throw new Error('缺少有效的源场景摘要')
    if (!this.dirty) throw new Error('没有可导出的布局变更')
    return { schema_version: 1, source_sha256, changes: this.changes() }
  }
}
