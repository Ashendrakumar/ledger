import type { Entry, EntryType } from '@/types';
import type { Feather } from '@expo/vector-icons';
import type { ComponentProps } from 'react';

export type IconName = ComponentProps<typeof Feather>['name'];
export interface CategoryDefinition {
  name: string;
  parentCategory?: string;
}

export interface CategoryRecord extends CategoryDefinition {
  isDefault: boolean;
}

export const DEFAULT_CATEGORIES: Record<EntryType, string[]> = {
  expense: ['Rent', 'Food', 'Transport', 'Bills', 'Shopping', 'Health'],
  income: ['Salary', 'Freelance', 'Interest', 'Other'],
  saving: ['Emergency fund', 'Investment', 'Goals'],
};

export const categoryKey = (category: string) => category.trim().toLowerCase();

export const isDefaultCategory = (type: EntryType, category: string) =>
  DEFAULT_CATEGORIES[type].some((item) => categoryKey(item) === categoryKey(category));

export function getCategoryRecords(
  type: EntryType,
  entries: Pick<Entry, 'type' | 'category'>[],
  customCategories: CategoryDefinition[],
  hiddenCategories: string[],
): CategoryRecord[] {
  const hidden = new Set(hiddenCategories.map(categoryKey));
  const records = new Map<string, CategoryRecord>();
  const add = (name: string, isDefault: boolean, parentCategory?: string) => {
    const trimmed = name.trim();
    const key = categoryKey(trimmed);
    if (!key || (!isDefault && hidden.has(key)) || records.has(key)) return;
    records.set(key, {
      name: trimmed,
      isDefault,
      ...(parentCategory ? { parentCategory } : {}),
    });
  };

  DEFAULT_CATEGORIES[type].forEach((name) => add(name, true));
  customCategories.forEach((category) => add(category.name, false, category.parentCategory));
  entries
    .filter((entry) => entry.type === type)
    .forEach((entry) => add(entry.category, false));

  return [...records.values()];
}

export function getCategoryOptions(
  type: EntryType,
  entries: Pick<Entry, 'type' | 'category'>[],
  customCategories: CategoryDefinition[],
  hiddenCategories: string[],
  selectedCategory?: string,
): string[] {
  const records = getCategoryRecords(type, entries, customCategories, hiddenCategories);
  if (selectedCategory && !records.some((record) => categoryKey(record.name) === categoryKey(selectedCategory))) {
    records.push({ name: selectedCategory.trim(), isDefault: isDefaultCategory(type, selectedCategory) });
  }
  return records.map((record) => record.name);
}

const ICONS: Record<string, IconName> = {
  Rent: 'home',
  Food: 'coffee',
  Transport: 'truck',
  Bills: 'zap',
  Shopping: 'shopping-bag',
  Health: 'heart',
  Salary: 'briefcase',
  Freelance: 'edit-3',
  Interest: 'percent',
  'Emergency fund': 'shield',
  Investment: 'trending-up',
  Goals: 'flag',
};
export const iconFor = (category: string, type: EntryType): IconName =>
  ICONS[category] ?? (type === 'income' ? 'arrow-down-left' : type === 'saving' ? 'archive' : 'tag');
