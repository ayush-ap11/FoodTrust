import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Colors } from '@/constants/tokens';
import { Art } from '@/features/foodtrustUI/ui';
import { AppText } from './AppText';

export interface BrandSymbolProps {
  size?: number;
  showWordmark?: boolean;
  animated?: boolean;
}

/**
 * FoodTrust brand mark using the supplied FoodTrust-UI vector artwork.
 */
export function BrandSymbol({
  size = 76,
  showWordmark = false,
}: BrandSymbolProps) {
  return (
    <View style={styles.wrap}>
      <Art name="mark" w={size} />
      {showWordmark ? (
        <AppText variant="headingLg" color={Colors.textPrimary} style={styles.wordmark}>
          FoodTrust
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    gap: 10,
  },
  wordmark: {
    letterSpacing: -0.65,
  },
});
