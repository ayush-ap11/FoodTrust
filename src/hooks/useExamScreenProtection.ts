import * as ScreenCapture from 'expo-screen-capture';
import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import { EXAM_MONITORING_CONFIG } from '@/features/exam/monitoring/examMonitoringConfig';
import type { ScreenProtectionStatus } from '@/types/exam';

export interface UseExamScreenProtectionOptions {
  enabled: boolean;
  onStatusChange?: (status: ScreenProtectionStatus) => void;
  onScreenCaptureDetected?: () => void;
}

/**
 * Enforces FLAG_SECURE (Android) and screen-capture / app-switcher protection (iOS)
 * continuously across protected examination screens without requesting media permissions.
 */
export function useExamScreenProtection({
  enabled,
  onStatusChange,
  onScreenCaptureDetected,
}: UseExamScreenProtectionOptions): void {
  const onStatusRef = useRef(onStatusChange);
  const onDetectRef = useRef(onScreenCaptureDetected);

  useEffect(() => {
    onStatusRef.current = onStatusChange;
    onDetectRef.current = onScreenCaptureDetected;
  }, [onScreenCaptureDetected, onStatusChange]);

  const activeRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    let screenshotSub: { remove: () => void } | null = null;

    const enableProtection = async () => {
      try {
        const available = await ScreenCapture.isAvailableAsync().catch(() => true);
        if (cancelled) return;
        if (!available) {
          onStatusRef.current?.('unsupported');
          return;
        }
        await ScreenCapture.preventScreenCaptureAsync(
          EXAM_MONITORING_CONFIG.screenProtectionKey
        );
        if (Platform.OS === 'ios') {
          await ScreenCapture.enableAppSwitcherProtectionAsync(0.85).catch(() => {});
        }
        if (cancelled) {
          await ScreenCapture.allowScreenCaptureAsync(
            EXAM_MONITORING_CONFIG.screenProtectionKey
          ).catch(() => {});
          return;
        }
        activeRef.current = true;
        onStatusRef.current?.('active');

        // Only attach screenshot listener when no broad storage/media permission is needed
        const supportsPermissionlessListener =
          Platform.OS === 'ios' ||
          (Platform.OS === 'android' && Number(Platform.Version) >= 34);
        if (supportsPermissionlessListener) {
          screenshotSub = ScreenCapture.addScreenshotListener(() => {
            onDetectRef.current?.();
          });
        }
      } catch {
        if (!cancelled) {
          onStatusRef.current?.('unsupported');
        }
      }
    };

    const releaseProtection = async () => {
      if (screenshotSub) {
        screenshotSub.remove();
        screenshotSub = null;
      }
      if (!activeRef.current) return;
      activeRef.current = false;
      try {
        await ScreenCapture.allowScreenCaptureAsync(
          EXAM_MONITORING_CONFIG.screenProtectionKey
        );
        if (Platform.OS === 'ios') {
          await ScreenCapture.disableAppSwitcherProtectionAsync().catch(() => {});
        }
      } catch {
        // best-effort release
      } finally {
        onStatusRef.current?.('released');
      }
    };

    if (enabled) {
      void enableProtection();
    } else {
      void releaseProtection();
    }

    return () => {
      cancelled = true;
      void releaseProtection();
    };
  }, [enabled]);
}
