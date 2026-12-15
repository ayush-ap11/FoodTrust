import { Platform } from 'react-native';

/**
 * Centralised FoodTrust design tokens aligned with FoodTrust-UI.
 * Apple-inspired white-dominant surfaces with solid emerald green accents.
 */
export const Colors = {
  // 60% Primary
  white: '#FFFFFF',
  background: '#FFFFFF',
  surfaceSubtle: '#EFF2F0',

  // 30% Secondary
  emerald: '#00684D',
  primaryAction: '#00684D',
  softMint: '#EDF5F1',
  lightGreen: '#EFF2F0',
  mintAccent: '#B8C8C1',

  // 10% Tertiary
  forestGreen: '#00684D',
  deepGreen: '#152621',

  // Supporting
  textPrimary: '#152621',
  textSecondary: '#53655F',
  border: '#DBE3E0',
  borderStrong: '#B8C8C1',
  success: '#00684D',
  error: '#A23220',
  errorSurface: '#FEF3F2',
  errorBorder: '#FECDCA',
  warningSurface: '#FFF8EB',
  warningText: '#9A4A00',
  disabledSurface: '#EFF2F0',
  disabledText: '#8A9791',
  overlay: 'rgba(8, 28, 24, 0.4)',
  glassBackground: '#FFFFFF',
  glassBorder: '#DBE3E0',
} as const;

export const IllustrationColors = {
  warmOrange: '#E87A24',
  tomatoRed: '#D94336',
  turmericYellow: '#E6A817',
  naturalBrown: '#7A4E2D',
  skinWarm: '#D99B72',
  cream: '#FAF6EE',
  steelLight: '#E3E9E6',
  steelDark: '#8B9A93',
  emerald: '#00684D',
  forest: '#152621',
  charcoal: '#152621',
} as const;

export const FontFamily = {
  regular: 'Poppins_400Regular',
  medium: 'Poppins_500Medium',
  semiBold: 'Poppins_600SemiBold',
  bold: 'Poppins_700Bold',
} as const;

export const Typography = {
  headingLg: {
    fontFamily: FontFamily.bold,
    fontSize: 28,
    lineHeight: 38,
    letterSpacing: -0.6,
  },
  headingMd: {
    fontFamily: FontFamily.semiBold,
    fontSize: 26,
    lineHeight: 35,
    letterSpacing: -0.8,
  },
  title: {
    fontFamily: FontFamily.semiBold,
    fontSize: 20,
    lineHeight: 28,
    letterSpacing: -0.4,
  },
  subtitle: {
    fontFamily: FontFamily.medium,
    fontSize: 16,
    lineHeight: 24,
  },
  body: {
    fontFamily: FontFamily.regular,
    fontSize: 15,
    lineHeight: 23,
  },
  bodyMedium: {
    fontFamily: FontFamily.medium,
    fontSize: 15,
    lineHeight: 23,
  },
  caption: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    lineHeight: 19,
  },
  label: {
    fontFamily: FontFamily.semiBold,
    fontSize: 15,
    lineHeight: 22,
  },
  button: {
    fontFamily: FontFamily.semiBold,
    fontSize: 16,
    lineHeight: 22,
  },
} as const;

export const Spacing = {
  xxs: 4,
  xs: 8,
  sm: 12,
  md: 16,
  lg: 20,
  xl: 24,
  xxl: 32,
  xxxl: 40,
} as const;

export const Radii = {
  sm: 10,
  md: 15,
  button: 17,
  input: 15,
  card: 19,
  cardLg: 26,
  pill: 999,
} as const;

export const DimensionsToken = {
  horizontalPadding: 22,
  maxContentWidth: 500,
  buttonHeight: 56,
  inputHeight: 55,
  minTouchTarget: 48,
} as const;

export const Shadows = {
  subtle: Platform.select({
    ios: {
      shadowColor: '#081C18',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.04,
      shadowRadius: 6,
    },
    android: {
      elevation: 1,
    },
    default: {
      shadowColor: '#081C18',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.04,
      shadowRadius: 6,
    },
  }),
  card: Platform.select({
    ios: {
      shadowColor: '#081C18',
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.08,
      shadowRadius: 14,
    },
    android: {
      elevation: 3,
    },
    default: {
      shadowColor: '#081C18',
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.08,
      shadowRadius: 14,
    },
  }),
} as const;

export const Motion = {
  press: 120,
  selection: 190,
  entrance: 195,
  progress: 260,
  completion: 550,
  brandTotal: 850,
} as const;
