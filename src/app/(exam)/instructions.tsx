import { router, useLocalSearchParams } from 'expo-router';
import {
  Camera,
  CopyCheck,
  FileWarning,
  Info,
  Mic,
  MonitorOff,
  Smartphone,
} from 'lucide-react-native';
import React, { type ComponentRef, useRef, useState } from 'react';
import {
  PixelRatio,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AuthTopBar } from '@/components/auth/AuthTopBar';
import { ExamPrepProgress } from '@/components/exam/ExamPrepProgress';
import { GlassPanel } from '@/components/glass/GlassPanel';
import { PremiumActionButton } from '@/components/glass/PremiumActionButton';
import { GoodLightingIllustration } from '@/components/illustrations/exam/GoodLightingIllustration';
import { SingleCandidateIllustration } from '@/components/illustrations/exam/SingleCandidateIllustration';
import { StablePhoneIllustration } from '@/components/illustrations/exam/StablePhoneIllustration';
import { WhiteWallIllustration } from '@/components/illustrations/exam/WhiteWallIllustration';
import { AnimatedEntrance } from '@/components/motion/MotionPrimitives';
import { LanguagePickerModal } from '@/components/navigation/LanguagePickerModal';
import { AppText } from '@/components/ui/AppText';
import { BrandPalette, Colors, FontFamily, Spacing } from '@/constants/tokens';
import { useFoodTrust } from '@/hooks/useFoodTrust';
import type { LanguageCode } from '@/types/profile';

const LANGUAGE_LABELS: Record<LanguageCode, string> = {
  en: 'English',
  hi: 'हिन्दी',
  mr: 'मराठी',
};

