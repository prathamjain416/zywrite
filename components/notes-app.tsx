"use client"

import { useEffect, useState, useRef } from "react"
import { Search, Plus, Menu, ArrowLeft, Trash, Sparkles, Trash2 } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet"
import FolderList from "./folder-list"
import NotesList from "./notes-list"
import NoteEditor from "./note-editor"
import { AutosaveStatus, type AutosaveStatusRef } from "./autosave-status"
import { useStorage } from "@/lib/storage-context"
import { useMobile } from "@/hooks/use-mobile"
import { ThemeToggle } from "./theme-toggle"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { TrashView } from "./trash-view"

export default function NotesApp() {
  const {
    folders,
    notes,
    activeFolder,
    activeNote,
    isLoading,
    isSaving,
    setActiveFolder,
    setActiveNote,
    createFolder,
    updateFolder,
    deleteFolder,
    createNote,
    updateNote,
    deleteNote,
    isTrashOpen,
    setIsTrashOpen,
    trashItems,
  } = useStorage()

  const [searchQuery, setSearchQuery] = useState("")
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [notesListVisible, setNotesListVisible] = useState(true)
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)
  const autosaveStatusRef = useRef<AutosaveStatusRef>(null)
  const isMobile = useMobile()

  // Helper function to strip HTML for search
  const stripHtml = (html: string) => {
    const doc = new DOMParser().parseFromString(html, "text/html")
    return doc.body.textContent || ""
  }

  // Save app state when it changes
  useEffect(() => {
    const saveAppState = () => {
      localStorage.setItem(
        "zywrite-app-state",
        JSON.stringify({
          searchQuery,
          notesListVisible,
          timestamp: Date.now(),
        }),
      )
    }

    // Save state on changes
    saveAppState()

    // Also save periodically
    const stateInterval = setInterval(saveAppState, 5000)

    return () => clearInterval(stateInterval)
  }, [searchQuery, notesListVisible])

  // Restore app state on load
  useEffect(() => {
    const savedState = localStorage.getItem("zywrite-app-state")
    if (savedState) {
      try {
        const { searchQuery: savedQuery, notesListVisible: savedListVisible } = JSON.parse(savedState)

        if (savedQuery) {
          setSearchQuery(savedQuery)
        }

        // Only restore notesListVisible if we're not on mobile or if we're on mobile and not viewing a note
        if (!isMobile || (isMobile && !activeNote)) {
          setNotesListVisible(savedListVisible)
        }
      } catch (e) {
        console.error("Error restoring app state:", e)
      }
    }
  }, [])

  // Handle mobile view transitions
  useEffect(() => {
    if (isMobile) {
      if (activeNote) {
        setNotesListVisible(false)
      } else {
        setNotesListVisible(true)
      }
    } else {
      setNotesListVisible(true)
    }
  }, [activeNote, isMobile])

  // Filter notes based on search query and active folder
  const filteredNotes = notes.filter((note) => {
    const matchesSearch =
      searchQuery === "" ||
      (note.title || "Untitled Vision").toLowerCase().includes(searchQuery.toLowerCase()) ||
      stripHtml(note.content).toLowerCase().includes(searchQuery.toLowerCase())

    const matchesFolder = !activeFolder || note.folderId === activeFolder

    return matchesSearch && matchesFolder
  })

  // Sort notes by updated date (newest first)
  const sortedNotes = [...filteredNotes].sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
  )

  // Get the active note object
  const currentNote = notes.find((note) => note.id === activeNote)

  // Handle back button in mobile view
  const handleBackToNotes = () => {
    setActiveNote(null)
    setNotesListVisible(true)
  }

  // Handle folder selection
  const handleSelectFolder = (id: string) => {
    setActiveFolder(id)
    setActiveNote(null)
    setIsTrashOpen(false) // Close trash when selecting a folder
    if (isMobile) {
      setSidebarOpen(false)
      setNotesListVisible(true)
    }
  }

  // Handle note selection
  const handleSelectNote = (id: string) => {
    setActiveNote(id)
    if (isMobile) {
      setNotesListVisible(false)
    }
  }

  // Handle create note
  const handleCreateNote = () => {
    if (activeFolder) {
      createNote(activeFolder)
    }
  }

  // Handle trash navigation
  const handleTrashClick = () => {
    setIsTrashOpen(true)
    setActiveFolder(null)
    setActiveNote(null)
    if (isMobile) {
      setSidebarOpen(false)
      setNotesListVisible(true)
    }
  }

  // Get the current view title
  const getCurrentViewTitle = () => {
    if (isTrashOpen) {
      return "Trash"
    } else if (activeFolder) {
      return folders.find((f) => f.id === activeFolder)?.name || "Visions"
    } else {
      return "All Visions"
    }
  }

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
          <p className="mt-4 text-gray-500 dark:text-gray-400">Loading your visions...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex h-screen overflow-hidden bg-white dark:bg-gray-900">
      {/* Mobile Header */}
      {isMobile && (
        <div className="fixed top-0 left-0 right-0 z-10 flex items-center justify-between p-4 bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700">
          {activeNote && !notesListVisible ? (
            <Button variant="ghost" size="icon" onClick={handleBackToNotes} className="absolute left-2">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          ) : (
            <Sheet open={sidebarOpen} onOpenChange={setSidebarOpen}>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" className="absolute left-2">
                  <Menu className="h-5 w-5" />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="p-0 w-[280px] sm:w-[350px] dark:bg-gray-800 dark:text-gray-100">
                <div className="flex flex-col h-full">
                  <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
                    <h1 className="text-xl font-bold flex items-center">
                      Zywrite
                      <Sparkles className="ml-2 h-4 w-4" />
                    </h1>
                  </div>
                  <div className="p-4">
                    <div className="relative">
                      <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-gray-500 dark:text-gray-400" />
                      <Input
                        type="text"
                        placeholder="Search visions..."
                        className="pl-8 dark:bg-gray-700 dark:text-gray-100 dark:placeholder:text-gray-400"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                      />
                    </div>
                  </div>
                  <FolderList
                    folders={folders}
                    activeFolder={activeFolder}
                    onSelectFolder={handleSelectFolder}
                    onCreateFolder={createFolder}
                    onUpdateFolder={updateFolder}
                    onDeleteFolder={deleteFolder}
                  />
                  <div className="mt-2 px-2">
                    <button
                      className={`flex items-center justify-between w-full px-2 py-2 rounded-md ${
                        isTrashOpen ? "bg-gray-100 dark:bg-gray-700" : "hover:bg-gray-50 dark:hover:bg-gray-800"
                      }`}
                      onClick={handleTrashClick}
                    >
                      <div className="flex items-center">
                        <Trash2 className="h-4 w-4 mr-2" />
                        <span className="text-sm">Trash</span>
                      </div>
                      {trashItems.length > 0 && (
                        <span className="text-xs bg-gray-200 dark:bg-gray-600 px-1.5 py-0.5 rounded-full">
                          {trashItems.length}
                        </span>
                      )}
                    </button>
                  </div>
                  <div className="mt-auto p-4 border-t border-gray-200 dark:border-gray-700">
                    <p className="text-center text-sm mt-2 text-gray-500 dark:text-gray-400 mb-2">
                      Developed by Pratham Jain
                    </p>
                    <div className="mt-2">
                      <AutosaveStatus ref={autosaveStatusRef} />
                    </div>
                  </div>
                </div>
              </SheetContent>
            </Sheet>
          )}

          <h1 className="text-lg font-bold mx-auto flex items-center">
            {activeNote && !notesListVisible ? (
              currentNote?.title || "Untitled Vision"
            ) : isTrashOpen ? (
              <div className="flex items-center">
                <Trash2 className="mr-2 h-4 w-4" />
                Trash
              </div>
            ) : (
              <>
                {getCurrentViewTitle()}
                {!isTrashOpen && <Sparkles className="ml-2 h-4 w-4" />}
              </>
            )}
          </h1>

          {activeNote && !notesListVisible ? (
            <Button
              size="sm"
              variant="ghost"
              className="absolute right-2 text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/20"
              onClick={() => setIsDeleteDialogOpen(true)}
            >
              <Trash className="h-5 w-5" />
            </Button>
          ) : (
            <div className="absolute right-2 flex items-center">
              <ThemeToggle /> {/* Keep ThemeToggle in the header for mobile */}
              {!isTrashOpen && activeFolder && (
                <Button size="sm" variant="ghost" onClick={handleCreateNote} className="ml-1">
                  <Plus className="h-5 w-5" />
                </Button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Desktop Sidebar with folders */}
      {!isMobile && (
        <div className="w-64 bg-white dark:bg-gray-800 border-r border-gray-200 dark:border-gray-700 flex flex-col">
          <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
            <h1 className="text-xl font-bold flex items-center">
              Zywrite
              <Sparkles className="ml-2 h-4 w-4" />
            </h1>
            <ThemeToggle />
          </div>

          <div className="p-4">
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-gray-500 dark:text-gray-400" />
              <Input
                type="text"
                placeholder="Search visions..."
                className="pl-8 dark:bg-gray-700 dark:text-gray-100 dark:placeholder:text-gray-400"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </div>

          <FolderList
            folders={folders}
            activeFolder={activeFolder}
            onSelectFolder={handleSelectFolder}
            onCreateFolder={createFolder}
            onUpdateFolder={updateFolder}
            onDeleteFolder={deleteFolder}
          />
          <div className="mt-2 px-2">
            <button
              className={`flex items-center justify-between w-full px-2 py-2 rounded-md ${
                isTrashOpen ? "bg-gray-100 dark:bg-gray-700" : "hover:bg-gray-50 dark:hover:bg-gray-800"
              }`}
              onClick={handleTrashClick}
            >
              <div className="flex items-center">
                <Trash2 className="h-4 w-4 mr-2" />
                <span className="text-sm">Trash</span>
              </div>
              {trashItems.length > 0 && (
                <span className="text-xs bg-gray-200 dark:bg-gray-600 px-1.5 py-0.5 rounded-full">
                  {trashItems.length}
                </span>
              )}
            </button>
          </div>

          <div className="mt-auto p-4 border-t border-gray-200 dark:border-gray-700">
            <p className="text-center text-sm mt-2 text-gray-500 dark:text-gray-400 mb-2">Developed by Pratham Jain</p>
            <div className="mt-2">
              <AutosaveStatus ref={autosaveStatusRef} />
            </div>
          </div>
        </div>
      )}

      {/* Main content area */}
      <div className={`flex flex-1 flex-col ${isMobile ? "pt-16" : ""}`}>
        <div className="flex flex-1 overflow-hidden">
          {/* Notes list or Trash view */}
          {(notesListVisible || !isMobile) && (
            <div
              className={`${
                isMobile ? "w-full" : "w-72"
              } bg-gray-50 dark:bg-gray-900 border-r border-gray-200 dark:border-gray-700 flex flex-col`}
            >
              {!isMobile && (
                <div className="p-4 flex items-center justify-between border-b border-gray-200 dark:border-gray-700">
                  <h2 className="font-medium flex items-center">
                    {isTrashOpen ? (
                      <>
                        <Trash2 className="mr-2 h-4 w-4" />
                        Trash
                      </>
                    ) : (
                      getCurrentViewTitle()
                    )}
                  </h2>
                  {!isTrashOpen && activeFolder && (
                    <Button size="sm" variant="ghost" onClick={handleCreateNote}>
                      <Plus className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              )}

              {isTrashOpen ? (
                <TrashView />
              ) : (
                <NotesList notes={sortedNotes} activeNote={activeNote} onSelectNote={handleSelectNote} />
              )}
            </div>
          )}

          {/* Note editor */}
          {(!isMobile || (isMobile && !notesListVisible)) && !isTrashOpen && (
            <div className="flex-1 flex flex-col">
              {currentNote ? (
                <NoteEditor
                  note={currentNote}
                  onUpdateNote={updateNote}
                  onDeleteNote={deleteNote}
                  isMobile={isMobile}
                  isSaving={isSaving}
                />
              ) : (
                <div className="flex-1 flex items-center justify-center text-gray-500 dark:text-gray-400">
                  {activeFolder ? (
                    <div className="text-center p-4">
                      <p>No vision selected</p>
                      <Button variant="outline" className="mt-2" onClick={handleCreateNote}>
                        <Plus className="mr-2 h-4 w-4" />
                        Create a new vision
                      </Button>
                    </div>
                  ) : (
                    <p>Select a folder to view visions</p>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Delete Note Confirmation Dialog */}
      {currentNote && (
        <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
          <AlertDialogContent
            className={isMobile ? "w-[95%] max-w-md" : ""}
            aria-describedby="delete-dialog-description"
          >
            <AlertDialogHeader>
              <AlertDialogTitle>Are you sure?</AlertDialogTitle>
              <AlertDialogDescription id="delete-dialog-description">
                This will move the vision to trash. You can restore it from there if needed.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter className={isMobile ? "flex-col space-y-2" : ""}>
              <AlertDialogCancel className={isMobile ? "w-full mt-0" : ""}>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => {
                  deleteNote(currentNote.id)
                  setIsDeleteDialogOpen(false)
                }}
                className={isMobile ? "w-full" : ""}
              >
                Move to Trash
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </div>
  )
}
