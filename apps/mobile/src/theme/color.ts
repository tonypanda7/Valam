import { Platform } from 'react-native'

export const BLUE = '#0f52ba'
export const YELLOW = '#ffff99'
export const lightColors = {
  background: '#ffffff',
  card: '#ffffff',
  foreground: '#101a33',
  mutedForeground: '#4d5a7a',
  muted: '#eef3fc',
  border: '#cbd9f3',
  primary: BLUE,
  primaryForeground: '#ffffff',
  line: BLUE,
  glass: 'rgba(255,255,255,.6)',
  outside: '#eef1f6',
}
export const darkColors = {
  background: '#0b1226',
  card: '#111b36',
  foreground: '#f4f6ff',
  mutedForeground: '#b4bfdc',
  muted: '#1b2849',
  border: '#425c94',
  primary: '#9dbcff',
  primaryForeground: '#0b1226',
  line: '#5b7fd0',
  glass: 'rgba(17,27,54,.65)',
  outside: '#05080f',
}

const body = Platform.select({
  web: '"Pilcrow Rounded Regular", "PilcrowRounded-Regular", ui-rounded, system-ui, sans-serif',
  ios: 'System',
  default: 'sans-serif',
})
export const fonts = {
  display:
    Platform.OS === 'web' ? '"Roundo Medium", "Roundo-Medium", ui-rounded, system-ui, sans-serif' : body,
  body,
  bodyMedium: body,
  bodySemi: body,
  bodyBold: body,
  mono: body,
  monoSemi: body,
}
