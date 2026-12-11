import type { ComponentProps } from 'react';
import type { Feather } from '@expo/vector-icons';
import { colors } from '@/theme';
import type { SavingsCompounding, SavingsFrequency, SavingsType } from '@/types';

type FeatherName = ComponentProps<typeof Feather>['name'];
type ColorToken = 'savings' | 'income' | 'expense';

export { savingsPeriodMonths } from './savings';

export interface SavingsProductConfig {
  type: SavingsType;
  label: string;
  shortLabel: string;
  description: string;
  icon: FeatherName;
  recurring: boolean;
  requiresTenure: boolean;
  supportsRate: boolean;
  defaultFrequency: SavingsFrequency;
  defaultCompounding: SavingsCompounding;
  defaultTenureMonths?: number;
  maxTenureMonths: number;
  /** Suggestion only — the user can always change it. */
  defaultRatePct: number;
  rateLabel: string;
  defaultLedgerCategory: string;
  colorToken: ColorToken;
  /** Quick-pick name suggestions for the create form. */
  nameSuggestions: string[];
}

export const SAVINGS_PRODUCTS: Record<SavingsType, SavingsProductConfig> = {
  sip: {
    type: 'sip',
    label: 'SIP',
    shortLabel: 'SIP',
    description: 'Invest a fixed amount in mutual funds every month.',
    icon: 'trending-up',
    recurring: true,
    requiresTenure: false,
    supportsRate: true,
    defaultFrequency: 'monthly',
    defaultCompounding: 'monthly',
    maxTenureMonths: 600,
    defaultRatePct: 12,
    rateLabel: 'Expected return',
    defaultLedgerCategory: 'Investment',
    colorToken: 'savings',
    nameSuggestions: ['Index fund SIP', 'Equity SIP', 'ELSS SIP', 'Balanced fund SIP'],
  },
  rd: {
    type: 'rd',
    label: 'Recurring Deposit',
    shortLabel: 'RD',
    description: 'Save a fixed amount every month at a fixed interest rate.',
    icon: 'repeat',
    recurring: true,
    requiresTenure: true,
    supportsRate: true,
    defaultFrequency: 'monthly',
    defaultCompounding: 'quarterly',
    defaultTenureMonths: 12,
    maxTenureMonths: 600,
    defaultRatePct: 6.8,
    rateLabel: 'Interest rate',
    defaultLedgerCategory: 'Investment',
    colorToken: 'income',
    nameSuggestions: ['Bank RD', 'Post office RD', 'Monthly RD'],
  },
  fd: {
    type: 'fd',
    label: 'Fixed Deposit',
    shortLabel: 'FD',
    description: 'Deposit a lump sum for a fixed tenure at a fixed rate.',
    icon: 'lock',
    recurring: false,
    requiresTenure: true,
    supportsRate: true,
    defaultFrequency: 'one-time',
    defaultCompounding: 'quarterly',
    defaultTenureMonths: 12,
    maxTenureMonths: 600,
    defaultRatePct: 7,
    rateLabel: 'Interest rate',
    defaultLedgerCategory: 'Investment',
    colorToken: 'savings',
    nameSuggestions: ['Bank FD', 'Corporate FD', 'Tax saver FD'],
  },
  ppf: {
    type: 'ppf',
    label: 'Public Provident Fund',
    shortLabel: 'PPF',
    description: 'Long-term government savings with annual compounding.',
    icon: 'shield',
    recurring: true,
    requiresTenure: true,
    supportsRate: true,
    defaultFrequency: 'monthly',
    defaultCompounding: 'yearly',
    defaultTenureMonths: 180,
    maxTenureMonths: 600,
    defaultRatePct: 7.1,
    rateLabel: 'Interest rate',
    defaultLedgerCategory: 'Investment',
    colorToken: 'income',
    nameSuggestions: ['PPF account'],
  },
  nps: {
    type: 'nps',
    label: 'National Pension System',
    shortLabel: 'NPS',
    description: 'Build a retirement corpus with regular contributions.',
    icon: 'umbrella',
    recurring: true,
    requiresTenure: false,
    supportsRate: true,
    defaultFrequency: 'monthly',
    defaultCompounding: 'monthly',
    defaultTenureMonths: 240,
    maxTenureMonths: 600,
    defaultRatePct: 10,
    rateLabel: 'Expected return',
    defaultLedgerCategory: 'Investment',
    colorToken: 'savings',
    nameSuggestions: ['NPS Tier I', 'NPS retirement'],
  },
  goal: {
    type: 'goal',
    label: 'Savings Goal',
    shortLabel: 'Goal',
    description: 'Save toward a target amount by a chosen month.',
    icon: 'target',
    recurring: true,
    requiresTenure: false,
    supportsRate: false,
    defaultFrequency: 'monthly',
    defaultCompounding: 'none',
    maxTenureMonths: 600,
    defaultRatePct: 0,
    rateLabel: 'Interest rate',
    defaultLedgerCategory: 'Goals',
    colorToken: 'expense',
    nameSuggestions: ['Emergency fund', 'New laptop', 'Family trip', 'House down payment'],
  },
};

export const SAVINGS_TYPES: SavingsType[] = ['sip', 'rd', 'fd', 'ppf', 'nps', 'goal'];

/** Theme-aware colours for a product type. Safe to call during render. */
export function savingsTypeColors(type: SavingsType): { fg: string; tint: string; text: string } {
  const token = SAVINGS_PRODUCTS[type].colorToken;
  if (token === 'income') return { fg: colors.income, tint: colors.incomeTint, text: colors.income };
  if (token === 'expense') return { fg: colors.expense, tint: colors.expenseTint, text: colors.expenseText };
  return { fg: colors.savings, tint: colors.savingsTint, text: colors.savingsText };
}

export const savingsProduct = (type: SavingsType): SavingsProductConfig => SAVINGS_PRODUCTS[type];

export const defaultLedgerCategoryFor = (type: SavingsType): string =>
  SAVINGS_PRODUCTS[type].defaultLedgerCategory;
