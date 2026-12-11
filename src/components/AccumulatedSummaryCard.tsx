import { View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors, radius } from '@/theme';
import { AppText } from '@/components/ui/AppText';
import { Money } from '@/components/ui/Money';

interface Metric {
  label: string;
  icon: React.ComponentProps<typeof Feather>['name'];
  paise: number;
  color: string;
}

interface SecondaryItem {
  label: string;
  paise: number;
  hint?: string;
}

interface Props {
  metrics: Metric[];
  secondaryLabel?: string;
  secondaryPaise?: number;
  secondaryHint?: string;
  /** Extra summary lines rendered under the metrics (e.g. EMI + savings plans). */
  secondaryItems?: SecondaryItem[];
  footerLabel: string;
  footerPaise: number;
}

export function AccumulatedSummaryCard({
  metrics,
  secondaryLabel,
  secondaryPaise,
  secondaryHint,
  secondaryItems,
  footerLabel,
  footerPaise,
}: Props) {
  const isNegative = footerPaise < 0;

  return (
    <View
      style={{
        backgroundColor: colors.ink,
        borderRadius: radius.hero,
        padding: 16,
        gap: 14,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View
          style={{
            width: 30,
            height: 30,
            borderRadius: 10,
            backgroundColor: 'rgba(255,255,255,0.1)',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Feather name="pie-chart" size={15} color={colors.mint} />
        </View>
        <AppText variant="label" color={colors.onInkMuted} style={{ fontSize: 11 }}>
          MONTH OVERVIEW
        </AppText>
      </View>

      <View style={{ flexDirection: 'row', gap: 8 }}>
        {metrics.map((metric) => (
          <View
            key={metric.label}
            style={{
              flex: 1,
              minWidth: 0,
              backgroundColor: 'rgba(255,255,255,0.06)',
              borderRadius: radius.chip,
              padding: 10,
              gap: 7,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              <Feather name={metric.icon} size={12} color={metric.color} />
              <AppText
                variant="caption"
                color={colors.onInkMuted}
                numberOfLines={1}
                style={{ fontSize: 10 }}
              >
                {metric.label}
              </AppText>
            </View>
            <Money
              paise={metric.paise}
              variant="subheading"
              color={colors.white}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.75}
              style={{ fontSize: 14 }}
            />
          </View>
        ))}
      </View>

      {secondaryItems && secondaryItems.length > 0
        ? secondaryItems.map((item) => (
            <View
              key={item.label}
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
                borderTopWidth: 1,
                borderTopColor: 'rgba(255,255,255,0.14)',
                paddingTop: 12,
                gap: 10,
              }}
            >
              <View style={{ flex: 1, gap: 2 }}>
                <AppText variant="caption" color={colors.onInkMuted}>
                  {item.label}
                </AppText>
                {item.hint ? (
                  <AppText variant="caption" color={colors.onInkMuted} style={{ fontSize: 10 }}>
                    {item.hint}
                  </AppText>
                ) : null}
              </View>
              <Money
                paise={item.paise}
                variant="subheading"
                color={colors.mint}
                numberOfLines={1}
              />
            </View>
          ))
        : secondaryLabel && secondaryPaise !== undefined
          ? (
            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
                borderTopWidth: 1,
                borderTopColor: 'rgba(255,255,255,0.14)',
                paddingTop: 12,
                gap: 10,
              }}
            >
              <View style={{ flex: 1, gap: 2 }}>
                <AppText variant="caption" color={colors.onInkMuted}>
                  {secondaryLabel}
                </AppText>
                {secondaryHint ? (
                  <AppText variant="caption" color={colors.onInkMuted} style={{ fontSize: 10 }}>
                    {secondaryHint}
                  </AppText>
                ) : null}
              </View>
              <Money
                paise={secondaryPaise}
                variant="subheading"
                color={colors.mint}
                numberOfLines={1}
              />
            </View>
          )
          : null}

      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          borderTopWidth: 1,
          borderTopColor: 'rgba(255,255,255,0.14)',
          paddingTop: 12,
          gap: 10,
        }}
      >
        <AppText variant="caption" color={colors.onInkMuted} style={{ flex: 1 }}>
          {footerLabel}
        </AppText>
        <View
          style={{
            backgroundColor: isNegative ? 'rgba(179,38,30,0.2)' : 'rgba(95,211,181,0.16)',
            borderRadius: radius.pill,
            paddingHorizontal: 12,
            paddingVertical: 5,
          }}
        >
          <Money
            paise={footerPaise}
            variant="subheading"
            color={isNegative ? colors.danger : colors.mint}
            numberOfLines={1}
          />
        </View>
      </View>
    </View>
  );
}
