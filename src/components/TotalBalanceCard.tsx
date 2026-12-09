import { Pressable, ScrollView, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors, radius } from '@/theme';
import { AppText } from '@/components/ui/AppText';
import { Money } from '@/components/ui/Money';
import { Sparkline } from '@/components/charts/Sparkline';

type Variance = { amount: number; pct: number | null };

export type TotalBalanceBreakdown = {
  income: number;
  expense: number;
  savings: number;
  paidEmi: number;
  monthIncome: number;
  monthExpense: number;
  monthSavings: number;
  monthPaidEmi: number;
  monthNet: number;
};

interface CardProps {
  balancePaise: number;
  changePaise: number;
  trend: number[];
  trendMonths: string[];
  expenseVariance: Variance;
  savingsVariance: Variance;
  width: number;
  onPress: () => void;
}

interface DetailsProps {
  balancePaise: number;
  monthLabel: string;
  breakdown: TotalBalanceBreakdown;
}

function VarianceRow({
  label,
  variance,
  positiveIsGood,
}: {
  label: string;
  variance: Variance;
  positiveIsGood: boolean;
}) {
  const favorable = positiveIsGood ? variance.amount >= 0 : variance.amount <= 0;
  const color = favorable ? colors.mint : '#FF9C8F';

  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
      <AppText variant="caption" color={colors.onInkMuted} style={{ fontSize: 11 }}>
        {label}
      </AppText>
      <AppText
        variant="caption"
        color={color}
        style={{ fontSize: 11, fontFamily: 'PlusJakartaSans_700Bold' }}
        numberOfLines={1}
      >
        <Money paise={variance.amount} sign variant="caption" color={color} style={{ fontSize: 11 }} />
        {' · '}
        {variance.pct === null ? '—' : `${variance.pct > 0 ? '+' : ''}${variance.pct}%`}
      </AppText>
    </View>
  );
}

function BreakdownRow({
  label,
  paise,
  color,
  showTopBorder,
}: {
  label: string;
  paise: number;
  color: string;
  showTopBorder: boolean;
}) {
  return (
    <View
      style={{
        minHeight: 46,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 10,
        borderTopWidth: showTopBorder ? 1 : 0,
        borderTopColor: colors.border,
      }}
    >
      <AppText variant="caption" color={colors.textSoft} style={{ flex: 1, fontSize: 12 }}>
        {label}
      </AppText>
      <Money paise={paise} sign variant="subheading" color={color} />
    </View>
  );
}

export function TotalBalanceCard({
  balancePaise,
  changePaise,
  trend,
  trendMonths,
  expenseVariance,
  savingsVariance,
  width,
  onPress,
}: CardProps) {
  const changeColor = changePaise >= 0 ? colors.mint : '#FF9C8F';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Total balance details"
      accessibilityHint="Opens the balance breakdown"
      onPress={onPress}
      style={{ width, backgroundColor: colors.ink, borderRadius: radius.hero, padding: 14, gap: 7 }}
    >
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Feather name="pie-chart" size={14} color={colors.mint} />
          <AppText variant="caption" color={colors.onInkMuted} style={{ fontSize: 11 }}>
            Total balance
          </AppText>
        </View>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 4,
            backgroundColor: changePaise >= 0 ? 'rgba(95,211,181,0.16)' : 'rgba(255,156,143,0.14)',
            borderRadius: 999,
            paddingHorizontal: 7,
            paddingVertical: 4,
          }}
        >
          <Feather name={changePaise >= 0 ? 'trending-up' : 'trending-down'} size={11} color={changeColor} />
          <Money
            paise={changePaise}
            sign
            variant="caption"
            color={changeColor}
            style={{ fontFamily: 'PlusJakartaSans_700Bold', fontSize: 10 }}
          />
          <AppText variant="caption" color={changeColor} style={{ fontSize: 9 }}>
            vs last mo.
          </AppText>
        </View>
      </View>

      <Money
        paise={balancePaise}
        variant="display"
        color={colors.white}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.75}
      />

      <View style={{ marginTop: 2 }}>
        <Sparkline values={trend} width={width - 28} height={32} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 2, marginTop: 4 }}>
          {trendMonths.map((month, index) => (
            <AppText key={`${month}-${index}`} variant="caption" color={colors.onInkMuted} style={{ fontSize: 10 }}>
              {month}
            </AppText>
          ))}
        </View>
      </View>

      <View style={{ borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.14)', paddingTop: 7, gap: 6 }}>
        <VarianceRow label="Expenses vs budget" variance={expenseVariance} positiveIsGood={false} />
        <VarianceRow label="Savings vs budget" variance={savingsVariance} positiveIsGood />
      </View>
    </Pressable>
  );
}

