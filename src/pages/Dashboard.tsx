import VerseSearch from '../components/VerseSearch'
import { supabase } from '../lib/supabase'

export default function Dashboard() {
  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      <nav className="border-b border-zinc-800 px-6 py-4 flex items-center justify-between">
        <h1 className="text-lg font-semibold tracking-tight">Bible Memory</h1>
        <button
          onClick={() => supabase.auth.signOut()}
          className="text-sm text-zinc-500 hover:text-zinc-100 transition-colors"
        >
          Sign out
        </button>
      </nav>
      <main className="max-w-2xl mx-auto px-6 py-12">
        <VerseSearch />
      </main>
    </div>
  )
}