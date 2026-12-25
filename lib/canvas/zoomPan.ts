export function screenToPixel(
  clientX: number,
  clientY: number,
  rect: { left: number; top: number },
  zoom: number,
  panX: number,
  panY: number
): { x: number; y: number } {
  const x = Math.floor((clientX - rect.left) / zoom - panX)
  const y = Math.floor((clientY - rect.top) / zoom - panY)
  return { x, y }
}

const MIN_ZOOM = 1
const MAX_ZOOM = 64

export function clampZoom(zoom: number): number {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom))
}

/**
 * Limits a pan along one axis so that at least `margin` screen pixels of the
 * canvas stay in the viewport. The canvas is centred while it fits and starts
 * at the edge once it is larger, so that is where the pan is measured from.
 */
export function clampPan(
  pan: number,
  size: number,
  zoom: number,
  viewportSize: number,
  margin: number
): number {
  if (viewportSize <= 0) return pan
  const canvasSize = size * zoom
  const start = Math.max(0, (viewportSize - canvasSize) / 2)
  const visible = Math.min(margin, canvasSize, viewportSize)
  const min = (visible - canvasSize - start) / zoom
  const max = (viewportSize - visible - start) / zoom
  return Math.min(max, Math.max(min, pan))
}
