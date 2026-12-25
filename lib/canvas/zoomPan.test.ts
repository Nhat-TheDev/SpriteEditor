import { describe, it, expect } from 'vitest'
import { screenToPixel, clampZoom, clampPan } from './zoomPan'

describe('screenToPixel', () => {
  it('converts a screen coordinate to a pixel coordinate at zoom 1', () => {
    const result = screenToPixel(10, 10, { left: 0, top: 0 }, 1, 0, 0)
    expect(result).toEqual({ x: 10, y: 10 })
  })

  it('accounts for zoom', () => {
    const result = screenToPixel(20, 20, { left: 0, top: 0 }, 4, 0, 0)
    expect(result).toEqual({ x: 5, y: 5 })
  })

  it('accounts for canvas offset and pan', () => {
    const result = screenToPixel(50, 50, { left: 10, top: 10 }, 2, 5, 5)
    // (50-10)/2 - 5 = 15, (50-10)/2 - 5 = 15
    expect(result).toEqual({ x: 15, y: 15 })
  })
})

describe('clampZoom', () => {
  it('clamps below the minimum to 1', () => {
    expect(clampZoom(0)).toBe(1)
  })

  it('clamps above the maximum to 64', () => {
    expect(clampZoom(1000)).toBe(64)
  })

  it('passes through values in range', () => {
    expect(clampZoom(10)).toBe(10)
  })
})

describe('clampPan', () => {
  it('leaves a pan alone while enough of the canvas is visible', () => {
    // 320px canvas centred in 720px: 200px free on either side
    expect(clampPan(10, 32, 10, 720, 32)).toBe(10)
    expect(clampPan(-10, 32, 10, 720, 32)).toBe(-10)
  })

  it('stops with the margin still visible on either side', () => {
    expect(clampPan(-1000, 32, 10, 720, 32)).toBeCloseTo((32 - 320 - 200) / 10)
    expect(clampPan(1000, 32, 10, 720, 32)).toBeCloseTo((720 - 32 - 200) / 10)
  })

  it('measures from the edge when the canvas is larger than the viewport', () => {
    expect(clampPan(-1000, 64, 20, 720, 32)).toBeCloseTo((32 - 1280) / 20)
    expect(clampPan(1000, 64, 20, 720, 32)).toBeCloseTo((720 - 32) / 20)
  })

  it('keeps the whole canvas visible when it is smaller than the margin', () => {
    expect(clampPan(-1000, 16, 1, 720, 32)).toBe(-352)
    expect(clampPan(1000, 16, 1, 720, 32)).toBe(352)
  })

  it('does not limit anything before the viewport has a size', () => {
    expect(clampPan(-1000, 32, 10, 0, 32)).toBe(-1000)
  })
})
