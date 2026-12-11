export type Kind = 'actual' | 'planned';
export type EntryType = 'expense' | 'income' | 'saving';

export interface SmsCapture {
  messageIdHash: string;
  merchant: string;
  accountTail?: string;
  reference?: string;
}

export interface Entry {
  id: string;
  kind: Kind;
  type: EntryType;
  /** integer paise, never a float */
  amountPaise: number;
  category: string;
  /** 'YYYY-MM' */
  month: string;
  /** 'YYYY-MM-DD', actual entries only */
  date?: string;
  note?: string;
  /** Links an expense entry to the loan payment that created it (EMI/prepayment tracking). */
  loanPaymentId?: string;
  /** Links a saving entry to the savings contribution that created it. */
  savingsContributionId?: string;
  /** Parsed SMS fields only; message content and sender IDs are never persisted. */
  smsCapture?: SmsCapture;
}

/** Legacy goal shape, kept only for the one-time savings migration. */
export interface Goal {
  id: string;
  name: string;
  targetPaise: number;
  savedPaise: number;
  /** 'YYYY-MM' */
  targetMonth: string;
}

export type SavingsType = 'sip' | 'rd' | 'fd' | 'ppf' | 'nps' | 'goal';

/** How often a scheduled savings contribution is made. */
export type SavingsFrequency = 'monthly' | 'quarterly' | 'half-yearly' | 'yearly' | 'one-time';

/** How interest/returns are projected. */
export type SavingsCompounding = 'monthly' | 'quarterly' | 'half-yearly' | 'yearly' | 'simple' | 'none';

export type SavingsPlanStatus = 'active' | 'paused' | 'completed';
export type SavingsContributionKind = 'actual' | 'planned';

export interface SavingsPlan {
  id: string;
  name: string;
  type: SavingsType;
  /** Optional purpose label, e.g. "Emergency fund", "House down payment". */
  purpose?: string;
  /** Bank / AMC / post office name. */
  institution?: string;
  /** Ledger category used when a contribution is posted. */
  ledgerCategory?: string;
  /** Optional note (max 500). */
  note?: string;
  /** 'YYYY-MM' — first installment/opening month. */
  startMonth: string;
  /** Opening amount already invested/deposited (FD principal, legacy goal saved amount). */
  principalPaise: number;
  /** Scheduled amount per contribution. 0 for a plain FD. */
  contributionPaise: number;
  frequency: SavingsFrequency;
  /** Total duration in months. Required for FD/RD/PPF; optional for SIP/NPS/Goal. */
  tenureMonths?: number;
  /** 'YYYY-MM' — target/maturity month. */
  targetMonth?: string;
  /** Target corpus. Derived for fixed products; user input for goals. */
  targetPaise?: number;
  /** Expected annual return / interest rate, e.g. 7.1 for 7.1% p.a. */
  annualRatePct: number;
  compounding: SavingsCompounding;
  /** Day of month the installment is due (1..31). Defaults to 5. */
  dueDay?: number;
  /** Per-plan reminder opt-out. Global setting still applies. */
  remindersEnabled?: boolean;
  /** When true, marking a contribution paid also creates a linked actual saving entry. */
  trackLedger?: boolean;
  status: SavingsPlanStatus;
  createdAt?: string;
  updatedAt?: string;
}

export interface SavingsContribution {
  id: string;
  planId: string;
  /** 'YYYY-MM' — installment month. For lump sums, the deposit month. */
  month: string;
  amountPaise: number;
  kind: SavingsContributionKind;
  /** 'YYYY-MM-DD' — actual only. */
  date?: string;
  note?: string;
  /** True for an extra/top-up deposit that is not part of the scheduled installments. */
  lumpSum?: boolean;
}

export type PaymentKind = 'actual' | 'planned' | 'prepayment';

export interface Loan {
  id: string;
  name: string;
  /** Amount borrowed, integer paise. */
  principalPaise: number;
  /** Annual interest rate in percent, e.g. 8.75 for 8.75%. */
  annualRatePct: number;
  /** Total tenure in months. */
  tenureMonths: number;
  /** 'YYYY-MM' */
  startMonth: string;
  /** EMI in paise, derived from principal / rate / tenure. */
  emiPaise: number;
  /** Day of month the EMI is due (1..31). Defaults to 5. */
  dueDay?: number;
  /** When true, recording an actual payment also logs an expense entry in the ledger. */
  trackExpenses?: boolean;
}

export interface LoanPayment {
  id: string;
  loanId: string;
  /** 'YYYY-MM' */
  month: string;
  /** Integer paise actually paid, or the planned EMI when kind is 'planned'. */
  amountPaise: number;
  kind: PaymentKind;
  /** 'YYYY-MM-DD', actual payments only. */
  date?: string;
  note?: string;
}

export interface User {
  id?: string;
  email: string;
  name?: string;
}
