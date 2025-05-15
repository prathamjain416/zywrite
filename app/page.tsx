import NotesApp from "@/components/notes-app"
import { WelcomeMessage } from "@/components/welcome-message"

export default function Home() {
  return (
    <main className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <NotesApp />
      <WelcomeMessage />
    </main>
  )
}
