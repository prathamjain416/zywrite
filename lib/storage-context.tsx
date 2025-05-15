"use client"

import { createContext, useContext, useState, useEffect, type ReactNode, useRef, useCallback } from "react"
import dbService from "./db-service"
import type { Folder, Note, TrashItem } from "./types"
import { generateId } from "./utils"
import { useToast } from "@/hooks/use-toast"

interface StorageContextType {
  // Data
  folders: Folder[]
  notes: Note[]
  activeFolder: string | null
  activeNote: string | null

  // Loading states
  isLoading: boolean
  isSaving: boolean

  // Storage info
  storageInfo: {
    usage: number
    quota: number
    percentage: number
  }

  // Actions
  setActiveFolder: (id: string | null) => void
  setActiveNote: (id: string | null) => void
  createFolder: (name: string, color: string) => Promise<string>
  updateFolder: (id: string, name: string, color: string) => Promise<boolean>
  deleteFolder: (id: string) => Promise<boolean>
  createNote: (folderId: string, title?: string, content?: string) => Promise<string>
  updateNote: (id: string, title: string, content: string) => Promise<boolean>
  deleteNote: (id: string) => Promise<boolean>
  exportData: () => void
  importData: (data: string) => Promise<boolean>
  clearAllData: () => Promise<boolean>
  refreshStorageInfo: () => Promise<void>

  // Trash related
  trashItems: TrashItem[]
  isTrashOpen: boolean
  setIsTrashOpen: (isOpen: boolean) => void
  moveToTrash: (type: "note" | "folder", id: string) => Promise<boolean>
  restoreFromTrash: (type: "note" | "folder", id: string) => Promise<boolean>
  permanentlyDelete: (type: "note" | "folder", id: string) => Promise<boolean>
  emptyTrash: () => Promise<boolean>
}

const StorageContext = createContext<StorageContextType | undefined>(undefined)

