import assert from 'node:assert/strict';
import fs from 'node:fs';
import Module, { createRequire } from 'node:module';
import path from 'node:path';
import test from 'node:test';

const require = createRequire(import.meta.url);
const originalLoad = Module._load;
Module._load = function patchedLoad(request, parent, isMain) {
  if (request === 'react-native') {
    return {
      Platform: {
        OS: 'android',
        select: (obj) => obj.android ?? obj.default ?? obj.ios,
      },
    };
  }
  return originalLoad.call(this, request, parent, isMain);
};

const {
  BrandPalette,
  GlassTokens,
  RefinedMotion,
  RefinedTypography,
} = require('../../.tmp-test/constants/tokens.js');
const { en } = require('../../.tmp-test/i18n/en.js');
const { hi } = require('../../.tmp-test/i18n/hi.js');
const { mr } = require('../../.tmp-test/i18n/mr.js');
const { SUPPORTED_LANGUAGES, TRANSLATIONS } = require('../../.tmp-test/i18n/index.js');

const ROOT = path.resolve(import.meta.dirname, '..', '..');

test('design tokens define 60-30-10 brand palette, glassmorphism, typography, and motion', () => {
  assert.equal(BrandPalette.white, '#FFFFFF');
  assert.equal(BrandPalette.emerald, '#00875F');
  assert.equal(BrandPalette.deepForest, '#043D2E');
  assert.equal(BrandPalette.freshGreen, '#32C982');
  assert.equal(BrandPalette.warmOrange, '#FF9F43');
  assert.equal(BrandPalette.primaryText, '#17231E');
  assert.equal(BrandPalette.secondaryText, '#53655F');

  assert.ok(GlassTokens.defaultIntensity >= 25 && GlassTokens.defaultIntensity <= 45);
  assert.ok(GlassTokens.fallbackSurface.includes('255'));
  assert.equal(RefinedTypography.wordmark.fontFamily, 'Poppins_700Bold');
  assert.ok(RefinedMotion.splashTotal >= 800 && RefinedMotion.splashTotal <= 1200);
});

test('splash and language screen translations are complete across en, hi, mr', () => {
  for (const [code, dict] of [
    ['en', en],
    ['hi', hi],
    ['mr', mr],
  ]) {
    assert.ok(dict.splash.tagline.trim().length > 0, `${code} splash.tagline missing`);
    assert.ok(dict.languageScreen.title.trim().length > 0, `${code} languageScreen.title missing`);
    assert.ok(
      dict.languageScreen.subtitleShort.trim().length > 0,
      `${code} languageScreen.subtitleShort missing`
    );
    assert.ok(dict.languageScreen.cta.trim().length > 0, `${code} languageScreen.cta missing`);
    assert.equal(TRANSLATIONS[code].languageScreen.title, dict.languageScreen.title);
  }

  assert.deepEqual(
    SUPPORTED_LANGUAGES.map((l) => l.code),
    ['en', 'hi', 'mr']
  );
  assert.equal(en.splash.tagline, 'Knowledge builds trust');
  assert.match(hi.languageScreen.title, /[\u0900-\u097F]/);
  assert.match(mr.languageScreen.title, /[\u0900-\u097F]/);
});

test('splash screen preserves returning-user routing and avoids artificial blocking delay', () => {
  const splashSrc = fs.readFileSync(path.join(ROOT, 'src/app/index.tsx'), 'utf8');
  assert.match(splashSrc, /router\.replace\('\/\(main\)\/home'\)/);
  assert.match(splashSrc, /router\.replace\(`\/\(onboarding\)\/\$\{draft\.lastStep\}`\)/);
  assert.match(splashSrc, /router\.replace\('\/\(auth\)\/login'\)/);
  assert.match(splashSrc, /router\.replace\('\/\(auth\)\/language'\)/);
  assert.doesNotMatch(splashSrc, /setTimeout\(/);
});

test('language screen implements BlurTargetView, typographic badges, double-tap guard, and persistence', () => {
  const langSrc = fs.readFileSync(path.join(ROOT, 'src/app/(auth)/language.tsx'), 'utf8');
  assert.match(langSrc, /BlurTargetView/);
  assert.match(langSrc, /blurTarget=\{blurTargetRef\}/);
  assert.match(langSrc, /badgeText:\s*'Aa'/);
  assert.match(langSrc, /badgeText:\s*'अ'/);
  assert.match(langSrc, /badgeText:\s*'म'/);
  assert.match(langSrc, /navigatingRef\.current/);
  assert.match(langSrc, /setLanguage/);
  assert.match(langSrc, /router\.push\('\/\(auth\)\/login'\)/);
});

test('glassmorphism and motion components implement reduced-motion, reduced-transparency, and missing-image fallbacks', () => {
  const glassSrc = fs.readFileSync(path.join(ROOT, 'src/components/glass/GlassSurface.tsx'), 'utf8');
  assert.match(glassSrc, /useReduceTransparency/);
  assert.match(glassSrc, /dimezisBlurViewSdk31Plus/);
  assert.match(glassSrc, /GlassTokens\.fallbackSurface/);

  const motionSrc = fs.readFileSync(path.join(ROOT, 'src/components/motion/MotionPrimitives.tsx'), 'utf8');
  assert.match(motionSrc, /useReducedMotion/);
  assert.match(motionSrc, /AppState\.addEventListener/);

  const heroSrc = fs.readFileSync(path.join(ROOT, 'src/components/illustrations/IllustratedHero.tsx'), 'utf8');
  assert.match(heroSrc, /onError=\{.*setImageFailed\(true\)/);
  assert.match(heroSrc, /FoodTrustHero/);
  assert.match(heroSrc, /CHAI_CUP_REL_X/);
});
