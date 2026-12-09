import { create } from 'zustand';

interface EntrySyncState {
  pendingEntryIdsByUser: Record<string, string[]>;
  setPendingEntryIds: (userId: string, entryIds: string[]) => void;
  markPending: (userId: string, entryId: string) => void;
  markSynced: (userId: string, entryId: string) => void;
  clearUser: (userId: string) => void;
}

export const useEntrySync = create<EntrySyncState>((set) => ({
  pendingEntryIdsByUser: {},
  setPendingEntryIds: (userId, entryIds) => set((state) => ({
    pendingEntryIdsByUser: {
      ...state.pendingEntryIdsByUser,
      [userId]: [...new Set(entryIds)],
    },
  })),
  markPending: (userId, entryId) => set((state) => {
    const pending = state.pendingEntryIdsByUser[userId] ?? [];
    if (pending.includes(entryId)) return state;
    return {
      pendingEntryIdsByUser: {
        ...state.pendingEntryIdsByUser,
        [userId]: [...pending, entryId],
      },
    };
  }),
  markSynced: (userId, entryId) => set((state) => {
    const pending = state.pendingEntryIdsByUser[userId] ?? [];
    if (!pending.includes(entryId)) return state;
    return {
      pendingEntryIdsByUser: {
        ...state.pendingEntryIdsByUser,
        [userId]: pending.filter((id) => id !== entryId),
      },
    };
  }),
  clearUser: (userId) => set((state) => {
    if (!(userId in state.pendingEntryIdsByUser)) return state;
    const pendingEntryIdsByUser = { ...state.pendingEntryIdsByUser };
    delete pendingEntryIdsByUser[userId];
    return { pendingEntryIdsByUser };
  }),
}));
