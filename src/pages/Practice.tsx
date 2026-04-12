import { useEffect, useState, useRef, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { lookupVerse } from '../lib/bible'
import { supabase } from '../lib/supabase'
import type { VerseResult } from '../lib/bible'
import { calculatePoints, NEW_VERSE_BONUS } from '../lib/points'
import MannaCelebration from '../components/MannaCelebration'

type WordState = 'pending' | 'active' | 'correct' | 'incorrect'

type CharResult = 'correct' | 'incorrect'

interface WordData {
  word: string
  normal: string
  state: WordState
  typed: string
  charResults: CharResult[]
}

type PracticeStatus = 'idle' | 'typing' | 'complete'

function normalize(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]/g, '')
}

function buildCharResults(word: string, typed: string): CharResult[] {
  let typedIndex = 0
  return word.split('').map(char => {
    const isPunct = /[^a-z0-9]/i.test(char)
    if (isPunct) return 'correct'
    const t = typed[typedIndex++]
    if (t === undefined) return 'incorrect'
    return t.toLowerCase() === char.toLowerCase() ? 'correct' : 'incorrect'
  })
}

export default function Practice() {
  const { reference, translation } = useParams<{
    reference: string
    translation: string
  }>()
  const navigate = useNavigate()

  const [verse, setVerse] = useState<VerseResult | null>(null)
  const [words, setWords] = useState<WordData[]>([])
  const [currentIndex, setCurrentIndex] = useState(0)
  const [currentInput, setCurrentInput] = useState('')
  const [status, setStatus] = useState<PracticeStatus>('idle')
  const [startTime, setStartTime] = useState<number | null>(null)
  const [endTime, setEndTime] = useState<number | null>(null)
  const [errorCount, setErrorCount] = useState(0)
  const [saved, setSaved] = useState(false)
  const [pointsEarned, setPointsEarned] = useState(0)
  const [isNewVerse, setIsNewVerse] = useState(false)
  const [mannaActive, setMannaActive] = useState(false)

  const inputRef = useRef<HTMLInputElement>(null)
  const activeWordRef = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    if (!reference || !translation) return
    lookupVerse(decodeURIComponent(reference), translation).then(result => {
      if (!result) return
      setVerse(result)
      setWords(
        result.text
          .split(/\s+/)
          .filter(Boolean)
          .map(word => ({ word, normal: normalize(word), state: 'pending', typed: '', charResults: [] }))
      )
    })
  }, [reference, translation])

  useEffect(() => {
    activeWordRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }, [currentIndex])

  useEffect(() => {
    if (status !== 'idle') return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key.length !== 1 && e.key !== 'Backspace') return
      startPractice()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [status]) // eslint-disable-line react-hooks/exhaustive-deps

  const startPractice = () => {
    setStatus('typing')
    setStartTime(Date.now())
    setWords(prev => prev.map((w, i) => i === 0 ? { ...w, state: 'active' } : w))
    setTimeout(() => inputRef.current?.focus(), 50)
  }

  const resetPractice = () => {
    if (!verse) return
    setWords(
      verse.text
        .split(/\s+/)
        .filter(Boolean)
        .map(word => ({ word, normal: normalize(word), state: 'pending', typed: '', charResults: [] }))
    )
    setCurrentIndex(0)
    setCurrentInput('')
    setStatus('idle')
    setStartTime(null)
    setEndTime(null)
    setErrorCount(0)
    setSaved(false)
    setPointsEarned(0)
    setIsNewVerse(false)
    setMannaActive(false)
  }

  const saveRecord = useCallback(async (wpm: number, accuracy: number, correctWords: number) => {
    if (!verse) return
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    const { data: verseRow } = await supabase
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

    if (!verseRow) return

    const { data: existingRecord } = await supabase
      .from('memorization_records')
      .select('id, completed_at')
      .eq('user_id', user.id)
      .eq('verse_id', verseRow.id)
      .maybeSingle()

    const newVerse = !existingRecord
    const today = new Date().toDateString()
    const lastPracticed = existingRecord
      ? new Date(existingRecord.completed_at).toDateString()
      : null
    const alreadyPracticedToday = lastPracticed === today

    let earned = 0
    if (!alreadyPracticedToday) {
      earned = calculatePoints({
        correctWords,
        totalWords: words.length,
        accuracy,
        wpm,
        mode: 'typing',
      })
      if (newVerse) earned += NEW_VERSE_BONUS
    }

    await supabase
      .from('memorization_records')
      .upsert({
        user_id: user.id,
        verse_id: verseRow.id,
        method: 'typing',
        accuracy,
        wpm,
        completed_at: new Date().toISOString(),
      }, { onConflict: 'user_id,verse_id' })

    if (earned > 0) {
      const { data: prof } = await supabase
        .from('profiles')
        .select('points')
        .eq('id', user.id)
        .single()

      await supabase
        .from('profiles')
        .update({ points: (prof?.points ?? 0) + earned })
        .eq('id', user.id)
    }

    setSaved(true)
    setPointsEarned(earned)
    setIsNewVerse(newVerse)
    if (earned > 0) setMannaActive(true)
  }, [verse, words.length])

  const handleInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value

    if (value.endsWith(' ') || value.endsWith('\n')) {
      const typed = value.trim()
      if (!typed) return

      const isCorrect = normalize(typed) === words[currentIndex].normal
      if (!isCorrect) setErrorCount(prev => prev + 1)

      const charResults = buildCharResults(words[currentIndex].word, typed)

      const updatedWords = words.map((w, i) => {
        if (i === currentIndex) return {
          ...w,
          state: isCorrect ? 'correct' : 'incorrect' as WordState,
          typed,
          charResults,
        }
        if (i === currentIndex + 1) return { ...w, state: 'active' as WordState }
        return w
      })

      setWords(updatedWords)
      setCurrentInput('')

      const nextIndex = currentIndex + 1
      if (nextIndex >= words.length) {
        const end = Date.now()
        setEndTime(end)
        setStatus('complete')

        const durationMinutes = (end - (startTime ?? end)) / 60000
        const wpm = Math.round(words.length / durationMinutes)
        const totalWords = words.length
        const correctWords = updatedWords.filter(w => w.state === 'correct').length
        const accuracy = Math.round((correctWords / totalWords) * 100)
        saveRecord(wpm, accuracy, correctWords)
      } else {
        setCurrentIndex(nextIndex)
      }
      return
    }

    setCurrentInput(value)
    setWords(prev => prev.map((w, i) => {
      if (i === currentIndex) return { ...w, state: 'active', typed: value }
      return w
    }))
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && currentInput === '' && currentIndex > 0) {
      const prevIndex = currentIndex - 1
      setCurrentIndex(prevIndex)
      setCurrentInput(words[prevIndex].typed)
      setWords(prev => prev.map((w, i) => {
        if (i === prevIndex) return { ...w, state: 'active', charResults: [] }
        if (i === currentIndex) return { ...w, state: 'pending', typed: '', charResults: [] }
        return w
      }))
    }
  }

  const elapsedSeconds = startTime
    ? ((endTime ?? Date.now()) - startTime) / 1000
    : 0
  const elapsedMinutes = elapsedSeconds / 60
  const completedWords = words.filter(w => w.state === 'correct' || w.state === 'incorrect').length
  const liveWpm = elapsedMinutes > 0 ? Math.round(completedWords / elapsedMinutes) : 0
  const correctWords = words.filter(w => w.state === 'correct').length
  const accuracy = completedWords > 0 ? Math.round((correctWords / completedWords) * 100) : 100

  if (!verse) return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex items-center justify-center">
      <p className="text-zinc-500">Loading verse...</p>
    </div>
  )

  return (
    <div className="relative min-h-screen bg-zinc-950 text-zinc-100 flex flex-col">

      {/* Full-screen manna — sits above everything except nav/content (z-10),
          pointer-events none so buttons remain clickable */}
      {status === 'complete' && (
        <div className="fixed inset-0 pointer-events-none z-10 overflow-hidden">
          <MannaCelebration active={mannaActive} />
        </div>
      )}

      {/* Nav */}
      <nav className="relative z-20 border-b border-zinc-800 px-6 py-4 flex items-center justify-between">
        <button
          onClick={() => navigate('/dashboard')}
          className="text-sm text-zinc-500 hover:text-zinc-100 transition-colors"
        >
          ← Back
        </button>
        <span className="text-sm font-mono text-zinc-500">
          {verse.reference} · {verse.translation}
        </span>
        <button
          onClick={resetPractice}
          className="text-sm text-zinc-500 hover:text-zinc-100 transition-colors"
        >
          Reset
        </button>
      </nav>

      <div className="relative z-20 flex-1 flex flex-col items-center justify-center px-6 py-12 max-w-3xl mx-auto w-full">

        {/* Stats bar */}
        <div className="w-full flex gap-8 mb-10 font-mono text-sm">
          <div className="flex flex-col">
            <span className="text-zinc-600 text-xs uppercase tracking-wider">wpm</span>
            <span className="text-2xl text-zinc-300">{status === 'idle' ? '—' : liveWpm}</span>
          </div>
          <div className="flex flex-col">
            <span className="text-zinc-600 text-xs uppercase tracking-wider">accuracy</span>
            <span className="text-2xl text-zinc-300">{status === 'idle' ? '—' : `${accuracy}%`}</span>
          </div>
          <div className="flex flex-col">
            <span className="text-zinc-600 text-xs uppercase tracking-wider">words</span>
            <span className="text-2xl text-zinc-300">{completedWords}/{words.length}</span>
          </div>
          {status === 'typing' && elapsedSeconds > 0 && (
            <div className="flex flex-col">
              <span className="text-zinc-600 text-xs uppercase tracking-wider">time</span>
              <span className="text-2xl text-zinc-300">{Math.round(elapsedSeconds)}s</span>
            </div>
          )}
        </div>

        {/* Verse display */}
        <div className="w-full text-2xl leading-relaxed font-mono mb-10 select-none">
          {status === 'idle' ? (
            <div className="text-zinc-600 text-center">
              <p className="mb-2">{words.map(w => w.word).join(' ')}</p>
              <p className="text-sm text-zinc-700 mt-6">start typing to begin</p>
            </div>
          ) : (
            <div className="flex flex-wrap gap-x-3 gap-y-2">
              {words.map((w, i) => {
                const isActive = i === currentIndex && status === 'typing'
                const isSubmitted = w.state === 'correct' || w.state === 'incorrect'

                return (
                  <span
                    key={i}
                    ref={isActive ? activeWordRef : null}
                    className="relative transition-colors duration-75"
                  >
                    {isActive ? (
                      (() => {
                        let typedIndex = 0
                        const nonPunctCount = w.word.replace(/[^a-z0-9]/gi, '').length
                        return (
                          <>
                            {w.word.split('').map((char, ci) => {
                              const isPunct = /[^a-z0-9]/i.test(char)
                              let charColor: string
                              let isCursorHere = false

                              if (isPunct) {
                                charColor = 'text-zinc-500'
                              } else {
                                isCursorHere = typedIndex === currentInput.length
                                const typedChar = currentInput[typedIndex]
                                charColor =
                                  typedChar === undefined ? 'text-zinc-600' :
                                  typedChar.toLowerCase() === char.toLowerCase() ? 'text-zinc-100' :
                                  'text-red-400'
                                typedIndex++
                              }

                              return (
                                <span key={ci} className="relative">
                                  {isCursorHere && (
                                    <span className="inline-block w-0.5 h-[1.1em] bg-zinc-300 animate-pulse align-middle -ml-px mr-px" />
                                  )}
                                  <span className={charColor}>{char}</span>
                                </span>
                              )
                            })}
                            {currentInput.length >= nonPunctCount && (
                              <span className="inline-block w-0.5 h-[1.1em] bg-zinc-300 animate-pulse align-middle" />
                            )}
                          </>
                        )
                      })()
                    ) : isSubmitted && w.charResults.length > 0 ? (
                      w.word.split('').map((char, ci) => (
                        <span
                          key={ci}
                          className={w.charResults[ci] === 'incorrect' ? 'text-red-500' : 'text-zinc-300'}
                        >
                          {char}
                        </span>
                      ))
                    ) : (
                      <span className="text-zinc-600">{w.word}</span>
                    )}
                  </span>
                )
              })}
            </div>
          )}
        </div>

        {/* Hidden input */}
        <input
          ref={inputRef}
          value={currentInput}
          onChange={handleInput}
          onKeyDown={handleKeyDown}
          onBlur={() => {
            if (status === 'typing') inputRef.current?.focus()
          }}
          className="opacity-0 absolute pointer-events-none w-0 h-0"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          tabIndex={-1}
        />

        {/* Complete state — no duplicate stats, focus on the message */}
        {status === 'complete' && (
          <div className="w-full border border-zinc-800 rounded-xl px-8 py-10 flex flex-col items-center gap-5 bg-zinc-950/80 backdrop-blur-sm">
            {!saved ? (
              <p className="text-sm text-zinc-600 font-mono">Saving...</p>
            ) : pointsEarned > 0 ? (
              <>
                <p className="text-base text-zinc-300 leading-relaxed text-center max-w-sm">
                  Congratulations on getting your daily manna — you just stored{' '}
                  <span className="text-amber-400 font-mono font-medium">
                    {pointsEarned.toLocaleString()}
                  </span>{' '}
                  treasures in heaven!
                </p>
                {isNewVerse && (
                  <span className="text-xs font-mono text-amber-600 border border-amber-900 bg-amber-950/60 rounded-full px-3 py-1">
                    +500 new verse bonus included
                  </span>
                )}
              </>
            ) : (
              <>
                <p className="text-lg text-zinc-300 leading-relaxed text-center max-w-sm">
                  You memorized {verse.reference}!
                </p>
                <p className="text-base text-zinc-500 text-center max-w-xs leading-relaxed">
                  However, you've already received your manna for this verse today.
                  Come back tomorrow — the manna falls fresh each morning!
                </p>
              </>
            )}

            <div className="flex gap-3 mt-2">
              <button
                onClick={resetPractice}
                className="px-6 py-2 border border-zinc-700 rounded text-zinc-400 hover:text-zinc-100 hover:border-zinc-500 transition-colors text-sm font-mono"
              >
                Try again
              </button>
              <button
                onClick={() => navigate('/dashboard')}
                className="px-6 py-2 border border-zinc-700 rounded text-zinc-400 hover:text-zinc-100 hover:border-zinc-500 transition-colors text-sm font-mono"
              >
                Back to search
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}