import React, { ReactNode } from 'react'
import {
  Pressable,
  Text,
  TextInput,
  StyleSheet,
  View,
  TextInputProps,
  TextStyle,
  StyleProp,
} from 'react-native'
import { ChevronRight, LucideIcon } from 'lucide-react-native'
import { useTheme } from './theme/ThemeContext'
import { fonts, lightColors, darkColors } from './theme/color'
import { Heading, Label, layout } from './components/Design'

function styles(colors: typeof lightColors) {
  return StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    between: layout.row,
    text: {
      fontFamily: fonts.body,
      color: colors.foreground,
      fontSize: 15,
      fontWeight: '300',
      fontVariant: ['tabular-nums'],
    },
    bold: { fontWeight: '600' },
    title: { fontFamily: fonts.display, fontSize: 22, fontWeight: '500', lineHeight: 26 },
    amount: { fontFamily: fonts.display, fontSize: 46, fontWeight: '600', lineHeight: 51 },
    sub: { fontSize: 13, lineHeight: 18, color: colors.mutedForeground },
    circle: { ...layout.center, width: 40, height: 40, borderRadius: 20, backgroundColor: colors.muted },
    button: {
      ...layout.button,
      minHeight: 52,
      backgroundColor: colors.primary,
      flexDirection: 'row',
      gap: 8,
      paddingHorizontal: 14,
    },
    card: { ...layout.card, backgroundColor: colors.muted },
    input: {
      ...layout.input,
      backgroundColor: colors.card,
      color: colors.foreground,
      borderColor: colors.line,
    },
    item: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
      minHeight: 58,
      borderBottomWidth: 1,
      borderBottomColor: colors.muted,
      paddingVertical: 6,
    },
  })
}
const light = styles(lightColors),
  dark = styles(darkColors)
export function useUI() {
  const { colors, dark: isDark } = useTheme()
  return { colors, s: isDark ? dark : light }
}
export function T({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  const { s } = useUI()
  return <Text style={[s.text, style]}>{children}</Text>
}
export function Brand() {
  return <Label kind="heading">Valam</Label>
}
export function Dot({
  icon: Icon,
  onPress,
  label,
}: {
  icon: LucideIcon
  onPress?: () => void
  label?: string
}) {
  const { s, colors } = useUI()
  const content = <Icon size={20} color={colors.foreground} />
  return onPress ? (
    <Pressable accessibilityRole="button" accessibilityLabel={label} style={s.circle} onPress={onPress}>
      {content}
    </Pressable>
  ) : (
    <View style={s.circle}>{content}</View>
  )
}
export function Header({ name, back }: { name: string; back: () => void }) {
  return (
    <View style={{ marginBottom: 28 }}>
      <Heading back={back}>{name}</Heading>
    </View>
  )
}
export function Button({
  label,
  action,
  icon: Icon,
  disabled = false,
}: {
  label: string
  action: () => void
  icon?: LucideIcon
  disabled?: boolean
}) {
  const { s, colors } = useUI()
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={action}
      style={({ pressed }) => [s.button, { opacity: disabled || pressed ? 0.65 : 1 }]}
    >
      <T style={[s.bold, { color: colors.primaryForeground, fontSize: 15 }]}>{label}</T>
      {Icon && <Icon size={18} color={colors.primaryForeground} />}
    </Pressable>
  )
}
export function Link({ label, action }: { label: string; action: () => void }) {
  const { s, colors } = useUI()
  return (
    <Pressable
      accessibilityRole="button"
      style={{ paddingVertical: 13, alignItems: 'center' }}
      onPress={action}
    >
      <T style={[s.bold, { fontSize: 15, color: colors.primary }]}>{label}</T>
    </Pressable>
  )
}
export function Field({
  label,
  hideLabel,
  ...props
}: TextInputProps & { label: string; hideLabel?: boolean }) {
  const { s, colors } = useUI()
  return (
    <View style={{ gap: 7, marginBottom: 15 }}>
      {!hideLabel && <T style={[s.bold, { fontSize: 13 }]}>{label}</T>}
      <TextInput
        style={s.input}
        accessibilityLabel={label}
        placeholderTextColor={colors.mutedForeground}
        {...props}
      />
    </View>
  )
}
export function Item({
  icon,
  title,
  hint,
  value,
  action,
}: {
  icon: LucideIcon
  title: string
  hint: string
  value?: string
  action?: () => void
}) {
  const { s, colors } = useUI()
  return (
    <Pressable disabled={!action} onPress={action} style={s.item}>
      <Dot icon={icon} />
      <View style={{ flex: 1 }}>
        <T style={s.bold}>{title}</T>
        <T style={[s.sub, { fontSize: 12 }]}>{hint}</T>
      </View>
      {value ? <T style={s.bold}>{value}</T> : <ChevronRight size={17} color={colors.primary} />}
    </Pressable>
  )
}
export function Note({ value }: { value: string }) {
  const { colors } = useUI()
  return value ? (
    <T style={{ marginVertical: 10, color: colors.foreground === '#101a33' ? '#9a3e2d' : '#ffbcb0' }}>
      {value}
    </T>
  ) : null
}
