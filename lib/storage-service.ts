import type { Folder, Note } from "@/lib/types"

// Storage keys
const STORAGE_KEYS = {
  FOLDERS: "notes-app-folders",
  NOTES: "notes-app-notes",
  LAST_ACTIVE_FOLDER: "notes-app-last-active-folder",
  LAST_ACTIVE_NOTE: "notes-app-last-active-note",
  LAST_SAVED: "notes-app-last-saved",
}

// Check if localStorage is available
const isLocalStorageAvailable = (): boolean => {
  try {
    const testKey = "__storage_test__"
    localStorage.setItem(testKey, testKey)
    localStorage.removeItem(testKey)
    return true
  } catch (e) {
    return false
  }
}

// Get data from localStorage with error handling
function getFromStorage<T>(key: string, defaultValue: T): T {
  if (!isLocalStorageAvailable()) return defaultValue

  try {
    const item = localStorage.getItem(key)
    return item ? JSON.parse(item) : defaultValue
  } catch (error) {
    console.error(`Error retrieving ${key} from localStorage:`, error)
    return defaultValue
  }
}

// Save data to localStorage with error handling
function saveToStorage<T>(key: string, data: T): boolean {
  if (!isLocalStorageAvailable()) return false

  try {
    localStorage.setItem(key, JSON.stringify(data))
    // Update last saved timestamp
    localStorage.setItem(STORAGE_KEYS.LAST_SAVED, new Date().toISOString())
    return true
  } catch (error) {
    console.error(`Error saving ${key} to localStorage:`, error)

    // Check if it's a quota exceeded error
    if (error instanceof DOMException && error.name === "QuotaExceededError") {
      console.warn("localStorage quota exceeded. Some data may not be saved.")
    }

    return false
  }
}

// Get the storage usage information
function getStorageUsage(): { used: number; total: number; percentage: number } {
  if (!isLocalStorageAvailable()) {
    return { used: 0, total: 0, percentage: 0 }
  }

  let totalSize = 0
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i)
    if (key) {
      const value = localStorage.getItem(key) || ""
      totalSize += key.length + value.length
    }
  }

  // Convert to KB
  const usedKB = totalSize / 1024

  // Estimate total available (varies by browser, but 5MB is common)
  const totalKB = 5 * 1024

  return {
    used: usedKB,
    total: totalKB,
    percentage: (usedKB / totalKB) * 100,
  }
}

// Clear all app data
function clearAllData(): boolean {
  if (!isLocalStorageAvailable()) return false

  try {
    Object.values(STORAGE_KEYS).forEach((key) => {
      localStorage.removeItem(key)
    })
    return true
  } catch (error) {
    console.error("Error clearing data from localStorage:", error)
    return false
  }
}

// Get the last saved timestamp
function getLastSaved(): Date | null {
  if (!isLocalStorageAvailable()) return null

  try {
    const timestamp = localStorage.getItem(STORAGE_KEYS.LAST_SAVED)
    return timestamp ? new Date(timestamp) : null
  } catch (error) {
    console.error("Error getting last saved timestamp:", error)
    return null
  }
}

// Storage service API
const storageService = {
  // Folders
  getFolders: (): Folder[] => getFromStorage<Folder[]>(STORAGE_KEYS.FOLDERS, []),
  saveFolders: (folders: Folder[]): boolean => saveToStorage(STORAGE_KEYS.FOLDERS, folders),

  // Notes
  getNotes: (): Note[] => getFromStorage<Note[]>(STORAGE_KEYS.NOTES, []),
  saveNotes: (notes: Note[]): boolean => saveToStorage(STORAGE_KEYS.NOTES, notes),

  // Active states
  getLastActiveFolder: (): string | null => getFromStorage<string | null>(STORAGE_KEYS.LAST_ACTIVE_FOLDER, null),
  saveLastActiveFolder: (folderId: string | null): boolean => saveToStorage(STORAGE_KEYS.LAST_ACTIVE_FOLDER, folderId),

  getLastActiveNote: (): string | null => getFromStorage<string | null>(STORAGE_KEYS.LAST_ACTIVE_NOTE, null),
  saveLastActiveNote: (noteId: string | null): boolean => saveToStorage(STORAGE_KEYS.LAST_ACTIVE_NOTE, noteId),

  // Utilities
  getLastSaved,
  getStorageUsage,
  clearAllData,
  isAvailable: isLocalStorageAvailable,
}

// Add this line to export the storageService as a default export
export default storageService

// Also add a named export for compatibility
export { storageService }
