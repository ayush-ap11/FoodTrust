import * as Haptics from 'expo-haptics';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  type AccessibilityActionEvent,
  PanResponder,
  Platform,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { BrandPalette, Colors, DimensionsToken, FontFamily } from '@/constants/tokens';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import type { ExperienceRange } from '@/types/profile';
import {
  EXPERIENCE_RANGE_IDS,
  SLIDER_STOP_COUNT,
  SLIDER_THUMB_SIZE,
  getDragPosition,
  getIndexFromPosition,
  getIndexFromTap,
  getSnappedPosition,
  getUsableWidth,
} from './experienceSliderMath';

export { EXPERIENCE_RANGE_IDS } from './experienceSliderMath';

export interface ExperienceSliderProps {
  value: ExperienceRange | '';
  onSelect: (range: ExperienceRange) => void;
  questionLabel: string;
  hintLabel: string;
  minLabel: string;
  maxLabel: string;
  rangeLabels: Record<ExperienceRange, string>;
  hasError?: boolean;
}

const THUMB_RADIUS = SLIDER_THUMB_SIZE / 2;

/**
 * Apple-inspired discrete 5-stop experience slider.
 * Uses pointerEvents="box-only" on the gesture surface so Android child views
 * never hijack locationX, and tracks dragStartPosition + gestureState.dx
 * in a single local coordinate system.
 */
