import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { createCanvas, loadImage } from 'canvas'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { TopBar } from './TopBar'
import { useProjectStore, createEmptyProject } from '../../lib/store/projectStore'
import { deserializeProject, serializeProject } from '../../lib/file/projectFile'
import { loadAutosave, saveAutosave } from '../../lib/file/autosave'

describe('TopBar', () => {
  beforeEach(() => {
    useProjectStore.getState().newProject('Test', 4, 4)
  })

  it('calls onNewProject when New is clicked', () => {
    const onNewProject = vi.fn()
    render(<TopBar onNewProject={onNewProject} />)
    fireEvent.click(screen.getByRole('button', { name: /^new$/i }))
    expect(onNewProject).toHaveBeenCalled()
  })

  it('undo/redo buttons call store actions', () => {
    useProjectStore.getState().paintAt(0, 0, '#111111')
    useProjectStore.getState().commitStroke('Pencil')
    render(<TopBar onNewProject={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: /undo/i }))
    expect(useProjectStore.getState().history).toHaveLength(0)
    fireEvent.click(screen.getByRole('button', { name: /redo/i }))
    expect(useProjectStore.getState().history).toHaveLength(1)
  })

  it('cycles symmetry mode through none -> x -> y -> xy -> none', () => {
    render(<TopBar onNewProject={() => {}} />)
    const button = screen.getByRole('button', { name: /symmetry/i })
    expect(button).toHaveTextContent('Symmetry: Off')
    fireEvent.click(button)
    expect(useProjectStore.getState().project.symmetryMode).toBe('x')
    fireEvent.click(button)
    expect(useProjectStore.getState().project.symmetryMode).toBe('y')
    fireEvent.click(button)
    expect(useProjectStore.getState().project.symmetryMode).toBe('xy')
    fireEvent.click(button)
    expect(useProjectStore.getState().project.symmetryMode).toBe('none')
  })

  it('renaming the project name input updates the store', () => {
    render(<TopBar onNewProject={() => {}} />)
    const nameInput = screen.getByLabelText(/project name/i)
    fireEvent.change(nameInput, { target: { value: 'Renamed' } })
    expect(useProjectStore.getState().project.name).toBe('Renamed')
  })
})

describe('TopBar saving and opening', () => {
  let downloads: Blob[]

  beforeEach(() => {
    localStorage.clear()
    downloads = []
    URL.createObjectURL = (blob) => {
      downloads.push(blob as Blob)
      return 'blob:test'
    }
    URL.revokeObjectURL = () => {}
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    useProjectStore.getState().newProject('Test', 4, 4)
    useProjectStore.getState().paintAt(1, 1, '#ff0000')
    useProjectStore.getState().commitStroke('Pencil')
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  const float = () =>
    useProjectStore
      .getState()
      .startLassoSelection([{ x: 0, y: 0 }, { x: 2, y: 0 }, { x: 2, y: 2 }, { x: 0, y: 2 }])

  function openFile(contents: string) {
    const { container } = render(<TopBar onNewProject={() => {}} />)
    const input = container.querySelector('input[type="file"]') as HTMLInputElement
    fireEvent.change(input, { target: { files: [new File([contents], 'p.json')] } })
  }

  it('saves the pixels of a floating selection without ending it', async () => {
    float()
    render(<TopBar onNewProject={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: /^save$/i }))
    const saved = deserializeProject(await downloads[0].text())
    expect(saved.frames[0].layerPixels[saved.activeLayerId][5]).toBe('#ff0000')
    expect(useProjectStore.getState().selection).not.toBeNull()
  })

  it.each([/export png/i, /export spritesheet/i])('%s includes the pixels of a floating selection', async (name) => {
    float()
    render(<TopBar onNewProject={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name }))
    await waitFor(() => expect(downloads).toHaveLength(1))
    const image = await loadImage(Buffer.from(await downloads[0].arrayBuffer()))
    const ctx = createCanvas(4, 4).getContext('2d')
    ctx.drawImage(image, 0, 0)
    expect(Array.from(ctx.getImageData(1, 1, 1, 1).data)).toEqual([255, 0, 0, 255])
  })

  it.each([/export png/i, /export spritesheet/i])('%s leaves the project unsaved', async (name) => {
    render(<TopBar onNewProject={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name }))
    await waitFor(() => expect(downloads).toHaveLength(1))
    expect(useProjectStore.getState().isDirty).toBe(true)
  })

  it('marks the project as saved when Save is clicked', () => {
    render(<TopBar onNewProject={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: /^save$/i }))
    expect(useProjectStore.getState().isDirty).toBe(false)
  })

  it('drops the autosaved copy once the project is saved', () => {
    saveAutosave(useProjectStore.getState().project)
    render(<TopBar onNewProject={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: /^save$/i }))
    expect(loadAutosave()).toBeNull()
  })

  it('keeps the current project when the user declines to discard unsaved work', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    openFile(serializeProject(createEmptyProject('Other', 4, 4)))
    await waitFor(() => expect(confirm).toHaveBeenCalled())
    expect(useProjectStore.getState().project.name).toBe('Test')
  })

  it('opens the file when the user agrees to discard unsaved work', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    openFile(serializeProject(createEmptyProject('Other', 4, 4)))
    await waitFor(() => expect(useProjectStore.getState().project.name).toBe('Other'))
  })

  it('opens without asking when there is nothing unsaved', async () => {
    useProjectStore.getState().markSaved()
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    openFile(serializeProject(createEmptyProject('Other', 4, 4)))
    await waitFor(() => expect(useProjectStore.getState().project.name).toBe('Other'))
    expect(confirm).not.toHaveBeenCalled()
  })
})
