import { router } from 'expo-router';
import React, { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppText } from '@/components/ui/AppText';
import { BrandSymbol } from '@/components/ui/BrandSymbol';
import { Colors, Spacing } from '@/constants/tokens';
import { useFoodTrust } from '@/hooks/useFoodTrust';

export default function SplashEntryScreen() {
  const { isHydrated, hasExplicitLanguage, session, savedProfile, draft, t } = useFoodTrust();
  const navigatedRef = useRef(false);

  useEffect(() => {
    if (!isHydrated || navigatedRef.current) return;
    navigatedRef.current = true;

    if (session && savedProfile) {
      router.replace('/(main)/home');
      return;
    }

    if (session && draft) {
      router.replace(`/(onboarding)/${draft.lastStep}`);
      return;
    }

    if (hasExplicitLanguage) {
      router.replace('/(auth)/login');
      return;
    }

    router.replace('/(auth)/language');
  }, [draft, hasExplicitLanguage, isHydrated, savedProfile, session]);

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.center}>
        <BrandSymbol size={88} showWordmark animated />
        <AppText variant="body" color={Colors.textSecondary} style={styles.tagline}>
          {t.splash.tagline}
        </AppText>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.white,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xl,
  },
  center: {
    alignItems: 'center',
    gap: Spacing.xs,
  },
  tagline: {
    textAlign: 'center',
  },
});
