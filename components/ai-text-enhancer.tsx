"use client"

import { useState, useRef } from "react"
import { Wand2, Check, X, Loader2, AlertCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { enhanceText } from "@/lib/ai-service"
import type { Editor as EditorType } from "@tiptap/react"
import { useMobile } from "@/hooks/use-mobile"

interface AITextEnhancerProps {
  getEditor: () => EditorType | null
  getContent: () => string
  onApplyChanges: (newContent: string) => void
}

type EnhancementType = "grammar" | "clarity" | "conciseness" | "tone"
type EnhancementStatus = "idle" | "loading" | "success" | "error"

interface Enhancement {
  type: EnhancementType
  original: string
  suggestion: string
  explanation: string
}

export function AITextEnhancer({ getEditor, getContent, onApplyChanges }: AITextEnhancerProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [status, setStatus] = useState<EnhancementStatus>("idle")
  const [enhancements, setEnhancements] = useState<Enhancement[]>([])
  const [activeTab, setActiveTab] = useState<EnhancementType>("grammar")
  const [error, setError] = useState<string | null>(null)
  const isMobile = useMobile()
  const originalContentRef = useRef<string>("")

  // Filter enhancements by type
  const filteredEnhancements = enhancements.filter((e) => e.type === activeTab)

  const handleEnhance = async () => {
    const editor = getEditor()
    if (!editor) return

    try {
      setStatus("loading")
      setError(null)

      // Get the current content
      const content = getContent()
      originalContentRef.current = content

      // Call the AI service to enhance the text
      const result = await enhanceText(content)

      if (result.enhancements && result.enhancements.length > 0) {
        setEnhancements(result.enhancements)
        setStatus("success")
      } else {
        setError("No suggestions found. Your text looks great!")
        setStatus("idle")
      }
    } catch (err) {
      console.error("Error enhancing text:", err)
      setError("Failed to enhance text. Please try again later.")
      setStatus("error")
    }
  }

  const handleOpen = () => {
    setIsOpen(true)
    setStatus("idle")
    setEnhancements([])
    setError(null)
  }

  const handleClose = () => {
    setIsOpen(false)
  }

  const handleApplySuggestion = (enhancement: Enhancement) => {
    const editor = getEditor()
    if (!editor) return

    // Find and replace the original text with the suggestion
    const content = editor.getHTML()
    const newContent = content.replace(enhancement.original, enhancement.suggestion)

    // Apply the changes
    onApplyChanges(newContent)

    // Remove this enhancement from the list
    setEnhancements(enhancements.filter((e) => e !== enhancement))

    // If no more enhancements of this type, switch to another tab if available
    if (filteredEnhancements.length <= 1) {
      const remainingTypes = [...new Set(enhancements.filter((e) => e !== enhancement).map((e) => e.type))]
      if (remainingTypes.length > 0) {
        setActiveTab(remainingTypes[0])
      }
    }
  }

  const handleApplyAll = () => {
    const editor = getEditor()
    if (!editor) return

    // Apply all filtered enhancements
    let newContent = originalContentRef.current

    // Apply enhancements in reverse order to avoid position shifts
    const reversedEnhancements = [...filteredEnhancements].reverse()

    reversedEnhancements.forEach((enhancement) => {
      newContent = newContent.replace(enhancement.original, enhancement.suggestion)
    })

    // Apply the changes
    onApplyChanges(newContent)

    // Remove these enhancements from the list
    setEnhancements(enhancements.filter((e) => e.type !== activeTab))

    // If no more enhancements, switch to another tab if available
    const remainingTypes = [...new Set(enhancements.filter((e) => e.type !== activeTab).map((e) => e.type))]
    if (remainingTypes.length > 0) {
      setActiveTab(remainingTypes[0])
    } else {
      // Close the dialog if no more enhancements
      setIsOpen(false)
    }
  }

  // Count enhancements by type
  const enhancementCounts = {
    grammar: enhancements.filter((e) => e.type === "grammar").length,
    clarity: enhancements.filter((e) => e.type === "clarity").length,
    conciseness: enhancements.filter((e) => e.type === "conciseness").length,
    tone: enhancements.filter((e) => e.type === "tone").length,
  }

  // Get total count
  const totalEnhancements = enhancements.length

  return (
    <>
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              onClick={handleOpen}
              className="text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700"
              aria-label="Enhance text with AI"
            >
              <Wand2 className="h-5 w-5" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>
            <p>Enhance text with AI</p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>

      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent
          className={`${isMobile ? "w-[95%] max-w-md" : "max-w-4xl"} h-[80vh] flex flex-col`}
          aria-describedby="ai-enhancer-description"
        >
          <DialogHeader>
            <DialogTitle className="flex items-center">
              <Wand2 className="mr-2 h-5 w-5" />
              AI Text Enhancement
            </DialogTitle>
            <DialogDescription id="ai-enhancer-description">
              Improve your writing with AI-powered suggestions for grammar, clarity, conciseness, and tone.
            </DialogDescription>
          </DialogHeader>

          <div className="flex-1 overflow-hidden flex flex-col">
            {status === "idle" && !error && (
              <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
                <Wand2 className="h-12 w-12 mb-4 text-primary" />
                <h3 className="text-lg font-medium mb-2">Enhance Your Writing</h3>
                <p className="text-muted-foreground mb-6 max-w-md">
                  Our AI will analyze your text and suggest improvements for grammar, clarity, conciseness, and tone.
                </p>
                <Button onClick={handleEnhance}>Analyze Text</Button>
              </div>
            )}

            {status === "loading" && (
              <div className="flex-1 flex flex-col items-center justify-center p-6">
                <Loader2 className="h-12 w-12 mb-4 text-primary animate-spin" />
                <h3 className="text-lg font-medium mb-2">Analyzing Your Text</h3>
                <p className="text-muted-foreground text-center max-w-md">
                  Our AI is carefully reviewing your writing to provide helpful suggestions...
                </p>
              </div>
            )}

            {status === "error" && error && (
              <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
                <AlertCircle className="h-12 w-12 mb-4 text-destructive" />
                <h3 className="text-lg font-medium mb-2">Something Went Wrong</h3>
                <p className="text-muted-foreground mb-6 max-w-md">{error}</p>
                <Button onClick={handleEnhance}>Try Again</Button>
              </div>
            )}

            {status === "success" && enhancements.length > 0 && (
              <div className="flex-1 flex flex-col overflow-hidden">
                <div className="border-b">
                  <div className="px-4 py-2 flex items-center justify-between">
                    <div className="flex items-center">
                      <span className="text-sm font-medium mr-2">Found {totalEnhancements} suggestions</span>
                      <Badge variant="outline" className="mr-1">
                        Grammar: {enhancementCounts.grammar}
                      </Badge>
                      <Badge variant="outline" className="mr-1">
                        Clarity: {enhancementCounts.clarity}
                      </Badge>
                      <Badge variant="outline" className="mr-1">
                        Conciseness: {enhancementCounts.conciseness}
                      </Badge>
                      <Badge variant="outline">Tone: {enhancementCounts.tone}</Badge>
                    </div>
                  </div>
                </div>

                <Tabs
                  value={activeTab}
                  onValueChange={(value) => setActiveTab(value as EnhancementType)}
                  className="flex-1 flex flex-col overflow-hidden"
                >
                  <TabsList className="mx-4 mt-2 justify-start">
                    {enhancementCounts.grammar > 0 && (
                      <TabsTrigger value="grammar" className="relative">
                        Grammar
                        <Badge className="ml-1 h-5 w-5 p-0 flex items-center justify-center">
                          {enhancementCounts.grammar}
                        </Badge>
                      </TabsTrigger>
                    )}
                    {enhancementCounts.clarity > 0 && (
                      <TabsTrigger value="clarity" className="relative">
                        Clarity
                        <Badge className="ml-1 h-5 w-5 p-0 flex items-center justify-center">
                          {enhancementCounts.clarity}
                        </Badge>
                      </TabsTrigger>
                    )}
                    {enhancementCounts.conciseness > 0 && (
                      <TabsTrigger value="conciseness" className="relative">
                        Conciseness
                        <Badge className="ml-1 h-5 w-5 p-0 flex items-center justify-center">
                          {enhancementCounts.conciseness}
                        </Badge>
                      </TabsTrigger>
                    )}
                    {enhancementCounts.tone > 0 && (
                      <TabsTrigger value="tone" className="relative">
                        Tone
                        <Badge className="ml-1 h-5 w-5 p-0 flex items-center justify-center">
                          {enhancementCounts.tone}
                        </Badge>
                      </TabsTrigger>
                    )}
                  </TabsList>

                  <div className="flex-1 overflow-auto p-4">
                    {filteredEnhancements.length > 0 ? (
                      <div className="space-y-4">
                        {filteredEnhancements.map((enhancement, index) => (
                          <div key={index} className="border rounded-lg p-4 bg-background">
                            <div className="mb-2">
                              <div className="text-sm font-medium mb-1">Original:</div>
                              <div className="p-2 bg-muted rounded text-sm">{enhancement.original}</div>
                            </div>
                            <div className="mb-2">
                              <div className="text-sm font-medium mb-1">Suggestion:</div>
                              <div className="p-2 bg-primary/10 rounded text-sm">{enhancement.suggestion}</div>
                            </div>
                            <div className="mb-3">
                              <div className="text-sm font-medium mb-1">Explanation:</div>
                              <div className="text-sm text-muted-foreground">{enhancement.explanation}</div>
                            </div>
                            <div className="flex justify-end space-x-2">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                  // Just remove this suggestion without applying it
                                  setEnhancements(enhancements.filter((e) => e !== enhancement))
                                }}
                              >
                                <X className="h-4 w-4 mr-1" />
                                Ignore
                              </Button>
                              <Button size="sm" onClick={() => handleApplySuggestion(enhancement)}>
                                <Check className="h-4 w-4 mr-1" />
                                Apply
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="flex flex-col items-center justify-center h-full text-center p-6">
                        <p className="text-muted-foreground mb-2">No suggestions for this category.</p>
                        <p className="text-sm text-muted-foreground">Select another category or close this dialog.</p>
                      </div>
                    )}
                  </div>
                </Tabs>
              </div>
            )}
          </div>

          <DialogFooter className={isMobile ? "flex-col space-y-2" : ""}>
            {status === "success" && filteredEnhancements.length > 0 && (
              <Button onClick={handleApplyAll} className={isMobile ? "w-full" : ""}>
                Apply All {activeTab.charAt(0).toUpperCase() + activeTab.slice(1)} Suggestions
              </Button>
            )}
            <Button variant="outline" onClick={handleClose} className={isMobile ? "w-full" : ""}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
