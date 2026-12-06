import { buildSchedule, dueDayOf } from './emi';
import type { Entry, Loan, LoanPayment } from '@/types';

export const BANK_SENDER_HINTS = [
  'HDFCBK', 'ICICIB', 'SBIINB', 'SBIBNK', 'AXISBK', 'KOTAKB', 'IDFCFB', 'YESBNK',
  'PNBSMS', 'CANBNK', 'BOIIND', 'UNIONB', 'INDUSIND', 'RBLBNK', 'FEDBNK', 'BARBOD',
  'UPI', 'NPCI', 'PAYTM', 'PHONEPE', 'GOOGLEPAY', 'GPAY', 'BHIM',
] as const;

export interface ParsedSmsTransaction {
  messageIdHash: string;
  type: 'expense' | 'income';
  amountPaise: number;
  merchant: string;
  category: string;
  date: string;
  accountTail?: string;
  reference?: string;
}

export function isSmsReceivedInMonth(receivedAt: number, month: string): boolean {
  const date = new Date(receivedAt);
  return Number.isFinite(date.getTime())
    && `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}` === month;
}

export type SmsCaptureMatch =
  | { kind: 'emi'; loanId: string; label: string; amountPaise: number }
  | { kind: 'recurring'; category: string; label: string; amountPaise: number };

const OTP_OR_PROMO_RE = /\b(?:otp|one[\s-]*time password|verification code|promotional offer|exclusive offer|cashback offer|coupon code|win a prize|apply now|congratulations)\b/i;
const DEBIT_RE = /\b(?:debit(?:ed)?|withdrawn|spent|paid|purchase|sent|transferred)\b/i;
const CREDIT_RE = /\b(?:credit(?:ed)?|received|deposited|refund(?:ed)?|reversed)\b/i;
const AMOUNT_RE = /(?:₹\s*|INR\s*|Rs\.?\s*)([0-9][0-9,]*(?:\.\d{1,2})?)(?![\d.])/i;
const ISO_DATE_RE = /\b(20\d{2})-(\d{1,2})-(\d{1,2})\b/;
const LOCAL_DATE_RE = /\b(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})\b/;
const MONTH_DATE_RE = /\b(\d{1,2})[\s-]+([A-Z]{3,9})[\s,-]+(20\d{2})\b/i;
const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
  jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
};

function isRealIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function formatDate(year: number, month: number, day: number): string | undefined {
  const value = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  return isRealIsoDate(value) ? value : undefined;
}

function transactionDate(body: string, receivedAt: string | number): string | undefined {
  const iso = body.match(ISO_DATE_RE);
  if (iso) {
    const date = formatDate(Number(iso[1]), Number(iso[2]), Number(iso[3]));
    if (date) return date;
  }
  const local = body.match(LOCAL_DATE_RE);
  if (local) {
    const year = Number(local[3]) < 100 ? 2000 + Number(local[3]) : Number(local[3]);
    const date = formatDate(year, Number(local[2]), Number(local[1]));
    if (date) return date;
  }
  const named = body.match(MONTH_DATE_RE);
  if (named) {
    const month = MONTHS[named[2].slice(0, 3).toLowerCase()];
    const date = month ? formatDate(Number(named[3]), month, Number(named[1])) : undefined;
    if (date) return date;
  }
  const fallback = new Date(receivedAt);
  if (!Number.isFinite(fallback.getTime())) return undefined;
  return `${fallback.getFullYear()}-${String(fallback.getMonth() + 1).padStart(2, '0')}-${String(fallback.getDate()).padStart(2, '0')}`;
}

function amountToPaise(value: string): number | undefined {
  if (!/^(?:\d+|\d{1,3}(?:,\d{2})*(?:,\d{3}))(?:\.\d{1,2})?$/.test(value)) return undefined;
  const [whole, fraction = ''] = value.replace(/,/g, '').split('.');
  const rupees = Number(whole);
  if (!Number.isSafeInteger(rupees)) return undefined;
  const paise = rupees * 100 + Number((fraction + '00').slice(0, 2));
  return Number.isSafeInteger(paise) && paise > 0 ? paise : undefined;
}

function parseMerchant(body: string): string {
  const priorityPatterns = [
    /\b(?:paid\s+to|sent\s+to|transferred\s+to|towards|at|to)\s*[:\-]?\s*([^,\n;|]+)/gi,
    /\bfrom\s+([^,\n;|]+)/gi,
  ];
  const cleanCandidate = (value: string) => value
    .split(/\b(?:on|dated|txn|transaction|ref(?:erence)?|utr|rrn|upi\s*ref|a\/c|account|available balance|avl(?:\.| )?bal|balance)\b/i)[0]
    ?.replace(/^[\s:./-]+|[\s:./-]+$/g, '')
    .replace(/\s+/g, ' ')
    .slice(0, 80);
  for (const pattern of priorityPatterns) {
    for (const match of body.matchAll(pattern)) {
      const candidate = cleanCandidate(match[1] ?? '');
      if (candidate && !/^(?:your account|account|a\/c|bank account|the account)$/i.test(candidate)) return candidate;
    }
  }
  const upiText = body.match(/\bUPI\b([\s\S]{0,100})/i)?.[1];
  const upiCandidate = upiText
    ?.split(/[\n/|]/)
    .map((part) => part.trim())
    .filter((part) => /[a-z]/i.test(part) && !/^(?:dr|cr|p2a|p2m|upi)$/i.test(part) && !/^(?:ref|utr)\b/i.test(part))
    .pop();
  const candidate = upiCandidate ? cleanCandidate(upiCandidate) : undefined;
  if (candidate && !/^(?:your account|account|a\/c|bank account|the account)$/i.test(candidate)) return candidate;
  return 'Bank transfer';
}

