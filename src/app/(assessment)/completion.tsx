import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import React, { useCallback } from 'react';
import { BackHandler, StyleSheet, View } from 'react-native';
import { PremisesIllustration } from '@/components/illustrations/PremisesIllustration';
import { AppButton } from '@/components/ui/AppButton';
import { AppText } from '@/components/ui/AppText';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { Colors, Radii, Spacing } from '@/constants/tokens';
import { useFoodTrust } from '@/hooks/useFoodTrust';
import { getReturnTabRoute, normalizeReturnOrigin } from '@/utils/navigation';

export default function AssessmentCompletionScreen() {
  const params = useLocalSearchParams<{ returnTo?: string }>();
  const returnOrigin = normalizeReturnOrigin(params.returnTo, 'home');
  const returnRoute = getReturnTabRoute(returnOrigin);
  const {
    t,
    assessmentProgress,
    recommendations,
    premisesProgress,
  } = useFoodTrust();

  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        router.replace(returnRoute);
        return true;
      });
      return () => sub.remove();
    }, [returnRoute])
  );

  return (
    <ScreenContainer
      header={
        <ScreenHeader
          title={t.assessment.ui.completedTitle}
          subtitle={t.assessment.ui.completedSubtitle}
        />
      }
    >
      <View style={styles.heroWrap}>
        <PremisesIllustration kind="complete" size={72} />
      </View>

      <View style={styles.grid}>
        <View style={styles.tile}>
          <AppText variant="caption" color={Colors.textSecondary}>
            {t.assessment.ui.questionsAnswered}
          </AppText>
          <AppText variant="title" color={Colors.emerald}>
            {assessmentProgress.answeredCount} / {assessmentProgress.totalApplicable}
          </AppText>
        </View>
        <View style={styles.tile}>
          <AppText variant="caption" color={Colors.textSecondary}>
            {t.assessment.ui.categoriesCompleted}
          </AppText>
          <AppText variant="title" color={Colors.textPrimary}>
            {assessmentProgress.completedCategories.length}
          </AppText>
        </View>
      </View>

      <View style={styles.grid}>
        <View style={styles.tile}>
          <AppText variant="caption" color={Colors.textSecondary}>
            {t.assessment.ui.areasNeedingAttention}
          </AppText>
          <AppText variant="title" color={Colors.warningText}>
            {recommendations.length}
          </AppText>
        </View>
        <View style={styles.tile}>
          <AppText variant="caption" color={Colors.textSecondary}>
            {t.assessment.ui.evidenceStillRequired}
          </AppText>
          <AppText variant="title" color={Colors.textPrimary}>
            {premisesProgress.remaining}
          </AppText>
        </View>
      </View>

      <View style={styles.actions}>
        <AppButton
          label={t.assessment.ui.continueDashboard}
          onPress={() => router.replace(returnRoute)}
        />
        <AppButton
          label={t.assessment.ui.viewImprovements}
          variant="outline"
          onPress={() =>
            router.push({
              pathname: '/(assessment)/recommendations',
              params: { returnTo: returnOrigin },
            })
          }
        />
        <AppButton
          label={t.assessment.ui.reviewAnswers}
          variant="ghost"
          onPress={() =>
            router.push({
              pathname: '/(assessment)/questionnaire',
              params: { returnTo: returnOrigin },
            })
          }
        />
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  heroWrap: {
    alignItems: 'center',
    paddingVertical: Spacing.sm,
  },
  grid: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  tile: {
    flex: 1,
    borderRadius: Radii.card,
    backgroundColor: Colors.surfaceSubtle,
    padding: Spacing.md,
    gap: 4,
  },
  actions: {
    gap: Spacing.sm,
    paddingTop: Spacing.xs,
  },
});
