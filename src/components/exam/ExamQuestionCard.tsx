import React from 'react';
import { StyleSheet } from 'react-native';
import { GlassPanel } from '@/components/glass/GlassPanel';
import { AppText } from '@/components/ui/AppText';
import { BrandPalette, FontFamily } from '@/constants/tokens';

export interface ExamQuestionCardProps {
  prompt: string;
}

/**
 * Displays a single MCQ prompt with text selection disabled (B11-compatible).
 * Never displays correct answers, difficulty, codes, or explanations.
 */
export function ExamQuestionCard({ prompt }: ExamQuestionCardProps) {
  return (
    <GlassPanel borderRadius={22} padding={18} shadowStrength="soft">
      <AppText
        variant="bodyMedium"
        color={BrandPalette.primaryText}
        selectable={false}
        style={styles.prompt}
      >
        {prompt}
      </AppText>
    </GlassPanel>
  );
}

const styles = StyleSheet.create({
  prompt: {
    fontFamily: FontFamily.semiBold,
    fontSize: 16.5,
    lineHeight: 24.5,
  },
});
