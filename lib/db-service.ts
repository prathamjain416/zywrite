import type { Folder, Note } from "@/lib/types"

// Define TrashItem type
interface TrashItem {
  id: string
  type: "note" | "folder"
  name: string
  deletedAt: string
  previewContent?: string
  originalFolderId?: string
}

// Database configuration
const DB_NAME = "notes-app-db"
const DB_VERSION = 1
const STORES = {
  FOLDERS: "folders",
  NOTES: "notes",
  SETTINGS: "settings",
}

// Settings keys
const SETTINGS_KEYS = {
  LAST_ACTIVE_FOLDER: "lastActiveFolder",
  LAST_ACTIVE_NOTE: "lastActiveNote",
  LAST_SAVED: "lastSaved",
}

// Interface for database operations
interface DBOperations {
  // Folders
  getFolders(): Promise<Folder[]>
  getFolder(id: string): Promise<Folder | undefined>
  saveFolder(folder: Folder): Promise<string>
  saveFolders(folders: Folder[]): Promise<boolean>
  deleteFolder(id: string): Promise<boolean>

  // Notes
  getNotes(): Promise<Note[]>
  getNote(id: string): Promise<Note | undefined>
  getNotesByFolder(folderId: string): Promise<Note[]>
  saveNote(note: Note): Promise<string>
  saveNotes(notes: Note[]): Promise<boolean>
  deleteNote(id: string): Promise<boolean>
  deleteNotesByFolder(folderId: string): Promise<boolean>

  // Settings
  getSetting<T>(key: string): Promise<T | null>
  saveSetting<T>(key: string, value: T): Promise<boolean>

  // Database management
  isAvailable(): Promise<boolean>
  getStorageEstimate(): Promise<{ usage: number; quota: number; percentage: number }>
  clearAllData(): Promise<boolean>
  migrateFromLocalStorage(): Promise<boolean>

  // Trash operations
  getTrashItems(): Promise<TrashItem[]>
  moveToTrash(type: "note" | "folder", id: string): Promise<boolean>
  restoreFromTrash(type: "note" | "folder", id: string): Promise<boolean>
  permanentlyDelete(type: "note" | "folder", id: string): Promise<boolean>
  emptyTrash(): Promise<boolean>
  cleanupExpiredTrashItems(days: number): Promise<boolean>
}

// Helper to open database connection
async function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!window.indexedDB) {
      reject(new Error("IndexedDB is not supported in this browser"))
      return
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION)

    request.onerror = (event) => {
      reject(new Error(`Database error: ${(event.target as IDBRequest).error?.message || "Unknown error"}`))
    }

    request.onsuccess = (event) => {
      resolve((event.target as IDBOpenDBRequest).result)
    }

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result

      // Create object stores if they don't exist
      if (!db.objectStoreNames.contains(STORES.FOLDERS)) {
        db.createObjectStore(STORES.FOLDERS, { keyPath: "id" })
      }

      if (!db.objectStoreNames.contains(STORES.NOTES)) {
        const notesStore = db.createObjectStore(STORES.NOTES, { keyPath: "id" })
        notesStore.createIndex("by_folder", "folderId", { unique: false })
      }

      if (!db.objectStoreNames.contains(STORES.SETTINGS)) {
        db.createObjectStore(STORES.SETTINGS, { keyPath: "key" })
      }
    }
  })
}

// IndexedDB implementation
class IndexedDBService implements DBOperations {
  private dbPromise: Promise<IDBDatabase> | null = null

  // Initialize database connection
  private async getDB(): Promise<IDBDatabase> {
    if (!this.dbPromise) {
      this.dbPromise = openDB()
    }
    return this.dbPromise
  }

  // Check if IndexedDB is available
  async isAvailable(): Promise<boolean> {
    try {
      await this.getDB()
      return true
    } catch (error) {
      console.error("IndexedDB is not available:", error)
      return false
    }
  }

  // Generic method to get all items from a store
  private async getAllFromStore<T>(storeName: string): Promise<T[]> {
    try {
      const db = await this.getDB()
      return new Promise((resolve, reject) => {
        const transaction = db.transaction(storeName, "readonly")
        const store = transaction.objectStore(storeName)
        const request = store.getAll()

        request.onsuccess = () => {
          resolve(request.result)
        }

        request.onerror = () => {
          reject(new Error(`Error getting all items from ${storeName}`))
        }
      })
    } catch (error) {
      console.error(`Error in getAllFromStore(${storeName}):`, error)
      return []
    }
  }

