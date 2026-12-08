import { Platform, type TextStyle } from 'react-native';

export const colors = {
  bg: '#FFFFFF',
  surface: '#F5F6FA',
  surfaceAlt: '#EEF0F6',
  ink: '#151A2D',
  inkSoft: '#3A4160',
  muted: '#6E7591',
  border: '#E3E6EF',
  primary: '#2F6BFF',
  primaryDark: '#1F4FD1',
  success: '#1FA463',
  successBg: '#E6F7EE',
  danger: '#E5484D',
  dangerBg: '#FDECEC',
  warning: '#F5A524',
  warningBg: '#FFF5E1',
  white: '#FFFFFF',
  paper: '#FFFDF7',
  gridLine: '#E9ECF4',
} as const;

/** Each course has its own accent, like chapters in a book. */
export const accents = {
  orange: { main: '#FF7A2F', soft: '#FFF0E6', dark: '#C9540F' },
  violet: { main: '#7B5CFA', soft: '#F1EDFF', dark: '#5636D6' },
  teal: { main: '#12A594', soft: '#E3F7F4', dark: '#0B7A6D' },
  blue: { main: '#2F6BFF', soft: '#E9F0FF', dark: '#1F4FD1' },
  pink: { main: '#E5487F', soft: '#FDEAF1', dark: '#B42A5D' },
  indigo: { main: '#4F46E5', soft: '#EEEDFD', dark: '#3730A3' },
} as const;

export type AccentName = keyof typeof accents;
export type Accent = (typeof accents)[AccentName];

export const fonts = {
  regular: 'Nunito_400Regular',
  medium: 'Nunito_600SemiBold',
  bold: 'Nunito_700Bold',
  heavy: 'Nunito_800ExtraBold',
  black: 'Nunito_900Black',
  /** For formulas and numbers: tabular, calm. */
  math: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }) as string,
} as const;

export const radius = { sm: 10, md: 16, lg: 22, xl: 28, pill: 999 } as const;
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const type = {
  display: { fontFamily: fonts.black, fontSize: 30, lineHeight: 36, color: colors.ink },
  h1: { fontFamily: fonts.heavy, fontSize: 24, lineHeight: 30, color: colors.ink },
  h2: { fontFamily: fonts.heavy, fontSize: 19, lineHeight: 25, color: colors.ink },
  body: { fontFamily: fonts.regular, fontSize: 17, lineHeight: 25, color: colors.ink },
  bodyBold: { fontFamily: fonts.bold, fontSize: 17, lineHeight: 25, color: colors.ink },
  small: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 19, color: colors.muted },
  caption: { fontFamily: fonts.bold, fontSize: 12, lineHeight: 16, color: colors.muted, letterSpacing: 0.6 },
} satisfies Record<string, TextStyle>;

export const shadow = Platform.select({
  web: { boxShadow: '0 2px 10px rgba(21,26,45,0.08)' },
  default: {
    shadowColor: '#151A2D',
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
}) as object;
