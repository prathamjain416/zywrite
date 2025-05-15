"use client"

import { useState, useEffect } from "react"
import { formatDistanceToNow } from "date-fns"
import { Trash2, RotateCcw, AlertTriangle, Folder, ArrowLeft } from "lucide-react"
import { Button } from "@/components/ui/button"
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
import { useStorage } from "@/lib/storage-context"
import { useMobile } from "@/hooks/use-mobile"
import type { TrashItem } from "@/lib/types"

export function TrashView() {
  const {
    trashItems,
    restoreFromTrash,
    permanentlyDelete,
    emptyTrash,
    setActiveFolder,
    setIsTrashOpen,
    folders,
    notes,
    activeFolder,
  } = useStorage()

  const [isEmptyTrashDialogOpen, setIsEmptyTrashDialogOpen] = useState(false)
  const [itemToDelete, setItemToDelete] = useState<TrashItem | null>(null)
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null)
  const isMobile = useMobile()

  // Reset current folder when trash is opened
  useEffect(() => {
    setCurrentFolderId(null)
  }, [])

  // Get items for the current view (all trash or specific folder)
  const getCurrentItems = () => {
    if (!currentFolderId) {
      return trashItems
    }

    // Filter items that belong to the selected folder
    return trashItems.filter((item) => {
      if (item.type === "folder") {
        return item.id === currentFolderId
      } else {
        return item.originalFolderId === currentFolderId
      }
    })
  }

  const displayedItems = getCurrentItems()

  const handleRestore = async (item: TrashItem) => {
    await restoreFromTrash(item.type, item.id)
  }

  const handleDelete = async (item: TrashItem) => {
    setItemToDelete(item)
  }

  const confirmDelete = async () => {
    if (itemToDelete) {
      await permanentlyDelete(itemToDelete.type, itemToDelete.id)
      setItemToDelete(null)
    }
  }

  const handleEmptyTrash = () => {
    setIsEmptyTrashDialogOpen(true)
  }

  const confirmEmptyTrash = async () => {
    await emptyTrash()
    setIsEmptyTrashDialogOpen(false)
  }

  // Navigate to a folder within trash
  const handleViewFolderContents = (folderId: string) => {
    setCurrentFolderId(folderId)
  }

  // Navigate back to all trash items
  const handleBackToAllTrash = () => {
    setCurrentFolderId(null)
  }

  // Navigate to a folder outside of trash
  const handleNavigateToFolder = (folderId: string) => {
    // Check if the folder exists (it might have been deleted)
    const folderExists = folders.some((folder) => folder.id === folderId)

    if (folderExists) {
      // Set the active folder and close the trash view
      setActiveFolder(folderId)
      setIsTrashOpen(false)
    } else {
      // If folder doesn't exist, show a message or handle accordingly
      console.log("Folder no longer exists")
    }
  }

  // Get the current folder name if viewing a specific folder
  const getCurrentFolderName = () => {
    if (!currentFolderId) return null

    const folderItem = trashItems.find((item) => item.type === "folder" && item.id === currentFolderId)
    return folderItem?.name || "Unknown Folder"
  }

  const currentFolderName = getCurrentFolderName()

  if (trashItems.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full p-8 text-center">
        <Trash2 className="h-16 w-16 text-gray-300 dark:text-gray-600 mb-4" />
        <h3 className="text-xl font-medium mb-2">Trash is Empty</h3>
        <p className="text-gray-500 dark:text-gray-400 max-w-md">
          Items you delete will appear here for 7 days before being permanently removed.
        </p>
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full">
      {!isMobile && (
        <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
          {currentFolderId ? (
            <div className="flex items-center">
              <Button variant="ghost" size="sm" onClick={handleBackToAllTrash} className="mr-2 p-0 h-8 w-8">
                <ArrowLeft className="h-4 w-4" />
              </Button>
              <h2 className="font-medium flex items-center">
                <Folder className="mr-2 h-4 w-4" />
                {currentFolderName}
              </h2>
            </div>
          ) : (
            <h2 className="font-medium flex items-center">
              <Trash2 className="mr-2 h-4 w-4" />
              Trash
            </h2>
          )}
          <Button variant="outline" size="sm" onClick={handleEmptyTrash} className="text-red-500">
            Empty Trash
          </Button>
        </div>
      )}

      {isMobile && currentFolderId && (
        <div className="p-2 border-b border-gray-200 dark:border-gray-700">
          <Button variant="ghost" size="sm" onClick={handleBackToAllTrash} className="flex items-center">
            <ArrowLeft className="h-4 w-4 mr-1" />
            Back to Trash
          </Button>
        </div>
      )}

      <div className="flex-1 overflow-auto">
        {displayedItems.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full p-8 text-center">
            <p className="text-gray-500 dark:text-gray-400">No items found in this folder</p>
          </div>
        ) : (
          displayedItems.map((item) => (
            <div key={item.id} className="p-4 border-b border-gray-200 dark:border-gray-700">
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between">
                <div className="mb-3 sm:mb-0">
                  <div className="flex items-center">
                    <span className="text-xs bg-gray-200 dark:bg-gray-700 px-2 py-0.5 rounded mr-2">
                      {item.type === "note" ? "Vision" : "Folder"}
                    </span>
                    {item.type === "folder" && !currentFolderId ? (
                      <button
                        className="font-medium hover:underline focus:outline-none"
                        onClick={() => handleViewFolderContents(item.id)}
                      >
                        {item.name}
                      </button>
                    ) : (
                      <h3 className="font-medium">{item.name}</h3>
                    )}
                  </div>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                    Deleted {formatDistanceToNow(new Date(item.deletedAt), { addSuffix: true })}
                  </p>
                  {item.previewContent && (
                    <p className="text-sm text-gray-600 dark:text-gray-300 mt-2 line-clamp-2">{item.previewContent}</p>
                  )}
                  {/* Show original folder information if available and not already in folder view */}
                  {item.originalFolderId && !currentFolderId && item.type === "note" && (
                    <div className="mt-2 flex items-center">
                      <span className="text-xs text-gray-500 dark:text-gray-400 flex items-center">
                        <Folder className="h-3 w-3 mr-1" />
                        From:
                        <button
                          className="ml-1 text-primary hover:underline focus:outline-none"
                          onClick={() => handleNavigateToFolder(item.originalFolderId || "")}
                        >
                          {folders.find((f) => f.id === item.originalFolderId)?.name || "Unknown folder"}
                        </button>
                      </span>
                    </div>
                  )}
                </div>
                <div className="flex space-x-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleRestore(item)}
                    className="text-green-600 dark:text-green-500"
                  >
                    <RotateCcw className="h-4 w-4 mr-1" />
                    <span className="hidden sm:inline">Restore</span>
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDelete(item)}
                    className="text-red-600 dark:text-red-500"
                  >
                    <Trash2 className="h-4 w-4 mr-1" />
                    <span className="hidden sm:inline">Delete</span>
                  </Button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {isMobile && !currentFolderId && (
        <div className="p-4 border-t border-gray-200 dark:border-gray-700">
          <Button variant="outline" size="sm" onClick={handleEmptyTrash} className="w-full text-red-500">
            Empty Trash
          </Button>
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={itemToDelete !== null} onOpenChange={(open) => !open && setItemToDelete(null)}>
        <AlertDialogContent className={isMobile ? "w-[95%] max-w-md" : ""}>
          <AlertDialogHeader>
            <AlertDialogTitle>Permanently Delete</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to permanently delete this {itemToDelete?.type === "note" ? "vision" : "folder"}?
              This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className={isMobile ? "flex-col space-y-2" : ""}>
            <AlertDialogCancel className={isMobile ? "w-full mt-0" : ""}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              className={`bg-red-600 hover:bg-red-700 ${isMobile ? "w-full" : ""}`}
            >
              Delete Permanently
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Empty Trash Confirmation Dialog */}
      <AlertDialog open={isEmptyTrashDialogOpen} onOpenChange={setIsEmptyTrashDialogOpen}>
        <AlertDialogContent className={isMobile ? "w-[95%] max-w-md" : ""}>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center">
              <AlertTriangle className="h-5 w-5 text-red-500 mr-2" />
              Empty Trash
            </AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to permanently delete all items in the trash? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className={isMobile ? "flex-col space-y-2" : ""}>
            <AlertDialogCancel className={isMobile ? "w-full mt-0" : ""}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmEmptyTrash}
              className={`bg-red-600 hover:bg-red-700 ${isMobile ? "w-full" : ""}`}
            >
              Empty Trash
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
