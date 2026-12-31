import { parsePresets, resolveCamera, type CameraPreset, type CameraSettings } from './presets.ts'

function referenceSize(value: unknown): [number, number] {
  if (!Array.isArray(value) || value.length !== 2 || !value.every(n => Number.isSafeInteger(n) && n > 0)) {
    throw new Error('参考画幅的宽度和高度必须为正整数')
  }
  return [value[0], value[1]]
}

// A scene owns its authored cameras. User copies have a separate lifetime
// and never shadow a camera added by a subsequent layout edit.
export class SceneViews {
  settings: CameraSettings
  drafts: CameraPreset[] = []
  active = ''
  locked = false
  exact = false
  adjusted = false
  framed = true
  customSize?: [number, number]
  message = ''

  constructor(settings: CameraSettings) {
    this.settings = settings
  }

  get reference() { return this.framed ? this.customSize ?? this.settings.reference_size : undefined }
  get cameras() { return [...(this.settings.cameras ?? []), ...this.drafts] }
  get selected() { return this.cameras.find(p => p.id === this.active) }

  select(id: string) {
    const preset = this.cameras.find(p => p.id === id)
    if (!preset) throw new Error('找不到视角「' + id + '」')
    const pose = resolveCamera(preset, this.settings)
    this.active = id
    this.exact = true
    this.adjusted = false
    this.message = ''
    return pose
  }

  clear() {
    this.active = ''
    this.exact = this.adjusted = false
    this.message = ''
  }

  setFrame(size: [number, number]) {
    const [w, h] = referenceSize(size)
    const original = this.settings.reference_size
    this.customSize = original && w === original[0] && h === original[1] ? undefined : [w, h]
    this.framed = true
  }

  // Carry the lens even when the source preset inherited scene defaults.
  portable(preset: CameraPreset, settings = this.settings): CameraPreset {
    const { projection, fov_deg } = resolveCamera(preset, settings)
    return projection === 'perspective' ? { ...preset, projection, fov_deg } : { ...preset, projection }
  }

  export() {
    return { reference_size: this.reference, cameras: this.cameras.map(p => this.portable(p)) }
  }

  import(raw: unknown) {
    // `scene cameras -Json` also carries source lens defaults.
    const source = raw && typeof raw === 'object' && 'cameras' in raw ? raw as CameraSettings : {}
    const settings = { projection: source.projection ?? this.settings.projection,
      fov_deg: source.fov_deg ?? this.settings.fov_deg }
    const incoming = parsePresets(raw, settings).map(p => this.portable(p, settings))
    const ids = new Set(this.cameras.map(p => p.id))
    for (const preset of incoming) {
      const base = preset.id
      for (let n = 2; ids.has(preset.id); ++n) preset.id = base + '_' + n
      ids.add(preset.id)
    }
    if (source.reference_size != null) this.setFrame(source.reference_size)
    this.drafts.push(...incoming)
    return incoming[0].id
  }

  snapshot(current: CameraPreset) {
    return {
      drafts: this.drafts, active: this.active, locked: this.locked, framed: this.framed,
      customSize: this.customSize, adjusted: this.adjusted, current: this.exact ? current : undefined,
    }
  }

  // A URL selection has priority over a stored pose. An unmodified selection
  // follows its definition, even when edited while the page was closed.
  initial(requested: string | null, raw: string | null) {
    if (raw) {
      try {
        const saved = JSON.parse(raw).review
        if (saved) {
          const index = saved.drafts?.findIndex((p: CameraPreset) => p.id === saved.active)
          if (saved.drafts?.length) this.import(saved.drafts)
          if (!requested) {
            if (saved.customSize) this.setFrame(saved.customSize)
            this.framed = saved.framed !== false
          }
          if (!requested && saved.current) {
            const pose = resolveCamera(saved.current, this.settings)
            this.exact = true
            this.locked = saved.locked === true
            this.active = index >= 0 ? this.drafts[index].id : saved.active
            if (this.selected && !saved.adjusted) return this.select(this.active)
            if (!this.selected && this.active) this.removed()
            this.adjusted = !!this.active
            return pose
          }
          if (!requested) return
        }
      } catch { /* Invalid browser storage cannot override scene defaults. */ }
    }
    const id = requested ?? this.settings.default_camera
    if (id && this.cameras.some(p => p.id === id)) return this.select(id)
    if (id) this.message = '找不到视角「' + id + '」'
  }

  private removed() {
    this.active = ''
    this.locked = this.adjusted = false
    this.message = '当前预设已移除，已保留镜头位置'
  }

  update(next: CameraSettings) {
    const previous = this.selected
    const before = previous && this.portable(previous)
    const drafts = this.drafts
    const index = previous ? drafts.indexOf(previous) : -1
    if (next.reference_size?.[0] !== this.settings.reference_size?.[0] ||
        next.reference_size?.[1] !== this.settings.reference_size?.[1]) this.customSize = undefined
    this.settings = next
    if (drafts.some(p => next.cameras?.some(file => p.id === file.id))) {
      this.drafts = []
      this.import(drafts)
      if (index >= 0) this.active = this.drafts[index].id
    }
    if (!previous || index >= 0) return
    const preset = this.selected
    if (!preset) return this.removed()
    const fields = ['target', 'position', 'yaw_deg', 'pitch_deg', 'distance', 'projection', 'fov_deg', 'ortho_height']
    if (JSON.stringify(before, fields) !== JSON.stringify(this.portable(preset), fields)) {
      if (this.locked || !this.adjusted) return this.select(this.active)
      this.message = '预设已更改，点「恢复」应用'
    }
  }
}
