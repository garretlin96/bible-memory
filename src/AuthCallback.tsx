import { useEffect } from 'react'
import { supabase } from './lib/supabase'

export default function AuthCallback() {
  useEffect(() => {
    supabase.auth.exchangeCodeForSession(window.location.search).then(({ data, error }) => {
      if (error) {
        console.error('Auth callback error:', error.message)
        return
      }
      console.log('Session established:', data.session?.user?.email)
      window.location.replace('/')
    })
  }, [])

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex items-center justify-center">
      Signing you in...
    </div>
  )
}