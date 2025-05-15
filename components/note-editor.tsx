"use client"

import type React from "react"

import { useState, useEffect, useRef, useCallback } from "react"
import { Trash } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import type { Note } from "@/lib/types"
import { RichTextEditor, type RichTextEditorRef } from "./rich-text-editor"
import debounce from "lodash.debounce"

interface NoteEditorProps {
  note: Note
  onUpdateNote: (id: string, title: string, content: string) => Promise<boolean>
  onDeleteNote: (id: string) => Promise<boolean>
  isMobile?: boolean
  isSaving?: boolean
}

export default function NoteEditor({
  note,
  onUpdateNote,
  onDeleteNote,
  isMobile = false,
  isSaving = false,
}: NoteEditorProps) {
  const [title, setTitle] = useState(note.title)
  const [content, setContent] = useState(note.content)
  const [lastSavedContent, setLastSavedContent] = useState(note.content)
  const [lastSavedTitle, setLastSavedTitle] = useState(note.title)
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false)
  const editorRef = useRef<RichTextEditorRef>(null)
  const editorContainerRef = useRef<HTMLDivElement>(null)
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const isTypingRef = useRef(false)
  const currentNoteIdRef = useRef(note.id)
  const isNoteChangingRef = useRef(false)

  // Update local state when the note changes
  useEffect(() => {
    // Skip if we're already updating this note to prevent cursor jumps
    if (currentNoteIdRef.current === note.id) {
      return
    }

    // Mark that we're changing notes to prevent content updates during the transition
    isNoteChangingRef.current = true

    // Update the note ID ref
    currentNoteIdRef.current = note.id

    // Update state with the new note data
    setTitle(note.title)
    setContent(note.content)
    setLastSavedTitle(note.title)
    setLastSavedContent(note.content)
    setHasUnsavedChanges(false)

    // After a short delay, allow content updates again
    setTimeout(() => {
      isNoteChangingRef.current = false
    }, 300)

    // Restore saved cursor and scroll position if available
    const savedState = localStorage.getItem(`note-state-${note.id}`)
    if (savedState) {
      try {
        const { cursorPos, scrollPos } = JSON.parse(savedState)
        if (scrollPos) {
          setTimeout(() => {
            if (editorContainerRef.current) {
              editorContainerRef.current.scrollTop = scrollPos
            }
          }, 100)
        }
        if (cursorPos && editorRef.current) {
          setTimeout(() => {
            const editor = editorRef.current?.getEditor()
            if (editor) {
              try {
                // Attempt to restore cursor position
                editor.commands.setTextSelection(cursorPos)
              } catch (e) {
                console.log("Could not restore exact cursor position")
              }
            }
          }, 100)
        }
      } catch (e) {
        console.error("Error restoring editor state:", e)
      }
    }
  }, [note])

  // Check for unsaved changes
  useEffect(() => {
    const titleChanged = title !== lastSavedTitle
    const contentChanged = content !== lastSavedContent
    setHasUnsavedChanges(titleChanged || contentChanged)
  }, [title, content, lastSavedTitle, lastSavedContent])

  // Save editor state periodically with reduced frequency
  useEffect(() => {
    const saveEditorState = () => {
      if (!note.id) return

      const editor = editorRef.current?.getEditor()
      if (editor) {
        try {
          // Get current cursor position
          const { from } = editor.state.selection

          // Get current scroll position
          const scrollPos = editorContainerRef.current?.scrollTop || 0

          // Save state to localStorage
          localStorage.setItem(
            `note-state-${note.id}`,
            JSON.stringify({
              cursorPos: from,
              scrollPos,
              timestamp: Date.now(),
            }),
          )
        } catch (e) {
          console.error("Error saving editor state:", e)
        }
      }
    }

    // Save state every 5 seconds instead of 2 seconds
    const stateInterval = setInterval(saveEditorState, 5000)

    // Also save when component unmounts
    return () => {
      clearInterval(stateInterval)
      saveEditorState()
    }
  }, [note.id])

  // Create a debounced save function to reduce save frequency
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const debouncedSave = useCallback(
    debounce(async () => {
      if (hasUnsavedChanges && !isNoteChangingRef.current) {
        // Get the latest content directly from the editor
        // This ensures we're saving what's actually in the editor
        const currentContent = editorRef.current?.getContent() || content

        await handleSave(currentContent)
      }
      isTypingRef.current = false
    }, 1000),
    [title, hasUnsavedChanges],
  )

  // Real-time auto-save with optimized performance
  useEffect(() => {
    if (!hasUnsavedChanges || isNoteChangingRef.current) return

    // Clear any existing timeout
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current)
    }

    // Mark that user is typing
    isTypingRef.current = true

    // Use the debounced save function
    debouncedSave()

    // Clean up on unmount
    return () => {
      debouncedSave.cancel()
    }
  }, [title, content, hasUnsavedChanges, debouncedSave])

  // Save before unloading if there are unsaved changes
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (hasUnsavedChanges) {
        // Save changes before unloading
        const currentContent = editorRef.current?.getContent() || content
        handleSave(currentContent)

        // Standard way to show a confirmation dialog
        e.preventDefault()
        e.returnValue = ""
        return ""
      }
    }

    window.addEventListener("beforeunload", handleBeforeUnload)
    return () => window.removeEventListener("beforeunload", handleBeforeUnload)
  }, [hasUnsavedChanges, content])

  const handleSave = async (currentContent: string = content) => {
    // Important change: Allow empty title to be saved as empty
    // The placeholder will be shown visually but won't affect the actual value
    const success = await onUpdateNote(note.id, title, currentContent)

    if (success) {
      setLastSavedTitle(title)
      setLastSavedContent(currentContent)
      setHasUnsavedChanges(false)
    }
  }

  const handleContentChange = (newContent: string) => {
    // Only update if content has actually changed to avoid cursor jumps
    if (newContent !== content) {
      setContent(newContent)
    }
  }

  const handleTitleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setTitle(e.target.value)
  }

  const handleTitleBlur = () => {
    if (title !== lastSavedTitle) {
      handleSave()
    }
  }

  const handleApplyAIChanges = (newContent: string) => {
    // Update the content state
    setContent(newContent)

    // Also update the editor content
    const editor = editorRef.current?.getEditor()
    if (editor) {
      editor.commands.setContent(newContent)
    }

    // Save the changes
    handleSave(newContent)
  }

  return (
    <>
      <div
        className={`flex items-center justify-between p-4 border-b border-gray-200 dark:border-gray-700 ${isMobile ? "hidden" : ""}`}
      >
        <div className="w-full flex justify-center">
          <Input
            value={title}
            onChange={handleTitleChange}
            onBlur={handleTitleBlur}
            className="text-lg font-medium border-none focus-visible:ring-0 focus-visible:ring-offset-0 px-0 text-center max-w-md"
            placeholder="Untitled Vision"
          />
        </div>
        <div className="flex items-center gap-2 absolute right-4">
          <Button
            size="sm"
            variant="ghost"
            className="text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/20"
            onClick={() => onDeleteNote(note.id)}
          >
            <Trash className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {isMobile && (
        <div className="p-4">
          <Input
            value={title}
            onChange={handleTitleChange}
            onBlur={handleTitleBlur}
            className="text-lg font-medium w-full text-center"
            placeholder="Untitled Vision"
          />
          <div className="flex justify-end mt-2">{/* Mobile controls moved to editor toolbar */}</div>
        </div>
      )}

      <div className="flex-1 overflow-auto p-4" ref={editorContainerRef}>
        <RichTextEditor
          ref={editorRef}
          content={content}
          onChange={handleContentChange}
          className="w-full h-full"
          placeholder=""
          onApplyAIChanges={handleApplyAIChanges}
        />
      </div>
    </>
  )
}
