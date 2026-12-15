import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { Colors, IllustrationColors } from '@/constants/tokens';
import { useReducedMotion } from '@/hooks/useReducedMotion';

export function FoodTrustHero() {
  const reducedMotion = useReducedMotion();
  const steamY = useSharedValue(0);
  const steamOpacity = useSharedValue(0.8);

  useEffect(() => {
    if (reducedMotion) return;
    steamY.value = withRepeat(
      withSequence(
        withTiming(-5, { duration: 1400, easing: Easing.inOut(Easing.ease) }),
        withTiming(0, { duration: 1400, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      true
    );
    steamOpacity.value = withRepeat(
      withSequence(
        withTiming(0.35, { duration: 1400 }),
        withTiming(0.85, { duration: 1400 })
      ),
      -1,
      true
    );
  }, [reducedMotion, steamOpacity, steamY]);

  const steamStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: steamY.value }],
    opacity: steamOpacity.value,
  }));

  return (
    <View style={styles.container}>
      <Svg width="100%" height={164} viewBox="0 0 320 164" accessible={false}>
        {/* Ground baseline */}
        <Rect x="16" y="148" width="288" height="4" rx="2" fill={Colors.border} />

        {/* Stall back frame */}
        <Rect
          x="52"
          y="44"
          width="216"
          height="104"
          rx="10"
          fill={Colors.white}
          stroke={Colors.forestGreen}
          strokeWidth="2.5"
        />

        {/* Indian food vendor behind counter */}
        <Circle cx="118" cy="66" r="13" fill={IllustrationColors.skinWarm} />
        {/* Hair & clean cap */}
        <Path d="M105 63C105 55 111 50 118 50C125 50 131 55 131 63H105Z" fill={Colors.forestGreen} />
        <Rect x="103" y="61" width="30" height="4" rx="2" fill={Colors.emerald} />
        {/* Apron torso */}
        <Path
          d="M99 98C99 85 107 80 118 80C129 80 137 85 137 98V104H99V98Z"
          fill={Colors.emerald}
        />
        <Rect x="108" y="84" width="20" height="20" rx="3" fill={Colors.white} />

        {/* Stainless steel counter */}
        <Rect x="44" y="102" width="232" height="12" rx="4" fill={IllustrationColors.steelLight} stroke={Colors.forestGreen} strokeWidth="2.2" />
        {/* Lower stall panel */}
        <Rect x="56" y="114" width="208" height="34" fill={Colors.emerald} />
        <Rect x="72" y="122" width="176" height="18" rx="4" fill={Colors.forestGreen} />

        {/* Serving dish with cloche on counter */}
        <Rect x="158" y="97" width="44" height="5" rx="2.5" fill={Colors.forestGreen} />
        <Path
          d="M162 97C162 86.5 170 79 180 79C190 79 198 86.5 198 97H162Z"
          fill={IllustrationColors.steelLight}
          stroke={Colors.forestGreen}
          strokeWidth="2"
        />
        <Circle cx="180" cy="76.5" r="2.5" fill={Colors.forestGreen} />

        {/* Chai cup & saucer */}
        <Rect x="216" y="98" width="24" height="4" rx="2" fill={Colors.forestGreen} />
        <Path
          d="M220 84H236L234 98H222L220 84Z"
          fill={IllustrationColors.warmOrange}
          stroke={Colors.forestGreen}
          strokeWidth="1.8"
        />
        <Path d="M236 87H240C241.5 87 242 88.5 242 90C242 91.5 241 93 239.5 93H235" fill="none" stroke={Colors.forestGreen} strokeWidth="1.8" />

        {/* Fresh tomato & lemon accent bowl */}
        <Circle cx="76" cy="96" r="6" fill={IllustrationColors.tomatoRed} />
        <Circle cx="86" cy="97" r="5" fill={IllustrationColors.turmericYellow} />

        {/* Striped awning */}
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
          <Path
            key={i}
            d={`M${44 + i * 29} 26H${73 + i * 29}L${76 + i * 29} 44C${76 + i * 29} 49 ${69 + i * 29} 52 ${61.5 + i * 29} 52C${54 + i * 29} 52 ${47 + i * 29} 49 ${47 + i * 29} 44Z`}
            fill={i % 2 === 0 ? Colors.emerald : Colors.white}
            stroke={Colors.forestGreen}
            strokeWidth="1.8"
          />
        ))}
        <Rect x="42" y="22" width="236" height="6" rx="3" fill={Colors.forestGreen} />
      </Svg>

      {/* Animated chai steam */}
      <Animated.View style={[styles.steamWrap, steamStyle]} pointerEvents="none">
        <Svg width={36} height={24} viewBox="0 0 36 24" accessible={false}>
          <Path
            d="M12 20C10 15 14 11 12 6M20 21C18 16 22 12 20 7"
            fill="none"
            stroke={IllustrationColors.naturalBrown}
            strokeWidth="2"
            strokeLinecap="round"
          />
        </Svg>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  steamWrap: {
    position: 'absolute',
    top: 56,
    right: 68,
  },
});
