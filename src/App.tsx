import { useEffect, useState } from 'react'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { supabase } from './lib/supabase'
import type { Session } from '@supabase/supabase-js'

function Home() {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session)
      setLoading(false)
    })
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session)
    })
    return () => subscription.unsubscribe()
  }, [])

  const signInWithGoogle = () =>
    supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin }
    })

  const signOut = () => supabase.auth.signOut()

  if (loading) return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex items-center justify-center">
      Loading...
    </div>
  )

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col items-center justify-center gap-6">
      <h1 className="text-3xl font-bold tracking-tight">Bible Memory</h1>
      {session ? (
        <div className="flex flex-col items-center gap-4">
          <p className="text-zinc-400">Signed in as <span className="text-zinc-100">{session.user.email}</span></p>
          <button onClick={signOut} className="px-4 py-2 bg-zinc-800 rounded hover:bg-zinc-700 transition-colors text-sm">
            Sign out
          </button>
        </div>
      ) : (
        <button onClick={signInWithGoogle} className="px-6 py-3 bg-white text-zinc-900 rounded font-medium hover:bg-zinc-200 transition-colors">
          Sign in with Google
        </button>
      )}
    </div>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
      </Routes>
    </BrowserRouter>
  )
}