export default function ExamInstructionsScreen() {
  const params = useLocalSearchParams<{
    executionMode?: string;
    sessionId?: string;
    hasBusiness?: string;
  }>();
  const { width } = useWindowDimensions();
  const fontScale = PixelRatio.getFontScale();
  const singleColumn = width < 350 || fontScale >= 1.3;

  const { t, language } = useFoodTrust();
  const blurTargetRef = useRef<ComponentRef<typeof View>>(null);
  const [langModalOpen, setLangModalOpen] = useState(false);

  const surroundingCards = [
    {
      key: 'whiteWall',
      title: t.examPrep.instructions.grid.whiteWallTitle,
      desc: t.examPrep.instructions.grid.whiteWallDesc,
      illustration: <WhiteWallIllustration />,
    },
    {
      key: 'stayAlone',
      title: t.examPrep.instructions.grid.stayAloneTitle,
      desc: t.examPrep.instructions.grid.stayAloneDesc,
      illustration: <SingleCandidateIllustration />,
    },
    {
      key: 'goodLighting',
      title: t.examPrep.instructions.grid.goodLightingTitle,
      desc: t.examPrep.instructions.grid.goodLightingDesc,
      illustration: <GoodLightingIllustration />,
    },
    {
      key: 'stablePhone',
      title: t.examPrep.instructions.grid.stablePhoneTitle,
      desc: t.examPrep.instructions.grid.stablePhoneDesc,
      illustration: <StablePhoneIllustration />,
    },
  ];

  const deviceRules = [
    {
      key: 'camera',
      icon: <Camera size={17} color={BrandPalette.emerald} strokeWidth={2.2} />,
      text: t.examPrep.instructions.deviceRules.camera,
    },
    {
      key: 'microphone',
      icon: <Mic size={17} color={BrandPalette.emerald} strokeWidth={2.2} />,
      text: t.examPrep.instructions.deviceRules.microphone,
    },
  ];

  const integrityRules = [
    {
      key: 'noSwitch',
      icon: <Smartphone size={17} color={BrandPalette.primaryText} strokeWidth={2} />,
      text: t.examPrep.instructions.integrityRules.noSwitch,
    },
    {
      key: 'noScreenshot',
      icon: <MonitorOff size={17} color={BrandPalette.primaryText} strokeWidth={2} />,
      text: t.examPrep.instructions.integrityRules.noScreenshot,
    },
    {
      key: 'noCopyShare',
      icon: <CopyCheck size={17} color={BrandPalette.primaryText} strokeWidth={2} />,
      text: t.examPrep.instructions.integrityRules.noCopyShare,
    },
    {
      key: 'noAssistance',
      icon: <FileWarning size={17} color={BrandPalette.primaryText} strokeWidth={2} />,
      text: t.examPrep.instructions.integrityRules.noAssistance,
    },
  ];

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <View ref={blurTargetRef} style={styles.root}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <AuthTopBar
            onBack={() => router.back()}
            backLabel={t.common.back}
            languageLabel={LANGUAGE_LABELS[language]}
            onPressLanguage={() => setLangModalOpen(true)}
            languageButtonLabel={t.examPrep.overview.languageChange}
            blurTarget={blurTargetRef}
          />

          <ExamPrepProgress
            step={2}
            total={4}
            labelTemplate={t.examPrep.progressLabel}
          />

          <AnimatedEntrance delay={40} style={styles.headerBlock}>
            <AppText variant="title" color={BrandPalette.primaryText} style={styles.title}>
              {t.examPrep.instructions.title}
            </AppText>
            <AppText variant="body" color={Colors.textSecondary}>
              {t.examPrep.instructions.subtitle}
            </AppText>
          </AnimatedEntrance>

          {/* Section A: 2x2 Responsive Surroundings Grid */}
          <View style={styles.section}>
            <AppText variant="label" color={BrandPalette.primaryText}>
              {t.examPrep.instructions.sectionSurroundings}
            </AppText>
            <View style={[styles.grid, singleColumn && styles.gridSingle]}>
              {surroundingCards.map((card, idx) => (
                <AnimatedEntrance
                  key={card.key}
                  delay={80 + idx * 45}
                  style={[styles.gridCell, singleColumn && styles.gridCellFull]}
                >
                  <GlassPanel
                    borderRadius={20}
                    padding={14}
                    shadowStrength="soft"
                    style={styles.gridCard}
                  >
                    <View style={styles.illuBox}>{card.illustration}</View>
                    <AppText
                      variant="label"
                      color={BrandPalette.primaryText}
                      style={styles.cardTitle}
                    >
                      {card.title}
                    </AppText>
                    <AppText
                      variant="caption"
                      color={Colors.textSecondary}
                      style={styles.cardDesc}
                    >
                      {card.desc}
                    </AppText>
                  </GlassPanel>
                </AnimatedEntrance>
              ))}
            </View>
          </View>

          {/* Section B: Camera & Microphone */}
          <View style={styles.section}>
            <AppText variant="label" color={BrandPalette.primaryText}>
              {t.examPrep.instructions.sectionDevices}
            </AppText>
            <GlassPanel borderRadius={20} padding={14} shadowStrength="soft">
              {deviceRules.map((rule, idx) => (
                <View
                  key={rule.key}
                  style={[styles.ruleRow, idx > 0 && styles.ruleDivider]}
                >
                  <View style={styles.ruleIcon}>{rule.icon}</View>
                  <AppText variant="body" color={BrandPalette.primaryText} style={styles.ruleText}>
                    {rule.text}
                  </AppText>
                </View>
              ))}
            </GlassPanel>
          </View>

          {/* Section C: Examination Integrity */}
          <View style={styles.section}>
            <AppText variant="label" color={BrandPalette.primaryText}>
              {t.examPrep.instructions.sectionIntegrity}
            </AppText>
            <GlassPanel borderRadius={20} padding={14} shadowStrength="soft">
              {integrityRules.map((rule, idx) => (
                <View
                  key={rule.key}
                  style={[styles.ruleRow, idx > 0 && styles.ruleDivider]}
                >
                  <View style={styles.ruleIconNeutral}>{rule.icon}</View>
                  <AppText variant="body" color={BrandPalette.primaryText} style={styles.ruleText}>
                    {rule.text}
                  </AppText>
                </View>
              ))}
            </GlassPanel>
          </View>

          <View style={styles.noteRow}>
            <Info size={15} color={Colors.textSecondary} strokeWidth={2} />
            <AppText variant="caption" color={Colors.textSecondary} style={styles.noteText}>
              {t.examPrep.instructions.rulesNote}
            </AppText>
          </View>
        </ScrollView>

        <View style={styles.bottomBar}>
          <PremiumActionButton
            label={t.examPrep.instructions.cta}
            onPress={() =>
              router.push({
                pathname: '/(exam)/device-check',
                params: {
                  executionMode: params.executionMode ?? 'DEVELOPMENT',
                  sessionId: params.sessionId ?? '',
                  hasBusiness: params.hasBusiness ?? '0',
                },
              })
            }
          />
        </View>
      </View>

      <LanguagePickerModal
        visible={langModalOpen}
        onClose={() => setLangModalOpen(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.white,
  },
  root: {
    flex: 1,
    backgroundColor: Colors.white,
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingTop: 10,
    paddingBottom: 24,
    gap: 16,
  },
  headerBlock: {
    gap: 4,
  },
  title: {
    fontSize: 24,
    lineHeight: 31,
  },
  section: {
    gap: 10,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  gridSingle: {
    flexDirection: 'column',
  },
  gridCell: {
    width: '48.2%',
  },
  gridCellFull: {
    width: '100%',
  },
  gridCard: {
    flex: 1,
  },
  illuBox: {
    alignItems: 'center',
    marginBottom: 8,
  },
  cardTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13.5,
    marginBottom: 3,
  },
  cardDesc: {
    fontSize: 12,
    lineHeight: 17,
  },
  ruleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
  },
  ruleDivider: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(20, 35, 30, 0.07)',
  },
  ruleIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: 'rgba(0, 135, 95, 0.09)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ruleIconNeutral: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: 'rgba(20, 35, 30, 0.05)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ruleText: {
    flex: 1,
    fontSize: 13.5,
    lineHeight: 19,
  },
  noteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 4,
  },
  noteText: {
    flex: 1,
    lineHeight: 17,
  },
  bottomBar: {
    paddingHorizontal: Spacing.lg,
    paddingTop: 10,
    paddingBottom: 14,
    borderTopWidth: 1,
    borderTopColor: 'rgba(20, 35, 30, 0.06)',
    backgroundColor: Colors.white,
  },
});
