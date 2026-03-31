import { BOOKS, findBookByAlias } from './books'
import { getProvider } from './registry'
import type { VerseResult, CanonicalRef } from './types'

const REFERENCE_PATTERN = /^(.+?)\s+(\d+):(\d+)$/
const CHAPTER_PATTERN = /^(.+?)\s+(\d+)$/

export interface SearchResult {
  verse: VerseResult
  score: number
  matchedWords: string[]
}

function isReferenceQuery(query: string): boolean {
  return REFERENCE_PATTERN.test(query.trim())
}

function isChapterQuery(query: string): boolean {
  return CHAPTER_PATTERN.test(query.trim()) &&
    findBookByAlias(query.trim().match(CHAPTER_PATTERN)![1]) !== null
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

  const ref: CanonicalRef = {
    bookIndex: book.index,
    chapter: parseInt(chapterStr),
    verseNum: parseInt(verseStr),
  }

  const verse = await provider.lookupVerse(ref)
  if (!verse) return []

  return [{ verse, score: 1, matchedWords: [] }]
}

async function searchByChapter(
  query: string,
  translation: string
): Promise<SearchResult[]> {
  const match = query.trim().match(CHAPTER_PATTERN)
  if (!match) return []

  const [, bookInput, chapterStr] = match
  const book = findBookByAlias(bookInput)
  if (!book) return []

  const provider = getProvider(translation)
  if (!provider) return []

  const chapter = parseInt(chapterStr)
  const results: SearchResult[] = []

  // Fetch up to 30 verses from the chapter
  for (let v = 1; v <= 30; v++) {
    const verse = await provider.lookupVerse({
      bookIndex: book.index,
      chapter,
      verseNum: v,
    })
    if (!verse) break
    results.push({ verse, score: 1, matchedWords: [] })
  }

  return results
}

async function searchByKeyword(
  query: string,
  translation: string,
  maxResults = 20
): Promise<SearchResult[]> {
  const provider = getProvider(translation)
  if (!provider) return []

  const STOP_WORDS = new Set(['the','a','an','and','or','but','in','on','at',
    'to','for','of','with','is','was','are','were','be','been','that','this',
    'it','he','she','they','we','you','i','his','her','their','our','my','thy',
    'shall','will','have','had','has','not','no','so','as','by','from','unto'])

  const queryWords = query.toLowerCase()
    .replace(/[^a-z0-9\s]/g, '')
    .split(/\s+/)
    .filter(w => w.length > 2 && !STOP_WORDS.has(w))

  if (queryWords.length === 0) return []

  // Use bulk access if available (local providers), otherwise skip for now
  const allVerses = provider.getAllVerses?.()
  if (!allVerses) return []

  const results: SearchResult[] = []

  for (const verse of allVerses) {
    const verseText = verse.text.toLowerCase()
    const matched = queryWords.filter(w => verseText.includes(w))
    if (matched.length === 0) continue

    let score = matched.length / queryWords.length
    if (verseText.includes(query.toLowerCase())) score += 0.5

    results.push({ verse, score, matchedWords: matched })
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

  if (isReferenceQuery(trimmed)) {
    return searchByReference(trimmed, translation)
  }

  if (isChapterQuery(trimmed)) {
    return searchByChapter(trimmed, translation)
  }

  return searchByKeyword(trimmed, translation, maxResults)
}