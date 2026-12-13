import {
  BalancePlanWidget,
  NextDueWidget,
  QuickAddWidget,
  TodayWidget,
} from '@/components/widgets/LedgerWidgets';
import { isDeviceLocked } from '../../modules/ledger-sms-capture';
import { buildSchedule, dueDayOf } from './emi';
import { monthKey } from './dates';
import { balance, total } from './selectors';
import { formatINR } from './money';
import { useEntries } from '@/store/entries';
import { useLoans } from '@/store/loans';
import { useSavings } from '@/store/savings';
import { useSettings } from '@/store/settings';
import { getWidgetPrivacyLocked } from './widgetPrivacy';
import type { WidgetTaskHandlerProps } from 'react-native-android-widget';

const WIDGETS = {
  BalancePlan: BalancePlanWidget,
  Today: TodayWidget,
  NextDue: NextDueWidget,
  QuickAdd: QuickAddWidget,
} as const;

const localDate = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

function hiddenAmount() {
  return '₹ ••••';
}

export async function renderLedgerWidget(widgetName: string) {
  const stores = [useEntries, useLoans, useSavings, useSettings];
  await Promise.all(stores.map((store) => store.persist.hasHydrated() ? Promise.resolve() : store.persist.rehydrate()));
  const entries = useEntries.getState().entries;
  const loans = useLoans.getState();
  const savingsContributions = useSavings.getState().contributions;
  const settings = useSettings.getState();
  const privacyLock = await getWidgetPrivacyLocked();
  const deviceLocked = await isDeviceLocked();
  const hide = settings.hideAmounts || (settings.appLock && (privacyLock || deviceLocked));
  const now = new Date();
  const month = monthKey(now);

  if (widgetName === 'BalancePlan') {
    const balancePaise = balance(entries, undefined, loans.payments, savingsContributions);
    const plannedPaise = total(entries, month, 'planned', 'expense');
    const spentPaise = total(entries, month, 'actual', 'expense');
    return (
      <BalancePlanWidget
        balance={hide ? hiddenAmount() : formatINR(balancePaise)}
        planned={hide ? hiddenAmount() : formatINR(plannedPaise)}
        spent={hide ? hiddenAmount() : formatINR(spentPaise)}
      />
    );
  }

  if (widgetName === 'Today') {
    const todayEntries = entries.filter((entry) => entry.kind === 'actual' && entry.type === 'expense' && entry.date === localDate(now) && !entry.loanPaymentId);
    const spentPaise = todayEntries.reduce((sum, entry) => sum + entry.amountPaise, 0);
    return (
      <TodayWidget
        amount={hide ? hiddenAmount() : formatINR(spentPaise)}
        detail={hide ? 'Amounts hidden while locked' : `${todayEntries.length} ${todayEntries.length === 1 ? 'entry' : 'entries'}`}
      />
    );
  }

  if (widgetName === 'NextDue') {
    const candidates = loans.loans.flatMap((loan) => {
      const row = buildSchedule(loan, loans.payments, now).find((item) => item.month >= month && !item.closed && item.status !== 'paid');
      if (!row) return [];
      const date = `${row.month}-${String(Math.min(dueDayOf(loan), new Date(Number(row.month.slice(0, 4)), Number(row.month.slice(5, 7)), 0).getDate())).padStart(2, '0')}`;
      const paidActual = loans.payments
        .filter((payment) => payment.loanId === loan.id && payment.month === row.month && payment.kind === 'actual')
        .reduce((sum, payment) => sum + payment.amountPaise, 0);
      return [{ name: loan.name, date, amountPaise: Math.max(0, row.emi - paidActual) }];
    }).sort((a, b) => a.date.localeCompare(b.date));
    const next = candidates[0];
    return (
      <NextDueWidget
        amount={!next ? '—' : hide ? hiddenAmount() : formatINR(next.amountPaise)}
        detail={!next ? 'No upcoming EMI' : hide ? 'Amounts hidden while locked' : `${next.name} · ${next.date}`}
      />
    );
  }

  if (widgetName === 'QuickAdd') return <QuickAddWidget />;
  return <QuickAddWidget />;
}

export async function widgetTaskHandler({ widgetInfo, widgetAction, renderWidget }: WidgetTaskHandlerProps) {
  if (!Object.prototype.hasOwnProperty.call(WIDGETS, widgetInfo.widgetName)) return;
  if (widgetAction === 'WIDGET_ADDED' || widgetAction === 'WIDGET_UPDATE' || widgetAction === 'WIDGET_RESIZED' || widgetAction === 'WIDGET_CLICK') {
    renderWidget(await renderLedgerWidget(widgetInfo.widgetName));
  }
}
