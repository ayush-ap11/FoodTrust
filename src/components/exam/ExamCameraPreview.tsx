import { CameraView } from 'expo-camera';
import { CameraOff } from 'lucide-react-native';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { BrandPalette, Colors, FontFamily } from '@/constants/tokens';
import { EXAM_MONITORING_CONFIG } from '@/features/exam/monitoring/examMonitoringConfig';
import { FACE_DETECTION_CONFIG } from '@/features/exam/monitoring/faceDetectionConfig';
import type { CameraMonitoringStatus, RawFaceFrameObservation } from '@/types/exam';
import { getFoodTrustFaceMonitorView } from '../../../modules/foodtrust-face-monitor/src';

const NativeFaceMonitorView = getFoodTrustFaceMonitorView();

export interface ExamCameraPreviewProps {
  visible: boolean;
  cameraStatus: CameraMonitoringStatus;
  activeLabel: string;
  unavailableLabel: string;
  accessibilityLabel: string;
  analysisIntervalMs?: number;
  onCameraReady: () => void;
  onMountError: (message: string) => void;
  onFaceObservation?: (obs: RawFaceFrameObservation) => void;
}

/**
 * Compact Apple-inspired front camera preview (80x96dp) for monitored exams.
 * Uses native CameraX + ML Kit view when running in a Development Build,
 * and falls back gracefully to Expo CameraView in Expo Go.
 */
export function ExamCameraPreview({
  visible,
  cameraStatus,
  activeLabel,
  unavailableLabel,
  accessibilityLabel,
  analysisIntervalMs = FACE_DETECTION_CONFIG.analysisIntervalMs,
  onCameraReady,
  onMountError,
  onFaceObservation,
}: ExamCameraPreviewProps) {
  if (!visible) return null;

  const isActive = cameraStatus === 'active';

  return (
    <View
      accessible
      accessibilityLabel={accessibilityLabel}
      style={styles.wrapper}
    >
      <View style={styles.frame}>
        {cameraStatus === 'unavailable' || cameraStatus === 'permission_denied' ? (
          <View style={styles.fallbackBox}>
            <CameraOff size={18} color={Colors.warningText} strokeWidth={2} />
            <AppText
              variant="caption"
              color={Colors.textSecondary}
              style={styles.fallbackText}
              numberOfLines={2}
            >
              {unavailableLabel}
            </AppText>
          </View>
        ) : NativeFaceMonitorView ? (
          <NativeFaceMonitorView
            style={styles.camera}
            active={visible}
            analysisIntervalMs={analysisIntervalMs}
            onCameraReady={onCameraReady}
            onMountError={(e) => onMountError(e.nativeEvent?.message ?? 'camera_mount_error')}
            onFaceObservation={(e) => {
              if (e.nativeEvent && onFaceObservation) {
                onFaceObservation(e.nativeEvent);
              }
            }}
          />
        ) : (
          <CameraView
            style={styles.camera}
            facing="front"
            onCameraReady={onCameraReady}
            onMountError={(e) => onMountError(e?.message ?? 'camera_mount_error')}
          />
        )}
      </View>

      {isActive ? (
        <View style={styles.statusBadge}>
          <View style={styles.emeraldDot} />
          <AppText
            variant="caption"
            color={BrandPalette.primaryText}
            style={styles.statusText}
            numberOfLines={1}
          >
            {activeLabel}
          </AppText>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    alignItems: 'center',
    gap: 4,
  },
  frame: {
    width: EXAM_MONITORING_CONFIG.cameraPreviewWidthDp,
    height: EXAM_MONITORING_CONFIG.cameraPreviewHeightDp,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: 'rgba(244, 247, 246, 0.92)',
    borderWidth: 1.5,
    borderColor: Colors.white,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 4,
  },
  camera: {
    flex: 1,
  },
  fallbackBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 6,
    gap: 4,
  },
  fallbackText: {
    fontSize: 9.5,
    lineHeight: 12,
    textAlign: 'center',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
    borderWidth: 1,
    borderColor: 'rgba(0, 135, 95, 0.22)',
  },
  emeraldDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: BrandPalette.emerald,
  },
  statusText: {
    fontFamily: FontFamily.medium,
    fontSize: 9.5,
    lineHeight: 12,
  },
});
