import { registerWidgetTaskHandler } from 'react-native-android-widget';
import { widgetTaskHandler } from './src/lib/widgetTaskHandler';
import 'expo-router/entry';

registerWidgetTaskHandler(widgetTaskHandler);
