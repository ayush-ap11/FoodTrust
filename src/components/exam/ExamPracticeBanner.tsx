import { Info } from 'lucide-react-native';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { BrandPalette, FontFamily } from '@/constants/tokens';

export function ExamPracticeBanner({ label }: { label: string }) {
  return (
    <View style={styles.pill}>
      <Info size={13} color={BrandPalette.emerald} strokeWidth={2.2} />
      <AppText variant="caption" color={BrandPalette.emerald} style={styles.text}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(0, 135, 95, 0.08)',
  },
  text: {
    fontFamily: FontFamily.semiBold,
    fontSize: 11.5,
  },
});
