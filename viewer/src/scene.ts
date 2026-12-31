import { Box3, Group, type Material, Mesh, Object3D, type RenderItem, Vector3 } from 'three'
import { loadGlb, preview, release } from './assets.ts'
import type { SceneGuide } from './guides.ts'
import type { CameraSettings } from './presets.ts'
import { directions, measure } from './framing.ts'
import type { ModelInfo } from './session.ts'
import type { Lighting } from './studio.ts'
import { applyTransform, type NodeTransform } from './transforms.ts'

interface SceneNode extends NodeTransform {
  id: string
  name?: string
  asset?: string
  parent?: string
  parent_mount?: string
  visible?: boolean
}

// The server validates the graph and replaces local paths with registered URLs.
export interface SceneDocument {
  kind: 'scene'
  schema_version: 1
  name: string
  live: boolean
  version: string
  scene_id: string
  source_sha256: string
  guides?: SceneGuide[]
  assets: Record<string, { path: string, meta: ModelInfo }>
  nodes: SceneNode[]
  view: CameraSettings & { floor?: boolean, lighting?: Lighting }
}

export interface SceneRow {
  node: SceneNode
  group: Group
  depth: number
  parent?: SceneRow
  mounts: Map<string, Object3D | null>
  labels: Set<string>
  visible: boolean
}

// Three normally groups opaque draws by material ID. Parallel GLB loads
// allocate those IDs in completion order, changing pixels at coplanar
// contacts between models. Group by first use in the assembled layout.
export function sceneDrawOrder(root: Object3D) {
  const order = new Map<Material, number>()
  root.traverse(part => {
    if (!(part instanceof Mesh)) return
    for (const material of Array.isArray(part.material) ? part.material : [part.material]) {
      if (!order.has(material)) order.set(material, order.size)
    }
  })
  return (a: RenderItem, b: RenderItem) =>
    a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder ||
    (order.get(a.material) ?? order.size) - (order.get(b.material) ?? order.size) ||
    a.materialVariant - b.materialVariant || a.z - b.z || a.id - b.id
}

function instance(node: SceneNode, model?: Object3D, parent?: SceneRow): SceneRow {
  // Keep the GLB's root transform intact. Only JSON transforms need a Z reflection.
  const group = new Group()
  applyTransform(group, node)
  group.visible = node.visible ?? true
  const mounts = new Map<string, Object3D | null>()
  if (model) {
    const copy = model.clone(true)
    group.add(copy)
    // Index before attaching children. GLTFLoader sanitizes .name and preserves
    // the original node name in userData. Duplicate names cannot be addressed.
    copy.traverse(part => {
      if (part instanceof Mesh) part.castShadow = part.receiveShadow = true
      const name = part.userData.name ?? part.name
      if (name) mounts.set(name, mounts.has(name) ? null : part)
    })
  }
  return { node, group, depth: parent ? parent.depth + 1 : 0, parent, mounts, labels: new Set(), visible: group.visible }
}

interface Template {
  root: Object3D
  users: number
}

function assemble(doc: SceneDocument, templates: Map<string, Template>) {
  const root = new Group()
  const rows: SceneRow[] = []
  const children = new Map<string | undefined, SceneNode[]>()
  for (const node of doc.nodes) {
    if (!children.has(node.parent)) children.set(node.parent, [])
    children.get(node.parent)!.push(node)
  }
  function visit(parent?: SceneRow) {
    for (const node of children.get(parent?.node.id) ?? []) {
      const source = node.asset && doc.assets[node.asset]
      const row = instance(node, source ? templates.get(source.path)!.root : undefined, parent)
      if (source) for (const { name } of source.meta.mounts) row.labels.add(name)
      const mount = node.parent_mount
      const target = mount ? parent?.mounts.get(mount) : parent?.group ?? root
      if (!target) {
        const reason = target === null ? '存在同名挂点' : '缺少挂点'
        throw new Error(`无法放置「${node.id}」，「${node.parent}」${reason}「${mount}」。`)
      }
      // Standalone GLBs have no report. Mark explicitly used attachment points.
      if (mount) parent!.labels.add(mount)
      target.add(row.group)
      rows.push(row)
      visit(row)
    }
  }
  visit()
  return { root, rows }
}

