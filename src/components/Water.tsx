import React from 'react';
import { Animated } from 'react-native';
import Svg, { Path } from 'react-native-svg';

export const WAVE = 30;

/** Four crests, one screen wide each two, so the water can slide by a whole screen unseen. */
const CRESTS = `M0 15 ${[0, 1, 2, 3].map((i) => `Q${i * 50 + 12.5} 0 ${i * 50 + 25} 15 T${i * 50 + 50} 15`).join(' ')} V30 H0 Z`;

/** A band of water. It slides one width to the side and comes to rest where it began. */
export function Water({ color, width, drift, turns, top }: { color: string; width: number; drift: Animated.Value; turns: 1 | -1; top: number }) {
  return (
    <Animated.View
      style={{
        position: 'absolute',
        top,
        left: 0,
        transform: [{ translateX: drift.interpolate({ inputRange: [0, 1], outputRange: turns === 1 ? [0, -width] : [-width, 0] }) }],
      }}
    >
      <Svg width={width * 2} height={WAVE} viewBox="0 0 200 30" preserveAspectRatio="none">
        <Path d={CRESTS} fill={color} />
      </Svg>
    </Animated.View>
  );
}
