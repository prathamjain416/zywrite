"use client"

import { useState } from "react"
import { FolderPlus, MoreVertical, Edit, Trash } from "lucide-react"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogTrigger,
  DialogDescription,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import type { Folder as FolderType } from "@/lib/types"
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
import { useMobile } from "@/hooks/use-mobile"

interface FolderListProps {
  folders: FolderType[]
  activeFolder: string | null
  onSelectFolder: (id: string) => void
  onCreateFolder: (name: string, color: string) => void
  onUpdateFolder: (id: string, name: string, color: string) => void
  onDeleteFolder: (id: string) => void
}

export default function FolderList({
  folders,
  activeFolder,
  onSelectFolder,
  onCreateFolder,
  onUpdateFolder,
  onDeleteFolder,
}: FolderListProps) {
  const [newFolderName, setNewFolderName] = useState("")
  const [newFolderColor, setNewFolderColor] = useState("#4f46e5")
  const [editingFolder, setEditingFolder] = useState<FolderType | null>(null)
  const [folderToDelete, setFolderToDelete] = useState<string | null>(null)
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false)
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false)
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)
  const isMobile = useMobile()

  const handleCreateFolder = () => {
    if (newFolderName.trim()) {
      onCreateFolder(newFolderName, newFolderColor)
      setNewFolderName("")
      setNewFolderColor("#4f46e5")
      setIsCreateDialogOpen(false)
    }
  }

  const handleUpdateFolder = () => {
    if (editingFolder && editingFolder.name.trim()) {
      onUpdateFolder(editingFolder.id, editingFolder.name, editingFolder.color)
      setEditingFolder(null)
      setIsEditDialogOpen(false)
    }
  }

  const handleDeleteFolder = () => {
    if (folderToDelete) {
      onDeleteFolder(folderToDelete)
      setFolderToDelete(null)
      setIsDeleteDialogOpen(false)
    }
  }

  const colorOptions = [
    "#4f46e5", // indigo
    "#ef4444", // red
    "#f59e0b", // amber
    "#10b981", // emerald
    "#06b6d4", // cyan
    "#8b5cf6", // violet
    "#ec4899", // pink
    "#6b7280", // gray
  ]

  // Create unique IDs for accessibility
  const createDialogDescriptionId = "create-folder-description"
  const editDialogDescriptionId = "edit-folder-description"
  const deleteDialogDescriptionId = "delete-folder-description"

  return (
    <div className="flex-1 overflow-auto p-2">
      <div className="flex items-center justify-between px-2 mb-2">
        <h2 className="text-sm font-medium">Folders</h2>
        <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
          <DialogTrigger asChild>
            <Button variant="ghost" size="sm" className="h-7 w-7 p-0">
              <FolderPlus className="h-4 w-4" />
              <span className="sr-only">Add folder</span>
            </Button>
          </DialogTrigger>
          <DialogContent className={isMobile ? "w-[95%] max-w-md" : ""} aria-describedby={createDialogDescriptionId}>
            <DialogHeader>
              <DialogTitle>Create new folder</DialogTitle>
              <DialogDescription id={createDialogDescriptionId}>
                Create a new folder to organize your visions.
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <div className="grid gap-2">
                <Label htmlFor="name">Folder name</Label>
                <Input
                  id="name"
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  placeholder="My Folder"
                />
              </div>
              <div className="grid gap-2">
                <Label>Folder color</Label>
                <div className="flex flex-wrap gap-2">
                  {colorOptions.map((color) => (
                    <button
                      key={color}
                      type="button"
                      className={`w-8 h-8 rounded-full ${
                        newFolderColor === color ? "ring-2 ring-offset-2 ring-gray-400" : ""
                      }`}
                      style={{ backgroundColor: color }}
                      onClick={() => setNewFolderColor(color)}
                      aria-label={`Select color ${color}`}
                    />
                  ))}
                </div>
              </div>
            </div>
            <DialogFooter className={isMobile ? "flex-col space-y-2" : ""}>
              <Button onClick={handleCreateFolder} className={isMobile ? "w-full" : ""}>
                Create
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <div className="space-y-1">
        {folders.map((folder) => (
          <div
            key={folder.id}
            className={`flex items-center justify-between px-2 py-2 rounded-md ${
              activeFolder === folder.id ? "bg-gray-100 dark:bg-gray-700" : "hover:bg-gray-50 dark:hover:bg-gray-800"
            }`}
          >
            <button
              className="flex items-center flex-1 text-sm"
              onClick={() => onSelectFolder(folder.id)}
              style={{ minHeight: isMobile ? "44px" : "auto" }} // Better touch target on mobile
            >
              <div className="w-3 h-3 rounded-full mr-2" style={{ backgroundColor: folder.color }} />
              <span className="truncate">{folder.name}</span>
            </button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                  <MoreVertical className="h-4 w-4" />
                  <span className="sr-only">More options</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem
                  onClick={() => {
                    setEditingFolder(folder)
                    setIsEditDialogOpen(true)
                  }}
                  className={isMobile ? "h-10" : ""}
                >
                  <Edit className="mr-2 h-4 w-4" />
                  Edit
                </DropdownMenuItem>
                <DropdownMenuItem
                  className={`text-red-600 dark:text-red-400 ${isMobile ? "h-10" : ""}`}
                  onClick={() => {
                    setFolderToDelete(folder.id)
                    setIsDeleteDialogOpen(true)
                  }}
                >
                  <Trash className="mr-2 h-4 w-4" />
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        ))}
      </div>

      {/* Edit Folder Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className={isMobile ? "w-[95%] max-w-md" : ""} aria-describedby={editDialogDescriptionId}>
          <DialogHeader>
            <DialogTitle>Edit folder</DialogTitle>
            <DialogDescription id={editDialogDescriptionId}>Change the name or color of your folder.</DialogDescription>
          </DialogHeader>
          {editingFolder && (
            <div className="grid gap-4 py-4">
              <div className="grid gap-2">
                <Label htmlFor="edit-name">Folder name</Label>
                <Input
                  id="edit-name"
                  value={editingFolder.name}
                  onChange={(e) =>
                    setEditingFolder({
                      ...editingFolder,
                      name: e.target.value,
                    })
                  }
                />
              </div>
              <div className="grid gap-2">
                <Label>Folder color</Label>
                <div className="flex flex-wrap gap-2">
                  {colorOptions.map((color) => (
                    <button
                      key={color}
                      type="button"
                      className={`w-8 h-8 rounded-full ${
                        editingFolder.color === color ? "ring-2 ring-offset-2 ring-gray-400" : ""
                      }`}
                      style={{ backgroundColor: color }}
                      onClick={() =>
                        setEditingFolder({
                          ...editingFolder,
                          color,
                        })
                      }
                      aria-label={`Select color ${color}`}
                    />
                  ))}
                </div>
              </div>
            </div>
          )}
          <DialogFooter className={isMobile ? "flex-col space-y-2" : ""}>
            <Button onClick={handleUpdateFolder} className={isMobile ? "w-full" : ""}>
              Save changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Folder Confirmation */}
      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <AlertDialogContent className={isMobile ? "w-[95%] max-w-md" : ""} aria-describedby={deleteDialogDescriptionId}>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you sure?</AlertDialogTitle>
            <AlertDialogDescription id={deleteDialogDescriptionId}>
              This will delete the folder and all visions inside it. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className={isMobile ? "flex-col space-y-2" : ""}>
            <AlertDialogCancel className={isMobile ? "w-full mt-0" : ""}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteFolder}
              className={`bg-red-600 hover:bg-red-700 ${isMobile ? "w-full" : ""}`}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
