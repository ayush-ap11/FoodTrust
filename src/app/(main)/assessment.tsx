import { router } from 'expo-router';
import { Camera, ChevronRight, ClipboardCheck, Lightbulb } from 'lucide-react-native';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { Colors, Radii, Spacing } from '@/constants/tokens';
import { useFoodTrust } from '@/hooks/useFoodTrust';
import { formatMessage } from '@/i18n';

export default function AssessmentHubTabScreen() {
  const {
    t,
    premisesProgress,
    assessmentProgress,
    recommendations,
  } = useFoodTrust();

  return (
    <ScreenContainer
      header={
        <ScreenHeader
          title={t.assessment.dashboard.assessmentTab.title}
          subtitle={t.assessment.dashboard.assessmentTab.subtitle}
        />
      }
    >
      <View style={styles.group}>
        <Pressable
          accessibilityRole="button"
          onPress={() =>
            router.push(
              premisesProgress.completed > 0
                ? '/(premises)/photo-checklist'
                : '/(premises)/premises-introduction'
            )
          }
          style={styles.row}
        >
          <View style={styles.iconBox}>
            <Camera size={20} color={Colors.emerald} strokeWidth={2.2} />
          </View>
          <View style={styles.textCol}>
            <AppText variant="bodyMedium" color={Colors.textPrimary}>
              {t.assessment.dashboard.assessmentTab.photosCardTitle}
            </AppText>
            <AppText variant="caption" color={Colors.textSecondary}>
              {formatMessage(t.assessment.dashboard.moduleStatuses.photosCount, {
                captured: premisesProgress.capturedCount,
                total: premisesProgress.total,
              })}
            </AppText>
          </View>
          <ChevronRight size={18} color={Colors.textSecondary} />
        </Pressable>

        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/(assessment)/questionnaire')}
          style={[styles.row, styles.rowBorder]}
        >
          <View style={styles.iconBox}>
            <ClipboardCheck size={20} color={Colors.emerald} strokeWidth={2.2} />
          </View>
          <View style={styles.textCol}>
            <AppText variant="bodyMedium" color={Colors.textPrimary}>
              {t.assessment.dashboard.assessmentTab.hygieneCardTitle}
            </AppText>
            <AppText variant="caption" color={Colors.textSecondary}>
              {formatMessage(t.assessment.dashboard.moduleStatuses.questionsCount, {
                answered: assessmentProgress.answeredCount,
                total: assessmentProgress.totalApplicable,
              })}
            </AppText>
          </View>
          <ChevronRight size={18} color={Colors.textSecondary} />
        </Pressable>

        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/(assessment)/recommendations')}
          style={[styles.row, styles.rowBorder]}
        >
          <View style={styles.iconBox}>
            <Lightbulb size={20} color={Colors.emerald} strokeWidth={2.2} />
          </View>
          <View style={styles.textCol}>
            <AppText variant="bodyMedium" color={Colors.textPrimary}>
              {t.assessment.dashboard.assessmentTab.recommendationsCardTitle}
            </AppText>
            <AppText variant="caption" color={Colors.textSecondary}>
              {recommendations.length}
            </AppText>
          </View>
          <ChevronRight size={18} color={Colors.textSecondary} />
        </Pressable>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  group: {
    borderRadius: Radii.card,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
  },
  rowBorder: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: Colors.softMint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textCol: {
    flex: 1,
    gap: 2,
  },
});
