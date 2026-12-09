'use no memo';

import type { ReactNode } from 'react';
import { FlexWidget, TextWidget } from 'react-native-android-widget';

const ink = '#0E1A17';
const mint = '#5FD3B5';
const primary = '#0B5C55';
const white = '#FFFFFF';
const soft = '#D5E4DE';
const ADD_URI = 'ledger:///add';

function WidgetShell({ children, label }: { children: ReactNode; label: string }) {
  return (
    <FlexWidget
      accessibilityLabel={label}
      clickAction="OPEN_URI"
      clickActionData={{ uri: ADD_URI }}
      style={{ width: 'match_parent', height: 'match_parent', backgroundColor: ink, borderRadius: 22, padding: 16, flexDirection: 'column', justifyContent: 'space-between' }}
    >
      {children}
    </FlexWidget>
  );
}

function Caption({ text }: { text: string }) {
  return <TextWidget text={text} style={{ color: mint, fontSize: 12, fontWeight: '700', fontFamily: 'PlusJakartaSans_700Bold' }} />;
}

function Amount({ text, large = false }: { text: string; large?: boolean }) {
  return <TextWidget text={text} maxLines={1} style={{ color: white, fontSize: large ? 26 : 20, fontWeight: '800', fontFamily: 'PlusJakartaSans_800ExtraBold', adjustsFontSizeToFit: true }} />;
}

export function BalancePlanWidget({ balance, planned, spent }: { balance: string; planned: string; spent: string }) {
  return (
    <WidgetShell label="Ledger balance and budget. Tap to add an entry.">
      <FlexWidget style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Caption text="LEDGER" />
        <TextWidget text="THIS MONTH" style={{ color: soft, fontSize: 10, fontWeight: '600', fontFamily: 'PlusJakartaSans_700Bold' }} />
      </FlexWidget>
      <FlexWidget style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <FlexWidget style={{ flexDirection: 'column', flexGap: 4 }}>
          <TextWidget text="Balance" style={{ color: soft, fontSize: 12, fontFamily: 'PlusJakartaSans_400Regular' }} />
          <Amount text={balance} large />
        </FlexWidget>
        <FlexWidget style={{ flexDirection: 'column', flexGap: 7, alignItems: 'flex-end' }}>
          <TextWidget text={`Plan  ${planned}`} style={{ color: white, fontSize: 12, fontWeight: '600', fontFamily: 'PlusJakartaSans_700Bold' }} />
          <TextWidget text={`Spent  ${spent}`} style={{ color: soft, fontSize: 12, fontFamily: 'PlusJakartaSans_400Regular' }} />
        </FlexWidget>
      </FlexWidget>
    </WidgetShell>
  );
}

export function TodayWidget({ amount, detail }: { amount: string; detail: string }) {
  return (
    <WidgetShell label="Today's spending. Tap to add an entry.">
      <Caption text="TODAY" />
      <FlexWidget style={{ flexDirection: 'column', flexGap: 5 }}>
        <Amount text={amount} />
        <TextWidget text={detail} maxLines={1} style={{ color: soft, fontSize: 11, fontFamily: 'PlusJakartaSans_400Regular' }} />
      </FlexWidget>
    </WidgetShell>
  );
}

export function NextDueWidget({ amount, detail }: { amount: string; detail: string }) {
  return (
    <WidgetShell label="Next EMI due. Tap to add an entry.">
      <Caption text="NEXT DUE" />
      <FlexWidget style={{ flexDirection: 'column', flexGap: 5 }}>
        <Amount text={amount} />
        <TextWidget text={detail} maxLines={1} style={{ color: soft, fontSize: 11, fontFamily: 'PlusJakartaSans_400Regular' }} />
      </FlexWidget>
    </WidgetShell>
  );
}

export function QuickAddWidget() {
  return (
    <FlexWidget
      accessibilityLabel="Quick add an expense or income"
      clickAction="OPEN_URI"
      clickActionData={{ uri: ADD_URI }}
      style={{ width: 'match_parent', height: 'match_parent', backgroundColor: ink, borderRadius: 22, paddingHorizontal: 14, paddingVertical: 6, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
    >
      <TextWidget text="QUICK ADD" style={{ color: mint, fontSize: 12, fontWeight: '700', fontFamily: 'PlusJakartaSans_700Bold' }} />
      <FlexWidget
        accessibilityLabel="Add an expense"
        clickAction="OPEN_URI"
        clickActionData={{ uri: `${ADD_URI}?type=expense` }}
        style={{ height: 44, backgroundColor: primary, borderRadius: 12, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center' }}
      >
        <TextWidget text="−  Expense" style={{ color: white, fontSize: 13, fontWeight: '700', fontFamily: 'PlusJakartaSans_700Bold' }} />
      </FlexWidget>
      <FlexWidget
        accessibilityLabel="Add income"
        clickAction="OPEN_URI"
        clickActionData={{ uri: `${ADD_URI}?type=income` }}
        style={{ height: 44, backgroundColor: primary, borderRadius: 12, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center' }}
      >
        <TextWidget text="+  Income" style={{ color: white, fontSize: 13, fontWeight: '700', fontFamily: 'PlusJakartaSans_700Bold' }} />
      </FlexWidget>
    </FlexWidget>
  );
}
