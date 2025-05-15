"use client"

import { formatDistanceToNow } from "date-fns"
import type { Note } from "@/lib/types"
import { useMobile } from "@/hooks/use-mobile"

interface NotesListProps {
  notes: Note[]
  activeNote: string | null
  onSelectNote: (id: string) => void
}

export default function NotesList({ notes, activeNote, onSelectNote }: NotesListProps) {
  const isMobile = useMobile()

  // Function to strip HTML tags for preview
  const stripHtml = (html: string) => {
    const doc = new DOMParser().parseFromString(html, "text/html")
    return doc.body.textContent || ""
  }

  if (notes.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center p-4 text-gray-500 dark:text-gray-400 text-sm">
        No visions found
      </div>
    )
  }

  return (
    <div className="flex-1 overflow-auto">
      {notes.map((note) => (
        <button
          key={note.id}
          className={`w-full text-left p-4 border-b border-gray-200 dark:border-gray-700 ${
            activeNote === note.id ? "bg-gray-100 dark:bg-gray-800" : "hover:bg-gray-50 dark:hover:bg-gray-800/50"
          }`}
          onClick={() => onSelectNote(note.id)}
          style={{ minHeight: isMobile ? "72px" : "auto" }} // Better touch target on mobile
        >
          <h3 className="font-medium truncate">{note.title || "Untitled Vision"}</h3>
          <p className="text-sm text-gray-500 dark:text-gray-400 truncate mt-1">
            {stripHtml(note.content) || "No content"}
          </p>
          <p className="text-xs text-gray-400 dark:text-gray-500 mt-2">
            {formatDistanceToNow(new Date(note.updatedAt), {
              addSuffix: true,
            })}
          </p>
        </button>
      ))}
    </div>
  )
}
