import React, { memo, useMemo, useState } from 'react';
import { Image, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import {
  FloatingFoodElement,
  SteamAnimation,
} from '@/components/motion/MotionPrimitives';
import { BrandPalette } from '@/constants/tokens';
import {
  MintLeafSvg,
  SamosaSvg,
  SparkleSvg,
} from './FoodDecorations';
import { FoodTrustHero } from './FoodTrustHero';

const VENDOR_IMAGE = require('@/features/foodtrustUI/assets/vendor.png');
const VENDOR_ASPECT_RATIO = 1536 / 1024; // 1.5 (3:2)

// Measured relative position of the kulhad chai cup rim inside vendor.png
const CHAI_CUP_REL_X = 0.482;
const CHAI_CUP_REL_Y = 0.445;

export interface IllustratedHeroProps {
  height: number;
  width: number;
  animateDecorations?: boolean;
}

/**
 * Cohesive Indian food stall hero composition.
 * Renders the 3D vendor artwork seamlessly on a pure white surface,
 * anchors animated chai steam to the exact rendered cup bounds,
 * and adds subtle floating Indian food SVG accents.
 */
export const IllustratedHero = memo(function IllustratedHero({
  height,
  width,
  animateDecorations = true,
}: IllustratedHeroProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const [boxSize, setBoxSize] = useState({ width: 0, height: 0 });

  const handleLayout = (e: LayoutChangeEvent) => {
    const { width: w, height: h } = e.nativeEvent.layout;
    if (w !== boxSize.width || h !== boxSize.height) {
      setBoxSize({ width: w, height: h });
    }
  };

  // Compute exact rendered bounds for resizeMode="contain"
  const steamAnchor = useMemo(() => {
    if (imageFailed || boxSize.width <= 0 || boxSize.height <= 0) {
      return null;
    }

    const containerAspect = boxSize.width / boxSize.height;
    let renderedWidth = boxSize.width;
    let renderedHeight = boxSize.height;
    let offsetX = 0;
    let offsetY = 0;

    if (containerAspect > VENDOR_ASPECT_RATIO) {
      renderedHeight = boxSize.height;
      renderedWidth = renderedHeight * VENDOR_ASPECT_RATIO;
      offsetX = (boxSize.width - renderedWidth) / 2;
    } else {
      renderedWidth = boxSize.width;
      renderedHeight = renderedWidth / VENDOR_ASPECT_RATIO;
      offsetY = (boxSize.height - renderedHeight) / 2;
    }

    const steamW = Math.max(24, Math.round(renderedWidth * 0.1));
    const steamH = Math.max(20, Math.round(renderedHeight * 0.14));

    return {
      left: offsetX + renderedWidth * CHAI_CUP_REL_X - steamW / 2,
      top: offsetY + renderedHeight * CHAI_CUP_REL_Y - steamH,
      width: steamW,
      height: steamH,
    };
  }, [boxSize.height, boxSize.width, imageFailed]);

  const showSideDecorations = width >= 340;

  return (
    <View style={[styles.container, { height }]} onLayout={handleLayout}>
      {/* Floating Indian food SVG accents around the stall (never over vendor's face) */}
      {showSideDecorations ? (
        <>
          <FloatingFoodElement
            active={animateDecorations}
            amplitude={4}
            rotateDeg={4}
            duration={2800}
            style={[styles.decoBase, styles.decoTopLeft]}
          >
            <MintLeafSvg size={26} />
          </FloatingFoodElement>

          <FloatingFoodElement
            active={animateDecorations}
            amplitude={3}
            rotateDeg={6}
            duration={2400}
            delay={400}
            style={[styles.decoBase, styles.decoTopRight]}
          >
            <SparkleSvg size={18} />
          </FloatingFoodElement>

          <FloatingFoodElement
            active={animateDecorations}
            amplitude={4}
            rotateDeg={3}
            duration={3000}
            delay={700}
            style={[styles.decoBase, styles.decoBottomLeft]}
          >
            <SamosaSvg size={24} />
          </FloatingFoodElement>
        </>
      ) : null}

      {imageFailed ? (
        <View style={styles.fallbackWrap}>
          <FoodTrustHero />
        </View>
      ) : (
        <Image
          source={VENDOR_IMAGE}
          onError={() => setImageFailed(true)}
          resizeMode="contain"
          accessible={false}
          style={styles.vendorImage}
        />
      )}

      {/* Animated chai steam anchored to the kulhad cup inside the rendered image */}
      {steamAnchor ? (
        <View
          pointerEvents="none"
          style={[
            styles.steamOverlay,
            {
              left: steamAnchor.left,
              top: steamAnchor.top,
            },
          ]}
        >
          <SteamAnimation
            width={steamAnchor.width}
            height={steamAnchor.height}
            active={animateDecorations}
            color="rgba(255, 255, 255, 0.88)"
          />
        </View>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    width: '100%',
    backgroundColor: BrandPalette.white,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  vendorImage: {
    width: '100%',
    height: '100%',
  },
  fallbackWrap: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  steamOverlay: {
    position: 'absolute',
  },
  decoBase: {
    position: 'absolute',
    zIndex: 2,
  },
  decoTopLeft: {
    top: 8,
    left: 16,
  },
  decoTopRight: {
    top: 14,
    right: 22,
  },
  decoBottomLeft: {
    bottom: 18,
    left: 14,
  },
});
