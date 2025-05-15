"use client"

import { useEditor, EditorContent, type Editor as EditorType } from "@tiptap/react"
import StarterKit from "@tiptap/starter-kit"
import Underline from "@tiptap/extension-underline"
import Link from "@tiptap/extension-link"
import Placeholder from "@tiptap/extension-placeholder"
import {
  Bold,
  Italic,
  UnderlineIcon,
  List,
  ListOrdered,
  LinkIcon,
  Heading1,
  Heading2,
  Heading3,
  Undo,
  Redo,
  Code,
  HelpCircle,
  ExternalLink,
} from "lucide-react"
import { Toggle } from "@/components/ui/toggle"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { useCallback, useEffect, forwardRef, useImperativeHandle, useState, useRef, useMemo } from "react"
import { useMobile } from "@/hooks/use-mobile"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogClose,
} from "@/components/ui/dialog"
// Add the import for our keyboard shortcuts extension
import { EditorKeyboardShortcuts } from "./editor-keyboard-shortcuts"
import debounce from "lodash.debounce"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"

// Update the RichTextEditorProps interface to include onApplyAIChanges
interface RichTextEditorProps {
  content: string
  onChange: (content: string) => void
  placeholder?: string
  autofocus?: boolean
  className?: string
  onApplyAIChanges?: (newContent: string) => void
}

export interface RichTextEditorRef {
  getEditor: () => EditorType | null
  focus: () => void
  getContent: () => string
}