function summarize(doc: SceneDocument, root: Group, rows: SceneRow[]) {
  const used = new Set<string>()
  const meta: ModelInfo = {
    name: doc.name, live: doc.live, revision: null, dimensions: null, triangles: 0, vertices: 0,
    variant: null, textures: {}, warnings: [], mounts: [], bind_pose: false, overview: true, preview: false,
  }
  root.updateMatrixWorld(true)
  const point = new Vector3()
  for (const row of rows) {
    row.visible = row.group.visible && (row.parent?.visible ?? true)
    const id = row.node.asset
    if (!row.visible || !id) continue
    const info = doc.assets[id].meta
    if (!used.has(id)) {
      used.add(id)
      meta.warnings.push(...info.warnings.map(w => id + ' · ' + w))
      meta.bind_pose ||= info.bind_pose
    }
    for (const name of row.labels) {
      const part = row.mounts.get(name)
      if (!part) continue
      point.setFromMatrixPosition(part.matrixWorld)
      meta.mounts.push({ name: row.node.id + ' · ' + name, position: [point.x, point.y, -point.z] })
    }
  }
  if (!used.size) return { meta }
  // The front projection has world-aligned axes. Use only visible geometry,
  // excluding hidden rooms, wire overlays and studio helpers.
  const { extent, target, triangles, vertices } = measure(root, directions.front)
  meta.dimensions = { width: extent.x, height: extent.y, depth: extent.z }
  meta.triangles = triangles
  meta.vertices = vertices
  return { meta, bounds: new Box3().setFromCenterAndSize(target, extent) }
}

export async function loadScene(doc: SceneDocument, load = loadGlb,
  previous?: ReadonlyMap<string, Template>, signal?: AbortSignal) {
  const sources = new Map<string, string>()
  for (const { asset } of doc.nodes) {
    if (asset) sources.set(doc.assets[asset].path, asset)
  }
  // URLs identify immutable GLB snapshots. Take one reference per scene, even
  // for repeated instances. A failed or superseded layout only drops its own.
  const templates = new Map<string, Template>()
  function disposeTemplates() {
    for (const template of templates.values()) if (--template.users === 0) release(template.root)
    templates.clear()
  }
  const results = await Promise.allSettled([...sources].map(async ([path, id]) => {
    const shared = previous?.get(path)
    if (shared) {
      shared.users++
      templates.set(path, shared)
      return
    }
    try {
      const model = await load(path, signal)
      templates.set(path, { root: model, users: 1 })
      signal?.throwIfAborted()
      measure(model, directions.front)
    } catch (error) {
      throw new Error(`资源「${id}」加载失败。 ${error instanceof Error ? error.message : ''}`)
    }
  }))
  try {
    signal?.throwIfAborted()
    const failure = results.find(r => r.status === 'rejected')
    if (failure) throw failure.reason
    const { root, rows } = assemble(doc, templates)
    const { meta, bounds } = summarize(doc, root, rows)
    const fullBounds = new Box3().setFromObject(root)
    const asset = preview('./', meta, root, doc.view.floor ? bounds ?? fullBounds : undefined, disposeTemplates)
    return {
      asset, rows, fullBounds, templates, drawOrder: sceneDrawOrder(root),
      refresh(moved = false) {
        asset.setMode('original')
        const summary = summarize(doc, root, rows)
        asset.meta = summary.meta
        if (moved) {
          fullBounds.setFromObject(root)
          asset.refitFloor(summary.bounds ?? fullBounds)
        }
      },
    }
  } catch (error) {
    disposeTemplates()
    throw error
  }
}

type ScenePreview = Awaited<ReturnType<typeof loadScene>>

// Keep the complete old tree alive while staging a replacement. In particular,
// resolving a mount can fail even after all new GLBs parsed successfully.
export function sceneSlot(display: (doc: SceneDocument, scene: ScenePreview) => void, load = loadGlb) {
  let current: ScenePreview | undefined
  let version: string | undefined
  let requested: string | undefined
  let pending: AbortController | undefined
  return {
    get requested() { return requested },
    async update(doc: SceneDocument) {
      if (doc.version === requested) return
      pending?.abort()
      requested = doc.version
      if (version === requested) return
      const controller = new AbortController()
      pending = controller
      let next: ScenePreview | undefined
      try {
        next = await loadScene(doc, load, current?.templates, controller.signal)
        controller.signal.throwIfAborted()
        display(doc, next)
        current?.asset.dispose()
        current = next
        version = doc.version
      } catch (error) {
        next?.asset.dispose()
        if (controller.signal.aborted) return
        requested = undefined // Allow retrying this version after a transient failure.
        throw error
      }
    },
  }
}
