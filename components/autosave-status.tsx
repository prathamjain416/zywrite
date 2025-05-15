"use client"

import { useState, useEffect, forwardRef, useImperativeHandle } from "react"
import { Check, CloudOff } from "lucide-react"
import { formatDistanceToNow } from "date-fns"
import dbService from "@/lib/db-service"

type SaveStatus = "saved" | "saving" | "error" | "offline"

export interface AutosaveStatusRef {
  setSaving: (isSaving: boolean) => void
}

export const AutosaveStatus = forwardRef<AutosaveStatusRef, {}>((props, ref) => {
  const [status, setStatus] = useState<SaveStatus>("saved")
  const [lastSaved, setLastSaved] = useState<Date | null>(null)
  const [saveCount, setSaveCount] = useState(0)
  const [showStatus, setShowStatus] = useState(false)

  // Expose the setSaving method to parent components
  useImperativeHandle(ref, () => ({
    setSaving: (isSaving: boolean) => {
      if (isSaving) {
        // Don't show "saving..." status
        // setStatus("saving")
      } else {
        updateStatus()
        // Increment save count when a save completes
        setSaveCount((prev) => prev + 1)
      }
    },
  }))

  useEffect(() => {
    // Initial status
    updateStatus()

    // Check status every 15 seconds (reduced from 30s for more real-time feedback)
    const interval = setInterval(updateStatus, 15000)

    // Listen for online/offline events
    window.addEventListener("online", handleOnline)
    window.addEventListener("offline", handleOffline)

    return () => {
      clearInterval(interval)
      window.removeEventListener("online", handleOnline)
      window.removeEventListener("offline", handleOffline)
    }
  }, [])

  // Update last saved time whenever saveCount changes
  useEffect(() => {
    if (saveCount > 0) {
      updateLastSavedTime()
    }
  }, [saveCount])

  const updateStatus = async () => {
    if (!navigator.onLine) {
      setStatus("offline")
      setShowStatus(true)
      return
    }

    try {
      const isAvailable = await dbService.isAvailable()
      if (!isAvailable) {
        setStatus("error")
        setShowStatus(true)
        return
      }

      updateLastSavedTime()
      setStatus("saved")
      // Only show saved status briefly
      setShowStatus(true)
      const timer = setTimeout(() => {
        setShowStatus(false)
      }, 2000)
      return () => clearTimeout(timer)
    } catch (error) {
      console.error("Error updating status:", error)
      setStatus("error")
      setShowStatus(true)
    }
  }

  const updateLastSavedTime = async () => {
    try {
      const lastSavedTime = await dbService.getSetting<string>("lastSaved")
      if (lastSavedTime) {
        setLastSaved(new Date(lastSavedTime))
      }
    } catch (error) {
      console.error("Error getting last saved time:", error)
    }
  }

  const handleOnline = () => {
    updateStatus()
  }

  const handleOffline = () => {
    setStatus("offline")
    setShowStatus(true)
  }

  const getStatusDisplay = () => {
    switch (status) {
      case "saved":
        return (
          <div className="flex items-center text-green-600 dark:text-green-500">
            <Check className="w-3.5 h-3.5 mr-1" />
            <span>
              {lastSaved ? `Saved ${formatDistanceToNow(lastSaved, { addSuffix: true })}` : "All changes saved"}
            </span>
          </div>
        )
      case "saving":
        // Don't show saving status
        return null
      case "error":
        return (
          <div className="flex items-center text-red-600 dark:text-red-500">
            <CloudOff className="w-3.5 h-3.5 mr-1" />
            <span>Storage unavailable</span>
          </div>
        )
      case "offline":
        return (
          <div className="flex items-center text-amber-600 dark:text-amber-500">
            <CloudOff className="w-3.5 h-3.5 mr-1" />
            <span>Offline mode</span>
          </div>
        )
    }
  }

  // Only show status in certain conditions
  if (!showStatus && status !== "error" && status !== "offline") {
    return null
  }

  return <div className="text-xs px-2 py-1">{getStatusDisplay()}</div>
})

AutosaveStatus.displayName = "AutosaveStatus"
