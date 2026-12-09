declare module 'react-native-month-year-picker' {
  import type { ComponentType } from 'react';

  export const ACTION_DATE_SET: 'dateSetAction';
  export const ACTION_DISMISSED: 'dismissedAction';
  export const ACTION_NEUTRAL: 'neutralAction';

  export interface MonthPickerProps {
    value: Date;
    onChange?: (event: string, date?: Date) => void;
    minimumDate?: Date;
    maximumDate?: Date;
    locale?: string;
    mode?: 'full' | 'short' | 'number' | 'shortNumber';
    okButton?: string;
    cancelButton?: string;
    neutralButton?: string;
    autoTheme?: boolean;
  }

  const MonthPicker: ComponentType<MonthPickerProps>;
  export default MonthPicker;
}