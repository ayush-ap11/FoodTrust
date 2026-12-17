import { X } from 'lucide-react-native';
import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { GlassPanel } from '@/components/glass/GlassPanel';
import { AppText } from '@/components/ui/AppText';
import { BrandPalette, Colors, FontFamily, Spacing } from '@/constants/tokens';
import type {
  ExamFaceDetectionSnapshot,
  ExamIntegrityEvent,
  ExamMonitoringSnapshot,
  RawFaceFrameObservation,
} from '@/types/exam';

export interface ExamDevMonitoringViewerProps {
  visible: boolean;
  snapshot: ExamMonitoringSnapshot;
  faceSnapshot?: ExamFaceDetectionSnapshot;
  events: ExamIntegrityEvent[];
  onClose: () => void;
  onSimulateCameraFail?: () => void;
  onSimulateMicInterrupt?: () => void;
  onSimulatePermRevoke?: () => void;
  onRecoverAll?: () => void;
  onSimulateFaceObservation?: (obs: RawFaceFrameObservation) => void;
}

export function ExamDevMonitoringViewer({
  visible,
  snapshot,
  faceSnapshot,
  events,
  onClose,
  onSimulateCameraFail,
  onSimulateMicInterrupt,
  onSimulatePermRevoke,
  onRecoverAll,
  onSimulateFaceObservation,
}: ExamDevMonitoringViewerProps) {
  if (!__DEV__) return null;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <GlassPanel borderRadius={24} padding={18} shadowStrength="medium" style={styles.sheet}>
          <View style={styles.header}>
            <AppText variant="subtitle" color={BrandPalette.primaryText} style={styles.title}>
              DEV Monitoring & Integrity Events
            </AppText>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close dev viewer"
              onPress={onClose}
              style={styles.closeBtn}
            >
              <X size={18} color={BrandPalette.primaryText} />
            </Pressable>
          </View>

          <View style={styles.statusGrid}>
            <AppText variant="caption" color={BrandPalette.primaryText}>
              State: <AppText variant="caption" color={BrandPalette.emerald}>{snapshot.state}</AppText>
            </AppText>
            <AppText variant="caption" color={BrandPalette.primaryText}>
              Mode: {snapshot.monitoringMode}
            </AppText>
            <AppText variant="caption" color={BrandPalette.primaryText}>
              Camera: {snapshot.cameraStatus}
            </AppText>
            <AppText variant="caption" color={BrandPalette.primaryText}>
              Mic: {snapshot.microphoneStatus}
              {snapshot.audioMeteringDb !== null ? ` (${snapshot.audioMeteringDb.toFixed(1)} dB)` : ''}
            </AppText>
            <AppText variant="caption" color={BrandPalette.primaryText}>
              Screen: {snapshot.screenProtectionStatus}
            </AppText>
            <AppText variant="caption" color={BrandPalette.primaryText}>
              Interruptions: {snapshot.interruptionCount}
            </AppText>
          </View>

          {faceSnapshot ? (
            <View style={styles.statusGrid}>
              <AppText variant="caption" color={BrandPalette.primaryText}>
                Detector: {faceSnapshot.availability}
              </AppText>
              <AppText variant="caption" color={BrandPalette.primaryText}>
                Faces: {faceSnapshot.faceCount} ({faceSnapshot.state})
              </AppText>
              <AppText variant="caption" color={BrandPalette.primaryText}>
                BG: {faceSnapshot.backgroundStatus}
              </AppText>
              <AppText variant="caption" color={BrandPalette.primaryText}>
                Light: {faceSnapshot.lightingStatus}
              </AppText>
              <AppText variant="caption" color={BrandPalette.primaryText}>
                Proc: {faceSnapshot.processingDurationMs.toFixed(1)}ms ({faceSnapshot.analyzedFps} fps)
              </AppText>
              <AppText variant="caption" color={BrandPalette.primaryText}>
                Events: {events.length}
              </AppText>
            </View>
          ) : null}

          {onSimulateFaceObservation ? (
            <View style={styles.simRow}>
              <Pressable
                onPress={() =>
                  onSimulateFaceObservation({
                    timestampMs: Date.now(),
                    faceCount: 1,
                    primaryFace: { centerX: 0.5, centerY: 0.48, widthRatio: 0.34, heightRatio: 0.42 },
                    backgroundSampleCount: 48,
                    backgroundMeanLuma: 185,
                    backgroundChromaSaturation: 10,
                    backgroundLumaVariance: 320,
                    frameMeanLuma: 155,
                    frameOverexposedRatio: 0.02,
                    frameLumaStdDev: 28,
                    processingDurationMs: 14,
                    source: 'SIMULATED_DEV',
                  })
                }
                style={styles.simBtnOk}
              >
                <AppText variant="caption" color={BrandPalette.emerald}>Sim 1 Face</AppText>
              </Pressable>
              <Pressable
                onPress={() =>
                  onSimulateFaceObservation({
                    timestampMs: Date.now() + 3500,
                    faceCount: 0,
                    primaryFace: null,
                    backgroundSampleCount: 48,
                    backgroundMeanLuma: 180,
                    backgroundChromaSaturation: 12,
                    backgroundLumaVariance: 300,
                    frameMeanLuma: 150,
                    frameOverexposedRatio: 0.01,
                    frameLumaStdDev: 25,
                    processingDurationMs: 12,
                    source: 'SIMULATED_DEV',
                  })
                }
                style={styles.simBtn}
              >
                <AppText variant="caption" color={Colors.warningText}>Sim No Face</AppText>
              </Pressable>
              <Pressable
                onPress={() =>
                  onSimulateFaceObservation({
                    timestampMs: Date.now() + 5500,
                    faceCount: 2,
                    primaryFace: { centerX: 0.42, centerY: 0.5, widthRatio: 0.3, heightRatio: 0.38 },
                    backgroundSampleCount: 40,
                    backgroundMeanLuma: 175,
                    backgroundChromaSaturation: 14,
                    backgroundLumaVariance: 450,
                    frameMeanLuma: 148,
                    frameOverexposedRatio: 0.02,
                    frameLumaStdDev: 30,
                    processingDurationMs: 18,
                    source: 'SIMULATED_DEV',
                  })
                }
                style={styles.simBtn}
              >
                <AppText variant="caption" color={Colors.warningText}>Sim 2 Faces</AppText>
              </Pressable>
            </View>
          ) : null}

          {onSimulateCameraFail || onSimulateMicInterrupt || onSimulatePermRevoke || onRecoverAll ? (
            <View style={styles.simRow}>
              {onSimulateCameraFail ? (
                <Pressable onPress={onSimulateCameraFail} style={styles.simBtn}>
                  <AppText variant="caption" color={Colors.warningText}>Sim Cam Fail</AppText>
                </Pressable>
              ) : null}
              {onSimulateMicInterrupt ? (
                <Pressable onPress={onSimulateMicInterrupt} style={styles.simBtn}>
                  <AppText variant="caption" color={Colors.warningText}>Sim Mic Drop</AppText>
                </Pressable>
              ) : null}
              {onSimulatePermRevoke ? (
                <Pressable onPress={onSimulatePermRevoke} style={styles.simBtn}>
                  <AppText variant="caption" color={Colors.warningText}>Sim Perm Revoke</AppText>
                </Pressable>
              ) : null}
              {onRecoverAll ? (
                <Pressable onPress={onRecoverAll} style={styles.simBtnOk}>
                  <AppText variant="caption" color={BrandPalette.emerald}>Recover All</AppText>
                </Pressable>
              ) : null}
            </View>
          ) : null}

          <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
            {events.length === 0 ? (
              <AppText variant="caption" color={Colors.textSecondary}>
                No integrity events recorded yet.
              </AppText>
            ) : (
              [...events].reverse().map((evt) => (
                <View key={evt.id} style={styles.eventRow}>
                  <View style={styles.eventTop}>
                    <AppText variant="caption" color={BrandPalette.primaryText} style={styles.eventType}>
                      {evt.eventType}
                    </AppText>
                    <AppText variant="caption" color={Colors.textSecondary} style={styles.eventSource}>
                      {evt.eventSource}
                    </AppText>
                  </View>
                  <AppText variant="caption" color={Colors.textSecondary}>
                    {new Date(evt.eventTimestamp).toLocaleTimeString()}
                    {evt.durationMs !== null ? ` • ${evt.durationMs}ms` : ''}
                  </AppText>
                </View>
              ))
            )}
          </ScrollView>
        </GlassPanel>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 20, 0.45)',
    justifyContent: 'flex-end',
    padding: Spacing.md,
  },
  sheet: {
    maxHeight: '78%',
    gap: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    fontFamily: FontFamily.semiBold,
    fontSize: 15,
  },
  closeBtn: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    padding: 10,
    borderRadius: 12,
    backgroundColor: 'rgba(20, 35, 30, 0.04)',
  },
  simRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  simBtn: {
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(217, 119, 6, 0.35)',
    backgroundColor: 'rgba(255, 251, 235, 0.9)',
  },
  simBtnOk: {
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(0, 135, 95, 0.35)',
    backgroundColor: 'rgba(0, 135, 95, 0.08)',
  },
  scroll: {
    maxHeight: 280,
  },
  eventRow: {
    paddingVertical: 7,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(20, 35, 30, 0.08)',
  },
  eventTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  eventType: {
    fontFamily: FontFamily.medium,
  },
  eventSource: {
    fontSize: 10.5,
  },
});
