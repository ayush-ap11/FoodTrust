import { useCameraPermissions } from 'expo-camera';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Camera, ShieldAlert } from 'lucide-react-native';
import React, { useCallback } from 'react';
import { BackHandler, StyleSheet, View } from 'react-native';
import { PremisesIllustration } from '@/components/illustrations/PremisesIllustration';
import { AppText } from '@/components/ui/AppText';
import { BottomActionBar } from '@/components/ui/BottomActionBar';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { Colors, Radii, Spacing } from '@/constants/tokens';
import { useFoodTrust } from '@/hooks/useFoodTrust';
import { formatMessage } from '@/i18n';
import { getReturnTabRoute, normalizeReturnOrigin } from '@/utils/navigation';

export default function PremisesIntroductionScreen() {
  const params = useLocalSearchParams<{ returnTo?: string }>();
  const returnOrigin = normalizeReturnOrigin(params.returnTo, 'profile');
  const returnRoute = getReturnTabRoute(returnOrigin);
  const {
    t,
    premisesRequirements,
    premisesProgress,
    updatePremisesAssessment,
  } = useFoodTrust();
  const [cameraPermission] = useCameraPermissions();

  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        router.replace(returnRoute);
        return true;
      });
      return () => sub.remove();
    }, [returnRoute])
  );

  async function handleStart() {
    await updatePremisesAssessment((prev) => prev, 'premises-introduction');
    if (cameraPermission?.granted) {
      router.push({
        pathname: '/(premises)/photo-checklist',
        params: { returnTo: returnOrigin },
      });
    } else {
      router.push({
        pathname: '/(premises)/permissions',
        params: { returnTo: returnOrigin },
      });
    }
  }

  const hasStarted = premisesProgress.completed > 0;

  return (
    <ScreenContainer
      header={
        <ScreenHeader
          title={t.premises.intro.title}
          subtitle={t.premises.intro.subtitle}
          backLabel={t.common.back}
          onBack={() => router.replace(returnRoute)}
        />
      }
      footer={
        <BottomActionBar
          secondaryAction={
            hasStarted
              ? {
                  label: t.premises.intro.reviewCta,
                  onPress: () =>
                    router.push({
                      pathname: '/(premises)/photo-review',
                      params: { returnTo: returnOrigin },
                    }),
                }
              : undefined
          }
          primaryAction={{
            label: hasStarted ? t.premises.intro.resumeCta : t.premises.intro.startCta,
            onPress: () => void handleStart(),
          }}
        />
      }
    >
      <View style={styles.heroCard}>
        <PremisesIllustration kind="hero_kitchen" />
      </View>

      <View style={styles.countPill}>
        <Camera size={18} color={Colors.emerald} strokeWidth={2.2} />
        <AppText variant="bodyMedium" color={Colors.textPrimary}>
          {formatMessage(t.premises.intro.countSummary, {
            count: premisesRequirements.length,
          })}
        </AppText>
      </View>

      <View style={styles.privacyBox}>
        <ShieldAlert size={18} color={Colors.textSecondary} strokeWidth={2} />
        <AppText variant="caption" color={Colors.textSecondary} style={styles.privacyText}>
          {t.premises.intro.privacyNote}
        </AppText>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  heroCard: {
    borderRadius: Radii.card,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
    padding: Spacing.md,
    alignItems: 'center',
  },
  countPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    borderRadius: Radii.card,
    backgroundColor: Colors.softMint,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
  },
  privacyBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.xs,
    borderRadius: Radii.md,
    backgroundColor: Colors.surfaceSubtle,
    padding: Spacing.sm + 2,
  },
  privacyText: {
    flex: 1,
  },
});