  // Generic method to get a single item from a store
  private async getFromStore<T>(storeName: string, id: string): Promise<T | undefined> {
    try {
      const db = await this.getDB()
      return new Promise((resolve, reject) => {
        const transaction = db.transaction(storeName, "readonly")
        const store = transaction.objectStore(storeName)
        const request = store.get(id)

        request.onsuccess = () => {
          resolve(request.result)
        }

        request.onerror = () => {
          reject(new Error(`Error getting item ${id} from ${storeName}`))
        }
      })
    } catch (error) {
      console.error(`Error in getFromStore(${storeName}, ${id}):`, error)
      return undefined
    }
  }

  // Generic method to save an item to a store
  private async saveToStore<T extends { id: string }>(storeName: string, item: T): Promise<string> {
    try {
      const db = await this.getDB()
      return new Promise((resolve, reject) => {
        const transaction = db.transaction(storeName, "readwrite")
        const store = transaction.objectStore(storeName)
        const request = store.put(item)

        request.onsuccess = () => {
          // Update last saved timestamp
          this.saveSetting(SETTINGS_KEYS.LAST_SAVED, new Date().toISOString())
          resolve(item.id)
        }

        request.onerror = () => {
          reject(new Error(`Error saving item to ${storeName}`))
        }
      })
    } catch (error) {
      console.error(`Error in saveToStore(${storeName}):`, error)
      throw error
    }
  }

  // Generic method to delete an item from a store
  private async deleteFromStore(storeName: string, id: string): Promise<boolean> {
    try {
      const db = await this.getDB()
      return new Promise((resolve, reject) => {
        const transaction = db.transaction(storeName, "readwrite")
        const store = transaction.objectStore(storeName)
        const request = store.delete(id)

        request.onsuccess = () => {
          resolve(true)
        }

        request.onerror = () => {
          reject(new Error(`Error deleting item ${id} from ${storeName}`))
        }
      })
    } catch (error) {
      console.error(`Error in deleteFromStore(${storeName}, ${id}):`, error)
      return false
    }
  }

  // Folder operations
  async getFolders(): Promise<Folder[]> {
    return this.getAllFromStore<Folder>(STORES.FOLDERS)
  }

  async getFolder(id: string): Promise<Folder | undefined> {
    return this.getFromStore<Folder>(STORES.FOLDERS, id)
  }

  async saveFolder(folder: Folder): Promise<string> {
    return this.saveToStore(STORES.FOLDERS, folder)
  }

  async saveFolders(folders: Folder[]): Promise<boolean> {
    try {
      const db = await this.getDB()
      return new Promise((resolve, reject) => {
        const transaction = db.transaction(STORES.FOLDERS, "readwrite")
        const store = transaction.objectStore(STORES.FOLDERS)

        // Clear existing folders
        const clearRequest = store.clear()

        clearRequest.onsuccess = () => {
          // Add all folders
          folders.forEach((folder) => {
            store.add(folder)
          })
        }

        transaction.oncomplete = () => {
          // Update last saved timestamp
          this.saveSetting(SETTINGS_KEYS.LAST_SAVED, new Date().toISOString())
          resolve(true)
        }

        transaction.onerror = () => {
          reject(new Error("Error saving folders"))
        }
      })
    } catch (error) {
      console.error("Error in saveFolders:", error)
      return false
    }
  }

  async deleteFolder(id: string): Promise<boolean> {
    try {
      // First delete all notes in the folder
      await this.deleteNotesByFolder(id)
      // Then delete the folder
      return this.deleteFromStore(STORES.FOLDERS, id)
    } catch (error) {
      console.error(`Error in deleteFolder(${id}):`, error)
      return false
    }
  }

  // Note operations
  async getNotes(): Promise<Note[]> {
    return this.getAllFromStore<Note>(STORES.NOTES)
  }

  async getNote(id: string): Promise<Note | undefined> {
    return this.getFromStore<Note>(STORES.NOTES, id)
  }

  async getNotesByFolder(folderId: string): Promise<Note[]> {
    try {
      const db = await this.getDB()
      return new Promise((resolve, reject) => {
        const transaction = db.transaction(STORES.NOTES, "readonly")
        const store = transaction.objectStore(STORES.NOTES)
        const index = store.index("by_folder")
        const request = index.getAll(folderId)

        request.onsuccess = () => {
          resolve(request.result)
        }

        request.onerror = () => {
          reject(new Error(`Error getting notes for folder ${folderId}`))
        }
      })
    } catch (error) {
      console.error(`Error in getNotesByFolder(${folderId}):`, error)
      return []
    }
  }

