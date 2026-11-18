/**
 * ReelGuard Design Tokens
 * Derived from PRD.md Section 5.1 and ReelGuard_Clickable_Prototype_v1.html
 */

export const colors = {
  ink: '#172821',
  inkLight: '#243b31',
  muted: '#74827B',
  mutedLight: '#9AA69F',
  line: '#E7ECE8',
  lineDark: '#D8E3DC',
  canvas: '#EEF2EF',
  canvasSubtle: '#F4F7F4',
  paper: '#FFFFFF',
  paperSoft: '#FBFDFB',
  paperHover: '#F2F6F3',

  // Semantic & Accents
  green: '#167A59',
  greenDark: '#0f5840',
  greenSoft: '#E6F4ED',
  greenPill: '#EFF8F2',
  mint: '#DFF2E8',
  lime: '#D9EF8B',

  amber: '#F3B64E',
  amberDark: '#A87417',
  amberBg: '#FFF5DF',
  amberBorder: '#FDE4B0',

  red: '#B94A45',
  redDark: '#8B2C27',
  redBg: '#FFF0EE',
  redBorder: '#F9C8C5',

  blue: '#4D7590',
  blueDark: '#2F5068',
  blueBg: '#EAF2F7',

  // Dark card gradient colors (allowance card)
  darkCardBg: '#172821',
  darkCardBorder: 'rgba(255, 255, 255, 0.12)',
  darkCardText: '#FFFFFF',
  darkCardMuted: '#BDCCC4',
  darkCardSubtle: '#8CA196',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const radius = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 18,
  xxl: 24,
  full: 9999,
} as const;

export const typography = {
  family: 'System',
  sizes: {
    hero: 32,
    h1: 24,
    h2: 18,
    h3: 15,
    body: 13,
    small: 11,
    micro: 9,
  },
  weights: {
    regular: '400' as const,
    medium: '500' as const,
    semiBold: '600' as const,
    bold: '700' as const,
    extraBold: '800' as const,
    black: '900' as const,
  },
  lineHeights: {
    hero: 38,
    h1: 30,
    h2: 24,
    h3: 20,
    body: 18,
    small: 15,
    micro: 12,
  },
} as const;

export const shadows = {
  card: {
    shadowColor: '#172821',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  elevated: {
    shadowColor: '#172821',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 4,
  },
  modal: {
    shadowColor: '#172821',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.16,
    shadowRadius: 28,
    elevation: 8,
  },
} as const;

