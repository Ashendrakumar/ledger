import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ParsedSmsTransaction, SmsCaptureMatch } from '@/lib/smsCapture';
import { storage } from './persist';

export type SmsSuggestionStatus = 'pending' | 'added' | 'ignored';

export interface SmsSuggestion extends ParsedSmsTransaction {
  id: string;
  status: SmsSuggestionStatus;
  match?: SmsCaptureMatch;
  entryId?: string;
}

export interface SmsCaptureState {
  enabled: boolean;
  lastScannedAt: string | null;
  suggestions: SmsSuggestion[];
  setEnabled: (enabled: boolean) => void;
  setLastScannedAt: (value: string) => void;
  addSuggestions: (suggestions: (ParsedSmsTransaction & { match?: SmsCaptureMatch })[]) => number;
  updateSuggestion: (id: string, patch: Partial<Pick<SmsSuggestion, 'type' | 'amountPaise' | 'merchant' | 'category' | 'date' | 'accountTail' | 'reference' | 'match'>>) => void;
  setSuggestionStatus: (id: string, status: SmsSuggestionStatus, entryId?: string) => void;
  clearAll: () => void;
}

export const useSmsCapture = create<SmsCaptureState>()(
  persist(
    (set) => ({
      enabled: false,
      lastScannedAt: null,
      suggestions: [],
      setEnabled: (enabled) => set({ enabled }),
      setLastScannedAt: (lastScannedAt) => set({ lastScannedAt }),
      addSuggestions: (incoming) => {
        let added = 0;
        set((state) => {
          const knownHashes = new Set(state.suggestions.map((item) => item.messageIdHash));
          const fresh = incoming.filter((item) => {
            if (knownHashes.has(item.messageIdHash)) return false;
            knownHashes.add(item.messageIdHash);
            return true;
          }).map((item) => ({ ...item, id: item.messageIdHash, status: 'pending' as const }));
          added = fresh.length;
          return { suggestions: [...fresh, ...state.suggestions] };
        });
        return added;
      },
      updateSuggestion: (id, patch) => set((state) => ({
        suggestions: state.suggestions.map((item) => item.id === id ? { ...item, ...patch } : item),
      })),
      setSuggestionStatus: (id, status, entryId) => set((state) => ({
        suggestions: state.suggestions.map((item) => item.id === id
          ? { ...item, status, ...(entryId ? { entryId } : {}) }
          : item),
      })),
      clearAll: () => set({ enabled: false, lastScannedAt: null, suggestions: [] }),
    }),
    { name: 'ledger.sms-capture', storage, version: 1 },
  ),
);
