import type { TranslationProvider } from './types'
import { kjvProvider } from './translations/kjv'

const PROVIDERS: TranslationProvider[] = [
  kjvProvider,
  // Future: esvProvider,
  // Future: netProvider,
]

const providerMap = new Map(PROVIDERS.map(p => [p.code, p]))

export function getProvider(code: string): TranslationProvider | null {
  return providerMap.get(code) ?? null
}

export function getAvailableTranslations(): TranslationProvider[] {
  return PROVIDERS
}

// Derived from registered providers — no manual maintenance needed
export type TranslationCode = (typeof PROVIDERS)[number]['code']