export interface Folder {
  id: string
  name: string
  color: string
  isDeleted?: boolean
  deletedAt?: string
  originalFolderId?: string // For tracking where a note was before deletion
}

export interface Note {
  id: string
  title: string
  content: string
  folderId: string
  createdAt: string
  updatedAt: string
  isDeleted?: boolean
  deletedAt?: string
  originalFolderId?: string // For tracking where a note was before deletion
}

export interface TrashItem {
  id: string
  type: "note" | "folder"
  name: string
  deletedAt: string
  previewContent?: string
  originalFolderId?: string
}
