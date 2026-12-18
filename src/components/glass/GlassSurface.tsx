import { type BlurMethod, BlurView } from 'expo-blur';
import React, { type ComponentRef, type RefObject } from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { AnimatedPressable } from '@/components/motion/MotionPrimitives';
import { GlassTokens } from '@/constants/tokens';
import { useReduceTransparency } from '@/hooks/useReducedMotion';
import { GlassHighlight } from './GlassHighlight';

export type GlassShadowStrength = 'none' | 'soft' | 'medium';

export interface GlassSurfaceProps {
  children: React.ReactNode;
  borderRadius?: number;
  blurIntensity?: number;
  tintColor?: string;
  borderOpacity?: number;
  padding?: number;
  shadowStrength?: GlassShadowStrength;
  onPress?: () => void;
  disabled?: boolean;
  accessibilityLabel?: string;
  blurEnabled?: boolean;
  reduceTransparencyFallback?: boolean;
  blurTarget?: RefObject<ComponentRef<typeof View> | null>;
  blurMethod?: BlurMethod;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
}

/**
 * 5-layer real glassmorphism surface:
 * 1. Background artwork (external BlurTargetView)
 * 2. Outer shadow layer (separate from clipped inner blur)
 * 3. Frosted BlurView (iOS/Android dimezisBlurViewSdk31Plus/Web) or solid fallback
 * 4. Translucent tint + outer border + top-edge GlassHighlight
 * 5. Sharp foreground content
 */
export function GlassSurface({
  children,
  borderRadius = 24,
  blurIntensity = GlassTokens.defaultIntensity,
  tintColor = GlassTokens.tintLight,
  borderOpacity = 0.9,
  padding = 20,
  shadowStrength = 'soft',
  onPress,
  disabled = false,
  accessibilityLabel,
  blurEnabled = true,
  reduceTransparencyFallback,
  blurTarget,
  blurMethod = 'dimezisBlurViewSdk31Plus',
  style,
  contentStyle,
}: GlassSurfaceProps) {
  const systemReduceTransparency = useReduceTransparency();
  const useFallback =
    reduceTransparencyFallback ??
    (systemReduceTransparency || !blurEnabled || (Platform.OS === 'android' && !blurTarget));

  const clampedIntensity = Math.max(
    GlassTokens.minIntensity,
    Math.min(GlassTokens.maxIntensity, blurIntensity)
  );

  const shadowStyle =
    shadowStrength === 'none'
      ? undefined
      : shadowStrength === 'medium'
        ? styles.shadowMedium
        : styles.shadowSoft;

  const innerSurface = (
    <View
      style={[
        styles.outerShadow,
        shadowStyle,
        {
          borderRadius,
          borderWidth: 1,
          borderColor: GlassTokens.neutralOutline,
        },
        style,
      ]}
    >
      <View
        style={[
          styles.clippedInner,
          {
            borderRadius: Math.max(0, borderRadius - 1),
            borderColor: `rgba(255, 255, 255, ${borderOpacity})`,
          },
        ]}
      >
        {!useFallback ? (
          <BlurView
            intensity={clampedIntensity}
            tint="light"
            blurTarget={blurTarget}
            blurMethod={Platform.OS === 'android' ? blurMethod : undefined}
            style={[
              StyleSheet.absoluteFill,
              Platform.OS === 'web'
                ? ({
                    backdropFilter: `blur(${Math.round(clampedIntensity * 0.42)}px)`,
                    WebkitBackdropFilter: `blur(${Math.round(clampedIntensity * 0.42)}px)`,
                  } as ViewStyle)
                : undefined,
            ]}
          />
        ) : null}

        <View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            {
              backgroundColor: useFallback ? GlassTokens.fallbackSurface : tintColor,
            },
          ]}
        />

        <GlassHighlight borderRadius={borderRadius} />

        <View style={[{ padding }, contentStyle]}>{children}</View>
      </View>
    </View>
  );

  if (onPress) {
    return (
      <AnimatedPressable
        onPress={onPress}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
      >
        {innerSurface}
      </AnimatedPressable>
    );
  }

  return innerSurface;
}

const styles = StyleSheet.create({
  outerShadow: {
    backgroundColor: '#FFFFFF',
  },
  shadowSoft: {
    ...Platform.select({
      ios: {
        shadowColor: '#10271F',
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.04,
        shadowRadius: 10,
      },
      android: {
        elevation: 1,
        shadowColor: 'rgba(20, 35, 30, 0.14)',
      },
      default: {
        shadowColor: '#10271F',
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.04,
        shadowRadius: 10,
      },
    }),
  },
  shadowMedium: {
    ...Platform.select({
      ios: {
        shadowColor: '#10271F',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.06,
        shadowRadius: 14,
      },
      android: {
        elevation: 2,
        shadowColor: 'rgba(20, 35, 30, 0.16)',
      },
      default: {
        shadowColor: '#10271F',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.06,
        shadowRadius: 14,
      },
    }),
  },
  clippedInner: {
    overflow: 'hidden',
    borderWidth: 1.2,
  },
});
