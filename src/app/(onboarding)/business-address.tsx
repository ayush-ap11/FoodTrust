import { router, useFocusEffect } from 'expo-router';
import { Info } from 'lucide-react-native';
import React, { useCallback, useMemo, useState } from 'react';
import { BackHandler, Keyboard, StyleSheet, View } from 'react-native';
import { AppInput } from '@/components/ui/AppInput';
import { AppText } from '@/components/ui/AppText';
import { BottomActionBar } from '@/components/ui/BottomActionBar';
import { GlassCard } from '@/components/ui/GlassCard';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { SearchableDropdown } from '@/components/ui/SearchableDropdown';
import { INDIAN_STATES_AND_UTS } from '@/constants/indianStates';
import { Colors, Spacing } from '@/constants/tokens';
import { useFoodTrust } from '@/hooks/useFoodTrust';
import { formatMessage } from '@/i18n';
import {
  type AddressFieldErrorKey,
  validateBusinessAddress,
} from '@/utils/validation';

export default function BusinessAddressScreen() {
  const { t, draft, updateDraftProfile, setDraftStep } = useFoodTrust();
  const [submitted, setSubmitted] = useState(false);

  const address = draft?.profile.address;

  useFocusEffect(
    useCallback(() => {
      setDraftStep('business-address');
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        router.back();
        return true;
      });
      return () => sub.remove();
    }, [setDraftStep])
  );

  const stateOptions = useMemo(
    () =>
      INDIAN_STATES_AND_UTS.map((s) => ({
        value: s.name,
        label: s.name,
        subtitle: s.type === 'ut' ? 'Union Territory' : 'State',
      })),
    []
  );

  if (!address) return null;

  const errors = submitted ? validateBusinessAddress(address) : {};

  function getError(key: AddressFieldErrorKey): string | null {
    if (!errors[key]) return null;
    return t.businessAddress.errors[key];
  }

  function handleContinue() {
    Keyboard.dismiss();
    setSubmitted(true);
    if (!address) return;
    const validationErrors = validateBusinessAddress(address);
    if (Object.keys(validationErrors).length > 0) {
      return;
    }
    router.push('/(onboarding)/profile-review');
  }

  return (
    <ScreenContainer
      header={
        <ScreenHeader
          title={t.businessAddress.title}
          subtitle={t.businessAddress.subtitle}
          backLabel={t.common.back}
          onBack={() => router.back()}
          step={{
            current: 5,
            total: 6,
            label: formatMessage(t.common.stepOf, { current: 5, total: 6 }),
          }}
        />
      }
      footer={
        <BottomActionBar
          secondaryAction={{
            label: t.common.back,
            onPress: () => router.back(),
          }}
          primaryAction={{
            label: t.common.continue,
            onPress: handleContinue,
          }}
        />
      }
    >
      <AppInput
        label={t.businessAddress.shopNumberLabel}
        placeholder={t.businessAddress.shopNumberPlaceholder}
        optionalLabel={t.common.optional}
        value={address.shopOrStallNumber}
        maxLength={60}
        onChangeText={(text) =>
          updateDraftProfile((prev) => ({
            ...prev,
            address: { ...prev.address, shopOrStallNumber: text },
          }), 'business-address')
        }
      />

      <AppInput
        label={t.businessAddress.streetLabel}
        placeholder={t.businessAddress.streetPlaceholder}
        required
        value={address.streetOrLocality}
        maxLength={120}
        autoCapitalize="words"
        onChangeText={(text) =>
          updateDraftProfile((prev) => ({
            ...prev,
            address: { ...prev.address, streetOrLocality: text },
          }), 'business-address')
        }
        error={getError('street')}
      />

      <AppInput
        label={t.businessAddress.landmarkLabel}
        placeholder={t.businessAddress.landmarkPlaceholder}
        optionalLabel={t.common.optional}
        value={address.landmark}
        maxLength={80}
        autoCapitalize="words"
        onChangeText={(text) =>
          updateDraftProfile((prev) => ({
            ...prev,
            address: { ...prev.address, landmark: text },
          }), 'business-address')
        }
      />

      <View style={styles.rowTwo}>
        <View style={styles.col}>
          <AppInput
            label={t.businessAddress.cityLabel}
            placeholder={t.businessAddress.cityPlaceholder}
            required
            value={address.cityOrVillage}
            maxLength={80}
            autoCapitalize="words"
            onChangeText={(text) =>
              updateDraftProfile((prev) => ({
                ...prev,
                address: { ...prev.address, cityOrVillage: text },
              }), 'business-address')
            }
            error={getError('city')}
          />
        </View>
        <View style={styles.col}>
          <AppInput
            label={t.businessAddress.districtLabel}
            placeholder={t.businessAddress.districtPlaceholder}
            required
            value={address.district}
            maxLength={80}
            autoCapitalize="words"
            onChangeText={(text) =>
              updateDraftProfile((prev) => ({
                ...prev,
                address: { ...prev.address, district: text },
              }), 'business-address')
            }
            error={getError('district')}
          />
        </View>
      </View>

      <SearchableDropdown
        label={t.businessAddress.stateLabel}
        placeholder={t.businessAddress.statePlaceholder}
        searchPlaceholder={t.common.search}
        emptyText={t.common.noResults}
        required
        options={stateOptions}
        value={address.stateOrUt}
        onSelect={(val) =>
          updateDraftProfile((prev) => ({
            ...prev,
            address: { ...prev.address, stateOrUt: val },
          }), 'business-address')
        }
        error={getError('state')}
      />

      <AppInput
        label={t.businessAddress.pinLabel}
        placeholder={t.businessAddress.pinPlaceholder}
        required
        value={address.pinCode}
        keyboardType="number-pad"
        maxLength={6}
        onChangeText={(text) =>
          updateDraftProfile((prev) => ({
            ...prev,
            address: {
              ...prev.address,
              pinCode: text.replace(/\D/g, '').slice(0, 6),
            },
          }), 'business-address')
        }
        error={getError('pin')}
      />

      <GlassCard variant="mint" style={styles.noteCard}>
        <Info size={16} color={Colors.forestGreen} strokeWidth={2} />
        <AppText variant="caption" color={Colors.textSecondary} style={styles.noteText}>
          {t.businessAddress.pinNote}
        </AppText>
      </GlassCard>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  rowTwo: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  col: {
    flex: 1,
  },
  noteCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.xs,
  },
  noteText: {
    flex: 1,
  },
});
