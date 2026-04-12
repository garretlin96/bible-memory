import { useEffect, useState, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import AppLayout from '../components/AppLayout'

// Preset avatars — Bible-themed emoji for now, swap for illustrated assets later
const PRESET_AVATARS = [
  '📜', '✝️', '🕊️', '⚔️', '🛡️', '🌿', '🕯️', '⭐', '🌊', '🔥', '🌄', '🏔️',
]

interface Profile {
  id: string
  username: string | null
  avatar_url: string | null
  points: number
}

interface Stats {
  totalSessions: number
  totalVerses: number
  avgWpm: number
  avgAccuracy: number
}

interface HistoryRow {
  id: string
  reference: string
  translation: string
  wpm: number
  accuracy: number
  completed_at: string
  method: string
}

export default function ProfilePage() {
  const navigate = useNavigate()

  const [profile, setProfile] = useState<Profile | null>(null)
  const [stats, setStats] = useState<Stats | null>(null)
  const [history, setHistory] = useState<HistoryRow[]>([])
  const [loading, setLoading] = useState(true)

  // Edit state
  const [editingUsername, setEditingUsername] = useState(false)
  const [usernameInput, setUsernameInput] = useState('')
  const [usernameError, setUsernameError] = useState('')
  const [savingUsername, setSavingUsername] = useState(false)

  const [showAvatarPicker, setShowAvatarPicker] = useState(false)
  const [savingAvatar, setSavingAvatar] = useState(false)

  const usernameInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const fetchAll = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { navigate('/'); return }

      // Fetch or create profile row
      let { data: prof } = await supabase
        .from('profiles')
        .select('id, username, avatar_url, points')
        .eq('id', user.id)
        .single()

      if (!prof) {
        const { data: newProf } = await supabase
          .from('profiles')
          .insert({ id: user.id, points: 0 })
          .select('id, username, avatar_url, points')
          .single()
        prof = newProf
      }

      if (prof) setProfile(prof)

      // Fetch memorization records joined with verses for stats + history
      const { data: records } = await supabase
        .from('memorization_records')
        .select(`
          id,
          wpm,
          accuracy,
          completed_at,
          method,
          verses (
            reference,
            translation
          )
        `)
        .eq('user_id', user.id)
        .order('completed_at', { ascending: false })
        .limit(50)

      if (records && records.length > 0) {
        const rows: HistoryRow[] = records
          .filter(r => r.verses)
          .map(r => ({
            id: r.id,
            reference: (r.verses as any).reference,
            translation: (r.verses as any).translation,
            wpm: r.wpm,
            accuracy: r.accuracy,
            completed_at: r.completed_at,
            method: r.method,
          }))

        setHistory(rows.slice(0, 10))

        // Compute stats from all records
        const totalSessions = records.length
        const uniqueVerses = new Set(records.map(r => (r.verses as any)?.reference)).size
        const avgWpm = Math.round(records.reduce((s, r) => s + r.wpm, 0) / totalSessions)
        const avgAccuracy = Math.round(records.reduce((s, r) => s + r.accuracy, 0) / totalSessions)
        setStats({ totalSessions, totalVerses: uniqueVerses, avgWpm, avgAccuracy })
      } else {
        setStats({ totalSessions: 0, totalVerses: 0, avgWpm: 0, avgAccuracy: 0 })
      }

      setLoading(false)
    }

    fetchAll()
  }, [navigate])

  // Focus username input when edit mode opens
  useEffect(() => {
    if (editingUsername) {
      setUsernameInput(profile?.username ?? '')
      setTimeout(() => usernameInputRef.current?.focus(), 50)
    }
  }, [editingUsername])

  const handleSaveUsername = async () => {
    const name = usernameInput.trim()
    if (!name) { setUsernameError('Username cannot be empty.'); return }
    if (name.length < 3) { setUsernameError('Must be at least 3 characters.'); return }
    if (!/^[a-zA-Z0-9_]+$/.test(name)) { setUsernameError('Letters, numbers, and underscores only.'); return }

    setSavingUsername(true)
    setUsernameError('')

    // Check uniqueness (excluding current user)
    const { data: existing } = await supabase
      .from('profiles')
      .select('id')
      .eq('username', name)
      .neq('id', profile!.id)
      .maybeSingle()

    if (existing) {
      setUsernameError('That username is already taken.')
      setSavingUsername(false)
      return
    }

    const { error } = await supabase
      .from('profiles')
      .update({ username: name })
      .eq('id', profile!.id)

    if (error) {
      setUsernameError('Failed to save. Please try again.')
    } else {
      setProfile(prev => prev ? { ...prev, username: name } : prev)
      setEditingUsername(false)
    }
    setSavingUsername(false)
  }

  const handleSelectAvatar = async (avatar: string) => {
    if (!profile) return
    setSavingAvatar(true)
    await supabase
      .from('profiles')
      .update({ avatar_url: avatar })
      .eq('id', profile.id)

    setProfile(prev => prev ? { ...prev, avatar_url: avatar } : prev)
    setShowAvatarPicker(false)
    setSavingAvatar(false)
  }

  const formatDate = (iso: string) =>
    new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })

  if (loading) return (
    <AppLayout>
      <div className="flex-1 flex items-center justify-center">
        <p className="text-zinc-500 text-sm">Loading profile...</p>
      </div>
    </AppLayout>
  )

  if (!profile) return null

  return (
    <AppLayout>
      <div className="max-w-2xl mx-auto w-full px-6 py-12 flex flex-col gap-10">

        {/* Avatar + username */}
        <div className="flex items-center gap-6">

          {/* Avatar */}
          <div className="relative">
            <button
              onClick={() => setShowAvatarPicker(v => !v)}
              className="w-20 h-20 rounded-full bg-zinc-800 border border-zinc-700 flex items-center justify-center text-4xl hover:border-zinc-500 transition-colors"
              title="Change avatar"
            >
              {profile.avatar_url ?? '📜'}
            </button>
            <span className="absolute -bottom-1 -right-1 text-xs bg-zinc-900 border border-zinc-700 rounded-full px-1.5 py-0.5 text-zinc-500">
              ✏️
            </span>

            {/* Avatar picker dropdown */}
            {showAvatarPicker && (
              <div className="absolute top-24 left-0 z-10 bg-zinc-900 border border-zinc-700 rounded-xl p-3 grid grid-cols-6 gap-2 shadow-xl w-56">
                {PRESET_AVATARS.map(a => (
                  <button
                    key={a}
                    onClick={() => handleSelectAvatar(a)}
                    disabled={savingAvatar}
                    className={`text-2xl w-8 h-8 rounded flex items-center justify-center hover:bg-zinc-700 transition-colors ${
                      profile.avatar_url === a ? 'bg-zinc-700 ring-1 ring-zinc-400' : ''
                    }`}
                  >
                    {a}
                  </button>
                ))}
                <div className="col-span-6 border-t border-zinc-800 mt-1 pt-2">
                  <button
                    disabled
                    className="w-full text-xs text-zinc-600 py-1 text-center cursor-not-allowed"
                    title="Coming soon"
                  >
                    Upload photo (coming soon)
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Username */}
          <div className="flex flex-col gap-1">
            {editingUsername ? (
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center gap-2">
                  <input
                    ref={usernameInputRef}
                    value={usernameInput}
                    onChange={e => { setUsernameInput(e.target.value); setUsernameError('') }}
                    onKeyDown={e => {
                      if (e.key === 'Enter') handleSaveUsername()
                      if (e.key === 'Escape') setEditingUsername(false)
                    }}
                    className="bg-zinc-900 border border-zinc-700 rounded px-3 py-1.5 text-sm text-zinc-100 focus:outline-none focus:border-zinc-500 font-mono w-44"
                    maxLength={24}
                    autoComplete="off"
                  />
                  <button
                    onClick={handleSaveUsername}
                    disabled={savingUsername}
                    className="text-xs px-3 py-1.5 rounded bg-zinc-700 text-zinc-200 hover:bg-zinc-600 transition-colors disabled:opacity-40"
                  >
                    {savingUsername ? '...' : 'Save'}
                  </button>
                  <button
                    onClick={() => { setEditingUsername(false); setUsernameError('') }}
                    className="text-xs text-zinc-600 hover:text-zinc-300 transition-colors"
                  >
                    Cancel
                  </button>
                </div>
                {usernameError && (
                  <p className="text-xs text-red-500">{usernameError}</p>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <span className="text-xl font-semibold text-zinc-100">
                  {profile.username ?? <span className="text-zinc-600 italic">No username set</span>}
                </span>
                <button
                  onClick={() => setEditingUsername(true)}
                  className="text-xs text-zinc-600 hover:text-zinc-300 transition-colors"
                >
                  ✏️
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Treasures in Heaven */}
        <div className="border border-zinc-800 rounded-xl px-6 py-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-zinc-400 uppercase tracking-wider">
              ✨ Treasures in Heaven
            </h2>
            <span className="text-xs text-zinc-600 font-mono">more rewards coming soon</span>
          </div>
          <div className="flex items-end gap-2">
            <span className="text-4xl font-mono text-zinc-100">
              {(profile.points ?? 0).toLocaleString()}
            </span>
            <span className="text-sm text-zinc-500 mb-1">points</span>
          </div>
          <p className="text-xs text-zinc-600 mt-2">
            Earn points by memorizing verses. Longer verses, higher accuracy, and faster typing earn more.
            Bonus +500 for each new verse. Daily cap per verse applies.
          </p>
        </div>

        {/* Stats */}
        {stats && (
          <div>
            <h2 className="text-sm font-semibold text-zinc-400 uppercase tracking-wider mb-4">Stats</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { label: 'Verses practiced', value: stats.totalVerses },
                { label: 'Total sessions', value: stats.totalSessions },
                { label: 'Avg WPM', value: stats.avgWpm || '—' },
                { label: 'Avg accuracy', value: stats.avgAccuracy ? `${stats.avgAccuracy}%` : '—' },
              ].map(s => (
                <div key={s.label} className="bg-zinc-900 border border-zinc-800 rounded-lg px-4 py-3">
                  <span className="block text-2xl font-mono text-zinc-100">{s.value}</span>
                  <span className="block text-xs text-zinc-600 mt-0.5">{s.label}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Recent history */}
        <div>
          <h2 className="text-sm font-semibold text-zinc-400 uppercase tracking-wider mb-4">
            Recent Sessions
          </h2>
          {history.length === 0 ? (
            <p className="text-zinc-600 text-sm">No sessions yet. Go practice a verse!</p>
          ) : (
            <div className="flex flex-col divide-y divide-zinc-800">
              {history.map(row => (
                <div key={row.id} className="py-3 flex items-center justify-between gap-4">
                  <div>
                    <button
                      onClick={() => navigate(`/practice/${encodeURIComponent(row.reference)}/${row.translation}`)}
                      className="text-sm font-semibold text-zinc-300 hover:text-zinc-100 transition-colors text-left"
                    >
                      {row.reference}
                    </button>
                    <span className="ml-2 text-xs text-zinc-600">{row.translation} · {row.method}</span>
                    <p className="text-xs text-zinc-600 mt-0.5">{formatDate(row.completed_at)}</p>
                  </div>
                  <div className="flex items-center gap-4 font-mono text-sm shrink-0">
                    <div className="flex flex-col items-end">
                      <span className="text-zinc-300">{row.wpm}</span>
                      <span className="text-xs text-zinc-600">wpm</span>
                    </div>
                    <div className="flex flex-col items-end">
                      <span className="text-zinc-300">{row.accuracy}%</span>
                      <span className="text-xs text-zinc-600">acc</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

      </div>
    </AppLayout>
  )
}