import { useEffect, useState, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import AppLayout from '../components/AppLayout'

// ---------------------------------------------------------------------------
// KJV abbreviation → full book name (canonical order)
// ---------------------------------------------------------------------------

const KJV_BOOKS: { abbrev: string; name: string }[] = [
  { abbrev: 'gn',   name: 'Genesis' },
  { abbrev: 'ex',   name: 'Exodus' },
  { abbrev: 'lv',   name: 'Leviticus' },
  { abbrev: 'nm',   name: 'Numbers' },
  { abbrev: 'dt',   name: 'Deuteronomy' },
  { abbrev: 'js',   name: 'Joshua' },
  { abbrev: 'jdg',  name: 'Judges' },
  { abbrev: 'rt',   name: 'Ruth' },
  { abbrev: '1sm',  name: '1 Samuel' },
  { abbrev: '2sm',  name: '2 Samuel' },
  { abbrev: '1kgs', name: '1 Kings' },
  { abbrev: '2kgs', name: '2 Kings' },
  { abbrev: '1ch',  name: '1 Chronicles' },
  { abbrev: '2ch',  name: '2 Chronicles' },
  { abbrev: 'ezr',  name: 'Ezra' },
  { abbrev: 'ne',   name: 'Nehemiah' },
  { abbrev: 'et',   name: 'Esther' },
  { abbrev: 'jb',   name: 'Job' },
  { abbrev: 'ps',   name: 'Psalms' },
  { abbrev: 'prv',  name: 'Proverbs' },
  { abbrev: 'ec',   name: 'Ecclesiastes' },
  { abbrev: 'so',   name: 'Song of Solomon' },
  { abbrev: 'is',   name: 'Isaiah' },
  { abbrev: 'jr',   name: 'Jeremiah' },
  { abbrev: 'lm',   name: 'Lamentations' },
  { abbrev: 'ez',   name: 'Ezekiel' },
  { abbrev: 'dn',   name: 'Daniel' },
  { abbrev: 'ho',   name: 'Hosea' },
  { abbrev: 'jl',   name: 'Joel' },
  { abbrev: 'am',   name: 'Amos' },
  { abbrev: 'ob',   name: 'Obadiah' },
  { abbrev: 'jn',   name: 'Jonah' },
  { abbrev: 'mi',   name: 'Micah' },
  { abbrev: 'na',   name: 'Nahum' },
  { abbrev: 'hk',   name: 'Habakkuk' },
  { abbrev: 'zp',   name: 'Zephaniah' },
  { abbrev: 'hg',   name: 'Haggai' },
  { abbrev: 'zc',   name: 'Zechariah' },
  { abbrev: 'ml',   name: 'Malachi' },
  { abbrev: 'mt',   name: 'Matthew' },
  { abbrev: 'mk',   name: 'Mark' },
  { abbrev: 'lk',   name: 'Luke' },
  { abbrev: 'jo',   name: 'John' },
  { abbrev: 'act',  name: 'Acts' },
  { abbrev: 'rm',   name: 'Romans' },
  { abbrev: '1co',  name: '1 Corinthians' },
  { abbrev: '2co',  name: '2 Corinthians' },
  { abbrev: 'gl',   name: 'Galatians' },
  { abbrev: 'ep',   name: 'Ephesians' },
  { abbrev: 'ph',   name: 'Philippians' },
  { abbrev: 'cl',   name: 'Colossians' },
  { abbrev: '1ts',  name: '1 Thessalonians' },
  { abbrev: '2ts',  name: '2 Thessalonians' },
  { abbrev: '1tm',  name: '1 Timothy' },
  { abbrev: '2tm',  name: '2 Timothy' },
  { abbrev: 'tt',   name: 'Titus' },
  { abbrev: 'phm',  name: 'Philemon' },
  { abbrev: 'hb',   name: 'Hebrews' },
  { abbrev: 'jm',   name: 'James' },
  { abbrev: '1pe',  name: '1 Peter' },
  { abbrev: '2pe',  name: '2 Peter' },
  { abbrev: '1jo',  name: '1 John' },
  { abbrev: '2jo',  name: '2 John' },
  { abbrev: '3jo',  name: '3 John' },
  { abbrev: 'jd',   name: 'Jude' },
  { abbrev: 're',   name: 'Revelation' },
]

const ABBREV_TO_NAME: Record<string, string> = Object.fromEntries(
  KJV_BOOKS.map(b => [b.abbrev, b.name])
)

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface Scroll {
  id: string
  name: string
  description: string | null
}

interface ScrollVerse {
  id: string
  verse_id: string
  reference: string
  translation: string
  text: string
}

interface BibleStructure {
  // book name (full) -> chapter number (1-indexed) -> verse count
  [book: string]: { [chapter: number]: number }
}

interface BookMap {
  [book: string]: {
    chapters: {
      [chapter: number]: {
        totalVerses: number
        memorized: Set<number>
        verseData: Record<number, { reference: string; translation: string; text: string }>
      }
    }
    totalMemorized: number
  }
}

const SYSTEM_SCROLL_ID = '__memorized__'

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function Scrolls() {
  const navigate = useNavigate()

  const [scrolls, setScrolls] = useState<Scroll[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [verses, setVerses] = useState<ScrollVerse[]>([])
  const [expandedVerseId, setExpandedVerseId] = useState<string | null>(null)
  const [loadingScrolls, setLoadingScrolls] = useState(true)
  const [loadingVerses, setLoadingVerses] = useState(false)
  const [removingId, setRemovingId] = useState<string | null>(null)

  // New scroll
  const [newScrollName, setNewScrollName] = useState('')
  const [creatingScroll, setCreatingScroll] = useState(false)
  const [showNewScrollInput, setShowNewScrollInput] = useState(false)

  // Rename scroll
  const [renamingId, setRenamingId] = useState<string | null>(null)
  const [renameValue, setRenameValue] = useState('')
  const [renameError, setRenameError] = useState('')
  const [savingRename, setSavingRename] = useState(false)
  const renameInputRef = useRef<HTMLInputElement>(null)

  // Delete scroll
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)

  // Memorized Verses view
  const [bibleStructure, setBibleStructure] = useState<BibleStructure>({})
  const [bookMap, setBookMap] = useState<BookMap>({})
  const [loadingMemorized, setLoadingMemorized] = useState(false)
  const [expandedBooks, setExpandedBooks] = useState<Set<string>>(new Set())
  const [expandedChapters, setExpandedChapters] = useState<Set<string>>(new Set())
  const [tooltip, setTooltip] = useState<{ ref: string; text: string; x: number; y: number } | null>(null)
  const tooltipTimeout = useRef<ReturnType<typeof setTimeout> | null>(null)

  // ---------------------------------------------------------------------------
  // Load scrolls + one-time migration
  // ---------------------------------------------------------------------------

  useEffect(() => {
    const fetchScrolls = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      // One-time migration: rename legacy scroll names to current naming
      const RENAMES: Record<string, string> = {
        'My Verses': 'My Scroll',
        'My Scrolls': 'My Scroll',
      }
      for (const [oldName, newName] of Object.entries(RENAMES)) {
        await supabase
          .from('collections')
          .update({ name: newName })
          .eq('user_id', user.id)
          .eq('name', oldName)
      }

      const { data } = await supabase
        .from('collections')
        .select('id, name, description')
        .eq('user_id', user.id)
        .order('name')

      if (!data) { setLoadingScrolls(false); return }

      // Deduplicate if migration created two "My Scroll" rows
      const seen = new Set<string>()
      const deduped = data.filter(c => {
        if (seen.has(c.name)) return false
        seen.add(c.name)
        return true
      })

      const sorted = [
        ...deduped.filter(c => c.name === 'My Scroll'),
        ...deduped.filter(c => c.name !== 'My Scroll'),
      ]
      setScrolls(sorted)
      if (sorted.length > 0) setSelectedId(sorted[0].id)
      setLoadingScrolls(false)
    }
    fetchScrolls()
  }, [])

  // Focus rename input when it opens
  useEffect(() => {
    if (renamingId) setTimeout(() => renameInputRef.current?.focus(), 50)
  }, [renamingId])

  // ---------------------------------------------------------------------------
  // Load verses for a regular scroll
  // ---------------------------------------------------------------------------

  useEffect(() => {
    if (!selectedId || selectedId === SYSTEM_SCROLL_ID) return
    const fetchVerses = async () => {
      setLoadingVerses(true)
      setExpandedVerseId(null)
      const { data } = await supabase
        .from('collection_verses')
        .select(`id, verse_id, verses ( reference, translation, text )`)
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

  // ---------------------------------------------------------------------------
  // Load Memorized Verses data
  // ---------------------------------------------------------------------------

  useEffect(() => {
    if (selectedId !== SYSTEM_SCROLL_ID) return
    const load = async () => {
      setLoadingMemorized(true)

      // Parse KJV JSON: { abbrev, chapters: string[][] }
      // chapters[chIdx][verseIdx] = text (0-indexed, so chapter 1 = index 0)
      const kjvModule = await import('../data/kjv.json')
      const kjvData: { abbrev: string; chapters: string[][] }[] = (kjvModule as any).default ?? kjvModule

      const structure: BibleStructure = {}
      for (const book of kjvData) {
        const fullName = ABBREV_TO_NAME[book.abbrev]
        if (!fullName) continue
        structure[fullName] = {}
        book.chapters.forEach((chVerses, chIdx) => {
          structure[fullName][chIdx + 1] = chVerses.length
        })
      }
      setBibleStructure(structure)

      // Load memorization records
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { setLoadingMemorized(false); return }

      const { data: records } = await supabase
        .from('memorization_records')
        .select(`verse_id, verses ( reference, translation, text, book, chapter, verse_start )`)
        .eq('user_id', user.id)

      // Pre-populate map from structure
      const map: BookMap = {}
      for (const bookName of Object.keys(structure)) {
        map[bookName] = { chapters: {}, totalMemorized: 0 }
        for (const chStr of Object.keys(structure[bookName])) {
          const ch = Number(chStr)
          map[bookName].chapters[ch] = {
            totalVerses: structure[bookName][ch],
            memorized: new Set(),
            verseData: {},
          }
        }
      }

      // Fill in memorized verses from records
      if (records) {
        for (const r of records) {
          const v = r.verses as any
          if (!v?.book || !v?.chapter || !v?.verse_start) continue
          const bookName = v.book  // stored as full name in verses table
          if (!map[bookName]?.chapters[v.chapter]) continue
          map[bookName].chapters[v.chapter].memorized.add(v.verse_start)
          map[bookName].chapters[v.chapter].verseData[v.verse_start] = {
            reference: v.reference,
            translation: v.translation,
            text: v.text,
          }
          map[bookName].totalMemorized++
        }
      }

      setBookMap(map)
      setLoadingMemorized(false)
    }
    load()
  }, [selectedId])

  // ---------------------------------------------------------------------------
  // Scroll CRUD
  // ---------------------------------------------------------------------------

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
      setScrolls(prev => [
        ...prev.filter(c => c.name === 'My Scroll'),
        ...([...prev.filter(c => c.name !== 'My Scroll'), data]
          .sort((a, b) => a.name.localeCompare(b.name))),
      ])
      setSelectedId(data.id)
    }

    setNewScrollName('')
    setShowNewScrollInput(false)
    setCreatingScroll(false)
  }

  const handleRenameScroll = async (id: string) => {
    const name = renameValue.trim()
    if (!name) { setRenameError('Name cannot be empty.'); return }
    if (name === 'My Scroll') { setRenameError('"My Scroll" is reserved.'); return }

    // Check uniqueness
    const existing = scrolls.find(s => s.name === name && s.id !== id)
    if (existing) { setRenameError('A scroll with that name already exists.'); return }

    setSavingRename(true)
    const { error } = await supabase
      .from('collections')
      .update({ name })
      .eq('id', id)

    if (error) {
      setRenameError('Failed to save.')
    } else {
      setScrolls(prev => prev.map(s => s.id === id ? { ...s, name } : s))
      setRenamingId(null)
      setRenameValue('')
      setRenameError('')
    }
    setSavingRename(false)
  }

  const handleDeleteScroll = async (id: string) => {
    setDeletingId(id)
    // Delete collection_verses first (cascade may handle this, but be explicit)
    await supabase.from('collection_verses').delete().eq('collection_id', id)
    await supabase.from('collections').delete().eq('id', id)

    setScrolls(prev => prev.filter(s => s.id !== id))
    if (selectedId === id) {
      const remaining = scrolls.filter(s => s.id !== id)
      setSelectedId(remaining.length > 0 ? remaining[0].id : null)
    }
    setConfirmDeleteId(null)
    setDeletingId(null)
  }

  const handleRemoveVerse = async (collectionVerseId: string) => {
    setRemovingId(collectionVerseId)
    await supabase.from('collection_verses').delete().eq('id', collectionVerseId)
    setVerses(prev => prev.filter(v => v.id !== collectionVerseId))
    setRemovingId(null)
  }

  // ---------------------------------------------------------------------------
  // Memorized Verses helpers
  // ---------------------------------------------------------------------------

  const toggleBook = (book: string) =>
    setExpandedBooks(prev => { const n = new Set(prev); n.has(book) ? n.delete(book) : n.add(book); return n })

  const toggleChapter = (key: string) =>
    setExpandedChapters(prev => { const n = new Set(prev); n.has(key) ? n.delete(key) : n.add(key); return n })

  const handleVerseHover = (e: React.MouseEvent, ref: string, text: string) => {
    if (tooltipTimeout.current) clearTimeout(tooltipTimeout.current)
    const rect = (e.target as HTMLElement).getBoundingClientRect()
    setTooltip({
      ref,
      text: text.length > 80 ? text.slice(0, 80).trimEnd() + '…' : text,
      x: rect.left + rect.width / 2,
      y: rect.top - 8,
    })
  }

  const handleVerseLeave = () => {
    tooltipTimeout.current = setTimeout(() => setTooltip(null), 120)
  }

  // ---------------------------------------------------------------------------
  // Derived
  // ---------------------------------------------------------------------------

  const selectedScroll = scrolls.find(c => c.id === selectedId)
  const isMemorizedView = selectedId === SYSTEM_SCROLL_ID
  const bookOrder = KJV_BOOKS.map(b => b.name).filter(n => bibleStructure[n])

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  return (
    <AppLayout>
      <div className="flex flex-1 overflow-hidden">

        {/* ---- Sidebar ---- */}
        <aside className="w-60 shrink-0 border-r border-zinc-800 flex flex-col">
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
                <div key={c.id}>
                  {renamingId === c.id ? (
                    // Inline rename input
                    <div className="px-3 py-2 flex flex-col gap-1.5">
                      <input
                        ref={renameInputRef}
                        value={renameValue}
                        onChange={e => { setRenameValue(e.target.value); setRenameError('') }}
                        onKeyDown={e => {
                          if (e.key === 'Enter') handleRenameScroll(c.id)
                          if (e.key === 'Escape') { setRenamingId(null); setRenameError('') }
                        }}
                        className="w-full bg-zinc-900 border border-zinc-700 rounded px-2 py-1 text-xs text-zinc-100 focus:outline-none focus:border-zinc-500"
                      />
                      {renameError && <p className="text-xs text-red-500">{renameError}</p>}
                      <div className="flex gap-1">
                        <button
                          onClick={() => handleRenameScroll(c.id)}
                          disabled={savingRename}
                          className="flex-1 text-xs py-0.5 rounded bg-zinc-700 text-zinc-200 hover:bg-zinc-600 transition-colors disabled:opacity-40"
                        >
                          {savingRename ? '...' : 'Save'}
                        </button>
                        <button
                          onClick={() => { setRenamingId(null); setRenameError('') }}
                          className="flex-1 text-xs py-0.5 rounded border border-zinc-700 text-zinc-500 hover:text-zinc-300 transition-colors"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : confirmDeleteId === c.id ? (
                    // Inline delete confirm
                    <div className="px-3 py-2 flex flex-col gap-1.5">
                      <p className="text-xs text-zinc-400">Delete "{c.name}"?</p>
                      <p className="text-xs text-zinc-600">Verses won't be deleted, only removed from this scroll.</p>
                      <div className="flex gap-1">
                        <button
                          onClick={() => handleDeleteScroll(c.id)}
                          disabled={deletingId === c.id}
                          className="flex-1 text-xs py-0.5 rounded bg-red-900 text-red-200 hover:bg-red-800 transition-colors disabled:opacity-40"
                        >
                          {deletingId === c.id ? '...' : 'Delete'}
                        </button>
                        <button
                          onClick={() => setConfirmDeleteId(null)}
                          className="flex-1 text-xs py-0.5 rounded border border-zinc-700 text-zinc-500 hover:text-zinc-300 transition-colors"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    // Normal scroll row
                    <div
                      className={`group flex items-center justify-between px-4 py-2.5 transition-colors ${
                        c.id === selectedId
                          ? 'bg-zinc-800 text-zinc-100'
                          : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200'
                      }`}
                    >
                      <button
                        className="flex-1 text-sm text-left truncate"
                        onClick={() => setSelectedId(c.id)}
                      >
                        {c.name}
                      </button>
                      {/* Only show rename/delete for non-"My Scroll" scrolls, or allow rename on My Scroll too */}
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={() => { setRenamingId(c.id); setRenameValue(c.name); setRenameError('') }}
                          className="text-zinc-600 hover:text-zinc-300 text-xs px-1"
                          title="Rename"
                          disabled={c.name === 'My Scroll'}
                        >
                          ✏️
                        </button>
                        <button
                          onClick={() => setConfirmDeleteId(c.id)}
                          className="text-zinc-600 hover:text-red-500 text-xs px-1"
                          title="Delete"
                          disabled={c.name === 'My Scroll'}
                        >
                          🗑
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))
            )}
          </nav>

          {/* Divider + Memorized Verses system scroll */}
          <div className="border-t border-zinc-800 pt-2 pb-1">
            <p className="px-4 py-1 text-xs text-zinc-700 uppercase tracking-wider">Default</p>
            <button
              onClick={() => setSelectedId(SYSTEM_SCROLL_ID)}
              className={`w-full text-left px-4 py-2.5 text-sm transition-colors ${
                isMemorizedView
                  ? 'bg-zinc-800 text-zinc-100'
                  : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200'
              }`}
            >
              Memorized Verses
            </button>
          </div>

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
                    if (e.key === 'Escape') { setShowNewScrollInput(false); setNewScrollName('') }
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

        {/* ---- Main panel ---- */}
        <main className="flex-1 flex flex-col overflow-y-auto">

          <div className="px-8 py-6 border-b border-zinc-800 flex items-center justify-between">
            <div>
              <h1 className="text-lg font-semibold text-zinc-100">
                {isMemorizedView ? 'Memorized Verses' : (selectedScroll?.name ?? '—')}
              </h1>
              <p className="text-sm text-zinc-500 mt-0.5">
                {isMemorizedView
                  ? 'All verses you\'ve practiced, mapped across the Bible'
                  : selectedScroll?.description ?? ''}
              </p>
            </div>
            {!isMemorizedView && !loadingVerses && (
              <span className="text-xs text-zinc-600 font-mono">
                {verses.length} {verses.length === 1 ? 'verse' : 'verses'}
              </span>
            )}
          </div>

          <div className="flex-1 px-8 py-6">

            {/* ---- Memorized Verses view ---- */}
            {isMemorizedView ? (
              loadingMemorized ? (
                <p className="text-zinc-600 text-sm">Loading...</p>
              ) : bookOrder.length === 0 ? (
                <p className="text-zinc-600 text-sm">No data loaded.</p>
              ) : (
                <div className="flex flex-col gap-0.5">
                  {bookOrder.map(book => {
                    const bookData = bookMap[book]
                    const memorizedCount = bookData?.totalMemorized ?? 0
                    const hasMemorized = memorizedCount > 0
                    const isBookExpanded = expandedBooks.has(book)
                    const chapterNums = Object.keys(bibleStructure[book] ?? {})
                      .map(Number).sort((a, b) => a - b)

                    return (
                      <div key={book}>
                        <button
                          onClick={() => toggleBook(book)}
                          className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm transition-colors ${
                            hasMemorized
                              ? 'text-zinc-300 hover:bg-zinc-900'
                              : 'text-zinc-700 hover:bg-zinc-900 hover:text-zinc-500'
                          }`}
                        >
                          <span className="flex items-center gap-2">
                            <span className={`text-xs transition-transform duration-150 inline-block ${isBookExpanded ? 'rotate-90' : ''}`}>▶</span>
                            <span className="font-medium">{book}</span>
                          </span>
                          {memorizedCount > 0 && (
                            <span className="text-xs font-mono text-green-700">{memorizedCount} memorized</span>
                          )}
                        </button>

                        {isBookExpanded && (
                          <div className="ml-5 mt-0.5 mb-1 flex flex-col gap-0.5">
                            {chapterNums.map(ch => {
                              const chData = bookData?.chapters[ch]
                              const chMemorized = chData?.memorized.size ?? 0
                              const totalVerses = bibleStructure[book][ch]
                              const chKey = `${book}-${ch}`
                              const isChExpanded = expandedChapters.has(chKey)

                              return (
                                <div key={ch}>
                                  <button
                                    onClick={() => toggleChapter(chKey)}
                                    className={`w-full flex items-center justify-between px-3 py-1.5 rounded text-xs transition-colors ${
                                      chMemorized > 0
                                        ? 'text-zinc-400 hover:bg-zinc-900'
                                        : 'text-zinc-700 hover:bg-zinc-900 hover:text-zinc-500'
                                    }`}
                                  >
                                    <span className="flex items-center gap-2">
                                      <span className={`transition-transform duration-150 inline-block ${isChExpanded ? 'rotate-90' : ''}`}>▶</span>
                                      <span>Chapter {ch}</span>
                                    </span>
                                    <span className={`font-mono ${chMemorized > 0 ? 'text-green-800' : 'text-zinc-800'}`}>
                                      {chMemorized}/{totalVerses}
                                    </span>
                                  </button>

                                  {isChExpanded && (
                                    <div className="ml-5 mt-2 mb-3 flex flex-wrap gap-1.5">
                                      {Array.from({ length: totalVerses }, (_, idx) => {
                                        const vNum = idx + 1
                                        const isMemorized = chData?.memorized.has(vNum) ?? false
                                        const vData = chData?.verseData[vNum]

                                        return (
                                          <div
                                            key={vNum}
                                            onClick={() => {
                                              if (vData) navigate(
                                                `/practice/${encodeURIComponent(vData.reference)}/${vData.translation}`
                                              )
                                            }}
                                            onMouseEnter={e => vData && handleVerseHover(e, vData.reference, vData.text)}
                                            onMouseLeave={handleVerseLeave}
                                            className={`w-8 h-8 flex items-center justify-center rounded text-xs font-mono transition-colors select-none ${
                                              isMemorized
                                                ? 'bg-green-900/50 border border-green-700/60 text-green-300 cursor-pointer hover:bg-green-800/60'
                                                : 'border border-zinc-800 text-zinc-700 cursor-default'
                                            }`}
                                          >
                                            {vNum}
                                          </div>
                                        )
                                      })}
                                    </div>
                                  )}
                                </div>
                              )
                            })}
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              )

            ) : (

              /* ---- Regular scroll view ---- */
              !selectedId ? (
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
                        <div className="flex items-start justify-between gap-4">
                          <button
                            onClick={() => setExpandedVerseId(isExpanded ? null : v.id)}
                            className="flex-1 text-left group"
                          >
                            <span className="block text-sm font-semibold text-zinc-300 group-hover:text-zinc-100 transition-colors">
                              {v.reference}
                              <span className="ml-2 text-xs text-zinc-600 font-normal">{v.translation}</span>
                            </span>
                            {!isExpanded ? (
                              <span className="block text-sm text-zinc-600 mt-0.5 font-mono">{preview}</span>
                            ) : (
                              <span className="block text-sm text-zinc-400 mt-2 font-mono leading-relaxed">{v.text}</span>
                            )}
                          </button>
                          <div className="flex items-center gap-2 shrink-0 pt-0.5">
                            <button
                              onClick={() => navigate(`/practice/${encodeURIComponent(v.reference)}/${v.translation}`)}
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
              )
            )}
          </div>
        </main>
      </div>

      {/* Verse hover tooltip */}
      {tooltip && (
        <div
          className="fixed z-50 pointer-events-none"
          style={{ left: tooltip.x, top: tooltip.y, transform: 'translate(-50%, -100%)' }}
        >
          <div className="bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 shadow-xl max-w-xs">
            <p className="text-xs font-semibold text-zinc-300 mb-0.5">{tooltip.ref}</p>
            <p className="text-xs text-zinc-500 font-mono leading-relaxed">{tooltip.text}</p>
          </div>
        </div>
      )}
    </AppLayout>
  )
}