export function TotalBalanceDetails({ balancePaise, monthLabel, breakdown }: DetailsProps) {
  const allTimeRows = [
    { label: 'Income', paise: breakdown.income, color: colors.income },
    { label: 'Expenses', paise: -breakdown.expense, color: colors.expense },
    { label: 'Savings', paise: -breakdown.savings, color: colors.savings },
    { label: 'Paid EMIs & prepayments', paise: -breakdown.paidEmi, color: colors.expense },
  ];
  const monthRows = [
    { label: 'Income', paise: breakdown.monthIncome, color: colors.income },
    { label: 'Expenses', paise: -breakdown.monthExpense, color: colors.expense },
    { label: 'Savings', paise: -breakdown.monthSavings, color: colors.savings },
    { label: 'Paid EMIs & prepayments', paise: -breakdown.monthPaidEmi, color: colors.expense },
  ];

  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View
          style={{
            width: 40,
            height: 40,
            borderRadius: 14,
            backgroundColor: colors.incomeTint,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Feather name="pie-chart" size={18} color={colors.income} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <AppText variant="heading" style={{ fontSize: 20 }}>
            Total balance
          </AppText>
          <AppText variant="caption" color={colors.muted} style={{ fontSize: 12 }}>
            All recorded months
          </AppText>
        </View>
      </View>

      <View style={{ backgroundColor: colors.ink, borderRadius: radius.card, padding: 16, gap: 4 }}>
        <AppText variant="label" color={colors.onInkMuted} style={{ fontSize: 10 }}>
          AVAILABLE BALANCE
        </AppText>
        <Money
          paise={balancePaise}
          variant="display"
          color={colors.white}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.75}
        />
        <AppText variant="caption" color={colors.onInkMuted} style={{ fontSize: 11 }}>
          Income − expenses − savings − paid loan payments
        </AppText>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        style={{ flexShrink: 1 }}
        contentContainerStyle={{ gap: 14, paddingBottom: 8 }}
      >
        <View style={{ gap: 7 }}>
          <AppText variant="label" color={colors.muted} style={{ fontSize: 11 }}>
            ALL-TIME BREAKDOWN
          </AppText>
          <View style={{ backgroundColor: colors.canvas, borderRadius: radius.card, paddingHorizontal: 14 }}>
            {allTimeRows.map((row, index) => (
              <BreakdownRow key={row.label} label={row.label} paise={row.paise} color={row.color} showTopBorder={index > 0} />
            ))}
            <View
              style={{
                minHeight: 52,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                borderTopWidth: 1,
                borderTopColor: colors.border,
              }}
            >
              <AppText variant="subheading">Total balance</AppText>
              <Money paise={balancePaise} variant="subheading" />
            </View>
          </View>
        </View>

        <View style={{ gap: 7 }}>
          <AppText variant="label" color={colors.muted} style={{ fontSize: 11 }}>
            {monthLabel.toUpperCase()} ACTIVITY
          </AppText>
          <View style={{ backgroundColor: colors.canvas, borderRadius: radius.card, paddingHorizontal: 14 }}>
            {monthRows.map((row, index) => (
              <BreakdownRow key={row.label} label={row.label} paise={row.paise} color={row.color} showTopBorder={index > 0} />
            ))}
            <View
              style={{
                minHeight: 52,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                borderTopWidth: 1,
                borderTopColor: colors.border,
              }}
            >
              <AppText variant="subheading">Net activity</AppText>
              <Money
                paise={breakdown.monthNet}
                sign
                variant="subheading"
                color={breakdown.monthNet < 0 ? colors.danger : colors.income}
              />
            </View>
          </View>
        </View>

        <AppText variant="caption" color={colors.muted} style={{ fontSize: 11, lineHeight: 17 }}>
          Budget entries are excluded. Loan-linked expenses are omitted because paid EMIs and prepayments are counted separately.
        </AppText>
      </ScrollView>
    </View>
  );
}
