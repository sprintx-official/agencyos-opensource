import { create } from 'zustand'
import type { QuotedMessage } from '@/shared/lib/chat-store-types'

const MAIN_COMPOSER_SCOPE = 'main'

export function composerScopeKey(scopeId: string, parentMessageId?: string | null): string {
  return `${scopeId}:${parentMessageId ?? MAIN_COMPOSER_SCOPE}`
}

interface QuoteState {
  quoting: Record<string, QuotedMessage | null>
  setQuoting: (scopeKey: string, message: QuotedMessage | null) => void
}

export const useQuoteStore = create<QuoteState>((set) => ({
  quoting: {},
  setQuoting: (scopeKey, message) =>
    set((s) => ({ quoting: { ...s.quoting, [scopeKey]: message } })),
}))
