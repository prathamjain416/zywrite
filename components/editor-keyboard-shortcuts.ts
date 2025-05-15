import { Extension } from "@tiptap/core"
import { Plugin, PluginKey } from "prosemirror-state"

export const EditorKeyboardShortcuts = Extension.create({
  name: "keyboardShortcuts",

  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: new PluginKey("keyboardShortcuts"),
        props: {
          handleKeyDown: (view, event) => {
            // Ctrl+B for bold
            if ((event.ctrlKey || event.metaKey) && event.key === "b") {
              this.editor.commands.toggleBold()
              return true
            }

            // Ctrl+I for italic
            if ((event.ctrlKey || event.metaKey) && event.key === "i") {
              this.editor.commands.toggleItalic()
              return true
            }

            // Ctrl+U for underline
            if ((event.ctrlKey || event.metaKey) && event.key === "u") {
              this.editor.commands.toggleUnderline()
              return true
            }

            // Ctrl+Alt+1 for heading 1
            if ((event.ctrlKey || event.metaKey) && event.altKey && event.key === "1") {
              this.editor.commands.toggleHeading({ level: 1 })
              return true
            }

            // Ctrl+Alt+2 for heading 2
            if ((event.ctrlKey || event.metaKey) && event.altKey && event.key === "2") {
              this.editor.commands.toggleHeading({ level: 2 })
              return true
            }

            // Ctrl+Alt+3 for heading 3
            if ((event.ctrlKey || event.metaKey) && event.altKey && event.key === "3") {
              this.editor.commands.toggleHeading({ level: 3 })
              return true
            }

            return false
          },
        },
      }),
    ]
  },
})