  async saveNote(note: Note): Promise<string> {
    return this.saveToStore(STORES.NOTES, note)
  }

  async saveNotes(notes: Note[]): Promise<boolean> {
    try {
      const db = await this.getDB()
      return new Promise((resolve, reject) => {
        const transaction = db.transaction(STORES.NOTES, "readwrite")
        const store = transaction.objectStore(STORES.NOTES)

        // Clear existing notes
        const clearRequest = store.clear()

        clearRequest.onsuccess = () => {
          // Add all notes
          notes.forEach((note) => {
            store.add(note)
          })
        }

        transaction.oncomplete = () => {
          // Update last saved timestamp
          this.saveSetting(SETTINGS_KEYS.LAST_SAVED, new Date().toISOString())
          resolve(true)
        }

        transaction.onerror = () => {
          reject(new Error("Error saving notes"))
        }
      })
    } catch (error) {
      console.error("Error in saveNotes:", error)
      return false
    }
  }

  async deleteNote(id: string): Promise<boolean> {
    return this.deleteFromStore(STORES.NOTES, id)
  }

  async deleteNotesByFolder(folderId: string): Promise<boolean> {
    try {
      const notes = await this.getNotesByFolder(folderId)
      const db = await this.getDB()

      return new Promise((resolve, reject) => {
        const transaction = db.transaction(STORES.NOTES, "readwrite")
        const store = transaction.objectStore(STORES.NOTES)

        notes.forEach((note) => {
          store.delete(note.id)
        })

        transaction.oncomplete = () => {
          resolve(true)
        }

        transaction.onerror = () => {
          reject(new Error(`Error deleting notes for folder ${folderId}`))
        }
      })
    } catch (error) {
      console.error(`Error in deleteNotesByFolder(${folderId}):`, error)
      return false
    }
  }

  // Settings operations
  async getSetting<T>(key: string): Promise<T | null> {
    try {
      const db = await this.getDB()
      return new Promise((resolve, reject) => {
        const transaction = db.transaction(STORES.SETTINGS, "readonly")
        const store = transaction.objectStore(STORES.SETTINGS)
        const request = store.get(key)

        request.onsuccess = () => {
          if (request.result) {
            resolve(request.result.value)
          } else {
            resolve(null)
          }
        }

        request.onerror = () => {
          reject(new Error(`Error getting setting ${key}`))
        }
      })
    } catch (error) {
      console.error(`Error in getSetting(${key}):`, error)
      return null
    }
  }

  async saveSetting<T>(key: string, value: T): Promise<boolean> {
    try {
      const db = await this.getDB()
      return new Promise((resolve, reject) => {
        const transaction = db.transaction(STORES.SETTINGS, "readwrite")
        const store = transaction.objectStore(STORES.SETTINGS)
        const request = store.put({ key, value })

        request.onsuccess = () => {
          resolve(true)
        }

        request.onerror = () => {
          reject(new Error(`Error saving setting ${key}`))
        }
      })
    } catch (error) {
      console.error(`Error in saveSetting(${key}):`, error)
      return false
    }
  }

  // Database management
  async getStorageEstimate(): Promise<{ usage: number; quota: number; percentage: number }> {
    try {
      if (navigator.storage && navigator.storage.estimate) {
        const estimate = await navigator.storage.estimate()
        const usage = estimate.usage || 0
        const quota = estimate.quota || 0
        const percentage = quota > 0 ? (usage / quota) * 100 : 0

        return {
          usage: Math.round(usage / 1024 / 1024), // MB
          quota: Math.round(quota / 1024 / 1024), // MB
          percentage,
        }
      }

      // Fallback for browsers that don't support the Storage API
      return {
        usage: 0,
        quota: 0,
        percentage: 0,
      }
    } catch (error) {
      console.error("Error getting storage estimate:", error)
      return {
        usage: 0,
        quota: 0,
        percentage: 0,
      }
    }
  }

  async clearAllData(): Promise<boolean> {
    try {
      const db = await this.getDB()
      const storeNames = Array.from(db.objectStoreNames)

      return new Promise((resolve, reject) => {
        const transaction = db.transaction(storeNames, "readwrite")

        storeNames.forEach((storeName) => {
          transaction.objectStore(storeName).clear()
        })

        transaction.oncomplete = () => {
          resolve(true)
        }

        transaction.onerror = () => {
          reject(new Error("Error clearing all data"))
        }
      })
    } catch (error) {
      console.error("Error in clearAllData:", error)
      return false
    }
  }

