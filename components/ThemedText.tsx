import React from 'react';
import { StyleSheet, Text, type TextProps, type TextStyle } from 'react-native';

import { useThemeColor } from '@/hooks/useThemeColor';
import { fontFamilyFor, hasUrdu, urduLineHeight } from '@/utils/styles';

export type ThemedTextProps = TextProps & {
  lightColor?: string;
  darkColor?: string;
  type?: 'default' | 'title' | 'defaultSemiBold' | 'subtitle' | 'link';
};

const textOf = (children: React.ReactNode): string =>
  React.Children.toArray(children).map((c) => (typeof c === 'string' || typeof c === 'number' ? String(c) : '')).join('');

export function ThemedText({
  style,
  lightColor,
  darkColor,
  type = 'default',
  children,
  ...rest
}: ThemedTextProps) {
  const color = useThemeColor({ light: lightColor, dark: darkColor }, 'text');
  const flat: TextStyle = StyleSheet.flatten([styles[type], style]) ?? {};

  // Pick Inter or Nastaliq by the script of the text itself, and map fontWeight to a real
  // font file (Android ignores fontWeight on custom fonts).
  const urdu = hasUrdu(textOf(children));
  const fontSize = flat.fontSize ?? 15;
  const font = flat.fontFamily
    ? {}
    : {
        fontFamily: fontFamilyFor(flat.fontWeight, urdu),
        fontWeight: 'normal' as const,
        // Nastaliq is very tall: never let a line box be shorter than the font, or Android clips it
        ...(urdu ? { lineHeight: Math.max(flat.lineHeight ?? 0, urduLineHeight(fontSize)) } : {}),
      };

  return (
    <Text style={[{ color }, flat, font]} {...rest}>
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  default: {
    fontSize: 15,
  },
  defaultSemiBold: {
    fontSize: 15,
    fontWeight: '600',
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 20,
    fontWeight: '700',
  },
  link: {
    fontSize: 15,
    color: '#047857',
  },
});
