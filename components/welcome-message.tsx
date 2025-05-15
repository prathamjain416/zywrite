"use client"

import { useState, useEffect } from "react"
import { X, Sparkles } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { ThemeToggle } from "./theme-toggle"

export function WelcomeMessage() {
  const [isVisible, setIsVisible] = useState(false)

  // Create a unique ID for accessibility
  const welcomeDialogDescriptionId = "welcome-dialog-description"

  useEffect(() => {
    // Check if the welcome message has been shown before
    const hasSeenWelcome = localStorage.getItem("zywrite-seen-welcome")

    if (!hasSeenWelcome) {
      setIsVisible(true)
    }
  }, [])

  const handleDismiss = () => {
    localStorage.setItem("zywrite-seen-welcome", "true")
    setIsVisible(false)
  }

  if (!isVisible) {
    return null
  }

  return (
    <div
      className="fixed inset-0 flex items-center justify-center bg-black/50 z-50 p-4"
      role="dialog"
      aria-modal="true"
      aria-describedby={welcomeDialogDescriptionId}
    >
      <Card className="w-full max-w-md">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center">
              Welcome to Zywrite
              <Sparkles className="ml-2 h-4 w-4" />
            </CardTitle>
            <div className="flex items-center">
              <ThemeToggle />
              <Button variant="ghost" size="icon" onClick={handleDismiss} className="ml-2">
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>
          <CardDescription id={welcomeDialogDescriptionId}>
            Your tool for crafting future visions and impactful stories
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p className="mb-4">Zywrite helps you organize and develop your ideas:</p>
          <ul className="list-disc pl-5 space-y-2">
            <li>Create folders to organize your visions</li>
            <li>Write and edit your ideas with automatic saving</li>
            <li>Access your visions from any device</li>
            <li>Work offline when inspiration strikes</li>
          </ul>
          <p className="mt-4 text-sm text-muted-foreground">
            Start by creating a new folder or vision to begin your creative journey.
          </p>
        </CardContent>
        <CardFooter>
          <Button onClick={handleDismiss} className="w-full">
            Get Started
          </Button>
        </CardFooter>
      </Card>
    </div>
  )
}
