import { Pressable, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors, radius } from '@/theme';
import type { SavingsPlan } from '@/types';
import type { SavingsOverview } from '@/lib/savings';
import { dueDayOf } from '@/lib/savings';
import { labelMonth } from '@/lib/dates';
import { SAVINGS_PRODUCTS, savingsTypeColors } from '@/lib/savingsProducts';
import { AppText } from './ui/AppText';
import { Card } from './ui/Card';
import { Money } from './ui/Money';
import { ProgressBar } from './ui/ProgressBar';
import { SavingsStatusPill } from './SavingsStatusPill';

export interface SavingsPlanAction {
  label: string;
  icon?: React.ComponentProps<typeof Feather>['name'];
  onPress: () => void;
}

/** Savings plan card used by the list screen. Wrap in SwipableRow for edit/delete. */
export function SavingsPlanCard({
  plan,
  overview,
  onPress,
  onLongPress,
  action,
}: {
  plan: SavingsPlan;
  overview: SavingsOverview;
  onPress: () => void;
  onLongPress?: () => void;
  action?: SavingsPlanAction;
}) {
  const product = SAVINGS_PRODUCTS[plan.type];
  const tone = savingsTypeColors(plan.type);
  const next = overview.nextDue;
  const overdue = overview.overdueCount > 0;
  const status = overdue
    ? 'overdue'
    : overview.displayStatus !== 'active'
      ? overview.displayStatus
      : next?.status === 'partial'
        ? 'partial'
        : next?.status === 'due'
          ? 'due'
          : 'active';
  const targetPaise =
    plan.targetPaise && plan.targetPaise > 0 ? plan.targetPaise : overview.maturityValuePaise;
  const targetLabel =
    plan.targetPaise && plan.targetPaise > 0 ? 'TARGET' : 'EST. MATURITY';
  const nextRemaining = next
    ? Math.max(0, next.scheduledPaise - next.actualPaise - next.plannedPaise)
    : 0;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${product.label} ${plan.name}`}
      onPress={onPress}
      onLongPress={onLongPress}
      delayLongPress={350}
      style={({ pressed }) => ({ opacity: pressed ? 0.92 : 1 })}
    >
      <Card style={{ gap: 13, borderRadius: 22, padding: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11 }}>
          <View
            style={{
              width: 44,
              height: 44,
              borderRadius: 14,
              backgroundColor: tone.tint,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Feather name={product.icon} size={21} color={tone.fg} />
          </View>
          <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <AppText variant="subheading" numberOfLines={1} style={{ flex: 1, minWidth: 0, fontSize: 16 }}>
                {plan.name}
              </AppText>
              <SavingsStatusPill status={status} compact />
            </View>
            <AppText variant="caption" color={colors.muted} style={{ fontSize: 11 }} numberOfLines={1}>
              {product.shortLabel}
              {plan.institution ? ` · ${plan.institution}` : plan.purpose ? ` · ${plan.purpose}` : ''}
              {plan.annualRatePct > 0 ? ` · ${plan.annualRatePct}% p.a.` : ''}
            </AppText>
          </View>
        </View>

        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View style={{ flex: 1, minWidth: 0, gap: 4, padding: 11, borderRadius: radius.chip, backgroundColor: colors.canvas }}>
            <AppText variant="caption" color={colors.muted} style={{ fontSize: 10 }}>
              INVESTED
            </AppText>
            <Money
              paise={overview.investedPaise}
              variant="subheading"
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.8}
              style={{ fontSize: 17 }}
            />
          </View>
          <View style={{ flex: 1, minWidth: 0, gap: 4, padding: 11, borderRadius: radius.chip, backgroundColor: tone.tint }}>
            <AppText variant="caption" color={tone.text} style={{ fontSize: 10 }}>
              {targetLabel}
            </AppText>
            <Money
              paise={targetPaise}
              variant="subheading"
              color={tone.fg}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.8}
              style={{ fontSize: 17 }}
            />
          </View>
        </View>

        <View style={{ gap: 7 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <AppText variant="caption" color={colors.textSoft} style={{ fontSize: 11 }}>
              {overview.schedule.length > 0
                ? `${overview.paidCount} of ${overview.schedule.length} installments paid`
                : plan.type === 'fd'
                  ? 'Deposit invested'
                  : 'Progress'}
            </AppText>
            <AppText variant="caption" color={tone.fg} style={{ fontSize: 11 }}>
              {Math.round(overview.progressRatio * 100)}%
            </AppText>
          </View>
          <ProgressBar ratio={overview.progressRatio} color={tone.fg} height={6} />
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Feather
              name={overdue ? 'alert-circle' : next ? 'calendar' : 'award'}
              size={14}
              color={overdue ? colors.danger : next ? tone.fg : colors.income}
            />
            {overdue ? (
              <AppText variant="caption" color={colors.danger} style={{ fontSize: 11, flex: 1 }} numberOfLines={1}>
                {overview.overdueCount} overdue
              </AppText>
            ) : next ? (
              <AppText variant="caption" color={colors.muted} style={{ fontSize: 11, flex: 1 }} numberOfLines={1}>
                Next {dueDayOf(plan)} {labelMonth(next.month)} ·{' '}
                <Money paise={nextRemaining} variant="caption" color={colors.text} />
              </AppText>
            ) : (
              <AppText variant="caption" color={colors.muted} style={{ fontSize: 11, flex: 1 }} numberOfLines={1}>
                {overview.maturityMonth ? `Matures ${labelMonth(overview.maturityMonth)}` : 'Up to date'}
              </AppText>
            )}
          </View>
          {action ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${action.label} ${plan.name}`}
              onPress={action.onPress}
              style={({ pressed }) => ({
                minHeight: 44,
                minWidth: 66,
                paddingHorizontal: 12,
                borderRadius: 14,
                borderWidth: 1,
                borderColor: tone.fg,
                backgroundColor: pressed ? tone.tint : colors.card,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 5,
              })}
            >
              <Feather name={action.icon ?? 'plus'} size={16} color={tone.fg} />
              <AppText variant="caption" color={tone.fg} style={{ fontSize: 12 }}>
                {action.label}
              </AppText>
            </Pressable>
          ) : null}
        </View>
      </Card>
    </Pressable>
  );
}
