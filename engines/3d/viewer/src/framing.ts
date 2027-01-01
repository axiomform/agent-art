import { Box3, Matrix4, Mesh, Object3D, Vector3 } from 'three'

// The glTF export reflects recipe Z. The top view looks down with -Z up
// the screen, matching the Blender top view (recipe +Z points up).
export const directions = {
  free: new Vector3(0.7, 0.46, -1),
  front: new Vector3(0, 0, -1),
  side: new Vector3(1, 0, 0),
  back: new Vector3(0, 0, 1),
  top: new Vector3(0, 1, 1e-6),
}
export type View = keyof typeof directions

export function measure(root: Object3D | Object3D[], direction: Vector3, includeHidden = false,
  slopes?: { x: number, y: number }) {
  // Measure actual projected vertices, not the corners of a world-space box.
  // A narrow diagonal asset can otherwise occupy a tiny part of the viewport.
  const rotation = new Matrix4().lookAt(direction, new Vector3(), new Vector3(0, 1, 0))
  const inverse = rotation.clone().transpose()
  const box = new Box3()
  const point = new Vector3()
  let left = Infinity, right = -Infinity, bottom = Infinity, top = -Infinity
  let triangles = 0
  let vertices = 0
  function include(mesh: Object3D) {
    if (!(mesh instanceof Mesh)) return
    const positions = mesh.geometry.getAttribute('position')
    vertices += positions.count
    const matrix = new Matrix4().multiplyMatrices(inverse, mesh.matrixWorld)
    for (let i = 0; i < positions.count; ++i) {
      box.expandByPoint(mesh.getVertexPosition(i, point).applyMatrix4(matrix))
      if (slopes) {
        // At camera depth d each vertex must satisfy |x - centerX| <= (d - z) * slopeX.
        // Intersect the four half-spaces in the same pass as the bounds.
        left = Math.min(left, point.x - point.z * slopes.x)
        right = Math.max(right, point.x + point.z * slopes.x)
        bottom = Math.min(bottom, point.y - point.z * slopes.y)
        top = Math.max(top, point.y + point.z * slopes.y)
      }
    }
    triangles += (mesh.geometry.index?.count ?? positions.count) / 3
  }
  for (const model of Array.isArray(root) ? root : [root]) {
    model.updateWorldMatrix(true, true)
    if (includeHidden) model.traverse(include)
    else model.traverseVisible(include)
  }
  const target = box.getCenter(new Vector3())
  const extent = box.getSize(new Vector3())
  const span = extent.length()
  if (!Number.isFinite(span) || !span) throw new Error('模型没有可显示的网格')
  let distance = span * 3
  if (slopes) {
    target.x = (left + right) / 2
    target.y = (bottom + top) / 2
    distance = Math.max(
      (right - left) / (2 * slopes.x) - target.z,
      (top - bottom) / (2 * slopes.y) - target.z,
      extent.z / 2 + span * .06,
    )
  }
  return { target: target.applyMatrix4(rotation), distance, extent, span, triangles, vertices }
}

export function unitsPerPixel(extent: Vector3, width: number, height: number) {
  const minimum = extent.length() * 0.12
  return 1.12 * Math.max(
    Math.max(minimum, extent.x) / Math.max(1, width),
    Math.max(minimum, extent.y) / Math.max(1, height),
  )
}

export function dimensionsLabel(size: number[]) {
  const longest = Math.max(...size)
  const [factor, unit] = longest >= 1 ? [1, 'm'] : longest >= 0.1 ? [100, 'cm'] : [1000, 'mm']
  return size.map(n => Number((n * factor).toPrecision(4))).join(' × ') + ' ' + unit
}
