import React from 'react';
import { FoodTrustBrandMark } from '@/components/brand/FoodTrustBrandMark';

export interface BrandSymbolProps {
  size?: number;
  showWordmark?: boolean;
  animated?: boolean;
  variant?: 'onLight' | 'onDark';
}

/**
 * FoodTrust brand mark wrapper preserving existing BrandSymbol API.
 */
export function BrandSymbol({
  size = 76,
  showWordmark = false,
  animated = false,
  variant = 'onLight',
}: BrandSymbolProps) {
  return (
    <FoodTrustBrandMark
      size={size}
      showWordmark={showWordmark}
      animated={animated}
      variant={variant}
    />
  );
}
