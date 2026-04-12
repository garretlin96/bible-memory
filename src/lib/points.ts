export type PracticeMode = 'typing' | 'first-letter' | 'fill-in-blank' | 'multiple-choice'

export interface PracticeResult {
  correctWords: number
  totalWords: number
  accuracy: number   // 0-100
  wpm: number
  mode: PracticeMode
}

const MODE_MULTIPLIER: Record<PracticeMode, number> = {
  'typing':          1.0,  // hardest — full points
  'first-letter':    0.6,  // easier — see first letter of each word
  'fill-in-blank':   0.8,  // medium
  'multiple-choice': 0.4,  // easiest
}

/**
 * Calculate points for a completed practice session.
 *
 * Formula: correctWords * 11 * (accuracy/100)^2 * (1 + wpm/200) * modeMultiplier
 *
 * At average performance (85% accuracy, 50 WPM, typing mode):
 *   ~10 points per correct word
 *
 * Accuracy is squared so it dominates — dropping from 100% to 60%
 * cuts points to ~36% of max regardless of speed.
 */
export function calculatePoints(result: PracticeResult): number {
  const { correctWords, accuracy, wpm, mode } = result
  const base = correctWords * 11 * (accuracy / 100) ** 2 * (1 + wpm / 200)
  return Math.round(base * MODE_MULTIPLIER[mode])
}

export const NEW_VERSE_BONUS = 500