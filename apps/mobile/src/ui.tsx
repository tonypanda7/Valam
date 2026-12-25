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
import { ArrowLeft, ArrowRight, ChevronRight, Sprout, LucideIcon } from 'lucide-react-native'
export const colors = {
  paper: '#faf9f3',
  ink: '#12392e',
  pine: '#145944',
  soft: '#e7eee5',
  muted: '#64766d',
  line: '#dce3d9',
  green: '#107657',
}
export const type = {
  text: 'DMSans_500Medium',
  bold: 'DMSans_700Bold',
  serif: 'Fraunces_500Medium',
  logo: 'Fraunces_700Bold',
}
export const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  text: { fontFamily: type.text, color: colors.ink, fontSize: 15 },
  bold: { fontFamily: type.bold },
  title: { fontSize: 34, fontFamily: type.serif, letterSpacing: -1.4, lineHeight: 39 },
  amount: { fontSize: 51, fontFamily: type.serif, letterSpacing: -2 },
  sub: { fontSize: 14, lineHeight: 21, color: colors.muted },
  circle: {
    width: 40,
    height: 40,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.soft,
  },
  button: {
    minHeight: 54,
    borderRadius: 18,
    backgroundColor: colors.pine,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    paddingHorizontal: 12,
  },
  card: { padding: 18, backgroundColor: colors.soft, borderRadius: 20, gap: 10 },
  input: {
    fontFamily: type.text,
    color: colors.ink,
    backgroundColor: '#fffef9',
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 15,
    paddingHorizontal: 15,
    height: 53,
    fontSize: 16,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    minHeight: 66,
    borderBottomColor: colors.line,
    borderBottomWidth: 1,
  },
})
export function T({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[s.text, style]}>{children}</Text>
}
export function Brand() {
  return (
    <View style={s.row}>
      <Sprout color={colors.pine} size={30} />
      <T style={{ fontFamily: type.logo, fontSize: 29, letterSpacing: -1.3 }}>Valam</T>
    </View>
  )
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
  const content = <Icon size={20} color={colors.ink} />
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
    <View style={[s.between, { marginBottom: 22 }]}>
      <Dot label="Back" icon={ArrowLeft} onPress={back} />
      <T style={[s.bold, { fontSize: 18 }]}>{name}</T>
      <View style={{ width: 40 }} />
    </View>
  )
}
export function Button({
  label,
  action,
  icon: Icon = ArrowRight,
  disabled = false,
}: {
  label: string
  action: () => void
  icon?: LucideIcon
  disabled?: boolean
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={action}
      style={({ pressed }) => [s.button, { opacity: disabled || pressed ? 0.65 : 1 }]}
    >
      <T style={[s.bold, { color: 'white', fontSize: 16 }]}>{label}</T>
      <Icon size={18} color="white" />
    </Pressable>
  )
}
export function Link({ label, action }: { label: string; action: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      style={{ paddingVertical: 13, alignItems: 'center' }}
      onPress={action}
    >
      <T style={[s.bold, { fontSize: 14 }]}>{label}</T>
    </Pressable>
  )
}
export function Field({ label, ...props }: TextInputProps & { label: string }) {
  return (
    <View style={{ gap: 7, marginBottom: 15 }}>
      <T style={[s.bold, { fontSize: 13 }]}>{label}</T>
      <TextInput
        style={s.input}
        accessibilityLabel={label}
        placeholderTextColor={colors.muted}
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
  return (
    <Pressable disabled={!action} onPress={action} style={s.item}>
      <Dot icon={icon} />
      <View style={{ flex: 1 }}>
        <T style={s.bold}>{title}</T>
        <T style={[s.sub, { fontSize: 12 }]}>{hint}</T>
      </View>
      {value ? <T style={s.bold}>{value}</T> : <ChevronRight size={17} color={colors.pine} />}
    </Pressable>
  )
}
export function Note({ value }: { value: string }) {
  return value ? <T style={{ marginVertical: 10, color: '#9a3e2d' }}>{value}</T> : null
}
