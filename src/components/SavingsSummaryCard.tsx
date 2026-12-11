import { View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors, radius } from '@/theme';
import { AppText } from './ui/AppText';
import { Money } from './ui/Money';
import { ProgressBar } from './ui/ProgressBar';

export interface SavingsSummaryProps {
  investedPaise: number;
  targetPaise: number;
  monthlyCommitmentPaise: number;
  activeCount: number;
  maturedCount: number;
  overdueCount: number;
  nextDueLabel?: string;
  nextDuePaise?: number;
}

/** Ink hero for the savings list: invested, projected corpus, commitment and dues. */
export function SavingsSummaryCard({
  investedPaise,
  targetPaise,
  monthlyCommitmentPaise,
  activeCount,
  maturedCount,
  overdueCount,
  nextDueLabel,
  nextDuePaise,
}: SavingsSummaryProps) {
  const ratio = targetPaise > 0 ? investedPaise / targetPaise : 0;
  return (
    <View style={{ backgroundColor: colors.ink, borderRadius: radius.hero, padding: 16, gap: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
          <View
            style={{
              width: 34,
              height: 34,
              borderRadius: 12,
              backgroundColor: 'rgba(255,255,255,0.1)',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Feather name="target" size={16} color={colors.mint} />
          </View>
          <View style={{ gap: 1 }}>
            <AppText variant="label" color={colors.onInkMuted} style={{ fontSize: 11 }}>
              SAVINGS OVERVIEW
            </AppText>
            <AppText variant="caption" color={colors.white} style={{ fontSize: 12 }}>
              {activeCount} active · {maturedCount} completed
            </AppText>
          </View>
        </View>
        {overdueCount > 0 ? (
          <View style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.pill, backgroundColor: 'rgba(179,38,30,0.24)' }}>
            <AppText variant="caption" color="#FF9C8F" style={{ fontSize: 10 }}>
              {overdueCount} overdue
            </AppText>
          </View>
        ) : null}
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'stretch', gap: 9 }}>
        <View style={{ flex: 1, minWidth: 0, justifyContent: 'center', gap: 4 }}>
          <AppText variant="caption" color={colors.onInkMuted} style={{ fontSize: 10 }}>
            TOTAL INVESTED
          </AppText>
          <Money
            paise={investedPaise}
            variant="display"
            color={colors.white}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.75}
            style={{ fontSize: 29 }}
          />
        </View>
        <View
          style={{
            width: '38%',
            minWidth: 104,
            justifyContent: 'center',
            gap: 4,
            padding: 11,
            borderRadius: radius.card,
            backgroundColor: 'rgba(255,255,255,0.07)',
          }}
        >
          <AppText variant="caption" color={colors.onInkMuted} style={{ fontSize: 10 }}>
            MONTHLY
          </AppText>
          <Money
            paise={monthlyCommitmentPaise}
            variant="subheading"
            color={colors.mint}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.8}
          />
        </View>
      </View>

      <View style={{ gap: 6 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <AppText variant="caption" color={colors.onInkMuted} style={{ fontSize: 11 }}>
            Progress to target / projected corpus
          </AppText>
          <AppText variant="caption" color={colors.mint} style={{ fontSize: 11 }}>
            {Math.round(Math.min(1, ratio) * 100)}%
          </AppText>
        </View>
        <ProgressBar ratio={ratio} color={colors.mint} track="rgba(255,255,255,0.15)" height={6} />
        <AppText variant="caption" color={colors.onInkMuted} style={{ fontSize: 10 }}>
          <Money paise={investedPaise} variant="caption" color={colors.onInkMuted} /> of{' '}
          <Money paise={targetPaise} variant="caption" color={colors.onInkMuted} />
        </AppText>
      </View>

      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 8,
          paddingHorizontal: 11,
          paddingVertical: 9,
          borderRadius: radius.chip,
          backgroundColor: overdueCount > 0 ? 'rgba(179,38,30,0.2)' : 'rgba(255,255,255,0.06)',
        }}
      >
        <Feather
          name={overdueCount > 0 ? 'alert-circle' : nextDueLabel ? 'calendar' : 'check-circle'}
          size={15}
          color={overdueCount > 0 ? '#FF9C8F' : colors.mint}
        />
        {overdueCount > 0 ? (
          <AppText variant="caption" color="#FF9C8F" style={{ flex: 1, fontSize: 11 }}>
            {overdueCount} contribution{overdueCount === 1 ? '' : 's'} overdue
          </AppText>
        ) : nextDueLabel && nextDuePaise !== undefined ? (
          <AppText variant="caption" color={colors.onInkMuted} style={{ flex: 1, fontSize: 11 }} numberOfLines={1}>
            Next <Money paise={nextDuePaise} variant="caption" color={colors.white} /> · {nextDueLabel}
          </AppText>
        ) : (
          <AppText variant="caption" color={colors.mint} style={{ flex: 1, fontSize: 11 }}>
            All contributions are up to date
          </AppText>
        )}
      </View>
    </View>
  );
}
