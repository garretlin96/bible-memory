import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import AppLayout from '../components/AppLayout'

interface Scroll {
  id: string
  name: string
  description: string | null
}

interface ScrollVerse {
  id: string           // collection_verses.id
  verse_id: string
  reference: string
  translation: string
  text: string
}

export default function Scrolls() {
  const navigate = useNavigate()

  const [scrolls, setScrolls] = useState<Scroll[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [verses, setVerses] = useState<ScrollVerse[]>([])
  const [expandedVerseId, setExpandedVerseId] = useState<string | null>(null)
  const [loadingScrolls, setLoadingScrolls] = useState(true)
  const [loadingVerses, setLoadingVerses] = useState(false)
  const [newScrollName, setNewScrollName] = useState('')
  const [creatingScroll, setCreatingScroll] = useState(false)
  const [showNewScrollInput, setShowNewScrollInput] = useState(false)
  const [removingId, setRemovingId] = useState<string | null>(null)

  // Load all scrolls for the current user
  useEffect(() => {
    const fetchScrolls = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      const { data } = await supabase
        .from('collections')
        .select('id, name, description')
        .eq('user_id', user.id)
        .order('name')

      if (!data) return

      // Pin "My Scroll" first
      const sorted = [
        ...data.filter(c => c.name === 'My Scroll'),
        ...data.filter(c => c.name !== 'My Scroll'),
      ]
      setScrolls(sorted)

      // Auto-select first scroll
      if (sorted.length > 0) setSelectedId(sorted[0].id)
      setLoadingScrolls(false)
    }

    fetchScrolls()
  }, [])

  // Load verses when selected scroll changes
  useEffect(() => {
    if (!selectedId) return
    const fetchVerses = async () => {
      setLoadingVerses(true)
      setExpandedVerseId(null)

      const { data } = await supabase
        .from('collection_verses')
        .select(`
          id,
          verse_id,
          verses (
            reference,
            translation,
            text
          )
        `)
        .eq('collection_id', selectedId)

      if (data) {
        setVerses(
          data
            .filter(row => row.verses)
            .map(row => ({
              id: row.id,
              verse_id: row.verse_id,
              reference: (row.verses as any).reference,
              translation: (row.verses as any).translation,
              text: (row.verses as any).text,
            }))
        )
      }
      setLoadingVerses(false)
    }

    fetchVerses()
  }, [selectedId])

  const handleCreateScroll = async () => {
    const name = newScrollName.trim()
    if (!name) return
    setCreatingScroll(true)

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { setCreatingScroll(false); return }

    const { data } = await supabase
      .from('collections')
      .insert({ user_id: user.id, name })
      .select()
      .single()

    if (data) {
      setScrolls(prev => {
        const updated = [
          ...prev.filter(c => c.name === 'My Scroll'),
          ...([...prev.filter(c => c.name !== 'My Scroll'), data].sort((a, b) =>
            a.name.localeCompare(b.name)
          )),
        ]
        return updated
      })
      setSelectedId(data.id)
    }

    setNewScrollName('')
    setShowNewScrollInput(false)
    setCreatingScroll(false)
  }

  const handleRemoveVerse = async (collectionVerseId: string) => {
    setRemovingId(collectionVerseId)
    await supabase
      .from('collection_verses')
      .delete()
      .eq('id', collectionVerseId)

    setVerses(prev => prev.filter(v => v.id !== collectionVerseId))
    setRemovingId(null)
  }

  const selectedScroll = scrolls.find(c => c.id === selectedId)

  return (
    <AppLayout>
      <div className="flex flex-1 overflow-hidden">

        {/* Sidebar */}
        <aside className="w-56 shrink-0 border-r border-zinc-800 flex flex-col">
        <div className="px-4 py-5 border-b border-zinc-800">
          <h2 className="text-sm font-semibold text-zinc-300 uppercase tracking-wider">Scrolls</h2>
        </div>

        <nav className="flex-1 overflow-y-auto py-2">
          {loadingScrolls ? (
            <p className="px-4 py-3 text-xs text-zinc-600">Loading...</p>
          ) : scrolls.length === 0 ? (
            <p className="px-4 py-3 text-xs text-zinc-600">No scrolls yet.</p>
          ) : (
            scrolls.map(c => (
              <button
                key={c.id}
                onClick={() => setSelectedId(c.id)}
                className={`w-full text-left px-4 py-2.5 text-sm transition-colors ${
                  c.id === selectedId
                    ? 'bg-zinc-800 text-zinc-100'
                    : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200'
                }`}
              >
                <span className="block truncate">{c.name}</span>
              </button>
            ))
          )}
        </nav>

        {/* New scroll */}
        <div className="border-t border-zinc-800 p-3">
          {showNewScrollInput ? (
            <div className="flex flex-col gap-2">
              <input
                autoFocus
                type="text"
                value={newScrollName}
                onChange={e => setNewScrollName(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter') handleCreateScroll()
                  if (e.key === 'Escape') {
                    setShowNewScrollInput(false)
                    setNewScrollName('')
                  }
                }}
                placeholder="Scroll name"
                className="w-full bg-zinc-900 border border-zinc-700 rounded px-2 py-1.5 text-xs text-zinc-100 placeholder-zinc-600 focus:outline-none focus:border-zinc-500"
              />
              <div className="flex gap-1.5">
                <button
                  onClick={handleCreateScroll}
                  disabled={creatingScroll || !newScrollName.trim()}
                  className="flex-1 text-xs py-1 rounded bg-zinc-700 text-zinc-200 hover:bg-zinc-600 transition-colors disabled:opacity-40"
                >
                  {creatingScroll ? '...' : 'Create'}
                </button>
                <button
                  onClick={() => { setShowNewScrollInput(false); setNewScrollName('') }}
                  className="flex-1 text-xs py-1 rounded border border-zinc-700 text-zinc-500 hover:text-zinc-300 transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <button
              onClick={() => setShowNewScrollInput(true)}
              className="w-full text-xs text-zinc-600 hover:text-zinc-300 transition-colors text-left py-1"
            >
              + New Scroll
            </button>
          )}
        </div>
      </aside>

      {/* Main panel */}
      <main className="flex-1 flex flex-col overflow-y-auto">

        {/* Header */}
        <div className="px-8 py-6 border-b border-zinc-800 flex items-center justify-between">
          <div>
            <h1 className="text-lg font-semibold text-zinc-100">
              {selectedScroll?.name ?? '—'}
            </h1>
            {selectedScroll?.description && (
              <p className="text-sm text-zinc-500 mt-0.5">{selectedScroll.description}</p>
            )}
          </div>
          {!loadingVerses && (
            <span className="text-xs text-zinc-600 font-mono">
              {verses.length} {verses.length === 1 ? 'verse' : 'verses'}
            </span>
          )}
        </div>

        {/* Verse list */}
        <div className="flex-1 px-8 py-6">
          {!selectedId ? (
            <p className="text-zinc-600 text-sm">Select a scroll to view verses.</p>
          ) : loadingVerses ? (
            <p className="text-zinc-600 text-sm">Loading verses...</p>
          ) : verses.length === 0 ? (
            <div className="text-center py-20">
              <p className="text-zinc-600 text-sm">No verses in this scroll yet.</p>
              <p className="text-zinc-700 text-xs mt-2">Search for verses and click "+ Add" to save them here.</p>
            </div>
          ) : (
            <div className="flex flex-col divide-y divide-zinc-800">
              {verses.map(v => {
                const isExpanded = expandedVerseId === v.id
                const preview = v.text.length > 50 ? v.text.slice(0, 50).trimEnd() + '…' : v.text

                return (
                  <div key={v.id} className="py-4">
                    {/* Collapsed row */}
                    <div className="flex items-start justify-between gap-4">
                      <button
                        onClick={() => setExpandedVerseId(isExpanded ? null : v.id)}
                        className="flex-1 text-left group"
                      >
                        <span className="block text-sm font-semibold text-zinc-300 group-hover:text-zinc-100 transition-colors">
                          {v.reference}
                          <span className="ml-2 text-xs text-zinc-600 font-normal">{v.translation}</span>
                        </span>
                        {!isExpanded && (
                          <span className="block text-sm text-zinc-600 mt-0.5 font-mono">
                            {preview}
                          </span>
                        )}
                        {isExpanded && (
                          <span className="block text-sm text-zinc-400 mt-2 font-mono leading-relaxed">
                            {v.text}
                          </span>
                        )}
                      </button>

                      {/* Actions */}
                      <div className="flex items-center gap-2 shrink-0 pt-0.5">
                        <button
                          onClick={() => navigate(
                            `/practice/${encodeURIComponent(v.reference)}/${v.translation}`
                          )}
                          className="text-xs px-3 py-1 rounded-full border border-zinc-700 text-zinc-400 hover:border-zinc-500 hover:text-zinc-200 transition-colors"
                        >
                          Practice
                        </button>
                        <button
                          onClick={() => handleRemoveVerse(v.id)}
                          disabled={removingId === v.id}
                          className="text-xs px-3 py-1 rounded-full border border-zinc-800 text-zinc-600 hover:border-red-900 hover:text-red-500 transition-colors disabled:opacity-40"
                        >
                          {removingId === v.id ? '...' : 'Remove'}
                        </button>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </main>
      </div>
    </AppLayout>
  )
}