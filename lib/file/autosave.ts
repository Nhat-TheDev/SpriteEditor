import type { Project } from '../types'
import { serializeProject, deserializeProject } from './projectFile'

export const AUTOSAVE_KEY = 'spritepaint-autosave'

/** Returns false when the browser refuses the write, e.g. the project is over the storage quota. */
export function saveAutosave(project: Project): boolean {
  try {
    localStorage.setItem(AUTOSAVE_KEY, serializeProject(project))
    return true
  } catch {
    return false
  }
}

export function loadAutosave(): Project | null {
  const raw = localStorage.getItem(AUTOSAVE_KEY)
  if (!raw) return null
  try {
    return deserializeProject(raw)
  } catch {
    return null
  }
}

export function clearAutosave(): void {
  localStorage.removeItem(AUTOSAVE_KEY)
}
