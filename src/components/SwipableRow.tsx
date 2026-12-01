import React from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import ReanimatedSwipeable, {
  type SwipeableProps,
} from 'react-native-gesture-handler/ReanimatedSwipeable';

type Props = {
  children: React.ReactNode;
  renderRightActions?: SwipeableProps['renderRightActions'];
  overshootRight?: boolean;
  dragOffsetFromLeft?: number;
  dragOffsetFromRight?: number;
  containerStyle?: StyleProp<ViewStyle>;
  swipeableStyle?: StyleProp<ViewStyle>;
  enabled?: boolean;
};

export function SwipableRow({
  children,
  renderRightActions,
  overshootRight = false,
  dragOffsetFromLeft = 40,
  dragOffsetFromRight = -40,
  containerStyle,
  swipeableStyle,
  enabled = true,
}: Props) {
  return (
    <View style={containerStyle}>
      <ReanimatedSwipeable
        enabled={enabled}
        renderRightActions={renderRightActions}
        overshootRight={overshootRight}
        dragOffsetFromLeft={dragOffsetFromLeft}
        dragOffsetFromRight={dragOffsetFromRight}
        containerStyle={swipeableStyle}
      >
        {children}
      </ReanimatedSwipeable>
    </View>
  );
}

export default SwipableRow;
