import { NavLink } from 'react-router-dom'
import { supabase } from '../lib/supabase'

interface Props {
  children: React.ReactNode
}

export default function AppLayout({ children }: Props) {
  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col">
      <nav className="border-b border-zinc-800 px-6 py-4 flex items-center justify-between shrink-0">
        {/* Brand */}
        <span className="text-lg font-semibold tracking-tight">Bible Memory</span>

        {/* Nav links */}
        <div className="flex items-center gap-1">
          <NavLink
            to="/dashboard"
            className={({ isActive }) =>
              `text-sm px-3 py-1.5 rounded transition-colors ${
                isActive
                  ? 'text-zinc-100 bg-zinc-800'
                  : 'text-zinc-500 hover:text-zinc-100'
              }`
            }
          >
            Search
          </NavLink>
          <NavLink
            to="/scrolls"
            className={({ isActive }) =>
              `text-sm px-3 py-1.5 rounded transition-colors ${
                isActive
                  ? 'text-zinc-100 bg-zinc-800'
                  : 'text-zinc-500 hover:text-zinc-100'
              }`
            }
          >
            Scrolls
          </NavLink>
          {/* Placeholders — wire up when pages exist */}
          <NavLink
            to="/profile"
            className={({ isActive }) =>
              `text-sm px-3 py-1.5 rounded transition-colors ${
                isActive
                  ? 'text-zinc-100 bg-zinc-800'
                  : 'text-zinc-500 hover:text-zinc-100'
              }`
            }
          >
            Profile
          </NavLink>
          <NavLink
            to="/leaderboard"
            className={({ isActive }) =>
              `text-sm px-3 py-1.5 rounded transition-colors ${
                isActive
                  ? 'text-zinc-100 bg-zinc-800'
                  : 'text-zinc-500 hover:text-zinc-100'
              }`
            }
          >
            Leaderboard
          </NavLink>
        </div>

        {/* Sign out */}
        <button
          onClick={() => supabase.auth.signOut()}
          className="text-sm text-zinc-500 hover:text-zinc-100 transition-colors"
        >
          Sign out
        </button>
      </nav>

      <main className="flex-1 flex flex-col">
        {children}
      </main>
    </div>
  )
}