import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { Entry, Loan } from '@/types';
import { isSmsReceivedInMonth, matchSmsCapture, parseBankSms } from './smsCapture';

const hash = 'a'.repeat(64);

describe('isSmsReceivedInMonth', () => {
  it('includes messages inside the selected month and excludes adjacent months', () => {
    const firstDay = new Date(2026, 10, 1).getTime();
    const lastDay = new Date(2026, 11, 0, 23, 59, 59, 999).getTime();
    assert.equal(isSmsReceivedInMonth(firstDay, '2026-11'), true);
    assert.equal(isSmsReceivedInMonth(lastDay, '2026-11'), true);
    assert.equal(isSmsReceivedInMonth(firstDay - 1, '2026-11'), false);
    assert.equal(isSmsReceivedInMonth(lastDay + 1, '2026-11'), false);
    assert.equal(isSmsReceivedInMonth(Number.NaN, '2026-11'), false);
  });
});

describe('parseBankSms', () => {
  it('parses a debit, Indian currency, merchant, account tail, reference and date', () => {
    const parsed = parseBankSms(
      'Rs. 1,580.00 has been debited from A/c XX1234 on 29-11-2026 to Satya Grocery. UPI Ref No: 123456789012',
      '2026-11-29T10:00:00Z',
      hash,
    );
    assert.deepEqual(parsed, {
      messageIdHash: hash,
      type: 'expense',
      amountPaise: 158_000,
      merchant: 'Satya Grocery',
      category: 'Groceries',
      date: '2026-11-29',
      accountTail: '1234',
      reference: '123456789012',
    });
  });

  it('parses a credit using Indian digit grouping and a received date fallback', () => {
    const parsed = parseBankSms(
      'INR 1,23,456.78 credited to A/c XX0012 from NEFT SALARY. UTR: ABCD12345678',
      '2026-11-30T09:00:00Z',
      hash,
    );
    assert.equal(parsed?.type, 'income');
    assert.equal(parsed?.amountPaise, 12_345_678);
    assert.equal(parsed?.date, '2026-11-30');
    assert.equal(parsed?.reference, 'ABCD12345678');
  });

  it('ignores OTPs, promotional messages, non-transactions and invalid hashes', () => {
    assert.equal(parseBankSms('Your OTP is 123456 for login.', '2026-11-29', hash), undefined);
    assert.equal(parseBankSms('Exclusive offer: Rs. 500 cashback if you shop now.', '2026-11-29', hash), undefined);
    assert.equal(parseBankSms('Your balance is INR 5,000.', '2026-11-29', hash), undefined);
    assert.equal(parseBankSms('Rs. 1,000 debited from your account.', '2026-11-29', 'bad'), undefined);
  });
});

describe('matchSmsCapture', () => {
  it('matches an expense near a loan EMI due date and amount', () => {
    const loan: Loan = {
      id: 'loan-1', name: 'Home loan', principalPaise: 1_200_000, annualRatePct: 0,
      tenureMonths: 12, startMonth: '2026-11', emiPaise: 100_000,
    };
    const suggestion = {
      messageIdHash: hash, type: 'expense' as const, amountPaise: 100_000,
      merchant: 'HDFC Bank', category: 'EMI', date: '2026-11-06',
    };
    assert.deepEqual(matchSmsCapture(suggestion, [], [loan], []), {
      kind: 'emi', loanId: 'loan-1', label: 'Home loan', amountPaise: 100_000,
    });
  });

  it('recognises a repeated category with a close amount and day of month', () => {
    const entries: Entry[] = [
      { id: 'e1', kind: 'actual', type: 'expense', amountPaise: 1_000_000, category: 'Rent', date: '2026-09-05', month: '2026-09' },
      { id: 'e2', kind: 'actual', type: 'expense', amountPaise: 1_020_000, category: 'Rent', date: '2026-10-05', month: '2026-10' },
    ];
    const suggestion = {
      messageIdHash: hash, type: 'expense' as const, amountPaise: 1_010_000,
      merchant: 'Monthly rent', category: 'Rent', date: '2026-11-05',
    };
    assert.equal(matchSmsCapture(suggestion, entries, [], [])?.kind, 'recurring');
  });

  it('does not classify credits or a one-off expense as recurring', () => {
    const suggestion = {
      messageIdHash: hash, type: 'income' as const, amountPaise: 500_000,
      merchant: 'Salary', category: 'Other', date: '2026-11-01',
    };
    assert.equal(matchSmsCapture(suggestion, [], [], []), undefined);
    const debit = { ...suggestion, type: 'expense' as const };
    assert.equal(matchSmsCapture(debit, [], [], []), undefined);
  });
});
