// Canonical book index (0-based, Genesis=0 ... Revelation=65)
// All translation providers receive this — no abbreviation coupling
export interface CanonicalRef {
  bookIndex: number
  chapter: number
  verseNum: number
}

export interface VerseResult {
  reference: string
  text: string
  translation: string
  book: string
  chapter: number
  verseNum: number
}

export interface TranslationProvider {
  code: string
  name: string
  isLocal: boolean
  lookupVerse: (ref: CanonicalRef) => Promise<VerseResult | null>
  // Optional: bulk access for local providers (much faster for search)
  getAllVerses?: () => VerseResult[]
}