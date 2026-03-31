import { BOOKS, findBookByAlias } from './books'
import { getProvider } from './registry'
import type { VerseResult, CanonicalRef } from './types'

// TODO: Replace keyword search with pgvector semantic search for better fuzzy matching.
// Current heuristic scoring works well for exact references and phrases but struggles
// with partial/misspelled queries. See: https://supabase.com/docs/guides/ai/vector-embeddings

const REFERENCE_PATTERN = /^(.+?)\s+(\d+):(\d+)$/
const PARTIAL_REFERENCE_PATTERN = /^(.+?)\s+(\d+):?$/
const CHAPTER_PATTERN = /^(.+?)\s+(\d+)$/

export interface SearchResult {
  verse: VerseResult
  score: number
  matchedWords: string[]
}

const STOP_WORDS = new Set([
  'the','a','an','and','or','but','in','on','at','to','for','of','with',
  'is','was','are','were','be','been','that','this','it','he','she','they',
  'we','you','i','his','her','their','our','my','thy','shall','will','have',
  'had','has','not','no','so','as','by','from','unto','thee','thou','ye',
  'him','them','me','us','whom','which','who','what','there','then','when',
])

function isReferenceQuery(query: string): boolean {
  return REFERENCE_PATTERN.test(query.trim())
}

function isPartialReferenceQuery(query: string): boolean {
  const match = query.trim().match(PARTIAL_REFERENCE_PATTERN)
  if (!match) return false
  return findBookByAlias(match[1]) !== null
}

function isChapterQuery(query: string): boolean {
  const match = query.trim().match(CHAPTER_PATTERN)
  if (!match) return false
  return findBookByAlias(match[1]) !== null
}

function isBookOnlyQuery(query: string): boolean {
  const trimmed = query.trim()
  if (/\d/.test(trimmed)) return false
  return findBookByAlias(trimmed) !== null
}

function wholeWordMatch(text: string, word: string): boolean {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(`\\b${escaped}\\b`, 'i').test(text)
}

// Levenshtein distance for fuzzy single-word matching
function levenshtein(a: string, b: string): number {
  const m = a.length, n = b.length
  const dp: number[][] = Array.from({ length: m + 1 }, (_, i) =>
    Array.from({ length: n + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0))
  )
  for (let i = 1; i <= m; i++)
    for (let j = 1; j <= n; j++)
      dp[i][j] = a[i-1] === b[j-1]
        ? dp[i-1][j-1]
        : 1 + Math.min(dp[i-1][j], dp[i][j-1], dp[i-1][j-1])
  return dp[m][n]
}

function fuzzyWordScore(queryWord: string, verseWord: string): number {
  if (verseWord === queryWord) return 1
  if (verseWord.startsWith(queryWord) || queryWord.startsWith(verseWord)) {
    const longer = Math.max(verseWord.length, queryWord.length)
    const shorter = Math.min(verseWord.length, queryWord.length)
    return shorter / longer
  }
  const dist = levenshtein(queryWord, verseWord)
  const maxLen = Math.max(queryWord.length, verseWord.length)
  const similarity = 1 - dist / maxLen
  return similarity > 0.6 ? similarity * 0.7 : 0
}

async function searchByReference(
  query: string,
  translation: string
): Promise<SearchResult[]> {
  const match = query.trim().match(REFERENCE_PATTERN)
  if (!match) return []
  const [, bookInput, chapterStr, verseStr] = match
  const book = findBookByAlias(bookInput)
  if (!book) return []
  const provider = getProvider(translation)
  if (!provider) return []
  const verse = await provider.lookupVerse({
    bookIndex: book.index,
    chapter: parseInt(chapterStr),
    verseNum: parseInt(verseStr),
  })
  if (!verse) return []
  return [{ verse, score: 1, matchedWords: [] }]
}

async function searchByChapter(
  query: string,
  translation: string
): Promise<SearchResult[]> {
  const match = query.trim().match(CHAPTER_PATTERN) ||
                query.trim().match(PARTIAL_REFERENCE_PATTERN)
  if (!match) return []
  const [, bookInput, chapterStr] = match
  const book = findBookByAlias(bookInput)
  if (!book) return []
  const provider = getProvider(translation)
  if (!provider) return []
  const chapter = parseInt(chapterStr)
  const results: SearchResult[] = []
  for (let v = 1; v <= 200; v++) {
    const verse = await provider.lookupVerse({ bookIndex: book.index, chapter, verseNum: v })
    if (!verse) break
    results.push({ verse, score: 1, matchedWords: [] })
  }
  return results
}

