import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { Colors, IllustrationColors } from '@/constants/tokens';

/**
 * Clean editorial SVG for the saved FoodTrust profile header,
 * depicting an Indian food storefront counter paired with a profile emblem.
 */
export function ProfileCompleteIllustration() {
  return (
    <View style={styles.container}>
      <Svg width={176} height={112} viewBox="0 0 176 112" accessible={false}>
        {/* Subtle ground line */}
        <Rect x="16" y="96" width="144" height="3" rx="1.5" fill={Colors.border} />

        {/* Shop structure */}
        <Rect
          x="32"
          y="36"
          width="96"
          height="60"
          rx="8"
          fill={Colors.white}
          stroke={Colors.deepGreen}
          strokeWidth="2.2"
        />

        {/* Awning */}
        <Path
          d="M26 24H134L130 38H30L26 24Z"
          fill={Colors.emerald}
          stroke={Colors.deepGreen}
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <Rect x="48" y="24" width="16" height="14" fill={Colors.white} />
        <Rect x="80" y="24" width="16" height="14" fill={Colors.white} />
        <Rect x="112" y="24" width="14" height="14" fill={Colors.white} />

        {/* Counter & warm food display */}
        <Rect
          x="28"
          y="64"
          width="104"
          height="8"
          rx="3"
          fill={IllustrationColors.steelLight}
          stroke={Colors.deepGreen}
          strokeWidth="1.8"
        />
        <Circle cx="52" cy="58" r="5" fill={IllustrationColors.warmOrange} />
        <Circle cx="65" cy="58" r="5" fill={IllustrationColors.turmericYellow} />
        <Rect x="78" y="52" width="28" height="12" rx="3" fill={Colors.emerald} />

        {/* Storefront lower panel */}
        <Rect x="38" y="72" width="84" height="24" fill={Colors.emerald} />
        <Rect x="50" y="78" width="60" height="12" rx="3" fill={Colors.white} />

        {/* Overlapping profile card badge on right */}
        <Rect
          x="108"
          y="48"
          width="48"
          height="48"
          rx="14"
          fill={Colors.emerald}
          stroke={Colors.white}
          strokeWidth="3"
        />
        <Circle cx="132" cy="64" r="7" fill={Colors.white} />
        <Path
          d="M120 84C120 77.5 125 74 132 74C139 74 144 77.5 144 84"
          fill={Colors.white}
        />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
  },
});