export const RichTextEditor = forwardRef<RichTextEditorRef, RichTextEditorProps>(
  ({ content, onChange, placeholder = "", autofocus = false, className = "", ...props }, ref) => {
    const isMobile = useMobile()
    const [showShortcuts, setShowShortcuts] = useState(false)
    const [showLinkDialog, setShowLinkDialog] = useState(false)
    const [linkUrl, setLinkUrl] = useState("")
    const [linkText, setLinkText] = useState("")
    const [openInNewTab, setOpenInNewTab] = useState(true)
    const lastContentRef = useRef(content)
    const isUserTypingRef = useRef(false)
    const lastTypingTimestampRef = useRef(0)
    const editorHolderRef = useRef<HTMLDivElement>(null)
    const isFirstRenderRef = useRef(true)
    const contentUpdateTimeoutRef = useRef<NodeJS.Timeout | null>(null)

    // Create a unique ID for accessibility
    const shortcutsDialogDescriptionId = "shortcuts-dialog-description"
    const linkDialogDescriptionId = "link-dialog-description"

    // Debounced onChange handler to reduce update frequency
    // eslint-disable-next-line react-hooks/exhaustive-deps
    const debouncedOnChange = useCallback(
      debounce((html: string) => {
        onChange(html)
      }, 300),
      [onChange],
    )

    // Handle editor updates with optimized performance
    const handleUpdate = useCallback(
      ({ editor }: { editor: EditorType }) => {
        if (!editor) return

        const html = editor.getHTML()

        // Skip if content hasn't changed to avoid unnecessary updates
        if (html === lastContentRef.current) return

        // Store the content immediately in a ref to avoid cursor jumps
        lastContentRef.current = html

        // Mark that user is typing to prevent external content updates
        isUserTypingRef.current = true
        lastTypingTimestampRef.current = Date.now()

        // Trigger the debounced update
        debouncedOnChange(html)
      },
      [debouncedOnChange],
    )

    // Memoize editor extensions to prevent recreating them on each render
    const extensions = useMemo(
      () => [
        StarterKit.configure({
          heading: {
            levels: [1, 2, 3],
          },
          history: {
            depth: 100,
            newGroupDelay: 500,
          },
        }),
        Underline,
        Link.configure({
          openOnClick: true, // Changed to true to make links clickable
          HTMLAttributes: {
            class: "text-primary underline hover:text-primary/80 transition-colors cursor-pointer",
            target: "_blank", // Open links in new tab by default
            rel: "noopener noreferrer", // Security best practice for external links
          },
          validate: (url) => /^(https?:\/\/|mailto:|tel:|#)/.test(url), // Basic URL validation
        }),
        EditorKeyboardShortcuts,
        Placeholder.configure({
          placeholder,
          emptyEditorClass: "is-editor-empty",
          emptyNodeClass: "is-empty",
          showOnlyWhenEditable: true,
          showOnlyCurrent: false,
        }),
      ],
      [placeholder],
    )

    // Create the editor with optimized configuration
    const editor = useEditor({
      extensions,
      content,
      editorProps: {
        attributes: {
          class: "prose dark:prose-invert focus:outline-none max-w-none",
        },
        handleDOMEvents: {
          focus: () => {
            isUserTypingRef.current = true
            lastTypingTimestampRef.current = Date.now()
            return false
          },
          blur: () => {
            // Don't immediately set isUserTyping to false
            // We'll handle this with a delay
            return false
          },
          keydown: () => {
            isUserTypingRef.current = true
            lastTypingTimestampRef.current = Date.now()
            return false
          },
          mousedown: () => {
            isUserTypingRef.current = true
            lastTypingTimestampRef.current = Date.now()
            return false
          },
        },
      },
      onUpdate: handleUpdate,
      autofocus,
    })

    // Expose editor methods to parent components
    useImperativeHandle(ref, () => ({
      getEditor: () => editor,
      focus: () => editor?.chain().focus().run(),
      getContent: () => editor?.getHTML() || "",
    }))

    // Handle external content updates with improved cursor position preservation
    useEffect(() => {
      if (!editor || editor.isDestroyed) return

      // Skip during first render
      if (isFirstRenderRef.current) {
        isFirstRenderRef.current = false
        lastContentRef.current = content
        return
      }

      // CRITICAL: Skip content updates while user is typing
      // This prevents the jumbled text issue
      if (isUserTypingRef.current) {
        // If user has been typing recently (within last 1000ms), don't update
        const timeSinceLastTyping = Date.now() - lastTypingTimestampRef.current
        if (timeSinceLastTyping < 1000) {
          return
        }
      }

      // Only update if the content is different to avoid unnecessary updates
      if (content === lastContentRef.current) return

      // Clear any pending content updates
      if (contentUpdateTimeoutRef.current) {
        clearTimeout(contentUpdateTimeoutRef.current)
      }

      // Update content with a slight delay to ensure we're not interrupting typing
      contentUpdateTimeoutRef.current = setTimeout(() => {
        if (editor.isDestroyed) return

        // Double-check user isn't typing before applying update
        if (isUserTypingRef.current) {
          const timeSinceLastTyping = Date.now() - lastTypingTimestampRef.current
          if (timeSinceLastTyping < 1000) {
            return
          }
        }

        // Store current selection
        const { from, to } = editor.state.selection
        const scrollPos = editorHolderRef.current?.querySelector(".ProseMirror")?.scrollTop || 0

        // Update content
        editor.commands.setContent(content, false)
        lastContentRef.current = content

        // Restore selection and scroll position
        try {
          // Ensure the position is valid in the new document
          const docSize = editor.state.doc.content.size
          const validFrom = Math.min(from, docSize - 2)
          const validTo = Math.min(to, docSize - 2)

          if (validFrom >= 0) {
            editor.commands.setTextSelection({ from: validFrom, to: validTo })
          }

          // Restore scroll position
          const proseMirror = editorHolderRef.current?.querySelector(".ProseMirror")
          if (proseMirror) {
            proseMirror.scrollTop = scrollPos
          }
        } catch (e) {
          console.error("Error restoring selection:", e)
        }
      }, 50)
    }, [editor, content])

    // Reset typing state after inactivity
    useEffect(() => {
      const resetTypingState = () => {
        const timeSinceLastTyping = Date.now() - lastTypingTimestampRef.current
        if (timeSinceLastTyping > 1000) {
          isUserTypingRef.current = false
        }
      }

      const interval = setInterval(resetTypingState, 1000)
      return () => clearInterval(interval)
    }, [])

    // Clean up debounced function on unmount
    useEffect(() => {
      return () => {
        debouncedOnChange.cancel()
        if (contentUpdateTimeoutRef.current) {
          clearTimeout(contentUpdateTimeoutRef.current)
        }
      }
    }, [debouncedOnChange])

    // Enhanced link handling with dialog
    const handleLinkDialog = useCallback(() => {
      if (!editor) return

      // Get the current selection
      const { from, to } = editor.state.selection
      const selectedText = editor.state.doc.textBetween(from, to, " ")

      // Get the current link attributes if a link is selected
      const linkAttrs = editor.getAttributes("link")

      // Set initial values for the dialog
      setLinkText(selectedText)
      setLinkUrl(linkAttrs.href || "")
      setOpenInNewTab(true) // Default to opening in new tab

      // Open the dialog
      setShowLinkDialog(true)
    }, [editor])

    const applyLink = useCallback(() => {
      if (!editor) return

      // Validate URL (basic validation)
      let url = linkUrl.trim()
      if (url && !url.match(/^(https?:\/\/|mailto:|tel:|#)/)) {
        url = `https://${url}`
      }

      if (!url) {
        // If URL is empty, unset the link
        editor.chain().focus().extendMarkRange("link").unsetLink().run()
        setShowLinkDialog(false)
        return
      }

      // Prepare link attributes
      const attrs: Record<string, string> = {
        href: url,
      }

      // Add target attribute if opening in new tab
      if (openInNewTab) {
        attrs.target = "_blank"
        attrs.rel = "noopener noreferrer"
      }

      // If there's no selection but we have link text, insert it
      if (editor.state.selection.empty && linkText) {
        editor
          .chain()
          .focus()
          .insertContent(linkText)
          .setTextSelection({
            from: editor.state.selection.from - linkText.length,
            to: editor.state.selection.from,
          })
          .setLink(attrs)
          .run()
      } else {
        // Otherwise just apply the link to the current selection
        editor.chain().focus().extendMarkRange("link").setLink(attrs).run()
      }

      setShowLinkDialog(false)
    }, [editor, linkUrl, linkText, openInNewTab])

    const toolbarItems = useMemo(
      () => [
        {
          icon: <Bold size={16} />,
          action: () => editor?.chain().focus().toggleBold().run(),
          isActive: editor?.isActive("bold"),
          tooltip: "Bold (Ctrl+B)",
          shortcut: "Ctrl+B",
        },
        {
          icon: <Italic size={16} />,
          action: () => editor?.chain().focus().toggleItalic().run(),
          isActive: editor?.isActive("italic"),
          tooltip: "Italic (Ctrl+I)",
          shortcut: "Ctrl+I",
        },
        {
          icon: <UnderlineIcon size={16} />,
          action: () => editor?.chain().focus().toggleUnderline().run(),
          isActive: editor?.isActive("underline"),
          tooltip: "Underline (Ctrl+U)",
          shortcut: "Ctrl+U",
        },
        {
          icon: <Code size={16} />,
          action: () => editor?.chain().focus().toggleCode().run(),
          isActive: editor?.isActive("code"),
          tooltip: "Code",
          shortcut: "",
        },
        {
          icon: <Heading1 size={16} />,
          action: () => editor?.chain().focus().toggleHeading({ level: 1 }).run(),
          isActive: editor?.isActive("heading", { level: 1 }),
          tooltip: "Heading 1 (Ctrl+Alt+1)",
          shortcut: "Ctrl+Alt+1",
        },
        {
          icon: <Heading2 size={16} />,
          action: () => editor?.chain().focus().toggleHeading({ level: 2 }).run(),
          isActive: editor?.isActive("heading", { level: 2 }),
          tooltip: "Heading 2 (Ctrl+Alt+2)",
          shortcut: "Ctrl+Alt+2",
        },
        {
          icon: <Heading3 size={16} />,
          action: () => editor?.chain().focus().toggleHeading({ level: 3 }).run(),
          isActive: editor?.isActive("heading", { level: 3 }),
          tooltip: "Heading 3 (Ctrl+Alt+3)",
          shortcut: "Ctrl+Alt+3",
        },
        {
          icon: <List size={16} />,
          action: () => editor?.chain().focus().toggleBulletList().run(),
          isActive: editor?.isActive("bulletList"),
          tooltip: "Bullet List",
          shortcut: "",
        },
        {
          icon: <ListOrdered size={16} />,
          action: () => editor?.chain().focus().toggleOrderedList().run(),
          isActive: editor?.isActive("orderedList"),
          tooltip: "Numbered List",
          shortcut: "",
        },
        {
          icon: <LinkIcon size={16} />,
          action: handleLinkDialog,
          isActive: editor?.isActive("link"),
          tooltip: "Link",
          shortcut: "",
        },
        {
          icon: <Undo size={16} />,
          action: () => editor?.chain().focus().undo().run(),
          isActive: false,
          tooltip: "Undo (Ctrl+Z)",
          shortcut: "Ctrl+Z",
          disabled: !editor?.can().undo(),
        },
        {
          icon: <Redo size={16} />,
          action: () => editor?.chain().focus().redo().run(),
          isActive: false,
          tooltip: "Redo (Ctrl+Y)",
          shortcut: "Ctrl+Y",
          disabled: !editor?.can().redo(),
        },
      ],
      [editor, handleLinkDialog],
    )

    const shortcutsList = useMemo(
      () => [
        { action: "Bold", shortcut: "Ctrl+B" },
        { action: "Italic", shortcut: "Ctrl+I" },
        { action: "Underline", shortcut: "Ctrl+U" },
        { action: "Heading 1", shortcut: "Ctrl+Alt+1" },
        { action: "Heading 2", shortcut: "Ctrl+Alt+2" },
        { action: "Heading 3", shortcut: "Ctrl+Alt+3" },
        { action: "Undo", shortcut: "Ctrl+Z" },
        { action: "Redo", shortcut: "Ctrl+Y" },
      ],
      [],
    )

    return (
      <div className={`flex flex-col border rounded-md ${className}`} ref={editorHolderRef}>
        <div
          className={`flex ${isMobile ? "flex-wrap" : ""} items-center gap-0.5 p-1 border-b bg-gray-50 dark:bg-gray-800`}
        >
          <TooltipProvider>
            {toolbarItems.map((item, index) => (
              <Tooltip key={index}>
                <TooltipTrigger asChild>
                  <Toggle
                    size="sm"
                    pressed={item.isActive}
                    onClick={item.action}
                    disabled={item.disabled}
                    className="h-8 w-8 p-0"
                    aria-label={item.tooltip}
                  >
                    {item.icon}
                  </Toggle>
                </TooltipTrigger>
                <TooltipContent>
                  <p>
                    {item.tooltip}
                    {item.shortcut && (
                      <span className="ml-2 text-xs text-gray-500 dark:text-gray-400">{item.shortcut}</span>
                    )}
                  </p>
                </TooltipContent>
              </Tooltip>
            ))}
            {/* In the RichTextEditor component, add the AITextEnhancer button before the help button */}
            {/* Temporarily commented out
            <AITextEnhancer
              getEditor={() => editor}
              getContent={() => editor?.getHTML() || ""}
              onApplyChanges={props.onApplyAIChanges || (() => {})}
            />
            */}

            <Dialog open={showShortcuts} onOpenChange={setShowShortcuts}>
              <DialogTrigger asChild>
                <Toggle size="sm" className="h-8 w-8 p-0 ml-auto" aria-label="Keyboard Shortcuts">
                  <HelpCircle size={16} />
                </Toggle>
              </DialogTrigger>
              <DialogContent aria-describedby={shortcutsDialogDescriptionId}>
                <DialogHeader>
                  <DialogTitle>Keyboard Shortcuts</DialogTitle>
                  <DialogDescription id={shortcutsDialogDescriptionId}>
                    Use these keyboard shortcuts to format your text quickly.
                  </DialogDescription>
                </DialogHeader>
                <div className="py-4">
                  <table className="w-full">
                    <thead>
                      <tr>
                        <th className="text-left pb-2">Action</th>
                        <th className="text-right pb-2">Shortcut</th>
                      </tr>
                    </thead>
                    <tbody>
                      {shortcutsList.map((item, index) => (
                        <tr key={index} className="border-t border-gray-100 dark:border-gray-800">
                          <td className="py-2">{item.action}</td>
                          <td className="text-right font-mono text-sm py-2">{item.shortcut}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </DialogContent>
            </Dialog>
          </TooltipProvider>
        </div>
        <EditorContent
          editor={editor}
          className="p-3 min-h-[200px] prose dark:prose-invert max-w-none overflow-auto focus:outline-none"
        />

        {/* Link Dialog */}
        <Dialog open={showLinkDialog} onOpenChange={setShowLinkDialog}>
          <DialogContent className="sm:max-w-md" aria-describedby={linkDialogDescriptionId}>
            <DialogHeader>
              <DialogTitle className="flex items-center">
                <LinkIcon className="h-5 w-5 mr-2" />
                Insert Link
              </DialogTitle>
              <DialogDescription id={linkDialogDescriptionId}>
                Add a link to your document. Links will be clickable in the editor.
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <div className="grid gap-2">
                <Label htmlFor="link-text">Link Text</Label>
                <Input
                  id="link-text"
                  value={linkText}
                  onChange={(e) => setLinkText(e.target.value)}
                  placeholder="Text to display"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="link-url" className="flex items-center">
                  URL <ExternalLink className="h-3.5 w-3.5 ml-1 text-gray-500" />
                </Label>
                <Input
                  id="link-url"
                  value={linkUrl}
                  onChange={(e) => setLinkUrl(e.target.value)}
                  placeholder="https://example.com"
                />
                <p className="text-xs text-gray-500">
                  URLs without http:// or https:// will automatically have https:// added.
                </p>
              </div>
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="open-new-tab"
                  checked={openInNewTab}
                  onCheckedChange={(checked) => setOpenInNewTab(checked as boolean)}
                />
                <Label htmlFor="open-new-tab" className="text-sm">
                  Open link in new tab
                </Label>
              </div>
            </div>
            <DialogFooter className="sm:justify-between">
              <DialogClose asChild>
                <Button type="button" variant="outline">
                  Cancel
                </Button>
              </DialogClose>
              <div className="flex gap-2">
                {editor?.isActive("link") && (
                  <Button
                    type="button"
                    variant="outline"
                    className="text-red-500"
                    onClick={() => {
                      editor.chain().focus().extendMarkRange("link").unsetLink().run()
                      setShowLinkDialog(false)
                    }}
                  >
                    Remove Link
                  </Button>
                )}
                <Button type="button" onClick={applyLink}>
                  Save Link
                </Button>
              </div>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    )
  },
)

RichTextEditor.displayName = "RichTextEditor"