export function ExperienceSlider({
  value,
  onSelect,
  questionLabel,
  hintLabel,
  minLabel,
  maxLabel,
  rangeLabels,
  hasError = false,
}: ExperienceSliderProps) {
  const reducedMotion = useReducedMotion();
  const [containerWidth, setContainerWidth] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [previewIndex, setPreviewIndex] = useState<number | null>(null);

  const selectedIndex = value ? EXPERIENCE_RANGE_IDS.indexOf(value) : -1;
  const hasSelection = selectedIndex >= 0;
  const usableWidth = getUsableWidth(containerWidth, SLIDER_THUMB_SIZE);

  const thumbX = useSharedValue(0);
  const thumbScale = useSharedValue(1);
  const haloOpacity = useSharedValue(0);

  // Sync thumb position when saved value or layout width changes (outside drag)
  useEffect(() => {
    if (isDragging || usableWidth <= 0 || !hasSelection) return;
    const targetX = getSnappedPosition(selectedIndex, usableWidth, SLIDER_STOP_COUNT);
    if (reducedMotion) {
      thumbX.value = targetX;
    } else {
      thumbX.value = withTiming(targetX, {
        duration: 180,
        easing: Easing.out(Easing.cubic),
      });
    }
  }, [hasSelection, isDragging, reducedMotion, selectedIndex, thumbX, usableWidth]);

  const commitIndex = useCallback(
    (idx: number) => {
      const clampedIdx = Math.max(0, Math.min(SLIDER_STOP_COUNT - 1, idx));
      const nextRange = EXPERIENCE_RANGE_IDS[clampedIdx];
      const snappedX = getSnappedPosition(clampedIdx, usableWidth, SLIDER_STOP_COUNT);

      if (reducedMotion) {
        thumbX.set(snappedX);
      } else {
        thumbX.set(
          withTiming(snappedX, {
            duration: 160,
            easing: Easing.out(Easing.cubic),
          })
        );
      }

      if (nextRange !== value && Platform.OS !== 'web') {
        Haptics.selectionAsync().catch(() => {});
      }
      onSelect(nextRange);
    },
    [onSelect, reducedMotion, thumbX, usableWidth, value]
  );

  const endDragVisuals = useCallback(() => {
    setIsDragging(false);
    setPreviewIndex(null);
    if (reducedMotion) {
      thumbScale.set(1);
      haloOpacity.set(0);
    } else {
      thumbScale.set(withTiming(1, { duration: 130, easing: Easing.out(Easing.quad) }));
      haloOpacity.set(withTiming(0, { duration: 150 }));
    }
  }, [haloOpacity, reducedMotion, thumbScale]);

  const panResponder = useMemo(() => {
    const gesture = { startPos: 0, grantX: 0 };

    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (evt) => {
        if (usableWidth <= 0) return;

        const touchX = evt.nativeEvent.locationX;
        gesture.grantX = touchX;

        const initialIdx = getIndexFromTap(
          touchX,
          containerWidth,
          SLIDER_THUMB_SIZE,
          SLIDER_STOP_COUNT
        );
        const startPos = getSnappedPosition(initialIdx, usableWidth, SLIDER_STOP_COUNT);
        gesture.startPos = startPos;

        setIsDragging(true);
        setPreviewIndex(initialIdx);

        thumbX.set(startPos);
        if (!reducedMotion) {
          thumbScale.set(withTiming(1.12, { duration: 100 }));
          haloOpacity.set(withTiming(1, { duration: 100 }));
        }
      },
      onPanResponderMove: (_evt, gestureState) => {
        if (usableWidth <= 0) return;

        const nextPos = getDragPosition(gesture.startPos, gestureState.dx, usableWidth);
        thumbX.set(nextPos);

        const nextPreviewIdx = getIndexFromPosition(nextPos, usableWidth, SLIDER_STOP_COUNT);
        setPreviewIndex((prev) => (prev === nextPreviewIdx ? prev : nextPreviewIdx));
      },
      onPanResponderRelease: (_evt, gestureState) => {
        endDragVisuals();
        if (usableWidth <= 0) return;

        const isTap = Math.abs(gestureState.dx) < 5 && Math.abs(gestureState.dy) < 5;
        const finalIdx = isTap
          ? getIndexFromTap(
              gesture.grantX,
              containerWidth,
              SLIDER_THUMB_SIZE,
              SLIDER_STOP_COUNT
            )
          : getIndexFromPosition(
              getDragPosition(gesture.startPos, gestureState.dx, usableWidth),
              usableWidth,
              SLIDER_STOP_COUNT
            );

        commitIndex(finalIdx);
      },
      onPanResponderTerminate: () => {
        endDragVisuals();
        if (usableWidth > 0 && hasSelection) {
          const restored = getSnappedPosition(selectedIndex, usableWidth, SLIDER_STOP_COUNT);
          thumbX.set(restored);
        }
      },
    });
  }, [
    commitIndex,
    containerWidth,
    endDragVisuals,
    haloOpacity,
    hasSelection,
    reducedMotion,
    selectedIndex,
    thumbScale,
    thumbX,
    usableWidth,
  ]);

  const handleLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w !== containerWidth) {
      setContainerWidth(w);
    }
  };

  const handleAccessibilityAction = (event: AccessibilityActionEvent) => {
    if (event.nativeEvent.actionName === 'increment') {
      const next = hasSelection ? Math.min(SLIDER_STOP_COUNT - 1, selectedIndex + 1) : 0;
      commitIndex(next);
    } else if (event.nativeEvent.actionName === 'decrement') {
      const next = hasSelection ? Math.max(0, selectedIndex - 1) : 0;
      commitIndex(next);
    }
  };

  const showThumb = hasSelection || isDragging;

  const activeTrackStyle = useAnimatedStyle(() => ({
    width: showThumb ? Math.max(THUMB_RADIUS, thumbX.value + THUMB_RADIUS) : 0,
  }));

  const thumbContainerStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: thumbX.value }, { scale: thumbScale.value }],
  }));

  const haloStyle = useAnimatedStyle(() => ({
    opacity: haloOpacity.value,
  }));

  const activeDisplayIdx =
    previewIndex !== null ? previewIndex : hasSelection ? selectedIndex : null;
  const displayRangeText =
    activeDisplayIdx !== null
      ? rangeLabels[EXPERIENCE_RANGE_IDS[activeDisplayIdx]]
      : hintLabel;

  return (
    <View style={styles.root}>
      <Text style={styles.questionLabel}>{questionLabel}</Text>

      <View
        style={[styles.container, hasError && styles.containerError]}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={questionLabel}
        accessibilityValue={{ text: displayRangeText }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={handleAccessibilityAction}
      >
        {/* Prominent Selected Range Typography */}
        <Text
          style={[
            styles.selectedValueText,
            activeDisplayIdx === null && styles.placeholderText,
          ]}
        >
          {displayRangeText}
        </Text>

        {/* Gesture Track (box-only ensures locationX is always relative to this container) */}
        <View
          testID="experience-slider-track"
          pointerEvents="box-only"
          style={styles.trackTouchArea}
          onLayout={handleLayout}
          {...panResponder.panHandlers}
        >
          {/* Base inactive track aligned to thumb center range */}
          <View style={styles.trackBg} />

          {/* Active emerald track */}
          <Animated.View style={[styles.trackActive, activeTrackStyle]} />

          {/* 5 subtle integrated tick marks aligned mathematically with stops */}
          {usableWidth > 0 ? (
            <View style={styles.ticksLayer} pointerEvents="none">
              {EXPERIENCE_RANGE_IDS.map((rangeId, idx) => {
                const tickLeft =
                  THUMB_RADIUS + getSnappedPosition(idx, usableWidth, SLIDER_STOP_COUNT) - 1;
                const isReached = activeDisplayIdx !== null && idx <= activeDisplayIdx;
                return (
                  <View
                    key={rangeId}
                    style={[
                      styles.tickMark,
                      { left: tickLeft },
                      isReached ? styles.tickActive : styles.tickInactive,
                    ]}
                  />
                );
              })}
            </View>
          ) : null}

          {/* White circular thumb with neutral outline, soft shadow & drag halo */}
          {showThumb && containerWidth > SLIDER_THUMB_SIZE ? (
            <Animated.View
              pointerEvents="none"
              style={[styles.thumbWrap, thumbContainerStyle]}
            >
              <Animated.View style={[styles.thumbHalo, haloStyle]} />
              <View style={styles.thumb} />
            </Animated.View>
          ) : null}
        </View>

        {/* Endpoint Labels */}
        <View style={styles.endpointsRow}>
          <Text style={styles.endpointText}>{minLabel}</Text>
          <Text style={styles.endpointText}>{maxLabel}</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: 6,
  },
  questionLabel: {
    fontFamily: FontFamily.semiBold,
    fontSize: 15,
    lineHeight: 22,
    color: BrandPalette.primaryText,
    includeFontPadding: false,
  },
  container: {
    paddingTop: 2,
    paddingBottom: 4,
    gap: 4,
  },
  containerError: {
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 6,
    backgroundColor: Colors.errorSurface,
  },
  selectedValueText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 18,
    lineHeight: 25,
    color: BrandPalette.emerald,
    includeFontPadding: false,
  },
  placeholderText: {
    fontFamily: FontFamily.regular,
    fontSize: 14,
    lineHeight: 22,
    color: BrandPalette.secondaryText,
  },
  trackTouchArea: {
    width: '100%',
    height: DimensionsToken.minTouchTarget,
    justifyContent: 'center',
    position: 'relative',
  },
  trackBg: {
    position: 'absolute',
    left: THUMB_RADIUS,
    right: THUMB_RADIUS,
    height: 6,
    borderRadius: 999,
    backgroundColor: '#E6ECE9',
  },
  trackActive: {
    position: 'absolute',
    left: THUMB_RADIUS,
    height: 6,
    borderRadius: 999,
    backgroundColor: BrandPalette.emerald,
  },
  ticksLayer: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'center',
  },
  tickMark: {
    position: 'absolute',
    width: 2,
    height: 10,
    borderRadius: 1,
  },
  tickActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.72)',
  },
  tickInactive: {
    backgroundColor: '#C5D1CC',
  },
  thumbWrap: {
    position: 'absolute',
    left: 0,
    width: SLIDER_THUMB_SIZE,
    height: SLIDER_THUMB_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbHalo: {
    position: 'absolute',
    width: SLIDER_THUMB_SIZE + 14,
    height: SLIDER_THUMB_SIZE + 14,
    borderRadius: (SLIDER_THUMB_SIZE + 14) / 2,
    backgroundColor: 'rgba(0, 135, 95, 0.16)',
  },
  thumb: {
    width: SLIDER_THUMB_SIZE,
    height: SLIDER_THUMB_SIZE,
    borderRadius: THUMB_RADIUS,
    backgroundColor: BrandPalette.white,
    borderWidth: 1,
    borderColor: 'rgba(20, 35, 30, 0.12)',
    ...Platform.select({
      ios: {
        shadowColor: '#10271F',
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.16,
        shadowRadius: 8,
      },
      android: {
        elevation: 4,
      },
      default: {
        shadowColor: '#10271F',
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.16,
        shadowRadius: 8,
      },
    }),
  },
  endpointsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  endpointText: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    lineHeight: 16,
    color: BrandPalette.secondaryText,
    includeFontPadding: false,
  },
});
