import { supabase } from '../lib/supabase'

export default function Landing() {
  const signInWithGoogle = () =>
    supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin }
    })

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col items-center justify-center gap-6">
      <h1 className="text-3xl font-bold tracking-tight">Bible Memory</h1>
      <p className="text-zinc-500 text-sm">Memorize scripture, track your progress</p>
      <button
        onClick={signInWithGoogle}
        className="px-6 py-3 bg-white text-zinc-900 rounded font-medium hover:bg-zinc-200 transition-colors"
      >
        Sign in with Google
      </button>
    </div>
  )
}