async function searchByBook(
  query: string,
  translation: string
): Promise<SearchResult[]> {
  return searchByChapter(`${query} 1`, translation)
}

async function searchByKeyword(
  query: string,
  translation: string,
  maxResults = 20
): Promise<SearchResult[]> {
  const provider = getProvider(translation)
  if (!provider) return []
  const allVerses = provider.getAllVerses?.()
  if (!allVerses) return []

  const queryLower = query.toLowerCase()
  const queryWords = queryLower
    .replace(/[^a-z0-9\s]/g, '')
    .split(/\s+/)
    .filter(w => w.length > 2 && !STOP_WORDS.has(w))

  if (queryWords.length === 0) return []

  const results: SearchResult[] = []

  for (const verse of allVerses) {
    const verseText = verse.text.toLowerCase()
    const verseWords = verseText.replace(/[^a-z0-9\s]/g, '').split(/\s+/)

    // For each query word, find the best matching verse word score
    const wordScores = queryWords.map(qw => {
    const exactMatch = wholeWordMatch(verseText, qw)
    if (exactMatch) return { word: qw, score: 1.0, exact: true }
    const bestFuzzy = verseWords.reduce((best, vw) => {
        const s = fuzzyWordScore(qw, vw)
        return s > best ? s : best
    }, 0)
    return { word: qw, score: bestFuzzy, exact: false }
    })

    if (wordScores.every(ws => ws.score === 0)) continue

    const exactCount = wordScores.filter(ws => ws.exact).length
    const matchedWords = wordScores
    .filter(ws => ws.score > 0.5)
    .map(ws => ws.word)

    // Base score: weighted average — exact matches count full, fuzzy partial
    const exactScore = exactCount / queryWords.length
    const fuzzyScore = wordScores
    .filter(ws => !ws.exact)
    .reduce((sum, ws) => sum + ws.score, 0) / queryWords.length
    let score = exactScore + fuzzyScore * 0.5

    // Strong bonus: majority of words matched exactly
    if (exactCount >= Math.ceil(queryWords.length * 0.5)) score += 0.5

    // Extra bonus: ALL non-stop words matched exactly except at most one
    if (exactCount >= queryWords.length - 1) score += 0.8

    // Bonus: the one non-exact word has high fuzzy score (typo/near-miss case)
    const nonExact = wordScores.filter(ws => !ws.exact)
    if (nonExact.length === 1 && nonExact[0].score > 0.7) score += 0.4

    // Bonus: exact full phrase
    if (verseText.includes(queryLower)) score += 1.0

    // Proximity bonus — this is the tiebreaker for close queries
    if (matchedWords.length > 1) {
    const positions = matchedWords.map(w =>
        verseWords.findIndex(vw => fuzzyWordScore(w, vw) > 0.6)
    ).filter(p => p >= 0)
    if (positions.length > 1) {
        const span = Math.max(...positions) - Math.min(...positions)
        // Strong proximity bonus — words close together means phrase-like match
        if (span <= 3) score += 1.2
        else if (span <= 6) score += 0.8
        else if (span <= 10) score += 0.3
        else score -= 0.2  // Penalize widely scattered matches
    }
    }

    results.push({ verse, score, matchedWords })
  }

  return results
    .sort((a, b) => b.score - a.score)
    .slice(0, maxResults)
}

export async function search(
  query: string,
  translation: string = 'KJV',
  maxResults = 20
): Promise<SearchResult[]> {
  const trimmed = query.trim()
  if (!trimmed) return []
  if (isReferenceQuery(trimmed)) return searchByReference(trimmed, translation)
  if (isPartialReferenceQuery(trimmed)) return searchByChapter(trimmed, translation)
  if (isChapterQuery(trimmed)) return searchByChapter(trimmed, translation)
  if (isBookOnlyQuery(trimmed)) return searchByBook(trimmed, translation)
  return searchByKeyword(trimmed, translation, maxResults)
}