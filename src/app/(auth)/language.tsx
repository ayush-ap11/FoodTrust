import { router, useFocusEffect } from 'expo-router';
import { BlurTargetView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import React, { type ComponentRef, useCallback, useRef, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { FoodTrustBrandMark } from '@/components/brand/FoodTrustBrandMark';
import { GlassPanel } from '@/components/glass/GlassPanel';
import {
  GlassSelectionGroup,
  type GlassSelectionOption,
} from '@/components/glass/GlassSelectionGroup';
import { PremiumActionButton } from '@/components/glass/PremiumActionButton';
import { IllustratedHero } from '@/components/illustrations/IllustratedHero';
import { AnimatedEntrance } from '@/components/motion/MotionPrimitives';
import {
  BrandPalette,
  DimensionsToken,
  FontFamily,
  RefinedTypography,
  Spacing,
} from '@/constants/tokens';
import { useFoodTrust } from '@/hooks/useFoodTrust';
import type { LanguageCode } from '@/types/profile';

const LANGUAGE_OPTIONS: readonly GlassSelectionOption<LanguageCode>[] = [
  {
    value: 'en',
    label: 'English',
    badgeText: 'Aa',
    accessibilityLabel: 'English',
  },
  {
    value: 'hi',
    label: 'हिन्दी',
    badgeText: 'अ',
    accessibilityLabel: 'हिन्दी Hindi',
  },
  {
    value: 'mr',
    label: 'मराठी',
    badgeText: 'म',
    accessibilityLabel: 'मराठी Marathi',
  },
];

export default function LanguageSelectionScreen() {
  const { language, setLanguage, t } = useFoodTrust();
  const { width, height, fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [isFocused, setIsFocused] = useState(true);
  const blurTargetRef = useRef<ComponentRef<typeof View>>(null);
  const navigatingRef = useRef(false);
  const [isContinuing, setIsContinuing] = useState(false);

  useFocusEffect(
    useCallback(() => {
      setIsFocused(true);
      return () => setIsFocused(false);
    }, [])
  );

  const isCompactPhone = height < 680 || width < 340;
  const heroHeight = Math.round(
    Math.max(168, Math.min(276, height * (isCompactPhone ? 0.28 : 0.34)))
  );
  const horizontalPad = width < 350 ? 16 : DimensionsToken.horizontalPadding;
  const panelOverlap = isCompactPhone ? -156 : -168;

  const handleSelectLanguage = (code: LanguageCode) => {
    void setLanguage(code);
  };

  const handleContinue = async () => {
    if (navigatingRef.current) return;
    navigatingRef.current = true;
    setIsContinuing(true);
    try {
      await setLanguage(language);
      router.push('/(auth)/login');
    } finally {
      navigatingRef.current = false;
      setIsContinuing(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <StatusBar style="dark" />

      <ScrollView
        style={styles.flex}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, Spacing.md) + Spacing.sm },
        ]}
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        <View style={styles.innerMax}>
          {/* Top Brand Header */}
          <View style={[styles.header, { paddingHorizontal: horizontalPad }]}>
            <FoodTrustBrandMark
              size={34}
              variant="onLight"
              showWordmark
              wordmarkSize={21}
              horizontal
            />
          </View>

          {/* Layered Visual Stage: BlurTargetView rendered before GlassPanel's BlurView */}
          <View style={styles.stageContainer}>
            <BlurTargetView ref={blurTargetRef} style={styles.blurTarget}>
              {/* Clean white hero surface so vendor.png blends seamlessly */}
              <IllustratedHero
                height={heroHeight}
                width={width}
                animateDecorations={isFocused}
              />

              {/* Organic emerald green curved surface behind the lower glass panel */}
              <View style={styles.emeraldBackdropWrap}>
                <Svg
                  width="100%"
                  height={44}
                  viewBox="0 0 390 44"
                  preserveAspectRatio="none"
                  accessible={false}
                  style={styles.waveSvg}
                >
                  <Path
                    d="M0 36C96 4 210 0 390 28V44H0V36Z"
                    fill={BrandPalette.emerald}
                  />
                </Svg>
                <LinearGradient
                  colors={[BrandPalette.emerald, '#056A4B', BrandPalette.deepForest]}
                  locations={[0, 0.55, 1]}
                  start={{ x: 0.15, y: 0 }}
                  end={{ x: 0.85, y: 1 }}
                  style={styles.emeraldFill}
                >
                  {/* Subtle warm highlight inside the emerald region for rich glass refraction */}
                  <View style={styles.refractionOrbLeft} />
                  <View style={styles.refractionOrbRight} />
                </LinearGradient>
              </View>
            </BlurTargetView>

            {/* Overlapping Frosted Glass Language Panel */}
            <View
              style={[
                styles.panelOuter,
                {
                  marginTop: panelOverlap,
                  paddingHorizontal: horizontalPad,
                },
              ]}
            >
              <AnimatedEntrance delay={80} offsetY={14}>
                <GlassPanel
                  blurTarget={blurTargetRef}
                  blurIntensity={38}
                  borderRadius={28}
                  padding={isCompactPhone ? 18 : 22}
                  shadowStrength="medium"
                >
                  <View style={styles.panelHeader}>
                    <Text
                      accessibilityRole="header"
                      style={[
                        RefinedTypography.mainHeading,
                        styles.heading,
                        fontScale > 1.2 && { fontSize: 23, lineHeight: 31 },
                      ]}
                    >
                      {t.languageScreen.title}
                    </Text>
                    <Text style={styles.supportingText}>
                      {t.languageScreen.subtitleShort}
                    </Text>
                  </View>

                  <View style={styles.selectionWrap}>
                    <GlassSelectionGroup
                      options={LANGUAGE_OPTIONS}
                      selectedValue={language}
                      onSelect={handleSelectLanguage}
                      accessibilityLabel={t.languageScreen.title}
                    />
                  </View>
                </GlassPanel>
              </AnimatedEntrance>
            </View>
          </View>

          {/* Bottom Continue CTA */}
          <View style={[styles.ctaWrap, { paddingHorizontal: horizontalPad }]}>
            <AnimatedEntrance delay={150} offsetY={10}>
              <PremiumActionButton
                testID="language-continue-button"
                label={t.languageScreen.cta}
                onPress={handleContinue}
                loading={isContinuing}
              />
            </AnimatedEntrance>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: BrandPalette.white,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'space-between',
  },
  innerMax: {
    width: '100%',
    maxWidth: DimensionsToken.maxContentWidth,
    alignSelf: 'center',
    flexGrow: 1,
    justifyContent: 'space-between',
  },
  header: {
    minHeight: 54,
    justifyContent: 'center',
    alignItems: 'flex-start',
    paddingTop: Spacing.xs,
    paddingBottom: Spacing.xxs,
  },
  stageContainer: {
    position: 'relative',
    width: '100%',
  },
  blurTarget: {
    width: '100%',
  },
  emeraldBackdropWrap: {
    width: '100%',
    marginTop: -18,
  },
  waveSvg: {
    marginBottom: -1,
  },
  emeraldFill: {
    height: 156,
    width: '100%',
    overflow: 'hidden',
    position: 'relative',
  },
  refractionOrbLeft: {
    position: 'absolute',
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: 'rgba(50, 201, 130, 0.28)',
    top: 10,
    left: -20,
  },
  refractionOrbRight: {
    position: 'absolute',
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(255, 159, 67, 0.22)',
    top: 24,
    right: -16,
  },
  panelOuter: {
    marginTop: -24,
    width: '100%',
    zIndex: 4,
  },
  panelHeader: {
    gap: 4,
    marginBottom: Spacing.md,
  },
  heading: {
    color: BrandPalette.primaryText,
    includeFontPadding: false,
  },
  supportingText: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    lineHeight: 19,
    color: BrandPalette.secondaryText,
    includeFontPadding: false,
  },
  selectionWrap: {
    width: '100%',
  },
  ctaWrap: {
    paddingTop: Spacing.lg,
    width: '100%',
  },
});
