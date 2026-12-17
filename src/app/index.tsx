import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FoodTrustBrandMark } from '@/components/brand/FoodTrustBrandMark';
import { AnimatedEntrance } from '@/components/motion/MotionPrimitives';
import { BrandPalette, FontFamily, Spacing } from '@/constants/tokens';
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
    <View style={styles.root}>
      <StatusBar style="light" />
      <LinearGradient
        colors={[BrandPalette.deepForest, '#065740', BrandPalette.deepForest]}
        locations={[0, 0.5, 1]}
        start={{ x: 0.2, y: 0 }}
        end={{ x: 0.8, y: 1 }}
        style={StyleSheet.absoluteFill}
      />

      {/* Subtle ambient emerald depth glow behind the brand mark */}
      <View pointerEvents="none" style={styles.ambientGlow} />

      <SafeAreaView style={styles.safeArea}>
        <View style={styles.center}>
          <FoodTrustBrandMark
            size={96}
            variant="onDark"
            showWordmark
            wordmarkSize={32}
            animated
          />
          <AnimatedEntrance delay={620} offsetY={8} duration={260}>
            <Text style={styles.tagline}>{t.splash.tagline}</Text>
          </AnimatedEntrance>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: BrandPalette.deepForest,
  },
  safeArea: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xl,
  },
  ambientGlow: {
    position: 'absolute',
    width: 280,
    height: 280,
    borderRadius: 140,
    backgroundColor: 'rgba(50, 201, 130, 0.12)',
    alignSelf: 'center',
    top: '32%',
  },
  center: {
    alignItems: 'center',
    gap: Spacing.xs,
  },
  tagline: {
    fontFamily: FontFamily.medium,
    fontSize: 15,
    lineHeight: 22,
    color: 'rgba(255, 255, 255, 0.82)',
    textAlign: 'center',
    includeFontPadding: false,
  },
});
