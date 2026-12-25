import type { Pixel, Project } from '../types'

export function serializeProject(project: Project): string {
  return JSON.stringify(project)
}

export function deserializeProject(json: string): Project {
  let parsed: unknown
  try {
    parsed = JSON.parse(json)
  } catch {
    throw new Error('Invalid project file')
  }
  if (!isValidProject(parsed)) {
    throw new Error('Invalid project file')
  }
  return repairProject(parsed)
}

function repairProject(project: Project): Project {
  const { width, height, layers, frames, activeFrameIndex, activeLayerId } = project
  return {
    ...project,
    // Older files predate layer opacity — default it to fully opaque.
    layers: layers.map((layer) => ({
      ...layer,
      opacity: typeof layer.opacity === 'number' && !Number.isNaN(layer.opacity)
        ? Math.min(1, Math.max(0, layer.opacity))
        : 1,
    })),
    frames: frames.map((frame) => ({
      ...frame,
      layerPixels: Object.fromEntries(
        layers.map(({ id }) => [id, fitPixels(frame.layerPixels[id], width * height)])
      ),
    })),
    activeFrameIndex: frames[activeFrameIndex] ? activeFrameIndex : 0,
    activeLayerId: layers.some(({ id }) => id === activeLayerId) ? activeLayerId : layers[0].id,
  }
}

// Files saved while the ellipse tool could draw past the canvas hold arrays
// longer than width * height.
function fitPixels(pixels: Pixel[], length: number): Pixel[] {
  return Array.from({ length }, (_, i) => (typeof pixels[i] === 'string' ? pixels[i] : null))
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isPositiveInteger(value: unknown): value is number {
  return Number.isInteger(value) && (value as number) > 0
}

function isLayer(value: unknown): value is Record<string, unknown> & { id: string } {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.name === 'string' &&
    typeof value.visible === 'boolean'
  )
}

function isFrame(value: unknown, layerIds: string[]): boolean {
  if (!isRecord(value) || typeof value.id !== 'string') return false
  const { layerPixels } = value
  return isRecord(layerPixels) && layerIds.every((id) => Array.isArray(layerPixels[id]))
}

function isValidProject(value: unknown): value is Project {
  if (!isRecord(value)) return false
  const v = value
  if (!Array.isArray(v.layers) || v.layers.length === 0 || !v.layers.every(isLayer)) return false
  const layerIds = v.layers.map((layer) => layer.id)
  return (
    typeof v.name === 'string' &&
    isPositiveInteger(v.width) &&
    isPositiveInteger(v.height) &&
    typeof v.fps === 'number' &&
    v.fps > 0 &&
    Array.isArray(v.frames) &&
    v.frames.length > 0 &&
    v.frames.every((frame) => isFrame(frame, layerIds)) &&
    typeof v.activeFrameIndex === 'number' &&
    typeof v.activeLayerId === 'string' &&
    Array.isArray(v.palette) &&
    typeof v.symmetryMode === 'string'
  )
}

export function downloadProjectFile(project: Project): void {
  const json = serializeProject(project)
  const blob = new Blob([json], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${project.name}.spritepaint.json`
  a.click()
  URL.revokeObjectURL(url)
}