  // Migration from localStorage
  async migrateFromLocalStorage(): Promise<boolean> {
    try {
      // Check if migration has already been done
      const migrated = await this.getSetting<boolean>("migrated_from_localstorage")
      if (migrated) {
        return true
      }

      // Get data from localStorage
      const getFoldersFromLS = (): Folder[] => {
        try {
          const data = localStorage.getItem("notes-app-folders")
          return data ? JSON.parse(data) : []
        } catch (e) {
          return []
        }
      }

      const getNotesFromLS = (): Note[] => {
        try {
          const data = localStorage.getItem("notes-app-notes")
          return data ? JSON.parse(data) : []
        } catch (e) {
          return []
        }
      }

      const getLastActiveFolderFromLS = (): string | null => {
        try {
          const data = localStorage.getItem("notes-app-last-active-folder")
          return data ? JSON.parse(data) : null
        } catch (e) {
          return null
        }
      }

      const getLastActiveNoteFromLS = (): string | null => {
        try {
          const data = localStorage.getItem("notes-app-last-active-note")
          return data ? JSON.parse(data) : null
        } catch (e) {
          return null
        }
      }

      // Get data from localStorage
      const folders = getFoldersFromLS()
      const notes = getNotesFromLS()
      const lastActiveFolder = getLastActiveFolderFromLS()
      const lastActiveNote = getLastActiveNoteFromLS()

      // Save data to IndexedDB
      if (folders.length > 0) {
        await this.saveFolders(folders)
      }

      if (notes.length > 0) {
        await this.saveNotes(notes)
      }

      if (lastActiveFolder) {
        await this.saveSetting(SETTINGS_KEYS.LAST_ACTIVE_FOLDER, lastActiveFolder)
      }

      if (lastActiveNote) {
        await this.saveSetting(SETTINGS_KEYS.LAST_ACTIVE_NOTE, lastActiveNote)
      }

      // Mark migration as complete
      await this.saveSetting("migrated_from_localstorage", true)

      return true
    } catch (error) {
      console.error("Error migrating from localStorage:", error)
      return false
    }
  }

  // Get all items in trash
  async getTrashItems(): Promise<TrashItem[]> {
    try {
      // Get deleted notes
      const allNotes = await this.getAllFromStore<Note>(STORES.NOTES)
      const deletedNotes = allNotes.filter((note) => note.isDeleted)

      // Get deleted folders
      const allFolders = await this.getAllFromStore<Folder>(STORES.FOLDERS)
      const deletedFolders = allFolders.filter((folder) => folder.isDeleted)

      // Convert to TrashItem format
      const noteTrashItems: TrashItem[] = deletedNotes.map((note) => ({
        id: note.id,
        type: "note",
        name: note.title || "Untitled Vision",
        deletedAt: note.deletedAt || new Date().toISOString(),
        previewContent: this.stripHtml(note.content).substring(0, 100),
        originalFolderId: note.originalFolderId || note.folderId,
      }))

      // For folder trash items, include information about contained notes
      const folderTrashItems: TrashItem[] = deletedFolders.map((folder) => {
        // Count notes that were in this folder
        const notesInFolder = deletedNotes.filter(
          (note) => note.originalFolderId === folder.id || note.folderId === folder.id,
        ).length

        return {
          id: folder.id,
          type: "folder",
          name: folder.name,
          deletedAt: folder.deletedAt || new Date().toISOString(),
          originalFolderId: folder.originalFolderId,
          // Add a note count to the preview content
          previewContent:
            notesInFolder > 0 ? `Contains ${notesInFolder} vision${notesInFolder !== 1 ? "s" : ""}` : undefined,
        }
      })

      // Combine and sort by deletion date (newest first)
      return [...noteTrashItems, ...folderTrashItems].sort(
        (a, b) => new Date(b.deletedAt).getTime() - new Date(a.deletedAt).getTime(),
      )
    } catch (error) {
      console.error("Error getting trash items:", error)
      return []
    }
  }

  // Move an item to trash
  async moveToTrash(type: "note" | "folder", id: string): Promise<boolean> {
    try {
      const db = await this.getDB()
      const storeName = type === "note" ? STORES.NOTES : STORES.FOLDERS

      return new Promise((resolve, reject) => {
        const transaction = db.transaction(storeName, "readwrite")
        const store = transaction.objectStore(storeName)
        const request = store.get(id)

        request.onsuccess = () => {
          const item = request.result
          if (!item) {
            resolve(false)
            return
          }

          // Mark as deleted and store deletion time
          item.isDeleted = true
          item.deletedAt = new Date().toISOString()

          // For notes, store the original folder ID
          if (type === "note") {
            item.originalFolderId = item.folderId
          }

          // Save the updated item
          const updateRequest = store.put(item)

          updateRequest.onsuccess = () => {
            resolve(true)
          }

          updateRequest.onerror = () => {
            reject(new Error(`Error moving ${type} to trash`))
          }
        }

        request.onerror = () => {
          reject(new Error(`Error getting ${type} ${id}`))
        }
      })
    } catch (error) {
      console.error(`Error in moveToTrash(${type}, ${id}):`, error)
      return false
    }
  }

