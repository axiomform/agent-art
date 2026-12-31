import { Box3, Box3Helper, Mesh, Raycaster, type Camera, type Object3D, type Vector2, type Scene } from 'three'
import { directions, measure } from './framing.ts'
import type { SceneRow } from './scene.ts'

// Raycaster alone also hits hidden descendants. Limit picking to the drawn
// meshes, then climb to the closest instance, including mounted children.
export function pickRow(rows: SceneRow[], root: Object3D, camera: Camera, point: Vector2) {
  const owners = new Map<Object3D, SceneRow>(rows.map(row => [row.group, row]))
  const meshes: Mesh[] = []
  root.traverseVisible(part => { if (part instanceof Mesh) meshes.push(part) })
  const ray = new Raycaster()
  ray.setFromCamera(point, camera)
  const hit = ray.intersectObjects(meshes, false)[0]
  for (let part: Object3D | null = hit?.object; part; part = part.parent) {
    const row = owners.get(part)
    if (row) return row
  }
}

export function hasGeometry(row: SceneRow) {
  let found = false
  if (row.visible) row.group.traverseVisible(part => { if (part instanceof Mesh) found = true })
  return found
}

// This helper lives outside the asset tree so it cannot affect fit, picking,
// statistics, shadows or resource ownership.
export function selectionBox(scene: Scene) {
  const box = new Box3()
  const helper = new Box3Helper(box, 0x79e6cd)
  helper.visible = false
  Object.assign(helper.material, { depthTest: false, depthWrite: false, transparent: true, opacity: .85 })
  helper.renderOrder = 1
  scene.add(helper)
  return (row?: SceneRow) => {
    helper.visible = !!row && hasGeometry(row)
    if (helper.visible) {
      const { target, extent } = measure(row!.group, directions.front)
      box.setFromCenterAndSize(target, extent)
      return extent
    }
  }
}
