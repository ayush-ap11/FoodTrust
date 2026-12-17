import { requireOptionalNativeModule, requireNativeViewManager } from 'expo-modules-core';
import type { ComponentType } from 'react';
import type { ViewProps } from 'react-native';
import type { RawFaceFrameObservation } from '../../../src/types/exam';

export interface NativeFaceMonitorViewProps extends ViewProps {
  active: boolean;
  analysisIntervalMs?: number;
  onFaceObservation?: (event: { nativeEvent: RawFaceFrameObservation }) => void;
  onCameraReady?: () => void;
  onMountError?: (event: { nativeEvent: { message?: string } }) => void;
}

interface FoodTrustFaceMonitorNativeModule {
  isNativeDetectorAvailable?: () => boolean;
}

let cachedNativeAvailable: boolean | null = null;

export function isFoodTrustFaceMonitorAvailable(): boolean {
  if (cachedNativeAvailable !== null) return cachedNativeAvailable;
  try {
    const mod = requireOptionalNativeModule<FoodTrustFaceMonitorNativeModule>(
      'FoodTrustFaceMonitor'
    );
    cachedNativeAvailable = Boolean(mod?.isNativeDetectorAvailable?.());
    return cachedNativeAvailable;
  } catch {
    cachedNativeAvailable = false;
    return false;
  }
}

export function getFoodTrustFaceMonitorView(): ComponentType<NativeFaceMonitorViewProps> | null {
  if (!isFoodTrustFaceMonitorAvailable()) return null;
  try {
    return requireNativeViewManager<NativeFaceMonitorViewProps>('FoodTrustFaceMonitor');
  } catch {
    return null;
  }
}
