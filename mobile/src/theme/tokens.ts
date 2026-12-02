import type { CurrencyCode } from '../domain/math';

export type ThemePreference = 'system' | 'light' | 'dark';

export interface ThemeColors {
  background: string;
  surface: string;
  surfaceMuted: string;
  primary: string;
  primaryText: string;
  secondary: string;
  secondaryText: string;
  text: string;
  textMuted: string;
  border: string;
  danger: string;
  dangerSurface: string;
  warning: string;
  warningSurface: string;
  successSurface: string;
}

export const LIGHT_COLORS: ThemeColors = {
  background: '#F7F5F0',
  surface: '#FFFFFF',
  surfaceMuted: '#EFECE4',
  primary: '#1B5E20',
  primaryText: '#FFFFFF',
  secondary: '#9C5A1A',
  secondaryText: '#FFFFFF',
  text: '#1A1C19',
  textMuted: '#5C615A',
  border: '#DDD8CE',
  danger: '#C62828',
  dangerSurface: '#FDECEA',
  warning: '#B45309',
  warningSurface: '#FEF3C7',
  successSurface: '#E8F5E9',
};

export const DARK_COLORS: ThemeColors = {
  background: '#121412',
  surface: '#1C201C',
  surfaceMuted: '#252B25',
  primary: '#66BB6A',
  primaryText: '#0B1A0D',
  secondary: '#E09F3E',
  secondaryText: '#0B1A0D',
  text: '#F2F4F0',
  textMuted: '#A4ABA2',
  border: '#2E352E',
  danger: '#EF5350',
  dangerSurface: '#331B1B',
  warning: '#F59E0B',
  warningSurface: '#3B2806',
  successSurface: '#19301C',
};

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
} as const;

export const RADIUS = {
  sm: 8,
  md: 12,
  lg: 16,
  pill: 999,
} as const;

export function formatCurrencySymbol(code: CurrencyCode): string {
  return code === 'BDT' ? '৳' : '₹';
}
