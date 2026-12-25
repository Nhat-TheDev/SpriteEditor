import { describe, it, expect } from 'vitest'
import { serializeProject, deserializeProject } from './projectFile'
import { createEmptyProject } from '../store/projectStore'

describe('serializeProject / deserializeProject', () => {
  it('round-trips a project through JSON', () => {
    const project = createEmptyProject('RoundTrip', 4, 4)
    const json = serializeProject(project)
    const restored = deserializeProject(json)
    expect(restored).toEqual(project)
  })

  it('throws on invalid JSON', () => {
    expect(() => deserializeProject('not json')).toThrow('Invalid project file')
  })

  it('throws when required fields are missing', () => {
    expect(() => deserializeProject(JSON.stringify({ name: 'x' }))).toThrow('Invalid project file')
  })

  it('throws when width/height are not positive numbers', () => {
    const project = createEmptyProject('Bad', 4, 4)
    const broken = { ...project, width: 0 }
    expect(() => deserializeProject(JSON.stringify(broken))).toThrow('Invalid project file')
  })

  it('writes compact JSON, so an autosave uses as little storage as it can', () => {
    expect(serializeProject(createEmptyProject('Small', 4, 4))).not.toContain('\n')
  })

  it.each([
    ['no frames', { frames: [] }],
    ['no layers', { layers: [] }],
    ['a layer without an id', { layers: [{ name: 'Layer 1', visible: true }] }],
    ['a frame without pixels for a layer', { frames: [{ id: 'f', layerPixels: {} }] }],
    ['a frame that is not an object', { frames: [null] }],
    ['a fractional size', { width: 4.5 }],
    ['a frame rate of zero', { fps: 0 }],
  ])('rejects a project with %s', (_name, broken) => {
    const json = JSON.stringify({ ...createEmptyProject('Bad', 4, 4), ...broken })
    expect(() => deserializeProject(json)).toThrow('Invalid project file')
  })

  it('repairs pixel arrays of the wrong length, which the old ellipse tool could write', () => {
    const project = createEmptyProject('Overflow', 2, 2)
    const layerId = project.activeLayerId
    const open = (pixels: unknown[]) =>
      deserializeProject(JSON.stringify({ ...project, frames: [{ id: 'f', layerPixels: { [layerId]: pixels } }] }))
        .frames[0].layerPixels[layerId]
    expect(open(['#111111', null, null, '#222222', '#333333'])).toEqual(['#111111', null, null, '#222222'])
    expect(open(['#111111'])).toEqual(['#111111', null, null, null])
  })

  it('falls back to a frame and layer that exist when the active ones do not', () => {
    const project = createEmptyProject('Active', 2, 2)
    const opened = deserializeProject(JSON.stringify({ ...project, activeFrameIndex: 7, activeLayerId: 'gone' }))
    expect(opened.activeFrameIndex).toBe(0)
    expect(opened.activeLayerId).toBe(project.layers[0].id)
  })

  it.each([
    ['keeps a layer opacity', 0.5, 0.5],
    ['makes a layer from before opacity existed fully opaque', undefined, 1],
    ['limits an opacity above 1', 3, 1],
    ['limits an opacity below 0', -1, 0],
  ])('%s', (_name, opacity, expected) => {
    const project = createEmptyProject('Opacity', 2, 2)
    const layers = [{ ...project.layers[0], opacity }]
    expect(deserializeProject(JSON.stringify({ ...project, layers })).layers[0].opacity).toBe(expected)
  })

  it('keeps layer fields it does not know about', () => {
    const project = createEmptyProject('Future', 2, 2)
    const layers = [{ ...project.layers[0], locked: true }]
    expect(deserializeProject(JSON.stringify({ ...project, layers })).layers).toEqual(layers)
  })
})
