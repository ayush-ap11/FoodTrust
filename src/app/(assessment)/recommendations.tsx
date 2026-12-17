import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { AlertCircle, Camera, ChevronRight, Info } from 'lucide-react-native';
import React, { useCallback } from 'react';
import { BackHandler, Pressable, StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { BottomActionBar } from '@/components/ui/BottomActionBar';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { Colors, Radii, Spacing } from '@/constants/tokens';
import type { RecommendationGroup } from '@/features/assessment/types/assessment';
import { useFoodTrust } from '@/hooks/useFoodTrust';
import { getReturnTabRoute, normalizeReturnOrigin } from '@/utils/navigation';

const GROUP_ORDER: RecommendationGroup[] = [
  'needs_attention',
  'recommended_improvement',
  'further_info_required',
];

export default function RecommendationsScreen() {
  const params = useLocalSearchParams<{ returnTo?: string }>();
  const returnOrigin = normalizeReturnOrigin(params.returnTo, 'home');
  const returnRoute = getReturnTabRoute(returnOrigin);
  const { t, recommendations } = useFoodTrust();

  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        router.back();
        return true;
      });
      return () => sub.remove();
    }, [])
  );

  const recTitlesMap = t.assessment.ui.recTitles as Record<string, string>;

  return (
    <ScreenContainer
      header={
        <ScreenHeader
          title={t.assessment.ui.recommendationsTitle}
          subtitle={t.assessment.ui.recommendationsSubtitle}
          backLabel={t.common.back}
          onBack={() => router.back()}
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
      {recommendations.length === 0 ? (
        <View style={styles.emptyBox}>
          <Info size={20} color={Colors.emerald} strokeWidth={2} />
          <AppText variant="body" color={Colors.textSecondary} style={styles.flex1}>
            {t.assessment.ui.noRecommendations}
          </AppText>
        </View>
      ) : (
        GROUP_ORDER.map((group) => {
          const items = recommendations.filter((r) => r.group === group);
          if (items.length === 0) return null;

          return (
            <View key={group} style={styles.groupSection}>
              <AppText variant="label" color={Colors.textPrimary}>
                {t.assessment.ui.groups[group]}
              </AppText>
              <View style={styles.groupCard}>
                {items.map((rec, idx) => {
                  const title = recTitlesMap[rec.id] ?? rec.id;
                  const firstPhotoCat = rec.relatedPhotoCategories[0];
                  return (
                    <Pressable
                      key={rec.id}
                      accessibilityRole="button"
                      onPress={() => {
                        if (rec.id.startsWith('REC_FACILITY_') && firstPhotoCat) {
                          router.push('/(premises)/photo-checklist');
                        } else {
                          router.push({
                            pathname: '/(assessment)/questionnaire',
                            params: { questionId: rec.questionId },
                          });
                        }
                      }}
                      style={[styles.row, idx > 0 && styles.rowBorder]}
                    >
                      <View
                        style={[
                          styles.iconBox,
                          group === 'needs_attention' && styles.iconWarn,
                        ]}
                      >
                        {group === 'needs_attention' ? (
                          <AlertCircle size={18} color={Colors.warningText} strokeWidth={2.2} />
                        ) : (
                          <Info size={18} color={Colors.emerald} strokeWidth={2.2} />
                        )}
                      </View>
                      <View style={styles.rowText}>
                        <AppText variant="bodyMedium" color={Colors.textPrimary}>
                          {title}
                        </AppText>
                        {firstPhotoCat && !rec.linkedPhotoId ? (
                          <View style={styles.photoHint}>
                            <Camera size={12} color={Colors.textSecondary} />
                            <AppText variant="caption" color={Colors.textSecondary}>
                              {t.premises.categories[firstPhotoCat].title}
                            </AppText>
                          </View>
                        ) : null}
                      </View>
                      <ChevronRight size={18} color={Colors.textSecondary} />
                    </Pressable>
                  );
                })}
              </View>
            </View>
          );
        })
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  flex1: {
    flex: 1,
  },
  emptyBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    borderRadius: Radii.card,
    backgroundColor: Colors.surfaceSubtle,
    padding: Spacing.md,
  },
  groupSection: {
    gap: Spacing.xs,
  },
  groupCard: {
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
    paddingVertical: Spacing.sm + 2,
  },
  rowBorder: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
  },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: Colors.softMint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWarn: {
    backgroundColor: Colors.warningSurface,
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
  photoHint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
});
