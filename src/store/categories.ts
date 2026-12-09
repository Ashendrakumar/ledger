import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { EntryType } from '@/types';
import { categoryKey, isDefaultCategory, type CategoryDefinition } from '@/lib/categories';
import { storage } from './persist';

type CategoryMap<T> = Record<EntryType, T[]>;
const ENTRY_TYPES: EntryType[] = ['income', 'expense', 'saving'];

const emptyCategoryMap = <T,>(): CategoryMap<T> => ({ expense: [], income: [], saving: [] });
const withoutCategory = <T extends { name: string }>(categories: T[], name: string) =>
  categories.filter((category) => categoryKey(category.name) !== categoryKey(name));
const hasCategory = <T extends { name: string }>(categories: T[], name: string) =>
  categories.some((category) => categoryKey(category.name) === categoryKey(name));

function migrateCategoryDefinitions(value: unknown): CategoryMap<CategoryDefinition> {
  const source = value && typeof value === 'object' ? value as Record<string, unknown> : {};
  const result = emptyCategoryMap<CategoryDefinition>();
  for (const type of ENTRY_TYPES) {
    const items = Array.isArray(source[type]) ? source[type] as unknown[] : [];
    for (const item of items) {
      const name = typeof item === 'string'
        ? item.trim()
        : item && typeof item === 'object' && typeof (item as Record<string, unknown>).name === 'string'
          ? ((item as Record<string, unknown>).name as string).trim()
          : '';
      if (!name || isDefaultCategory(type, name) || hasCategory(result[type], name)) continue;
      const parent = item && typeof item === 'object' ? (item as Record<string, unknown>).parentCategory : undefined;
      result[type].push({
        name,
        ...(typeof parent === 'string' && parent.trim() ? { parentCategory: parent.trim() } : {}),
      });
    }
  }
  return result;
}

function migrateHiddenCategories(value: unknown): CategoryMap<string> {
  const source = value && typeof value === 'object' ? value as Record<string, unknown> : {};
  const result = emptyCategoryMap<string>();
  for (const type of ENTRY_TYPES) {
    const items = Array.isArray(source[type]) ? source[type] as unknown[] : [];
    for (const item of items) {
      if (typeof item !== 'string' || !item.trim() || isDefaultCategory(type, item)) continue;
      if (!result[type].some((category) => categoryKey(category) === categoryKey(item))) result[type].push(item.trim());
    }
  }
  return result;
}

interface CategoriesState {
  customCategories: CategoryMap<CategoryDefinition>;
  hiddenCategories: CategoryMap<string>;
  addCustomCategory: (type: EntryType, name: string, parentCategory?: string) => void;
  updateCustomCategory: (type: EntryType, oldName: string, name: string, parentCategory?: string) => void;
  removeCustomCategory: (type: EntryType, name: string) => void;
  clear: () => void;
}

export const useCategories = create<CategoriesState>()(
  persist(
    (set) => ({
      customCategories: emptyCategoryMap<CategoryDefinition>(),
      hiddenCategories: emptyCategoryMap<string>(),
      addCustomCategory: (type, value, parentCategory) => {
        const name = value.trim();
        if (!name || isDefaultCategory(type, name)) return;
        set((state) => {
          const current = state.customCategories[type];
          if (hasCategory(current, name)) return state;
          return {
            customCategories: {
              ...state.customCategories,
              [type]: [...current, { name, ...(parentCategory ? { parentCategory } : {}) }],
            },
            hiddenCategories: {
              ...state.hiddenCategories,
              [type]: state.hiddenCategories[type].filter((item) => categoryKey(item) !== categoryKey(name)),
            },
          };
        });
      },
      updateCustomCategory: (type, oldName, value, parentCategory) => {
        const name = value.trim();
        if (!name || isDefaultCategory(type, oldName) || isDefaultCategory(type, name)) return;
        set((state) => {
          const current = state.customCategories[type];
          const oldKey = categoryKey(oldName);
          const newKey = categoryKey(name);
          if (current.some((item) => categoryKey(item.name) === newKey && categoryKey(item.name) !== oldKey)) return state;

          const oldIndex = current.findIndex((item) => categoryKey(item.name) === oldKey);
          const updated = withoutCategory(current, oldName);
          const replacement: CategoryDefinition = { name, ...(parentCategory ? { parentCategory } : {}) };
          updated.splice(oldIndex < 0 ? updated.length : oldIndex, 0, replacement);
          const renamed = oldKey !== newKey;
          const customCategories = updated.map((item) =>
            renamed && item !== replacement && item.parentCategory && categoryKey(item.parentCategory) === oldKey
              ? { ...item, parentCategory: name }
              : item,
          );
          let hidden = state.hiddenCategories[type].filter((item) => categoryKey(item) !== newKey);
          if (renamed && !hidden.some((item) => categoryKey(item) === oldKey)) hidden = [...hidden, oldName];

          return {
            customCategories: { ...state.customCategories, [type]: customCategories },
            hiddenCategories: { ...state.hiddenCategories, [type]: hidden },
          };
        });
      },
      removeCustomCategory: (type, name) => {
        if (isDefaultCategory(type, name)) return;
        set((state) => {
          const hidden = state.hiddenCategories[type];
          return {
            customCategories: {
              ...state.customCategories,
              [type]: withoutCategory(state.customCategories[type], name).map((category) =>
                category.parentCategory && categoryKey(category.parentCategory) === categoryKey(name)
                  ? { name: category.name }
                  : category,
              ),
            },
            hiddenCategories: {
              ...state.hiddenCategories,
              [type]: hidden.some((item) => categoryKey(item) === categoryKey(name)) ? hidden : [...hidden, name],
            },
          };
        });
      },
      clear: () => set({
        customCategories: emptyCategoryMap<CategoryDefinition>(),
        hiddenCategories: emptyCategoryMap<string>(),
      }),
    }),
    {
      name: 'ledger.categories',
      storage,
      version: 2,
      migrate: (persistedState) => {
        const state = persistedState && typeof persistedState === 'object'
          ? persistedState as Record<string, unknown>
          : {};
        return {
          customCategories: migrateCategoryDefinitions(state.customCategories),
          hiddenCategories: migrateHiddenCategories(state.hiddenCategories),
        };
      },
    },
  ),
);