function categoryForMerchant(merchant: string): string {
  const name = merchant.toLowerCase();
  if (/grocery|grocer|supermarket|mart|market/.test(name)) return 'Groceries';
  if (/restaurant|cafe|food|swiggy|zomato|dining/.test(name)) return 'Food';
  if (/uber|ola|metro|rail|fuel|petrol|cab|transport/.test(name)) return 'Transport';
  if (/rent|landlord|housing/.test(name)) return 'Rent';
  if (/electric|water|gas|broadband|mobile|utility/.test(name)) return 'Bills';
  if (/emi|loan/.test(name)) return 'EMI';
  return 'Other';
}

/** Parses common Indian bank/UPI transaction alerts; the raw body is never returned. */
export function parseBankSms(
  body: string,
  receivedAt: string | number,
  messageIdHash: string,
): ParsedSmsTransaction | undefined {
  if (!body || body.length > 10_000 || !/^[a-f\d]{64}$/i.test(messageIdHash)) return undefined;
  if (OTP_OR_PROMO_RE.test(body)) return undefined;
  const debit = DEBIT_RE.test(body);
  const credit = CREDIT_RE.test(body);
  if (debit === credit) return undefined;
  const amountText = body.match(AMOUNT_RE)?.[1];
  const amountPaise = amountText ? amountToPaise(amountText) : undefined;
  const date = transactionDate(body, receivedAt);
  if (!amountPaise || !date) return undefined;
  const merchant = parseMerchant(body);
  const accountTail = body.match(/\b(?:a\/c|account)(?:\s*(?:no\.?|number))?\s*[:#\- ]*[*xX•\s]*([0-9]{2,6})\b/i)?.[1]
    ?? body.match(/\bX{2,}\s*([0-9]{2,6})\b/i)?.[1];
  const reference = body.match(/\b(?:UPI\s*)?(?:ref(?:erence)?(?:\s*(?:no\.?|number))?|UTR|RRN)\s*[:#\-]?\s*([A-Z0-9]{6,24})\b/i)?.[1];
  return {
    messageIdHash: messageIdHash.toLowerCase(),
    type: debit ? 'expense' : 'income',
    amountPaise,
    merchant,
    category: categoryForMerchant(merchant),
    date,
    ...(accountTail ? { accountTail } : {}),
    ...(reference ? { reference } : {}),
  };
}

const amountTolerance = (amountPaise: number) => Math.max(5_000, Math.round(amountPaise * 0.1));
const normaliseText = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, '');

function dayDistance(a: string, b: string): number {
  return Math.abs(Date.parse(`${a}T00:00:00Z`) - Date.parse(`${b}T00:00:00Z`)) / 86_400_000;
}

function dueDate(month: string, day: number): string {
  const [year, monthNumber] = month.split('-').map(Number);
  const lastDay = new Date(year, monthNumber, 0).getDate();
  return `${month}-${String(Math.min(day, lastDay)).padStart(2, '0')}`;
}

/** Matches expense captures to a nearby EMI or a repeated same-category payment. */
export function matchSmsCapture(
  suggestion: ParsedSmsTransaction,
  entries: Entry[],
  loans: Loan[],
  payments: LoanPayment[],
): SmsCaptureMatch | undefined {
  if (suggestion.type !== 'expense') return undefined;
  const tolerance = amountTolerance(suggestion.amountPaise);

  const emiMatches: { match: SmsCaptureMatch; distance: number }[] = [];
  for (const loan of loans) {
    const row = buildSchedule(loan, payments).find((item) => item.month === suggestion.date.slice(0, 7));
    if (!row || row.closed || Math.abs(row.emi - suggestion.amountPaise) > Math.max(tolerance, row.emi * 0.05)) continue;
    const distance = dayDistance(suggestion.date, dueDate(row.month, dueDayOf(loan)));
    if (distance <= 3) emiMatches.push({ match: { kind: 'emi', loanId: loan.id, label: loan.name, amountPaise: row.emi }, distance });
  }
  emiMatches.sort((a, b) => a.distance - b.distance);
  if (emiMatches[0]) return emiMatches[0].match;

  const merchant = normaliseText(suggestion.merchant);
  const category = normaliseText(suggestion.category);
  const recurringMonths = new Set(
    entries
      .filter((entry) => entry.kind === 'actual' && entry.type === 'expense' && entry.month < suggestion.date.slice(0, 7))
      .filter((entry) => Math.abs(entry.amountPaise - suggestion.amountPaise) <= tolerance)
      .filter((entry) => Math.abs(Number(entry.date?.slice(8, 10)) - Number(suggestion.date.slice(8, 10))) <= 3)
      .filter((entry) => {
        const entryCategory = normaliseText(entry.category);
        const entryNote = normaliseText(entry.note ?? '');
        return entryCategory === category || (
          merchant.length >= 4 &&
          entryNote.length >= 4 &&
          (entryNote.includes(merchant) || merchant.includes(entryNote))
        );
      })
      .map((entry) => entry.month),
  );
  if (recurringMonths.size < 2) return undefined;
  return { kind: 'recurring', category: suggestion.category, label: suggestion.merchant, amountPaise: suggestion.amountPaise };
}
