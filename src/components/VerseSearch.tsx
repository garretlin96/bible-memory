import React, { useState, useEffect, useRef } from 'react'
import { search } from '../lib/bible'
import { getAvailableTranslations } from '../lib/bible'
import type { SearchResult } from '../lib/bible'
import { supabase } from '../lib/supabase'
import { useNavigate } from 'react-router-dom'

interface SavedState {
  [verseReference: string]: string  // reference -> scroll name it was saved to
}

interface ScrollOption {
  id: string
  name: string
}

export default function VerseSearch() {
  const [query, setQuery] = useState('')
  const [translation, setTranslation] = useState('KJV')
  const [results, setResults] = useState<SearchResult[]>([])
  const [searching, setSearching] = useState(false)
  const [saved, setSaved] = useState<SavedState>({})
  const [saving, setSaving] = useState<string | null>(null)

  // Scroll selector state
  const [scrolls, setScrolls] = useState<ScrollOption[]>([])
  const [selectedScrollId, setSelectedScrollId] = useState<string | null>(null)
  const [showScrollPicker, setShowScrollPicker] = useState<string | null>(null)  // verse reference
  const [loadingScrolls, setLoadingScrolls] = useState(false)
  const pickerRef = useRef<HTMLDivElement>(null)

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const translations = getAvailableTranslations()
  const navigate = useNavigate()

  // Load user's scrolls for the picker
  useEffect(() => {
    const fetchScrolls = async () => {
      setLoadingScrolls(true)
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { setLoadingScrolls(false); return }

      const { data } = await supabase
        .from('collections')
        .select('id, name')
        .eq('user_id', user.id)
        .order('name')

      if (data) {
        const sorted = [
          ...data.filter(c => c.name === 'My Scroll'),
          ...data.filter(c => c.name !== 'My Scroll'),
        ]
        setScrolls(sorted)
        if (sorted.length > 0) setSelectedScrollId(sorted[0].id)
      }
      setLoadingScrolls(false)
    }
    fetchScrolls()
  }, [])

  // Close picker on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) {
        setShowScrollPicker(null)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  useEffect(() => {
    if (!query.trim()) { setResults([]); return }
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(async () => {
      setSearching(true)
      const res = await search(query, translation)
      setResults(res)
      setSearching(false)
    }, 300)
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current) }
  }, [query, translation])

  const handleSave = async (result: SearchResult, scrollId?: string) => {
    const { verse } = result
    const targetScrollId = scrollId ?? selectedScrollId
    setSaving(verse.reference)
    setShowScrollPicker(null)

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { setSaving(null); return }

    const { data: verseRow, error: verseError } = await supabase
      .from('verses')
      .upsert({
        reference: verse.reference,
        translation: verse.translation,
        text: verse.text,
        book: verse.book,
        chapter: verse.chapter,
        verse_start: verse.verseNum,
      }, { onConflict: 'reference,translation' })
      .select()
      .single()

    if (verseError || !verseRow) { setSaving(null); return }

    // If no scroll selected, create/find "My Scroll"
    let collectionId = targetScrollId
    if (!collectionId) {
      let { data: collection } = await supabase
        .from('collections')
        .select('id')
        .eq('user_id', user.id)
        .eq('name', 'My Scroll')
        .single()

      if (!collection) {
        const { data: newCollection } = await supabase
          .from('collections')
          .insert({ user_id: user.id, name: 'My Scroll' })
          .select()
          .single()
        collection = newCollection
      }

      if (!collection) { setSaving(null); return }
      collectionId = collection.id
    }

    await supabase
      .from('collection_verses')
      .upsert(
        { collection_id: collectionId, verse_id: verseRow.id },
        { onConflict: 'collection_id,verse_id' }
      )

    const scrollName = scrolls.find(s => s.id === collectionId)?.name ?? 'My Scroll'
    setSaved(prev => ({ ...prev, [verse.reference]: scrollName }))
    setSaving(null)
  }

  function fuzzyWordScore(a: string, b: string): number {
    if (a === b) return 1
    if (b.startsWith(a) || a.startsWith(b)) {
      return Math.min(a.length, b.length) / Math.max(a.length, b.length)
    }
    const m = a.length, n = b.length
    const dp: number[][] = Array.from({ length: m + 1 }, (_, i) =>
      Array.from({ length: n + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0))
    )
    for (let i = 1; i <= m; i++)
      for (let j = 1; j <= n; j++)
        dp[i][j] = a[i-1] === b[j-1]
          ? dp[i-1][j-1]
          : 1 + Math.min(dp[i-1][j], dp[i][j-1], dp[i-1][j-1])
    const dist = dp[m][n]
    const similarity = 1 - dist / Math.max(m, n)
    return similarity > 0.6 ? similarity : 0
  }

  function highlightMatches(text: string, matchedWords: string[], query: string): React.ReactNode {
    const queryLower = query.trim().toLowerCase()
    const textLower = text.toLowerCase()

    if (queryLower.length > 3 && textLower.includes(queryLower)) {
      const idx = textLower.indexOf(queryLower)
      return (
        <>
          {text.slice(0, idx)}
          <mark className="bg-transparent text-zinc-100 font-medium">
            {text.slice(idx, idx + queryLower.length)}
          </mark>
          {text.slice(idx + queryLower.length)}
        </>
      )
    }

    const queryTokens = queryLower.replace(/[^a-z0-9\s]/g, '').split(/\s+/).filter(Boolean)
    const textWords = text.split(/\s+/)
    const textWordsLower = textLower.split(/\s+/)
    let bestStart = -1, bestLen = 0

    for (let i = 0; i < textWordsLower.length; i++) {
      for (let qStart = 0; qStart < queryTokens.length; qStart++) {
        let matchLen = 0
        while (
          i + matchLen < textWordsLower.length &&
          qStart + matchLen < queryTokens.length
        ) {
          const tw = textWordsLower[i + matchLen].replace(/[^a-z0-9]/g, '')
          const score = fuzzyWordScore(queryTokens[qStart + matchLen], tw)
          if (score < 0.6) break
          matchLen++
        }
        if (matchLen > bestLen) { bestLen = matchLen; bestStart = i }
      }
    }

    if (bestStart >= 0 && bestLen > 0) {
      const before = textWords.slice(0, bestStart).join(' ')
      const matched = textWords.slice(bestStart, bestStart + bestLen).join(' ')
      const after = textWords.slice(bestStart + bestLen).join(' ')
      return (
        <>
          {before}{before ? ' ' : ''}
          <mark className="bg-transparent text-zinc-100 font-medium">{matched}</mark>
          {after ? ' ' : ''}{after}
        </>
      )
    }

    if (matchedWords.length === 0) return <>{text}</>
    const pattern = new RegExp(
      `\\b(${matchedWords.map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})\\b`,
      'gi'
    )
    const parts = text.split(pattern)
    return (
      <>
        {parts.map((part, i) =>
          matchedWords.some(w => w.toLowerCase() === part.toLowerCase())
            ? <mark key={i} className="bg-transparent text-zinc-100 font-medium">{part}</mark>
            : <span key={i}>{part}</span>
        )}
      </>
    )
  }

  const selectedScrollName = scrolls.find(s => s.id === selectedScrollId)?.name ?? 'My Scroll'

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h2 className="text-xl font-semibold mb-1">Verses</h2>
        <p className="text-zinc-500 text-sm">Search by reference, phrase, or keywords</p>
      </div>

      <div className="flex gap-2">
        <input
          type="text"
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder="Search verses by reference, phrase, or words..."
          className="flex-1 bg-zinc-900 border border-zinc-700 rounded px-4 py-2.5 text-zinc-100 placeholder-zinc-600 focus:outline-none focus:border-zinc-500 transition-colors text-sm font-mono"
          autoFocus
        />
        <select
          value={translation}
          onChange={e => setTranslation(e.target.value)}
          className="bg-zinc-900 border border-zinc-700 rounded px-3 py-2.5 text-zinc-400 text-sm focus:outline-none focus:border-zinc-500 transition-colors"
        >
          {translations.map(t => (
            <option key={t.code} value={t.code}>{t.code}</option>
          ))}
        </select>
      </div>

      {/* Active scroll indicator */}
      {scrolls.length > 0 && (
        <div className="flex items-center gap-2 text-xs text-zinc-600">
          <span>Adding to:</span>
          <select
            value={selectedScrollId ?? ''}
            onChange={e => setSelectedScrollId(e.target.value)}
            className="bg-transparent border border-zinc-800 rounded px-2 py-0.5 text-zinc-400 text-xs focus:outline-none focus:border-zinc-600 transition-colors"
          >
            {scrolls.map(s => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </div>
      )}

      {searching && <p className="text-zinc-600 text-sm">Searching...</p>}

      {!searching && query.trim() && results.length === 0 && (
        <p className="text-zinc-600 text-sm">No verses found for "{query}"</p>
      )}

      {results.length > 0 && (
        <div className="flex flex-col gap-2">
          {results.map(result => (
            <div
              key={result.verse.reference}
              className="border border-zinc-800 rounded-lg px-4 py-3 flex flex-col gap-2 hover:border-zinc-700 transition-colors"
            >
              <div>
                <p className="text-sm font-semibold text-zinc-300 mb-1">{result.verse.reference}</p>
                <p className="text-sm text-zinc-500 leading-relaxed">
                  {highlightMatches(result.verse.text, result.matchedWords ?? [], query)}
                </p>
              </div>

              <div className="flex items-center justify-between pt-1">
                <span className="text-xs text-zinc-700">
                  {saved[result.verse.reference]
                    ? `✓ Added to ${saved[result.verse.reference]}`
                    : 'Not in scroll'}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => navigate(
                      `/practice/${encodeURIComponent(result.verse.reference)}/${result.verse.translation}`
                    )}
                    className="text-xs px-3 py-1 rounded-full border border-zinc-700 text-zinc-400 hover:border-zinc-500 hover:text-zinc-200 transition-colors"
                  >
                    Practice
                  </button>

                  {/* Add button — shows scroll picker dropdown if multiple scrolls */}
                  <div className="relative" ref={showScrollPicker === result.verse.reference ? pickerRef : null}>
                    {saved[result.verse.reference] ? (
                      <span className="text-xs px-3 py-1 rounded-full border border-green-800 text-green-600">
                        ✓ Saved
                      </span>
                    ) : scrolls.length > 1 ? (
                      // Split button: quick-add to selected scroll, or open picker
                      <div className="flex items-stretch rounded-full border border-zinc-700 overflow-hidden">
                        <button
                          onClick={() => handleSave(result)}
                          disabled={saving === result.verse.reference}
                          className="text-xs px-3 py-1 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 transition-colors"
                        >
                          {saving === result.verse.reference ? '...' : `+ ${selectedScrollName}`}
                        </button>
                        <button
                          onClick={() => setShowScrollPicker(
                            showScrollPicker === result.verse.reference ? null : result.verse.reference
                          )}
                          className="text-xs px-2 py-1 border-l border-zinc-700 text-zinc-600 hover:text-zinc-300 hover:bg-zinc-800 transition-colors"
                          title="Choose scroll"
                        >
                          ▾
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => handleSave(result)}
                        disabled={saving === result.verse.reference}
                        className="text-xs px-3 py-1 rounded-full border border-zinc-700 text-zinc-400 hover:border-zinc-500 hover:text-zinc-200 transition-colors"
                      >
                        {saving === result.verse.reference ? '...' : '+ Add'}
                      </button>
                    )}

                    {/* Scroll picker dropdown */}
                    {showScrollPicker === result.verse.reference && (
                      <div className="absolute right-0 top-8 z-20 bg-zinc-900 border border-zinc-700 rounded-lg shadow-xl py-1 min-w-36">
                        {scrolls.map(s => (
                          <button
                            key={s.id}
                            onClick={() => handleSave(result, s.id)}
                            className="w-full text-left px-3 py-2 text-xs text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200 transition-colors"
                          >
                            {s.name}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}