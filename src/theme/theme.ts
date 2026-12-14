import type { ViewStyle } from 'react-native';

export const colors = {
  background: '#FAFBD1',
  raspberry: '#CC4A66',
  deep: '#A8344F',
  ink: '#6E1F33',
  milk: '#FFFEF5',
  mousse: '#F0F1B8',
  tint: '#F6DCE0',
} as const;

export const fonts = {
  display: 'PlayfairDisplay-Regular',
  displaySemi: 'PlayfairDisplay-SemiBold',
  italic: 'PlayfairDisplay-Italic',
  ui: 'Manrope-Regular',
  uiMedium: 'Manrope-Medium',
  uiSemi: 'Manrope-SemiBold',
  uiBold: 'Manrope-Bold',
} as const;

export const cardShadow: ViewStyle = {
  shadowColor: colors.ink,
  shadowOpacity: 0.18,
  shadowRadius: 22,
  shadowOffset: { width: 0, height: 12 },
  elevation: 8,
};

export const softShadow: ViewStyle = {
  shadowColor: colors.ink,
  shadowOpacity: 0.12,
  shadowRadius: 10,
  shadowOffset: { width: 0, height: 4 },
  elevation: 3,
};
