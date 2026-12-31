import {
  Box3, BufferGeometry, LoadingManager, Material, Mesh, Object3D, Texture, Vector3,
} from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { directions, measure } from './framing.ts'
import { resource, type ModelInfo } from './session.ts'
import { studioFloor, surfaceModes } from './studio.ts'

export function release(root: Object3D) {
  const geometries = new Set<BufferGeometry>()
  const materials = new Set<Material>()
  const textures = new Set<Texture>()
  root.traverse(node => {
    if (!(node instanceof Mesh)) return
    geometries.add(node.geometry)
    for (const mat of [node.material].flat()) materials.add(mat)
  })
  for (const geo of geometries) geo.dispose()
  for (const mat of materials) {
    for (const value of Object.values(mat)) if (value instanceof Texture) textures.add(value)
    mat.dispose()
  }
  for (const tex of textures) {
    tex.dispose()
    if (typeof ImageBitmap !== 'undefined' && tex.image instanceof ImageBitmap) tex.image.close()
  }
}

export async function loadGlb(path: string, signal?: AbortSignal) {
  const manager = new LoadingManager()
  manager.setURLModifier(url => {
    if (!url.startsWith('blob:') && !url.startsWith('data:')) throw new Error('请使用内嵌资源的 GLB 模型。')
    return url
  })
  const buffer = await (await resource(path + 'Model.glb', signal)).arrayBuffer()
  const { scene: root } = await new GLTFLoader(manager).parseAsync(buffer, '')
  if (signal?.aborted) {
    release(root)
    signal.throwIfAborted()
  }
  return root
}

// Each pane owns its helpers. Scene instances borrow geometry, materials and
// textures from templates that can outlive the assembled tree.
export function preview(path: string, meta: ModelInfo, root: Object3D, bounds?: Box3,
  disposeSource = () => release(root)) {
  let floor = bounds && studioFloor(bounds)
  const modes = surfaceModes(root)
  return {
    path, meta, root, get floor() { return floor }, setMode: modes.apply,
    refitFloor(next: Box3) {
      if (!floor) return
      release(floor)
      floor = studioFloor(next)
    },
    dispose() {
      modes.dispose()
      disposeSource()
      if (floor) release(floor)
    },
  }
}

export async function loadAsset(path: string, signal: AbortSignal) {
  const meta: ModelInfo = await (await resource(path + 'model.json', signal)).json()
  const root = await loadGlb(path, signal)
  try {
    const { triangles } = measure(root, directions.front)
    const bounds = new Box3().setFromObject(root, true)
    const size = bounds.getSize(new Vector3())
    meta.triangles ??= triangles
    meta.dimensions ??= { width: size.x, height: size.y, depth: size.z }
    return preview(path, meta, root, bounds)
  } catch (error) {
    release(root)
    throw error
  }
}

export type Asset = ReturnType<typeof preview>
