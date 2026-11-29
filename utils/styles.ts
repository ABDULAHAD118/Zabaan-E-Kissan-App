import { Colors, ColorScheme } from '@/constants/Colors';

// ── Tokens ───────────────────────────────────────────────────────────────────
export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
};

export const radius = {
  sm: 10,
  md: 14,
  lg: 20,
  xl: 28,
  pill: 999,
};

// Font families loaded in app/_layout.tsx. Urdu script gets Nastaliq, everything else Inter.
export const fonts = {
  latin: {
    regular: 'Inter_400Regular',
    medium: 'Inter_500Medium',
    semibold: 'Inter_600SemiBold',
    bold: 'Inter_700Bold',
  },
  urdu: {
    regular: 'NotoNastaliqUrdu_400Regular',
    medium: 'NotoNastaliqUrdu_500Medium',
    semibold: 'NotoNastaliqUrdu_600SemiBold',
    bold: 'NotoNastaliqUrdu_700Bold',
  },
};

const URDU_RE = /[؀-ۿݐ-ݿﭐ-﷿ﹰ-﻿]/;
export const hasUrdu = (text: string) => URDU_RE.test(text);

/** Noto Nastaliq's own line box is 2.5em (hhea 1904 + 596 / 1000); any less and Android cuts the tall letters. */
export const URDU_LINE_HEIGHT = 2.5;
export const urduLineHeight = (fontSize: number) => Math.ceil(fontSize * URDU_LINE_HEIGHT);

export const fontFamilyFor = (weight: string | number | undefined, urdu: boolean) => {
  const set = urdu ? fonts.urdu : fonts.latin;
  const w = weight === 'bold' ? 700 : Number(weight) || 400;
  if (w >= 700) return set.bold;
  if (w >= 600) return set.semibold;
  if (w >= 500) return set.medium;
  return set.regular;
};

export const getColor = (colorScheme: ColorScheme, colorKey: keyof typeof Colors.light) => {
  return Colors[colorScheme][colorKey];
};

export const getShadow = (colorScheme: ColorScheme) => ({
  shadowColor: getColor(colorScheme, 'shadow'),
  shadowOffset: { width: 0, height: 4 },
  shadowOpacity: colorScheme === 'dark' ? 0.3 : 0.06,
  shadowRadius: 12,
  elevation: 2,
});

// ── Common style combinations ────────────────────────────────────────────────
export const getHeaderStyle = (colorScheme: ColorScheme) => ({
  paddingTop: 56,
  paddingHorizontal: spacing.md,
  paddingBottom: spacing.sm,
  backgroundColor: getColor(colorScheme, 'background'),
});

export const getCardStyle = (colorScheme: ColorScheme) => ({
  borderRadius: radius.lg,
  padding: spacing.md,
  marginBottom: 12,
  borderWidth: 1,
  backgroundColor: getColor(colorScheme, 'card'),
  borderColor: getColor(colorScheme, 'border'),
});

export const getButtonStyle = (colorScheme: ColorScheme, variant: 'primary' | 'secondary' | 'outline' = 'primary') => {
  const baseStyle = {
    minHeight: 52,
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderRadius: radius.md,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  };

  switch (variant) {
    case 'primary':
      return { ...baseStyle, backgroundColor: getColor(colorScheme, 'primary') };
    case 'secondary':
      return { ...baseStyle, backgroundColor: getColor(colorScheme, 'buttonSecondary') };
    case 'outline':
      return {
        ...baseStyle,
        backgroundColor: 'transparent',
        borderWidth: 1.5,
        borderColor: getColor(colorScheme, 'primary'),
      };
    default:
      return baseStyle;
  }
};

export const getInputStyle = (colorScheme: ColorScheme) => ({
  borderRadius: radius.md,
  paddingHorizontal: spacing.md,
  paddingVertical: 12,
  borderWidth: 1,
  fontSize: 16,
  fontFamily: fonts.latin.regular,
  backgroundColor: getColor(colorScheme, 'input'),
  borderColor: getColor(colorScheme, 'inputBorder'),
  color: getColor(colorScheme, 'text'),
});

export const getTextStyle = (colorScheme: ColorScheme, variant: 'title' | 'subtitle' | 'heading' | 'body' | 'caption' | 'small' = 'body') => {
  const color = getColor(colorScheme, 'text');
  switch (variant) {
    case 'title':
      return { color, fontSize: 26, fontWeight: '700' as const };
    case 'subtitle':
      return { color, fontSize: 20, fontWeight: '600' as const };
    case 'heading':
      return { color, fontSize: 17, fontWeight: '600' as const };
    case 'body':
      return { color, fontSize: 15, fontWeight: '400' as const };
    case 'caption':
      return { color: getColor(colorScheme, 'textSecondary'), fontSize: 13, fontWeight: '400' as const };
    case 'small':
      return { color: getColor(colorScheme, 'textSecondary'), fontSize: 12, fontWeight: '400' as const };
    default:
      return { color };
  }
};

export const getContainerStyle = (colorScheme: ColorScheme) => ({
  flex: 1,
  backgroundColor: getColor(colorScheme, 'background'),
});

export const getSpacing = (size: keyof typeof spacing) => spacing[size];