  // Restore an item from trash
  async restoreFromTrash(type: "note" | "folder", id: string): Promise<boolean> {
    try {
      const db = await this.getDB()
      const storeName = type === "note" ? STORES.NOTES : STORES.FOLDERS

      return new Promise((resolve, reject) => {
        const transaction = db.transaction(storeName, "readwrite")
        const store = transaction.objectStore(storeName)
        const request = store.get(id)

        request.onsuccess = () => {
          const item = request.result
          if (!item) {
            resolve(false)
            return
          }

          // Remove deletion flags
          delete item.isDeleted
          delete item.deletedAt

          // For notes, restore the original folder ID if available
          if (type === "note" && item.originalFolderId) {
            item.folderId = item.originalFolderId
            delete item.originalFolderId
          }

          // Save the updated item
          const updateRequest = store.put(item)

          updateRequest.onsuccess = () => {
            resolve(true)
          }

          updateRequest.onerror = () => {
            reject(new Error(`Error restoring ${type} from trash`))
          }
        }

        request.onerror = () => {
          reject(new Error(`Error getting ${type} ${id}`))
        }
      })
    } catch (error) {
      console.error(`Error in restoreFromTrash(${type}, ${id}):`, error)
      return false
    }
  }

  // Permanently delete an item
  async permanentlyDelete(type: "note" | "folder", id: string): Promise<boolean> {
    try {
      const storeName = type === "note" ? STORES.NOTES : STORES.FOLDERS
      return this.deleteFromStore(storeName, id)
    } catch (error) {
      console.error(`Error in permanentlyDelete(${type}, ${id}):`, error)
      return false
    }
  }

  // Empty the entire trash
  async emptyTrash(): Promise<boolean> {
    try {
      const db = await this.getDB()

      // Get all deleted notes and folders
      const trashItems = await this.getTrashItems()

      return new Promise((resolve, reject) => {
        // Create a transaction for both stores
        const transaction = db.transaction([STORES.NOTES, STORES.FOLDERS], "readwrite")

        transaction.oncomplete = () => {
          resolve(true)
        }

        transaction.onerror = () => {
          reject(new Error("Error emptying trash"))
        }

        // Process each trash item
        trashItems.forEach((item) => {
          const storeName = item.type === "note" ? STORES.NOTES : STORES.FOLDERS
          transaction.objectStore(storeName).delete(item.id)
        })
      })
    } catch (error) {
      console.error("Error in emptyTrash:", error)
      return false
    }
  }

  // Clean up expired trash items (older than specified days)
  async cleanupExpiredTrashItems(days: number): Promise<boolean> {
    try {
      const db = await this.getDB()
      const cutoffDate = new Date()
      cutoffDate.setDate(cutoffDate.getDate() - days)

      // Get all trash items
      const trashItems = await this.getTrashItems()

      // Filter for expired items
      const expiredItems = trashItems.filter((item) => new Date(item.deletedAt) < cutoffDate)

      if (expiredItems.length === 0) {
        return true // Nothing to clean up
      }

      return new Promise((resolve, reject) => {
        // Create a transaction for both stores
        const transaction = db.transaction([STORES.NOTES, STORES.FOLDERS], "readwrite")

        transaction.oncomplete = () => {
          resolve(true)
        }

        transaction.onerror = () => {
          reject(new Error("Error cleaning up expired trash items"))
        }

        // Delete each expired item
        expiredItems.forEach((item) => {
          const storeName = item.type === "note" ? STORES.NOTES : STORES.FOLDERS
          transaction.objectStore(storeName).delete(item.id)
        })
      })
    } catch (error) {
      console.error(`Error in cleanupExpiredTrashItems(${days}):`, error)
      return false
    }
  }

  // Helper function to strip HTML tags
  private stripHtml(html: string): string {
    const doc = new DOMParser().parseFromString(html, "text/html")
    return doc.body.textContent || ""
  }
}

// Create and export a singleton instance
const dbService = new IndexedDBService()
export default dbService
