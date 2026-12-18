import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { AppText } from '@/components/ui/AppText';
import { FontFamily } from '@/constants/tokens';
import { CERTIFICATE_COLORS } from '@/features/certificate/certificateConfig';
import { formatIstDate } from '@/features/certificate/certificateMapper';
import { getCertificateTemplateLabels } from '@/features/certificate/certificateTemplate';
import type { CertificateSnapshot } from '@/features/certificate/certificateTypes';
import { useReducedMotion } from '@/hooks/useReducedMotion';

export interface CertificatePreviewCardProps {
  certificate: CertificateSnapshot;
  playRevealAnimation?: boolean;
  compact?: boolean;
}

function GoldStarSvg({
  filled,
  index,
  animate,
  reducedMotion,
  size = 20,
}: {
  filled: boolean;
  index: number;
  animate: boolean;
  reducedMotion: boolean;
  size?: number;
}) {
  const scale = useSharedValue(animate && !reducedMotion && filled ? 0.65 : 1);

  useEffect(() => {
    if (!animate || reducedMotion || !filled) {
      scale.value = 1;
      return;
    }
    scale.value = withDelay(
      260 + index * 90,
      withSequence(
        withTiming(1.16, { duration: 150 }),
        withTiming(1, { duration: 130 })
      )
    );
  }, [animate, filled, index, reducedMotion, scale]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <Animated.View style={animStyle}>
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Path
          d="M12 2.5L14.95 8.48L21.55 9.44L16.77 14.1L17.9 20.68L12 17.57L6.1 20.68L7.23 14.1L2.45 9.44L9.05 8.48L12 2.5Z"
          fill={filled ? '#F5B301' : '#E8E8E8'}
          stroke={filled ? '#D89B00' : '#B8B8B8'}
          strokeWidth={1.6}
          strokeLinejoin="round"
        />
      </Svg>
    </Animated.View>
  );
}

/**
 * In-app landscape A4-proportioned certificate preview matching the generated PDF.
 */
