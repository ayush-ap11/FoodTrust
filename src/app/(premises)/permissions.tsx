import { useCameraPermissions } from 'expo-camera';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { getReturnTabRoute, normalizeReturnOrigin } from '@/utils/navigation';
import { CheckCircle2, Settings } from 'lucide-react-native';
import React, { useCallback, useEffect, useState } from 'react';
import { BackHandler, Linking, StyleSheet, View } from 'react-native';
import { PremisesIllustration } from '@/components/illustrations/PremisesIllustration';
import { AppButton } from '@/components/ui/AppButton';
import { AppText } from '@/components/ui/AppText';
import { BottomActionBar } from '@/components/ui/BottomActionBar';
import { ErrorMessage } from '@/components/ui/ErrorMessage';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { Colors, Radii, Spacing } from '@/constants/tokens';
import { useFoodTrust } from '@/hooks/useFoodTrust';
import {
  type LocationPermissionSnapshot,
  locationService,
} from '@/services/location/LocationService';

export default function PremisesPermissionsScreen() {
  const params = useLocalSearchParams<{ returnTo?: string }>();
  const { t, updatePremisesAssessment } = useFoodTrust();
  const [cameraPerm, requestCameraPerm] = useCameraPermissions();
  const [locSnap, setLocSnap] = useState<LocationPermissionSnapshot>({
    granted: false,
    canAskAgain: true,
    servicesEnabled: true,
  });

  useEffect(() => {
    let active = true;
    locationService
      .getPermissionState()
      .then((snap) => {
        if (active) setLocSnap(snap);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      locationService
        .getPermissionState()
        .then((snap) => {
          if (active) setLocSnap(snap);
        })
        .catch(() => {});
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        router.back();
        return true;
      });
      return () => {
        active = false;
        sub.remove();
      };
    }, [])
  );

  const cameraGranted = Boolean(cameraPerm?.granted);
  const cameraPermanentlyDenied =
    cameraPerm !== null && !cameraPerm.granted && !cameraPerm.canAskAgain;

  const locationGranted = locSnap.granted;
  const locationPermanentlyDenied = !locSnap.granted && !locSnap.canAskAgain;

  async function handleAllowCamera() {
    await requestCameraPerm();
  }

  async function handleAllowLocation() {
    const res = await locationService.requestPermission();
    setLocSnap(res);
  }

  async function handleContinue() {
    await updatePremisesAssessment((prev) => prev, 'photo-checklist');
    router.replace({
      pathname: '/(premises)/photo-checklist',
      params: { returnTo: params.returnTo ?? 'profile' },
    });
  }

  const returnRoute = getReturnTabRoute(normalizeReturnOrigin(params.returnTo, 'profile'));

  return (
    <ScreenContainer
      header={
        <ScreenHeader
          title={t.premises.permissions.title}
          subtitle={t.premises.permissions.subtitle}
          backLabel={t.common.back}
          onBack={() => router.back()}
        />
      }
      footer={
        <BottomActionBar
          secondaryAction={{
            label: t.premises.checklist.saveExit,
            onPress: () => router.replace(returnRoute),
          }}
          primaryAction={{
            label:
              cameraGranted && !locationGranted
                ? t.premises.permissions.continueWithoutLocation
                : t.premises.permissions.continueCta,
            disabled: !cameraGranted,
            onPress: () => void handleContinue(),
          }}
        />
      }
    >
      {/* Camera Permission Card */}
      <View style={styles.card}>
        <View style={styles.cardTop}>
          <PremisesIllustration kind="camera" size={48} />
          <View style={styles.cardText}>
            <View style={styles.titleRow}>
              <AppText variant="subtitle" color={Colors.textPrimary}>
                {t.premises.permissions.cameraTitle}
              </AppText>
              {cameraGranted ? (
                <View style={styles.grantedPill}>
                  <CheckCircle2 size={13} color={Colors.emerald} strokeWidth={2.5} />
                  <AppText variant="caption" color={Colors.emerald}>
                    {t.premises.permissions.granted}
                  </AppText>
                </View>
              ) : null}
            </View>
            <AppText variant="caption" color={Colors.textSecondary}>
              {t.premises.permissions.cameraDesc}
            </AppText>
          </View>
        </View>

        {!cameraGranted ? (
          cameraPermanentlyDenied ? (
            <AppButton
              label={t.premises.permissions.openSettings}
              variant="outline"
              leftIcon={<Settings size={16} color={Colors.emerald} strokeWidth={2} />}
              onPress={() => void Linking.openSettings()}
            />
          ) : (
            <AppButton
              label={t.premises.permissions.allowCamera}
              onPress={() => void handleAllowCamera()}
            />
          )
        ) : null}
      </View>

      {/* Location Permission Card */}
      <View style={styles.card}>
        <View style={styles.cardTop}>
          <PremisesIllustration kind="location_pin" size={48} />
          <View style={styles.cardText}>
            <View style={styles.titleRow}>
              <AppText variant="subtitle" color={Colors.textPrimary}>
                {t.premises.permissions.locationTitle}
              </AppText>
              {locationGranted ? (
                <View style={styles.grantedPill}>
                  <CheckCircle2 size={13} color={Colors.emerald} strokeWidth={2.5} />
                  <AppText variant="caption" color={Colors.emerald}>
                    {t.premises.permissions.granted}
                  </AppText>
                </View>
              ) : null}
            </View>
            <AppText variant="caption" color={Colors.textSecondary}>
              {t.premises.permissions.locationDesc}
            </AppText>
          </View>
        </View>

        {!locSnap.servicesEnabled ? (
          <ErrorMessage message={t.premises.permissions.gpsOff} />
        ) : null}

        {!locationGranted ? (
          locationPermanentlyDenied ? (
            <AppButton
              label={t.premises.permissions.openSettings}
              variant="outline"
              leftIcon={<Settings size={16} color={Colors.emerald} strokeWidth={2} />}
              onPress={() => void Linking.openSettings()}
            />
          ) : (
            <AppButton
              label={t.premises.permissions.allowLocation}
              variant="secondary"
              onPress={() => void handleAllowLocation()}
            />
          )
        ) : null}
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radii.card,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
    padding: Spacing.md,
    gap: Spacing.md,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
  },
  cardText: {
    flex: 1,
    gap: 4,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.xs,
    flexWrap: 'wrap',
  },
  grantedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.xs + 2,
    paddingVertical: 2,
    borderRadius: Radii.pill,
    backgroundColor: Colors.softMint,
  },
});
