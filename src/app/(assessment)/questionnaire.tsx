import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Camera } from 'lucide-react-native';
import React, { useCallback, useState } from 'react';
import { BackHandler, Platform, Pressable, StyleSheet, View } from 'react-native';
import { AnimatedSegmentedControl } from '@/components/ui/AnimatedSegmentedControl';
import { AppInput } from '@/components/ui/AppInput';
import { AppText } from '@/components/ui/AppText';
import { BottomActionBar } from '@/components/ui/BottomActionBar';
import { ErrorMessage } from '@/components/ui/ErrorMessage';
import { MultiSelectChip } from '@/components/ui/MultiSelectChip';
import { ProgressIndicator } from '@/components/ui/ProgressIndicator';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { Colors, Radii, Spacing } from '@/constants/tokens';
import { AssessmentIllustration } from '@/features/assessment/components/AssessmentIllustration';
import { MaterialSelectionGrid } from '@/features/assessment/components/MaterialSelectionGrid';
import { findLinkedPhotosForQuestion } from '@/features/assessment/services/evidenceLinkingService';
import { Choices } from '@/features/foodtrustUI/ui';
import { useFoodTrust } from '@/hooks/useFoodTrust';
import { formatMessage } from '@/i18n';
import { getReturnTabRoute, normalizeReturnOrigin } from '@/utils/navigation';

function lightTick() {
  if (Platform.OS === 'web') return;
  void Haptics.selectionAsync().catch(() => {});
}

