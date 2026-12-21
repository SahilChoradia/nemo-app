import { useColorScheme } from 'react-native';
import { useAuthStore } from '../store/useAuthStore';

export const LIGHT_COLORS = {
  mode: 'light',
  bg: '#FFF7EF',
  ink: '#12332B',
  muted: '#58726A',
  mint: '#3DDBB5',
  mintSoft: '#E2F8F2',
  mintDeep: '#0D9A78',
  danger: '#D9573A',
  dangerSoft: '#FDECE8',
  card: '#FFFFFF',
  heroBg: '#12332B',
  heroInner: '#1B463B',
  heroText: '#FFF7EF',
  heroMuted: '#A8C7BE',
  border: '#E9DFD2',
  inputBg: '#FAF4EC',
  shadow: '#12332B',
  tabBg: '#FFFFFF',
};

export const DARK_COLORS = {
  mode: 'dark',
  bg: '#0D1E19',
  ink: '#F4EFE7',
  muted: '#9EB8AF',
  mint: '#3DDBB5',
  mintSoft: '#16382F',
  mintDeep: '#3DDBB5',
  danger: '#E87055',
  dangerSoft: '#3A1E19',
  card: '#152A24',
  heroBg: '#1A362E',
  heroInner: '#23463C',
  heroText: '#F4EFE7',
  heroMuted: '#9FC1B7',
  border: '#244038',
  inputBg: '#1B332C',
  shadow: '#000000',
  tabBg: '#11231E',
};

export const FONTS = {
  regular: 'Nunito_400Regular',
  semiBold: 'Nunito_600SemiBold',
  bold: 'Nunito_700Bold',
  extraBold: 'Nunito_800ExtraBold',
};

export function useTheme() {
  const system = useColorScheme();
  const pref = useAuthStore((s) => s.themePreference);
  const resolved = pref === 'system' ? system : pref;
  const colors = resolved === 'dark' ? DARK_COLORS : LIGHT_COLORS;
  return { colors, isDark: colors.mode === 'dark', fonts: FONTS };
}
