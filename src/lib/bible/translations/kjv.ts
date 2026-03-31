import type { TranslationProvider, VerseResult, CanonicalRef } from '../types'
import { BOOKS } from '../books'
import kjvData from '../../../data/kjv.json'

// KJV dataset abbreviations in canonical order (Genesis=0 ... Revelation=65)
const KJV_ABBREVS: Record<number, string> = {
  0:  'gn',  1:  'ex',  2:  'lv',  3:  'nm',  4:  'dt',
  5:  'js',  6:  'jud', 7:  'rt',  8:  '1sm', 9:  '2sm',
  10: '1kgs',11: '2kgs',12: '1ch', 13: '2ch', 14: 'ezr',
  15: 'ne',  16: 'et',  17: 'job', 18: 'ps',  19: 'prv',
  20: 'ec',  21: 'so',  22: 'is',  23: 'jr',  24: 'lm',
  25: 'ez',  26: 'dn',  27: 'ho',  28: 'jl',  29: 'am',
  30: 'ob',  31: 'jn',  32: 'mi',  33: 'na',  34: 'hk',
  35: 'zp',  36: 'hg',  37: 'zc',  38: 'ml',
  39: 'mt',  40: 'mk',  41: 'lk',  42: 'jo',  43: 'act',
  44: 'rm',  45: '1co', 46: '2co', 47: 'gl',  48: 'eph',
  49: 'ph',  50: 'cl',  51: '1ts', 52: '2ts', 53: '1tm',
  54: '2tm', 55: 'tt',  56: 'phm', 57: 'hb',  58: 'jm',
  59: '1pe', 60: '2pe', 61: '1jo', 62: '2jo', 63: '3jo',
  64: 'jd',  65: 're'
}

const books = kjvData as Array<{ abbrev: string; chapters: string[][] }>

async function lookupVerse(ref: CanonicalRef): Promise<VerseResult | null> {
  const abbrev = KJV_ABBREVS[ref.bookIndex]
  if (!abbrev) return null

  const book = books.find(b => b.abbrev === abbrev)
  if (!book) return null

  const chapterData = book.chapters[ref.chapter - 1]
  if (!chapterData) return null

  const text = chapterData[ref.verseNum - 1]
  if (!text) return null

  const bookName = BOOKS[ref.bookIndex].name

  return {
    reference: `${bookName} ${ref.chapter}:${ref.verseNum}`,
    text,
    translation: 'KJV',
    book: bookName,
    chapter: ref.chapter,
    verseNum: ref.verseNum,
  }
}

function getAllVerses(): VerseResult[] {
  const results: VerseResult[] = []
  books.forEach((book, bookIndex) => {
    book.chapters.forEach((chapter, chapterIndex) => {
      chapter.forEach((text, verseIndex) => {
        results.push({
          reference: `${BOOKS[bookIndex].name} ${chapterIndex + 1}:${verseIndex + 1}`,
          text,
          translation: 'KJV',
          book: BOOKS[bookIndex].name,
          chapter: chapterIndex + 1,
          verseNum: verseIndex + 1,
        })
      })
    })
  })
  console.log('getAllVerses total:', results.length)
  return results
}

export const kjvProvider: TranslationProvider = {
  code: 'KJV',
  name: 'King James Version',
  isLocal: true,
  lookupVerse,
  getAllVerses,
}