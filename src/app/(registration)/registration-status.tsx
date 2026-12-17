import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { getReturnTabRoute, normalizeReturnOrigin } from '@/utils/navigation';
import {
  Award,
  Building2,
  Check,
  Clock,
  FileBadge,
  HelpCircle,
  Info,
  ShieldOff,
  Store,
} from 'lucide-react-native';
import React, { useCallback, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, View } from 'react-native';
import { RegistrationIllustration } from '@/components/illustrations/RegistrationIllustration';
import { AppText } from '@/components/ui/AppText';
import { BottomActionBar } from '@/components/ui/BottomActionBar';
import { ErrorMessage } from '@/components/ui/ErrorMessage';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import {
  REGISTRATION_TYPES,
  getNextStepAfterStatus,
  isFssaiRegistrationType,
} from '@/constants/regulatory';
import { Colors, Radii, Spacing } from '@/constants/tokens';
import { useFoodTrust } from '@/hooks/useFoodTrust';
import type { RegistrationType } from '@/types/registration';

function renderRegIcon(type: RegistrationType, selected: boolean) {
  const color = selected ? Colors.white : Colors.emerald;
  const props = { size: 20, color, strokeWidth: 2 };
  switch (type) {
    case 'FSSAI_REGISTRATION':
      return <FileBadge {...props} />;
    case 'FSSAI_STATE':
      return <Building2 {...props} />;
    case 'FSSAI_CENTRAL':
      return <Award {...props} />;
    case 'STREET_VENDOR':
      return <Store {...props} />;
    case 'APPLICATION_PENDING':
      return <Clock {...props} />;
    case 'NOT_REGISTERED':
      return <ShieldOff {...props} />;
    case 'UNKNOWN':
      return <HelpCircle {...props} />;
  }
}

export default function RegistrationStatusScreen() {
  const params = useLocalSearchParams<{ returnTo?: string }>();
  const returnOrigin = normalizeReturnOrigin(params.returnTo, 'profile');
  const returnRoute = getReturnTabRoute(returnOrigin);
  const { t, savedProfile, registration, ensureRegistrationRecord, updateRegistration } =
    useFoodTrust();

  const record = registration ?? ensureRegistrationRecord();
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        router.replace(returnRoute);
        return true;
      });
      return () => sub.remove();
    }, [returnRoute])
  );

  async function handleSelect(type: RegistrationType) {
    setError(null);
    await updateRegistration(
      (prev) => ({
        ...prev,
        registrationType: type,
        fssai: isFssaiRegistrationType(type)
          ? {
              ...prev.fssai,
              licenceCategory: type as 'FSSAI_REGISTRATION' | 'FSSAI_STATE' | 'FSSAI_CENTRAL',
            }
          : prev.fssai,
      }),
      'registration-status'
    );
  }

  async function handleContinue() {
    if (!record.registrationType) {
      setError(t.registration.statusScreen.selectError);
      return;
    }

    const hasFostacYes =
      savedProfile?.owner.fostacCertified === 'yes' ||
      savedProfile?.owner.foodSafetyTraining === 'yes';

    const nextStep = getNextStepAfterStatus(record.registrationType, hasFostacYes);
    await updateRegistration((prev) => ({ ...prev, lastStep: nextStep }), nextStep);
    router.push(`/(registration)/${nextStep}`);
  }

  return (
    <ScreenContainer
      header={
        <ScreenHeader
          title={t.registration.statusScreen.title}
          subtitle={t.registration.statusScreen.subtitle}
          backLabel={t.common.back}
          onBack={() => router.replace(returnRoute)}
        />
      }
      footer={
        <BottomActionBar
          primaryAction={{
            label: t.common.continue,
            onPress: () => void handleContinue(),
          }}
        />
      }
    >
      <View style={styles.heroRow}>
        <RegistrationIllustration variant="registration" />
        <AppText variant="bodyMedium" color={Colors.textPrimary} style={styles.question}>
          {t.registration.statusScreen.question}
        </AppText>
      </View>

      <View accessibilityRole="radiogroup" style={styles.list}>
        {REGISTRATION_TYPES.map((type, idx) => {
          const selected = record.registrationType === type;
          const copy = t.registration.statusScreen.types[type];
          return (
            <Pressable
              key={type}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              onPress={() => void handleSelect(type)}
              style={[
                styles.row,
                idx > 0 && styles.rowBorder,
                selected && styles.rowSelected,
              ]}
            >
              <View style={[styles.iconWrap, selected && styles.iconWrapSelected]}>
                {renderRegIcon(type, selected)}
              </View>
              <View style={styles.rowText}>
                <AppText
                  variant="bodyMedium"
                  color={selected ? Colors.emerald : Colors.textPrimary}
                >
                  {copy.title}
                </AppText>
                <AppText variant="caption" color={Colors.textSecondary}>
                  {copy.desc}
                </AppText>
              </View>
              <View style={[styles.radio, selected && styles.radioSelected]}>
                {selected ? <Check size={14} color={Colors.white} strokeWidth={3} /> : null}
              </View>
            </Pressable>
          );
        })}
      </View>

      <ErrorMessage message={error} />

      <View style={styles.reassuranceBox}>
        <Info size={16} color={Colors.emerald} strokeWidth={2} />
        <AppText variant="caption" color={Colors.textSecondary} style={styles.reassuranceText}>
          {t.registration.reassurance}
        </AppText>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  heroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  question: {
    flex: 1,
  },
  list: {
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
    minHeight: 64,
    backgroundColor: Colors.white,
  },
  rowBorder: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
  },
  rowSelected: {
    backgroundColor: Colors.softMint,
  },
  iconWrap: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: Colors.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrapSelected: {
    backgroundColor: Colors.emerald,
  },
  rowText: {
    flex: 1,
    gap: 1,
  },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: Colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioSelected: {
    backgroundColor: Colors.emerald,
    borderColor: Colors.emerald,
  },
  reassuranceBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.xs,
    backgroundColor: Colors.surfaceSubtle,
    borderRadius: Radii.md,
    padding: Spacing.sm + 2,
  },
  reassuranceText: {
    flex: 1,
  },
});
