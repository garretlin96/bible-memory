import { findBookByAlias } from './books'
import { getProvider, getAvailableTranslations } from './registry'
import type { VerseResult, CanonicalRef } from './types'

export type { VerseResult }
export type { TranslationCode } from './registry'
export { getAvailableTranslations }
export { search } from './search'
export type { SearchResult } from './search'

function parseReference(reference: string): CanonicalRef | null {
  const match = reference.trim().match(/^(.+?)\s+(\d+):(\d+)$/)
  if (!match) return null

  const [, bookInput, chapterStr, verseStr] = match
  const book = findBookByAlias(bookInput)
  if (!book) return null

  return {
    bookIndex: book.index,
    chapter: parseInt(chapterStr),
    verseNum: parseInt(verseStr),
  }
}

export async function lookupVerse(
  reference: string,
  translation: string = 'KJV'
): Promise<VerseResult | null> {
  const ref = parseReference(reference)
  if (!ref) return null

  const provider = getProvider(translation)
  if (!provider) return null

  return provider.lookupVerse(ref)
}