import type { ComponentProps } from 'react';
import type { Feather } from '@expo/vector-icons';
import { StatusPill, type StatusTone } from './ui/StatusPill';

export type SavingsPillStatus =
  | 'active'
  | 'paused'
  | 'matured'
  | 'completed'
  | 'paid'
  | 'partial'
  | 'planned'
  | 'due'
  | 'overdue'
  | 'upcoming';

type Meta = {
  label: string;
  icon: ComponentProps<typeof Feather>['name'];
  tone: StatusTone;
};

/** Status → label/icon/tone. Tones resolve live from the theme inside StatusPill. */
const META: Record<SavingsPillStatus, Meta> = {
  active: { label: 'Active', icon: 'trending-up', tone: 'positive' },
  paused: { label: 'Paused', icon: 'pause-circle', tone: 'neutral' },
  matured: { label: 'Matured', icon: 'award', tone: 'positive' },
  completed: { label: 'Completed', icon: 'check-circle', tone: 'positive' },
  paid: { label: 'Paid', icon: 'check', tone: 'positive' },
  partial: { label: 'Partial', icon: 'clock', tone: 'warning' },
  planned: { label: 'Planned', icon: 'calendar', tone: 'info' },
  due: { label: 'Due', icon: 'clock', tone: 'warning' },
  overdue: { label: 'Overdue', icon: 'alert-circle', tone: 'danger' },
  upcoming: { label: 'Upcoming', icon: 'clock', tone: 'neutral' },
};

/** Text + icon savings status pill. Never colour-only, so it stays readable for everyone. */
export function SavingsStatusPill({
  status,
  label,
  compact = false,
}: {
  status: SavingsPillStatus;
  label?: string;
  compact?: boolean;
}) {
  const meta = META[status];
  return (
    <StatusPill
      label={label ?? meta.label}
      icon={meta.icon}
      tone={meta.tone}
      compact={compact}
    />
  );
}