export function CertificatePreviewCard({
  certificate,
  playRevealAnimation = false,
  compact = false,
}: CertificatePreviewCardProps) {
  const reducedMotion = useReducedMotion();
  const labels = getCertificateTemplateLabels(certificate.language);
  const showDemoWatermark = certificate.isDemo || certificate.status === 'DEMO';

  const cardOpacity = useSharedValue(playRevealAnimation && !reducedMotion ? 0 : 1);
  const cardScale = useSharedValue(playRevealAnimation && !reducedMotion ? 0.96 : 1);

  useEffect(() => {
    if (!playRevealAnimation || reducedMotion) {
      cardOpacity.value = 1;
      cardScale.value = 1;
      return;
    }
    cardOpacity.value = withTiming(1, { duration: 420 });
    cardScale.value = withTiming(1, { duration: 480 });
  }, [cardOpacity, cardScale, playRevealAnimation, reducedMotion]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: cardOpacity.value,
    transform: [{ scale: cardScale.value }],
  }));

  const issuedDate = formatIstDate(certificate.issuedAt, certificate.language);
  const validUntilDate = formatIstDate(certificate.expiresAt, certificate.language);
  const regLabel =
    labels.registrationLabels[certificate.registrationStatusSnapshot] ??
    labels.registrationLabels.not_provided;

  return (
    <Animated.View style={[styles.outerShadow, animStyle]}>
      <View style={[styles.outerFrame, compact && styles.outerFrameCompact]}>
        <View style={[styles.innerFrame, compact && styles.innerFrameCompact]}>
          {showDemoWatermark && labels.demoWatermark ? (
            <View pointerEvents="none" style={styles.demoWatermarkWrap}>
              <AppText variant="caption" style={styles.demoWatermarkText}>
                {labels.demoWatermark}
              </AppText>
            </View>
          ) : null}

          <View style={styles.topBlock}>
            <View style={styles.brandRow}>
              <Svg width={22} height={22} viewBox="0 0 48 48" fill="none">
                <Circle
                  cx="24"
                  cy="24"
                  r="22"
                  fill="#ECFDF5"
                  stroke={CERTIFICATE_COLORS.gold}
                  strokeWidth="1.6"
                />
                <Path
                  d="M24 9L12 14V23.5C12 31.2 17.1 37.9 24 40.5C30.9 37.9 36 31.2 36 23.5V14L24 9Z"
                  fill={CERTIFICATE_COLORS.primaryEmerald}
                />
                <Path
                  d="M18.5 24.5L22.2 28.2L29.8 20.5"
                  stroke="#FFFEFA"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </Svg>
              <AppText variant="label" style={styles.brandName}>
                FoodTrust
              </AppText>
            </View>

            <AppText variant="caption" style={styles.brandSub}>
              {labels.brandSubtitle}
            </AppText>
            <AppText variant="subtitle" style={styles.heading}>
              {labels.mainHeading}
            </AppText>
          </View>

          <View style={styles.identityBlock}>
            <AppText variant="caption" style={styles.introText}>
              {labels.introText}
            </AppText>
            <AppText
              variant="title"
              style={styles.businessName}
              numberOfLines={2}
              adjustsFontSizeToFit
            >
              {certificate.businessNameSnapshot}
            </AppText>
            <AppText variant="caption" style={styles.ownerName}>
              {certificate.ownerNameSnapshot}
            </AppText>
            {certificate.locationSnapshot ? (
              <AppText variant="caption" style={styles.locationText}>
                {certificate.locationSnapshot}
              </AppText>
            ) : null}
          </View>

          <View style={styles.ratingBox}>
            <View style={styles.starsRow}>
              {[1, 2, 3, 4, 5].map((n, idx) => (
                <GoldStarSvg
                  key={n}
                  filled={n <= certificate.starRating}
                  index={idx}
                  animate={playRevealAnimation}
                  reducedMotion={reducedMotion}
                  size={compact ? 16 : 20}
                />
              ))}
            </View>
            <AppText variant="caption" style={styles.scoreLine}>
              {labels.ratingOutOfFive.replace('{stars}', String(certificate.starRating))} •{' '}
              {labels.overallScoreLabel.replace(
                '{score}',
                certificate.overallScore.toFixed(2)
              )}
            </AppText>
          </View>

          <View style={styles.regPill}>
            <AppText variant="caption" style={styles.regText}>
              {regLabel}
            </AppText>
          </View>

          <View style={styles.bottomRow}>
            <View style={styles.metaCol}>
              <AppText variant="caption" style={styles.metaLabel}>
                {labels.certificateIdLabel}
              </AppText>
              <AppText variant="caption" style={styles.metaValue}>
                {certificate.certificateNumber}
              </AppText>
            </View>
            <View style={styles.metaCol}>
              <AppText variant="caption" style={styles.metaLabel}>
                {labels.issuedLabel}
              </AppText>
              <AppText variant="caption" style={styles.metaValue}>
                {issuedDate}
              </AppText>
            </View>
            <View style={styles.metaCol}>
              <AppText variant="caption" style={styles.metaLabel}>
                {labels.validUntilLabel}
              </AppText>
              <AppText variant="caption" style={styles.metaValue}>
                {validUntilDate}
              </AppText>
            </View>
          </View>

          <AppText variant="caption" style={styles.footerDisclaimer}>
            {labels.footerDisclaimer}
          </AppText>
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  outerShadow: {
    width: '100%',
    borderRadius: 14,
    backgroundColor: CERTIFICATE_COLORS.background,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.1,
    shadowRadius: 16,
    elevation: 5,
  },
  outerFrame: {
    borderRadius: 14,
    borderWidth: 2,
    borderColor: CERTIFICATE_COLORS.primaryEmerald,
    padding: 6,
    backgroundColor: CERTIFICATE_COLORS.background,
  },
  outerFrameCompact: {
    padding: 4,
  },
  innerFrame: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: CERTIFICATE_COLORS.gold,
    paddingHorizontal: 14,
    paddingVertical: 14,
    alignItems: 'center',
    gap: 8,
    overflow: 'hidden',
  },
  innerFrameCompact: {
    paddingHorizontal: 10,
    paddingVertical: 10,
    gap: 6,
  },
  demoWatermarkWrap: {
    position: 'absolute',
    top: '44%',
    transform: [{ rotate: '-15deg' }],
    borderWidth: 1.5,
    borderColor: 'rgba(189, 150, 72, 0.35)',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 6,
    zIndex: 2,
  },
  demoWatermarkText: {
    fontFamily: FontFamily.bold,
    fontSize: 10.5,
    letterSpacing: 1.5,
    color: 'rgba(189, 150, 72, 0.42)',
  },
  topBlock: {
    alignItems: 'center',
    gap: 2,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  brandName: {
    fontFamily: FontFamily.bold,
    fontSize: 13,
    color: CERTIFICATE_COLORS.primaryEmerald,
  },
  brandSub: {
    fontSize: 7.5,
    letterSpacing: 1.2,
    fontFamily: FontFamily.semiBold,
    color: CERTIFICATE_COLORS.secondaryText,
  },
  heading: {
    fontFamily: FontFamily.bold,
    fontSize: 15,
    color: CERTIFICATE_COLORS.primaryEmerald,
    textAlign: 'center',
  },
  identityBlock: {
    alignItems: 'center',
    gap: 2,
    width: '100%',
  },
  introText: {
    fontSize: 9.5,
    color: CERTIFICATE_COLORS.secondaryText,
  },
  businessName: {
    fontFamily: FontFamily.bold,
    fontSize: 17,
    lineHeight: 22,
    color: CERTIFICATE_COLORS.charcoal,
    textAlign: 'center',
  },
  ownerName: {
    fontFamily: FontFamily.semiBold,
    fontSize: 11,
    color: CERTIFICATE_COLORS.secondaryEmerald,
  },
  locationText: {
    fontSize: 9.5,
    color: CERTIFICATE_COLORS.secondaryText,
  },
  ratingBox: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(189, 150, 72, 0.4)',
    backgroundColor: 'rgba(243, 231, 201, 0.25)',
    alignItems: 'center',
    gap: 3,
  },
  starsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  scoreLine: {
    fontFamily: FontFamily.semiBold,
    fontSize: 10,
    color: CERTIFICATE_COLORS.primaryEmerald,
  },
  regPill: {
    paddingHorizontal: 10,
    paddingVertical: 2.5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(8, 127, 91, 0.25)',
    backgroundColor: 'rgba(8, 127, 91, 0.06)',
  },
  regText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 8.5,
    color: CERTIFICATE_COLORS.primaryEmerald,
  },
  bottomRow: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: 'rgba(16, 61, 50, 0.14)',
    paddingTop: 6,
    gap: 6,
  },
  metaCol: {
    flex: 1,
  },
  metaLabel: {
    fontSize: 7,
    textTransform: 'uppercase',
    color: CERTIFICATE_COLORS.secondaryText,
  },
  metaValue: {
    fontFamily: FontFamily.semiBold,
    fontSize: 8.5,
    color: CERTIFICATE_COLORS.charcoal,
  },
  footerDisclaimer: {
    fontSize: 7,
    lineHeight: 10,
    color: CERTIFICATE_COLORS.secondaryText,
    textAlign: 'center',
  },
});