export function StorageProvider({ children }: { children: ReactNode }) {
  const [folders, setFolders] = useState<Folder[]>([])
  const [notes, setNotes] = useState<Note[]>([])
  const [activeFolder, setActiveFolder] = useState<string | null>(null)
  const [activeNote, setActiveNote] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [storageInfo, setStorageInfo] = useState({ usage: 0, quota: 0, percentage: 0 })
  const { toast } = useToast()

  // Use a ref to track pending saves to avoid race conditions
  const pendingSavesRef = useRef<Map<string, Note>>(new Map())
  const activeNoteRef = useRef<string | null>(null)
  const isProcessingSavesRef = useRef(false)

  // Trash related
  const [trashItems, setTrashItems] = useState<TrashItem[]>([])
  const [isTrashOpen, setIsTrashOpen] = useState(false)

  // Add a function to load trash items
  const loadTrashItems = useCallback(async () => {
    try {
      const items = await dbService.getTrashItems()

      // Sort items: folders first, then notes
      const sortedItems = [...items].sort((a, b) => {
        // First sort by type (folders first)
        if (a.type === "folder" && b.type === "note") return -1
        if (a.type === "note" && b.type === "folder") return 1

        // Then sort by deletion date (newest first)
        return new Date(b.deletedAt).getTime() - new Date(a.deletedAt).getTime()
      })

      setTrashItems(sortedItems)
    } catch (error) {
      console.error("Error loading trash items:", error)
      toast({
        title: "Error",
        description: "Failed to load deleted items.",
        variant: "destructive",
      })
    }
  }, [toast])

  // Load trash items on mount and when trash is opened
  useEffect(() => {
    if (isTrashOpen) {
      loadTrashItems()
    }
  }, [isTrashOpen, loadTrashItems])

  // Cleanup expired trash items on mount
  useEffect(() => {
    const cleanupTrash = async () => {
      try {
        await dbService.cleanupExpiredTrashItems(7) // 7 days retention
        loadTrashItems()
      } catch (error) {
        console.error("Error cleaning up trash:", error)
      }
    }

    cleanupTrash()

    // Also set up a daily cleanup
    const interval = setInterval(cleanupTrash, 24 * 60 * 60 * 1000) // Once a day

    return () => clearInterval(interval)
  }, [loadTrashItems])

  // Initialize data
  useEffect(() => {
    async function initializeData() {
      try {
        setIsLoading(true)

        // Check if IndexedDB is available
        const isAvailable = await dbService.isAvailable()

        if (!isAvailable) {
          toast({
            title: "Storage Error",
            description: "IndexedDB is not available. Some features may not work correctly.",
            variant: "destructive",
          })
          setIsLoading(false)
          return
        }

        // Migrate data from localStorage if needed
        await dbService.migrateFromLocalStorage()

        // Load data from IndexedDB
        const loadedFolders = await dbService.getFolders()
        const loadedNotes = await dbService.getNotes()
        const lastActiveFolder = await dbService.getSetting<string>("lastActiveFolder")
        const lastActiveNote = await dbService.getSetting<string>("lastActiveNote")

        // Update storage info
        await refreshStorageInfo()

        if (loadedFolders.length > 0) {
          setFolders(loadedFolders)

          // Set active folder from storage or use the first one
          const folderToActivate =
            lastActiveFolder && loadedFolders.some((f) => f.id === lastActiveFolder)
              ? lastActiveFolder
              : loadedFolders[0].id

          setActiveFolder(folderToActivate)

          // Set active note if it belongs to the active folder
          if (lastActiveNote) {
            const noteExists = loadedNotes.some((n) => n.id === lastActiveNote && n.folderId === folderToActivate)
            if (noteExists) {
              setActiveNote(lastActiveNote)
              activeNoteRef.current = lastActiveNote
            }
          }
        } else {
          // Create default folder if none exists
          const defaultFolder: Folder = {
            id: generateId(),
            name: "My Seeds",
            color: "#4f46e5",
          }

          await dbService.saveFolder(defaultFolder)
          setFolders([defaultFolder])
          setActiveFolder(defaultFolder.id)
        }

        if (loadedNotes.length > 0) {
          setNotes(loadedNotes)
        }
      } catch (error) {
        console.error("Error initializing data:", error)
        toast({
          title: "Error",
          description: "Failed to load your visions. Please refresh the page.",
          variant: "destructive",
        })
      } finally {
        setIsLoading(false)
      }
    }

    initializeData()
  }, [])

  // Save active states whenever they change
  useEffect(() => {
    if (activeFolder !== null) {
      dbService.saveSetting("lastActiveFolder", activeFolder)
    }
  }, [activeFolder])

  useEffect(() => {
    if (activeNote !== null) {
      activeNoteRef.current = activeNote
      dbService.saveSetting("lastActiveNote", activeNote)
    }
  }, [activeNote])

  // Process pending saves periodically to batch database operations
  useEffect(() => {
    const processPendingSaves = async () => {
      if (pendingSavesRef.current.size === 0 || isProcessingSavesRef.current) return

      // Set processing flag to prevent concurrent processing
      isProcessingSavesRef.current = true

      try {
        // Create a copy of the pending saves
        const notesToSave = Array.from(pendingSavesRef.current.values())

        // Clear the pending saves
        pendingSavesRef.current.clear()

        // Save all notes in a batch
        for (const note of notesToSave) {
          await dbService.saveNote(note)

          // Update the notes state with the saved note
          // This ensures the state is consistent with what's in the database
          setNotes((prev) => prev.map((n) => (n.id === note.id ? note : n)))
        }

        // Update last saved timestamp
        await dbService.saveSetting("lastSaved", new Date().toISOString())
      } catch (error) {
        console.error("Error processing pending saves:", error)
      } finally {
        isProcessingSavesRef.current = false
      }
    }

    // Process pending saves every 2 seconds
    const interval = setInterval(processPendingSaves, 2000)

    return () => {
      clearInterval(interval)
      // Process any remaining saves on unmount
      if (pendingSavesRef.current.size > 0 && !isProcessingSavesRef.current) {
        processPendingSaves()
      }
    }
  }, [])

  // Refresh storage info
  const refreshStorageInfo = async () => {
    const info = await dbService.getStorageEstimate()
    setStorageInfo(info)
  }

  // Create a new folder
  const createFolder = async (name: string, color: string): Promise<string> => {
    try {
      const newFolder: Folder = {
        id: generateId(),
        name,
        color,
      }

      await dbService.saveFolder(newFolder)

      setFolders((prev) => [...prev, newFolder])
      setActiveFolder(newFolder.id)

      toast({
        title: "Folder created",
        description: `Folder "${name}" has been created.`,
      })

      return newFolder.id
    } catch (error) {
      console.error("Error creating folder:", error)
      toast({
        title: "Error",
        description: "Failed to create folder.",
        variant: "destructive",
      })
      return ""
    }
  }

  // Update a folder
  const updateFolder = async (id: string, name: string, color: string): Promise<boolean> => {
    try {
      const updatedFolder: Folder = {
        id,
        name,
        color,
      }

      await dbService.saveFolder(updatedFolder)

      setFolders((prev) => prev.map((folder) => (folder.id === id ? updatedFolder : folder)))

      toast({
        title: "Folder updated",
        description: `Folder "${name}" has been updated.`,
      })

      return true
    } catch (error) {
      console.error("Error updating folder:", error)
      toast({
        title: "Error",
        description: "Failed to update folder.",
        variant: "destructive",
      })
      return false
    }
  }

  // Modify the deleteFolder function
  const deleteFolder = async (id: string): Promise<boolean> => {
    try {
      const folderToDelete = folders.find((folder) => folder.id === id)
      if (!folderToDelete) return false

      // Move folder to trash
      await dbService.moveToTrash("folder", id)

      // Get notes in this folder
      const folderNotes = notes.filter((note) => note.folderId === id)

      // Move each note to trash
      for (const note of folderNotes) {
        await dbService.moveToTrash("note", note.id)
        pendingSavesRef.current.delete(note.id)
      }

      // Update state
      setFolders((prev) => prev.filter((folder) => folder.id !== id))
      setNotes((prev) => prev.filter((note) => note.folderId !== id))

      // Reload trash items if trash is open
      if (isTrashOpen) {
        loadTrashItems()
      }

      // Update active folder if needed
      if (activeFolder === id) {
        const nextFolder = folders.find((folder) => folder.id !== id)
        setActiveFolder(nextFolder?.id || null)
        setActiveNote(null)
        activeNoteRef.current = null
      }

      toast({
        title: "Folder moved to trash",
        description: `Folder "${folderToDelete.name}" and all its visions have been moved to trash.`,
      })

      return true
    } catch (error) {
      console.error("Error moving folder to trash:", error)
      toast({
        title: "Error",
        description: "Failed to move folder to trash.",
        variant: "destructive",
      })
      return false
    }
  }

  // Create a new note
  const createNote = async (folderId: string, title = "", content = "<p></p>"): Promise<string> => {
    try {
      const newNote: Note = {
        id: generateId(),
        title,
        content,
        folderId,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }

      await dbService.saveNote(newNote)

      setNotes((prev) => [...prev, newNote])
      setActiveNote(newNote.id)
      activeNoteRef.current = newNote.id

      toast({
        title: "Vision created",
        description: "New vision has been created.",
      })

      return newNote.id
    } catch (error) {
      console.error("Error creating note:", error)
      toast({
        title: "Error",
        description: "Failed to create vision.",
        variant: "destructive",
      })
      return ""
    }
  }

  // Update a note with optimized performance
  const updateNote = async (id: string, title: string, content: string): Promise<boolean> => {
    try {
      const existingNote = notes.find((note) => note.id === id)
      if (!existingNote) return false

      // Skip update if nothing has changed
      if (existingNote.title === title && existingNote.content === content) {
        return true
      }

      const updatedNote: Note = {
        ...existingNote,
        title,
        content,
        updatedAt: new Date().toISOString(),
      }

      // Update the state immediately for a responsive UI
      // Only if this is the active note to prevent cursor jumps in other notes
      if (id === activeNoteRef.current) {
        setNotes((prev) => prev.map((note) => (note.id === id ? updatedNote : note)))
      }

      // Add to pending saves instead of saving immediately
      pendingSavesRef.current.set(id, updatedNote)

      return true
    } catch (error) {
      console.error("Error updating note:", error)
      toast({
        title: "Error",
        description: "Failed to save vision.",
        variant: "destructive",
      })
      return false
    }
  }

  // Modify the deleteNote function to move to trash instead of permanent deletion
  const deleteNote = async (id: string): Promise<boolean> => {
    try {
      const noteToDelete = notes.find((note) => note.id === id)
      if (!noteToDelete) return false

      // Move to trash instead of deleting
      await dbService.moveToTrash("note", id)

      // Remove from pending saves if it exists
      pendingSavesRef.current.delete(id)

      // Update notes state to remove the deleted note
      setNotes((prev) => prev.filter((note) => note.id !== id))

      // Reload trash items if trash is open
      if (isTrashOpen) {
        loadTrashItems()
      }

      // Update active note if needed
      if (activeNote === id) {
        const nextNote = notes.find((note) => note.folderId === activeFolder && note.id !== id)
        setActiveNote(nextNote?.id || null)
        activeNoteRef.current = nextNote?.id || null
      }

      toast({
        title: "Vision moved to trash",
        description: `Vision "${noteToDelete.title || "Untitled Vision"}" has been moved to trash.`,
      })

      return true
    } catch (error) {
      console.error("Error moving note to trash:", error)
      toast({
        title: "Error",
        description: "Failed to move vision to trash.",
        variant: "destructive",
      })
      return false
    }
  }

  // Add new trash-specific functions
  const moveToTrash = async (type: "note" | "folder", id: string): Promise<boolean> => {
    if (type === "note") {
      return deleteNote(id)
    } else {
      return deleteFolder(id)
    }
  }

  const restoreFromTrash = async (type: "note" | "folder", id: string): Promise<boolean> => {
    try {
      const success = await dbService.restoreFromTrash(type, id)

      if (success) {
        // Reload data
        if (type === "note") {
          const allNotes = await dbService.getNotes()
          setNotes(allNotes)
        } else {
          const allFolders = await dbService.getFolders()
          setFolders(allFolders)
        }

        // Reload trash items
        loadTrashItems()

        toast({
          title: `${type === "note" ? "Vision" : "Folder"} restored`,
          description: `The ${type === "note" ? "vision" : "folder"} has been restored.`,
        })

        return true
      }

      return false
    } catch (error) {
      console.error(`Error restoring ${type} from trash:`, error)
      toast({
        title: "Error",
        description: `Failed to restore ${type} from trash.`,
        variant: "destructive",
      })
      return false
    }
  }

  const permanentlyDelete = async (type: "note" | "folder", id: string): Promise<boolean> => {
    try {
      const success = await dbService.permanentlyDelete(type, id)

      if (success) {
        // Reload trash items
        loadTrashItems()

        toast({
          title: `${type === "note" ? "Vision" : "Folder"} deleted`,
          description: `The ${type === "note" ? "vision" : "folder"} has been permanently deleted.`,
        })

        return true
      }

      return false
    } catch (error) {
      console.error(`Error permanently deleting ${type}:`, error)
      toast({
        title: "Error",
        description: `Failed to delete ${type}.`,
        variant: "destructive",
      })
      return false
    }
  }

  const emptyTrash = async (): Promise<boolean> => {
    try {
      const success = await dbService.emptyTrash()

      if (success) {
        // Reload trash items
        setTrashItems([])

        toast({
          title: "Trash emptied",
          description: "All items in trash have been permanently deleted.",
        })

        return true
      }

      return false
    } catch (error) {
      console.error("Error emptying trash:", error)
      toast({
        title: "Error",
        description: "Failed to empty trash.",
        variant: "destructive",
      })
      return false
    }
  }

  // Export data
  const exportData = () => {
    try {
      // Process any pending saves before exporting
      if (pendingSavesRef.current.size > 0) {
        const pendingNotes = Array.from(pendingSavesRef.current.values())
        const updatedNotes = notes.map((note) => pendingNotes.find((n) => n.id === note.id) || note)

        const dataToExport = {
          folders,
          notes: updatedNotes,
        }

        const blob = new Blob([JSON.stringify(dataToExport, null, 2)], {
          type: "application/json",
        })

        const url = URL.createObjectURL(blob)
        const a = document.createElement("a")
        a.href = url
        a.download = "zywrite-export.json"
        document.body.appendChild(a)
        a.click()
        document.body.removeChild(a)
        URL.revokeObjectURL(url)
      } else {
        const dataToExport = {
          folders,
          notes,
        }

        const blob = new Blob([JSON.stringify(dataToExport, null, 2)], {
          type: "application/json",
        })

        const url = URL.createObjectURL(blob)
        const a = document.createElement("a")
        a.href = url
        a.download = "zywrite-export.json"
        document.body.appendChild(a)
        a.click()
        document.body.removeChild(a)
        URL.revokeObjectURL(url)
      }

      toast({
        title: "Visions exported",
        description: "Your visions have been exported as JSON.",
      })
    } catch (error) {
      console.error("Error exporting data:", error)
      toast({
        title: "Error",
        description: "Failed to export visions.",
        variant: "destructive",
      })
    }
  }

  // Import data
  const importData = async (data: string): Promise<boolean> => {
    try {
      const parsedData = JSON.parse(data)

      if (!parsedData.folders || !parsedData.notes) {
        throw new Error("Invalid data format")
      }

      // Validate data structure
      const isValidFolder = (folder: any): folder is Folder => {
        return typeof folder.id === "string" && typeof folder.name === "string" && typeof folder.color === "string"
      }

      const isValidNote = (note: any): note is Note => {
        return (
          typeof note.id === "string" &&
          typeof note.title === "string" &&
          typeof note.content === "string" &&
          typeof note.folderId === "string" &&
          typeof note.createdAt === "string" &&
          typeof note.updatedAt === "string"
        )
      }

      const validFolders = parsedData.folders.filter(isValidFolder)
      const validNotes = parsedData.notes.filter(isValidNote)

      // Save to database
      await dbService.saveFolders(validFolders)
      await dbService.saveNotes(validNotes)

      // Update state
      setFolders(validFolders)
      setNotes(validNotes)

      // Set active folder and note
      if (validFolders.length > 0) {
        setActiveFolder(validFolders[0].id)

        const firstNote = validNotes.find((note) => note.folderId === validFolders[0].id)
        if (firstNote) {
          setActiveNote(firstNote.id)
          activeNoteRef.current = firstNote.id
        } else {
          setActiveNote(null)
          activeNoteRef.current = null
        }
      }

      toast({
        title: "Import successful",
        description: `Imported ${validFolders.length} folders and ${validNotes.length} visions.`,
      })

      return true
    } catch (error) {
      console.error("Error importing data:", error)
      toast({
        title: "Import failed",
        description: "The file format is invalid or corrupted.",
        variant: "destructive",
      })
      return false
    }
  }

  // Clear all data
  const clearAllData = async (): Promise<boolean> => {
    try {
      await dbService.clearAllData()

      setFolders([])
      setNotes([])
      setActiveFolder(null)
      setActiveNote(null)
      activeNoteRef.current = null

      // Clear pending saves
      pendingSavesRef.current.clear()

      toast({
        title: "Data cleared",
        description: "All visions and folders have been deleted.",
      })

      return true
    } catch (error) {
      console.error("Error clearing data:", error)
      toast({
        title: "Error",
        description: "Failed to clear data.",
        variant: "destructive",
      })
      return false
    }
  }

  const value: StorageContextType = {
    folders,
    notes,
    activeFolder,
    activeNote,
    isLoading,
    isSaving,
    storageInfo,
    setActiveFolder,
    setActiveNote,
    createFolder,
    updateFolder,
    deleteFolder,
    createNote,
    updateNote,
    deleteNote,
    exportData,
    importData,
    clearAllData,
    refreshStorageInfo,
    trashItems,
    isTrashOpen,
    setIsTrashOpen,
    moveToTrash,
    restoreFromTrash,
    permanentlyDelete,
    emptyTrash,
  }

  return <StorageContext.Provider value={value}>{children}</StorageContext.Provider>
}

export function useStorage() {
  const context = useContext(StorageContext)
  if (context === undefined) {
    throw new Error("useStorage must be used within a StorageProvider")
  }
  return context
}
