"use client"

import type React from "react"

import { useState } from "react"
import { Download, Upload } from "lucide-react"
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
import { useToast } from "@/hooks/use-toast"

export function ImportExport() {
  const { exportData, importData } = useStorage()
  const [isImportDialogOpen, setIsImportDialogOpen] = useState(false)
  const [isImporting, setIsImporting] = useState(false)
  const { toast } = useToast()

  // Create a unique ID for accessibility
  const importDialogDescriptionId = "import-dialog-description"

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    try {
      setIsImporting(true)
      const text = await file.text()
      const success = await importData(text)

      if (success) {
        setIsImportDialogOpen(false)
      }
    } catch (error) {
      console.error("Error importing file:", error)
      toast({
        title: "Import failed",
        description: "The file could not be read or is in an invalid format.",
        variant: "destructive",
      })
    } finally {
      setIsImporting(false)
    }
  }

  return (
    <div className="space-y-2">
      <Button variant="outline" className="w-full justify-start" onClick={exportData}>
        <Download className="mr-2 h-4 w-4" />
        Export Notes
      </Button>

      <Dialog open={isImportDialogOpen} onOpenChange={setIsImportDialogOpen}>
        <DialogTrigger asChild>
          <Button variant="outline" className="w-full justify-start">
            <Upload className="mr-2 h-4 w-4" />
            Import Notes
          </Button>
        </DialogTrigger>
        <DialogContent aria-describedby={importDialogDescriptionId}>
          <DialogHeader>
            <DialogTitle>Import Notes</DialogTitle>
            <DialogDescription id={importDialogDescriptionId}>
              Import notes from a previously exported JSON file. This will merge with your existing notes.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <input type="file" accept=".json" onChange={handleImport} disabled={isImporting} className="w-full" />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsImportDialogOpen(false)} disabled={isImporting}>
              Cancel
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
