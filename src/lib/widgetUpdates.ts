import { Platform } from 'react-native';
import { requestWidgetUpdate } from 'react-native-android-widget';
import { isSmsCaptureNativeAvailable } from '../../modules/ledger-sms-capture';
import { renderLedgerWidget } from './widgetTaskHandler';
import { useEntries } from '@/store/entries';
import { useLoans } from '@/store/loans';
import { useSettings } from '@/store/settings';

const widgetNames = ['BalancePlan', 'Today', 'NextDue', 'QuickAdd'];

export async function refreshLedgerWidgets(): Promise<void> {
  if (Platform.OS !== 'android' || !isSmsCaptureNativeAvailable) return;
  await Promise.all(widgetNames.map((widgetName) => requestWidgetUpdate({
    widgetName,
    renderWidget: () => renderLedgerWidget(widgetName),
  })));
}

export function startWidgetRefresh(): () => void {
  if (Platform.OS !== 'android' || !isSmsCaptureNativeAvailable) return () => {};
  let timer: ReturnType<typeof setTimeout> | undefined;
  const scheduleRefresh = () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = undefined;
      void refreshLedgerWidgets().catch((error: unknown) => {
        console.warn('Could not refresh Ledger home-screen widgets.', error);
      });
    }, 250);
  };
  const unsubscribers = [
    useEntries.subscribe(scheduleRefresh),
    useLoans.subscribe(scheduleRefresh),
    useSettings.subscribe(scheduleRefresh),
  ];
  scheduleRefresh();
  return () => {
    if (timer) clearTimeout(timer);
    unsubscribers.forEach((unsubscribe) => unsubscribe());
  };
}
