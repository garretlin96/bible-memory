import { useEffect, useState } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { supabase } from './lib/supabase'
import type { Session } from '@supabase/supabase-js'
import Landing from './pages/Landing'
import Dashboard from './pages/Dashboard'
import Practice from './pages/Practice'
import Scrolls from './pages/Scrolls'
import Profile from './pages/Profile'

function App() {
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

  if (loading) return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex items-center justify-center">
      Loading...
    </div>
  )

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={session ? <Navigate to="/dashboard" /> : <Landing />} />
        <Route path="/dashboard" element={session ? <Dashboard /> : <Navigate to="/" />} />
        <Route path="/practice/:reference/:translation" element={session ? <Practice /> : <Navigate to="/" />} />
        <Route path="/scrolls" element={session ? <Scrolls /> : <Navigate to="/" />} />
        <Route path="/profile" element={session ? <Profile /> : <Navigate to="/" />} />
        {/* Future routes — add auth guard when pages exist */}
        {/* <Route path="/leaderboard" element={session ? <Leaderboard /> : <Navigate to="/" />} /> */}
      </Routes>
    </BrowserRouter>
  )
}

export default App