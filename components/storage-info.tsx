"use client"

import { useState, useEffect } from "react"
import { Database } from "lucide-react"
import { Progress } from "@/components/ui/progress"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { useStorage } from "@/lib/storage-context"

export function StorageInfo() {
  const { storageInfo, refreshStorageInfo, clearAllData } = useStorage()
  const [isOpen, setIsOpen] = useState(false)
  const [isClearing, setIsClearing] = useState(false)

  // Create a unique ID for accessibility
  const storageDialogDescriptionId = "storage-info-description"

  useEffect(() => {
    refreshStorageInfo()
  }, [refreshStorageInfo])

  const handleClearData = async () => {
    setIsClearing(true)
    await clearAllData()
    await refreshStorageInfo()
    setIsClearing(false)
    setIsOpen(false)
  }

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" className="flex items-center gap-1 text-xs">
          <Database className="h-3.5 w-3.5" />
          <span>{storageInfo.usage} MB</span>
        </Button>
      </DialogTrigger>
      <DialogContent aria-describedby={storageDialogDescriptionId}>
        <DialogHeader>
          <DialogTitle>Storage Information</DialogTitle>
          <DialogDescription id={storageDialogDescriptionId}>
            Your notes are stored in your browser's IndexedDB database.
          </DialogDescription>
        </DialogHeader>
        <div className="py-4 space-y-4">
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span>Used storage</span>
              <span>
                {storageInfo.usage} MB of {storageInfo.quota} MB
              </span>
            </div>
            <Progress value={storageInfo.percentage} className="h-2" />
          </div>
          <div className="text-sm space-y-2">
            <p>
              <strong>IndexedDB Storage:</strong> Your notes are stored locally in your browser's IndexedDB database,
              which provides significantly more storage space than localStorage.
            </p>
            <p>
              <strong>Automatic Saving:</strong> All changes are automatically saved as you type.
            </p>
            <p>
              <strong>Data Privacy:</strong> Your data never leaves your device unless you explicitly export it.
            </p>
          </div>
        </div>
        <DialogFooter className="flex flex-col sm:flex-row gap-2">
          <Button
            variant="outline"
            onClick={() => {
              refreshStorageInfo()
            }}
          >
            Refresh
          </Button>
          <Button variant="destructive" onClick={handleClearData} disabled={isClearing}>
            {isClearing ? "Clearing..." : "Clear All Data"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
