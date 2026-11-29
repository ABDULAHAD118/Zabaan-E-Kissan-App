/**
 * "Mint Leaf" palette for Zabaan-e-Kissan: soft mint surfaces, jade green actions,
 * light mint highlights. Light and dark share the same keys.
 */

export const Colors = {
  light: {
    primary: '#04875F', // jade; darkened from #059669 so white text passes 4.5:1
    primaryLight: '#10B981',
    primaryDark: '#047857',

    secondary: '#10B981',
    secondaryLight: '#6EE7B7',
    secondaryDark: '#047857',

    accent: '#6EE7B7',
    accentLight: '#A7F3D0',
    accentDark: '#34D399',
    onAccent: '#053B2A',

    success: '#047857',
    warning: '#B7791F',
    error: '#C2412D',
    info: '#2B6CB0',

    // Soft tints for badges and banners, with their matching text color
    successSoft: '#D1FAE5',
    onSuccessSoft: '#065F46',
    errorSoft: '#FBE9E5',
    onErrorSoft: '#8A2A1A',
    warningSoft: '#FFF3DC',
    onWarningSoft: '#7A4E0A',

    background: '#ECFDF5',
    surface: '#FFFFFF',
    surfaceVariant: '#DDF5EA',
    card: '#FFFFFF',

    text: '#053B2A',
    textSecondary: '#3F6B5A',
    textTertiary: '#6B8C7E',

    outline: '#CDEFE0',
    outlineVariant: '#DDF2E8',
    border: '#CDEFE0',

    button: '#04875F',
    buttonText: '#FFFFFF',
    buttonSecondary: '#DDF5EA',
    buttonSecondaryText: '#065F46',

    highlight: '#D1FAE5',
    shadow: '#053B2A',
    overlay: 'rgba(3, 40, 28, 0.55)',

    input: '#FFFFFF',
    inputBorder: '#CDEFE0',
    inputFocus: '#04875F',

    link: '#047857',
    disabled: '#A3C4B6',
    divider: '#DDF2E8',
  },

  dark: {
    primary: '#34D399',
    primaryLight: '#6EE7B7',
    primaryDark: '#10B981',

    secondary: '#6EE7B7',
    secondaryLight: '#A7F3D0',
    secondaryDark: '#34D399',

    accent: '#6EE7B7',
    accentLight: '#A7F3D0',
    accentDark: '#34D399',
    onAccent: '#053B2A',

    success: '#34D399',
    warning: '#F0B454',
    error: '#F07A65',
    info: '#7AB3F0',

    successSoft: '#0F3D33',
    onSuccessSoft: '#A7F3D0',
    errorSoft: '#3A1F1A',
    onErrorSoft: '#F5B3A6',
    warningSoft: '#3A2E17',
    onWarningSoft: '#F5D28F',

    background: '#04201A',
    surface: '#0A2F27',
    surfaceVariant: '#10392F',
    card: '#0A2F27',

    text: '#E2FBF2',
    textSecondary: '#A3CFC0',
    textTertiary: '#6F9A8A',

    outline: '#164A3E',
    outlineVariant: '#164A3E',
    border: '#164A3E',

    button: '#34D399',
    buttonText: '#053B2A',
    buttonSecondary: '#10392F',
    buttonSecondaryText: '#D2F5E7',

    highlight: '#0F3D33',
    shadow: '#000000',
    overlay: 'rgba(0, 0, 0, 0.7)',

    input: '#0A2F27',
    inputBorder: '#164A3E',
    inputFocus: '#34D399',

    link: '#6EE7B7',
    disabled: '#3E5E54',
    divider: '#164A3E',
  }
} as const;

export type ColorScheme = keyof typeof Colors;
export type ColorKey = keyof typeof Colors.light;