export default function HygieneQuestionnaireScreen() {
  const params = useLocalSearchParams<{ questionId?: string; returnTo?: string }>();
  const returnOrigin = normalizeReturnOrigin(params.returnTo, 'home');
  const returnRoute = getReturnTabRoute(returnOrigin);
  const {
    t,
    assessmentSession,
    applicableQuestions,
    premisesPhotos,
    ensureAssessmentSession,
    saveQuestionAnswer,
    setAssessmentIndex,
    completeHygieneAssessment,
  } = useFoodTrust();

  const session = assessmentSession ?? ensureAssessmentSession();
  const requestedIdx = params.questionId
    ? applicableQuestions.findIndex((q) => q.id === params.questionId)
    : -1;

  const [index, setIndex] = useState<number>(
    requestedIdx >= 0
      ? requestedIdx
      : Math.min(session.currentIndex, Math.max(0, applicableQuestions.length - 1))
  );
  const [error, setError] = useState<string | null>(null);

  const safeIndex = Math.max(0, Math.min(index, Math.max(0, applicableQuestions.length - 1)));
  const currentQuestion = applicableQuestions[safeIndex];

  const handleBack = useCallback(() => {
    setError(null);
    if (safeIndex > 0) {
      const prevIdx = safeIndex - 1;
      setIndex(prevIdx);
      void setAssessmentIndex(prevIdx);
    } else {
      router.replace(returnRoute);
    }
  }, [returnRoute, safeIndex, setAssessmentIndex]);

  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        handleBack();
        return true;
      });
      return () => sub.remove();
    }, [handleBack])
  );

  if (!currentQuestion) {
    return (
      <ScreenContainer
        header={
          <ScreenHeader
            title={t.assessment.ui.title}
            backLabel={t.common.back}
            onBack={() => router.replace(returnRoute)}
          />
        }
        footer={
          <BottomActionBar
            primaryAction={{
              label: t.assessment.ui.continueDashboard,
              onPress: () => router.replace(returnRoute),
            }}
          />
        }
      >
        <AppText variant="body" color={Colors.textSecondary}>
          {t.assessment.ui.noRecommendations}
        </AppText>
      </ScreenContainer>
    );
  }

  const currentAnswer = session.answers[currentQuestion.id];
  const selectedIds = currentAnswer?.selectedOptionIds ?? [];
  const otherText = currentAnswer?.otherText ?? '';
  const optionsMap = t.assessment.options as Record<string, string>;
  const questionsMap = t.assessment.questions as Record<string, string>;
  const questionTitle = questionsMap[currentQuestion.id] ?? currentQuestion.id;
  const categoryTitle = t.assessment.categories[currentQuestion.categoryId];

  const linkedPhotos = findLinkedPhotosForQuestion(
    currentQuestion.relatedPhotoCategories,
    premisesPhotos
  );
  const primaryRelatedCategory = currentQuestion.relatedPhotoCategories[0];

  async function selectSingle(optionId: string) {
    lightTick();
    setError(null);
    await saveQuestionAnswer(currentQuestion.id, [optionId], otherText);
  }

  async function toggleMulti(optionId: string) {
    lightTick();
    setError(null);
    const exists = selectedIds.includes(optionId);
    const next = exists
      ? selectedIds.filter((id) => id !== optionId)
      : [...selectedIds, optionId];
    await saveQuestionAnswer(currentQuestion.id, next, otherText);
  }

  async function handleContinue() {
    if (currentQuestion.required && selectedIds.length === 0) {
      setError(t.assessment.ui.answerRequired);
      return;
    }
    setError(null);

    if (safeIndex < applicableQuestions.length - 1) {
      const nextIdx = safeIndex + 1;
      setIndex(nextIdx);
      await setAssessmentIndex(nextIdx);
    } else {
      await completeHygieneAssessment();
      router.replace({
        pathname: '/(assessment)/completion',
        params: { returnTo: returnOrigin },
      });
    }
  }

  return (
    <ScreenContainer
      header={
        <ScreenHeader
          title={categoryTitle}
          backLabel={t.common.back}
          onBack={handleBack}
        />
      }
      footer={
        <BottomActionBar
          secondaryAction={{
            label: t.assessment.ui.saveExit,
            onPress: () => router.replace(returnRoute),
          }}
          primaryAction={{
            label: t.common.continue,
            onPress: () => void handleContinue(),
          }}
        />
      }
    >
      <ProgressIndicator
        currentStep={safeIndex + 1}
        totalSteps={applicableQuestions.length}
        label={formatMessage(t.assessment.ui.questionOf, {
          current: safeIndex + 1,
          total: applicableQuestions.length,
        })}
      />

      <View style={styles.questionHeader}>
        <AssessmentIllustration categoryId={currentQuestion.categoryId} size={52} />
        <AppText variant="title" color={Colors.textPrimary} style={styles.questionText}>
          {questionTitle}
        </AppText>
      </View>

      {currentQuestion.type === 'material_grid' ? (
        <MaterialSelectionGrid
          options={currentQuestion.optionIds.map((id) => ({
            id,
            label: optionsMap[id] ?? id,
          }))}
          selectedIds={selectedIds}
          onToggle={(id) => void toggleMulti(id)}
        />
      ) : null}

      {currentQuestion.type === 'segmented' ? (
        <AnimatedSegmentedControl<string>
          options={currentQuestion.optionIds.map((id) => ({
            value: id,
            label: optionsMap[id] ?? id,
          }))}
          value={selectedIds[0] ?? ''}
          onChange={(val) => void selectSingle(val)}
        />
      ) : null}

      {currentQuestion.type === 'single_choice' ||
      currentQuestion.type === 'binary' ||
      currentQuestion.type === 'dropdown' ? (
        <Choices
          label={questionTitle}
          list={currentQuestion.optionIds.map((id) => optionsMap[id] ?? id)}
          selected={currentQuestion.optionIds.indexOf(selectedIds[0] ?? '')}
          onSelect={(idx) => {
            const picked = currentQuestion.optionIds[idx];
            if (picked) void selectSingle(picked);
          }}
        />
      ) : null}

      {currentQuestion.type === 'multi_choice' ||
      currentQuestion.type === 'frequency' ? (
        <View style={styles.chipsWrap}>
          {currentQuestion.optionIds.map((id) => {
            const isSelected = selectedIds.includes(id);
            return (
              <MultiSelectChip
                key={id}
                label={optionsMap[id] ?? id}
                selected={isSelected}
                onPress={() =>
                  currentQuestion.type === 'frequency'
                    ? void selectSingle(id)
                    : void toggleMulti(id)
                }
              />
            );
          })}
        </View>
      ) : null}

      {currentQuestion.allowOtherText && selectedIds.includes('other') ? (
        <AppInput
          placeholder={t.assessment.ui.otherPlaceholder}
          value={otherText}
          maxLength={100}
          onChangeText={(txt) =>
            void saveQuestionAnswer(currentQuestion.id, selectedIds, txt)
          }
        />
      ) : null}

      <ErrorMessage message={error} />

      {/* Evidence Link Section */}
      {primaryRelatedCategory ? (
        <View style={styles.evidenceBox}>
          <View style={styles.evidenceTextWrap}>
            <AppText variant="caption" color={Colors.textSecondary}>
              {t.assessment.ui.evidenceTitle}
            </AppText>
            <AppText variant="bodyMedium" color={Colors.textPrimary}>
              {t.premises.categories[primaryRelatedCategory].title}
            </AppText>
          </View>

          {linkedPhotos[0] ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push('/(premises)/photo-review')}
              style={styles.evidenceAction}
            >
              <Image
                source={{ uri: linkedPhotos[0].thumbnailReference }}
                style={styles.evidenceThumb}
                contentFit="cover"
              />
              <AppText variant="caption" color={Colors.emerald}>
                {t.assessment.ui.viewPhoto}
              </AppText>
            </Pressable>
          ) : (
            <Pressable
              accessibilityRole="button"
              onPress={() =>
                router.push({
                  pathname: '/(premises)/camera',
                  params: { category: primaryRelatedCategory },
                })
              }
              style={styles.addPhotoPill}
            >
              <Camera size={14} color={Colors.emerald} strokeWidth={2.2} />
              <AppText variant="caption" color={Colors.emerald}>
                {t.assessment.ui.addMissingPhoto}
              </AppText>
            </Pressable>
          )}
        </View>
      ) : null}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  questionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  questionText: {
    flex: 1,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
  },
  evidenceBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    borderRadius: Radii.card,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surfaceSubtle,
    padding: Spacing.sm + 2,
  },
  evidenceTextWrap: {
    flex: 1,
    gap: 2,
  },
  evidenceAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  evidenceThumb: {
    width: 36,
    height: 36,
    borderRadius: 8,
  },
  addPhotoPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 7,
    borderRadius: Radii.pill,
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.border,
  },
});
