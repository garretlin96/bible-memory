import React, { useState, useEffect, useRef } from 'react'
import { search } from '../lib/bible'
import { getAvailableTranslations } from '../lib/bible'
import type { SearchResult } from '../lib/bible'
import { supabase } from '../lib/supabase'
import { useNavigate } from 'react-router-dom'

interface SavedState {
  [verseReference: string]: boolean
}

export default function VerseSearch() {
  const [query, setQuery] = useState('')
  const [translation, setTranslation] = useState('KJV')
  const [results, setResults] = useState<SearchResult[]>([])
  const [searching, setSearching] = useState(false)
  const [saved, setSaved] = useState<SavedState>({})
  const [saving, setSaving] = useState<string | null>(null)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const translations = getAvailableTranslations()
  const navigate = useNavigate()

  useEffect(() => {
    if (!query.trim()) {
      setResults([])
      return
    }
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(async () => {
      setSearching(true)
      const res = await search(query, translation)
      setResults(res)
      setSearching(false)
    }, 300)
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current)
    }
  }, [query, translation])

  const handleSave = async (result: SearchResult) => {
    const { verse } = result
    setSaving(verse.reference)

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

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

    if (verseError || !verseRow) {
      setSaving(null)
      return
    }

    let { data: collection } = await supabase
      .from('collections')
      .select('id')
      .eq('user_id', user.id)
      .eq('name', 'My Scrolls')
      .single()

    if (!collection) {
      const { data: newCollection } = await supabase
        .from('collections')
        .insert({ user_id: user.id, name: 'My Scrolls' })
        .select()
        .single()
      collection = newCollection
    }

    if (!collection) {
      setSaving(null)
      return
    }

    await supabase
      .from('collection_verses')
      .upsert(
        { collection_id: collection.id, verse_id: verseRow.id },
        { onConflict: 'collection_id,verse_id' }
      )

    setSaved(prev => ({ ...prev, [verse.reference]: true }))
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

    // Try exact phrase match first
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

    // Try matching the longest contiguous subsequence of query words in the verse
    const queryTokens = queryLower.replace(/[^a-z0-9\s]/g, '').split(/\s+/).filter(Boolean)
    const textWords = text.split(/\s+/)
    const textWordsLower = textLower.split(/\s+/)

    let bestStart = -1
    let bestLen = 0

    for (let i = 0; i < textWordsLower.length; i++) {
      for (let qStart = 0; qStart < queryTokens.length; qStart++) {
        let matchLen = 0
        while (
          i + matchLen < textWordsLower.length &&
          qStart + matchLen < queryTokens.length
        ) {
          const tw = textWordsLower[i + matchLen].replace(/[^a-z0-9]/g, '')
          const qw = queryTokens[qStart + matchLen]
          const score = fuzzyWordScore(qw, tw)
          if (score < 0.6) break
          matchLen++
        }
        if (matchLen > bestLen) {
          bestLen = matchLen
          bestStart = i
        }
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

    // Fall back to individual whole-word highlights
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

      {searching && (
        <p className="text-zinc-600 text-sm">Searching...</p>
      )}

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
              {/* Verse reference + text */}
              <div>
                <p className="text-sm font-semibold text-zinc-300 mb-1">
                  {result.verse.reference}
                </p>
                <p className="text-sm text-zinc-500 leading-relaxed">
                  {highlightMatches(result.verse.text, result.matchedWords ?? [], query)}
                </p>
              </div>

              {/* Actions row */}
              <div className="flex items-center justify-between pt-1">
                <span className="text-xs text-zinc-700">
                  {saved[result.verse.reference] ? '✓ Added to scroll' : 'Not in scroll'}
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
                  <button
                    onClick={() => handleSave(result)}
                    disabled={!!saved[result.verse.reference] || saving === result.verse.reference}
                    className={`text-xs px-3 py-1 rounded-full border transition-colors ${
                      saved[result.verse.reference]
                        ? 'border-green-800 text-green-600 cursor-default'
                        : 'border-zinc-700 text-zinc-400 hover:border-zinc-500 hover:text-zinc-200'
                    }`}
                  >
                    {saving === result.verse.reference
                      ? 'Saving...'
                      : saved[result.verse.reference]
                      ? '✓ Saved'
                      : '+ Add'}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}