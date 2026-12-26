import React, { createContext, useId } from 'react'
import {
  Platform,
  Pressable,
  useWindowDimensions,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type TextProps,
  type ViewStyle,
  type ScrollViewProps,
} from 'react-native'
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Defs, Path, RadialGradient, Rect, Stop } from 'react-native-svg'
import { BLUE, YELLOW, fonts } from '../theme/color'
import { useTheme } from '../theme/ThemeContext'
import type { Summary } from '../data'

// Screens share the signed-in ledger already loaded by the app.
export const LedgerView = createContext<Summary | undefined>(undefined)

const paths = {
  home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z',
  activity: 'M8 6h12M8 12h12M8 18h12M4 6h0M4 12h0M4 18h0',
  insights: 'M5 20v-8M12 20V4M19 20v-11',
  budget: 'M3 7h17v12H3zM15 13h2M3 7l12-3v3',
  add: 'M12 5v14M5 12h14',
  sync: 'M20 6v5h-5M4 18v-5h5M6 9a7 7 0 0 1 12 0M18 15a7 7 0 0 1-12 0',
  imp: 'M12 15V4M7 9l5-5 5 5M4 20h16',
  ask: 'M4 5h16v11H9l-5 4z',
}
export type IconName = keyof typeof paths
export function Icon({ name, color, size = 21 }: { name: IconName; color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d={paths[name]}
        stroke={color}
        strokeWidth={size === 30 ? 1.4 : 1.6}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </Svg>
  )
}

function Glow({
  radius,
  color,
  opacity,
  position,
}: {
  radius: number
  color: string
  opacity: number
  position: ViewStyle
}) {
  const id = 'glow' + useId().replace(/[^a-z0-9]/gi, '')
  return (
    <View style={[{ position: 'absolute', marginLeft: -radius, marginTop: -radius }, position]}>
      <Svg width={2 * radius} height={2 * radius}>
        <Defs>
          <RadialGradient id={id} cx="50%" cy="50%" rx="50%" ry="50%">
            <Stop offset="0" stopColor={color} stopOpacity={opacity} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </View>
  )
}

export function Backdrop() {
  const { colors } = useTheme()
  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { overflow: 'hidden', backgroundColor: colors.background }]}
    >
      <Glow radius={180} color="#ffff78" opacity={0.85} position={{ left: '105%', top: 0 }} />
      <Glow radius={160} color={BLUE} opacity={0.17} position={{ left: '-8%', top: '46%' }} />
    </View>
  )
}

export const layout = StyleSheet.create({
  page: { paddingTop: 24, paddingHorizontal: 22, paddingBottom: 120, gap: 28 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  center: { alignItems: 'center', justifyContent: 'center' },
  col: { gap: 4 },
  section: { gap: 12 },
  card: { borderRadius: 22, padding: 18, gap: 12 },
  input: {
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontFamily: fonts.body,
    fontWeight: '300',
    fontSize: 15,
  },
  button: {
    borderRadius: 12,
    minHeight: 44,
    minWidth: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
export function Page({ children, contentContainerStyle, ...rest }: ScrollViewProps) {
  const insets = useSafeAreaInsets()
  return (
    <SafeAreaView edges={['top']} style={{ flex: 1 }}>
      <Backdrop />
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          layout.page,
          { paddingBottom: 120 + insets.bottom },
          contentContainerStyle,
        ]}
        {...rest}
      >
        {children}
      </ScrollView>
    </SafeAreaView>
  )
}
const type = StyleSheet.create({
  body: { fontSize: 15, lineHeight: 18, fontWeight: '300', fontFamily: fonts.body },
  small: { fontSize: 13, lineHeight: 16 },
  heading: { fontSize: 22, lineHeight: 26, fontWeight: '500', fontFamily: fonts.display },
  hero: { fontSize: 46, lineHeight: 51, fontWeight: '600', fontFamily: fonts.display },
  bold: { fontWeight: '600' },
})
export function Label({ kind = 'body', style, ...props }: TextProps & { kind?: keyof typeof type }) {
  const { colors } = useTheme()
  return (
    <Text
      style={[
        type.body,
        type[kind],
        {
          fontVariant: ['tabular-nums'],
          color: kind === 'small' ? colors.mutedForeground : colors.foreground,
        },
        style,
      ]}
      {...props}
    />
  )
}
export function Heading({ children, back }: { children: React.ReactNode; back?: () => void }) {
  const { colors } = useTheme()
  const title = (
    <Label accessibilityRole="header" kind="heading" style={{ textAlign: 'center' }}>
      {children}
    </Label>
  )
  return back ? (
    <View style={layout.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Back"
        onPress={back}
        style={[layout.button, { backgroundColor: colors.muted }]}
      >
        <Label>‹</Label>
      </Pressable>
      {title}
      <View style={{ width: 44 }} />
    </View>
  ) : (
    title
  )
}
export function Hero({
  label,
  value,
  large = false,
}: {
  label: string
  value: string
  large?: boolean
}) {
  const available = Math.min(420, useWindowDimensions().width) - 44
  const size = Math.min(large ? 54 : 46, available / (value.length * 0.63))
  return (
    <View style={{ alignItems: 'center', gap: large ? 10 : 4 }}>
      <Label kind="small">{label}</Label>
      <Label
        kind="hero"
        numberOfLines={1}
        adjustsFontSizeToFit
        style={[
          { maxWidth: '100%' },
          large && { fontSize: 54, lineHeight: 59 },
          Platform.OS === 'web' && { fontSize: size },
        ]}
      >
        {value}
      </Label>
    </View>
  )
}
export function Action({
  children,
  onPress,
  disabled,
}: {
  children: React.ReactNode
  onPress: () => void
  disabled?: boolean
}) {
  const { colors } = useTheme()
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [layout.button, { opacity: pressed || disabled ? 0.6 : 1 }]}
    >
      <Label kind="bold" style={{ color: colors.primary }}>
        {children}
      </Label>
    </Pressable>
  )
}
export function Pills<T extends string>({
  items,
  selected,
  onSelect,
  format,
}: {
  items: readonly T[]
  selected?: T
  onSelect: (v: T) => void
  format?: (v: T) => string
}) {
  const { colors } = useTheme()
  return (
    <View style={layout.row}>
      {items.map((v) => (
        <Pressable
          key={v}
          accessibilityRole="button"
          accessibilityState={{ selected: selected === v }}
          onPress={() => onSelect(v)}
          style={[layout.button, { flex: 1, backgroundColor: selected === v ? YELLOW : colors.muted }]}
        >
          <Label
            numberOfLines={1}
            adjustsFontSizeToFit
            style={selected === v && { color: BLUE, fontWeight: '600' }}
          >
            {format ? format(v) : v}
          </Label>
        </Pressable>
      ))}
    </View>
  )
}
export function Bar({ fraction }: { fraction: number }) {
  const { colors } = useTheme()
  return (
    <View style={{ height: 8, borderRadius: 8, backgroundColor: colors.muted }}>
      <View
        style={{
          height: 8,
          borderRadius: 8,
          backgroundColor: colors.primary,
          width: `${Math.max(0, Math.min(fraction || 0, 1)) * 100}%`,
        }}
      />
    </View>
  )
}
type TileProps = {
  title: string
  subtitle?: string
  icon?: IconName
  accent?: 'primary' | 'yellow'
  wide?: boolean
  onPress: () => void
}
export function Tile({ title, subtitle, icon, accent, wide, onPress }: TileProps) {
  const { colors } = useTheme()
  const compact = useWindowDimensions().width < 385
  const color =
    accent === 'primary' ? colors.primaryForeground : accent === 'yellow' ? BLUE : colors.foreground
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        flex: wide ? 2 : 1,
        flexBasis: wide ? 1 : 0,
        minHeight: 100,
        opacity: pressed ? 0.85 : 1,
        backgroundColor:
          accent === 'primary' ? colors.primary : accent === 'yellow' ? YELLOW : colors.card,
      })}
    >
      <View
        style={{
          flex: 1,
          justifyContent: 'space-between',
          paddingVertical: 14,
          paddingHorizontal: compact ? 9 : 14,
        }}
      >
        <View style={layout.col}>
          <Label kind="bold" style={{ color, lineHeight: 19, fontSize: compact ? 14 : 15 }}>
            {title}
          </Label>
          {!!icon && !!subtitle && (
            <Label kind="small" style={{ color, fontSize: compact ? 12 : 13 }}>
              {subtitle}
            </Label>
          )}
        </View>
        {icon ? (
          <View style={{ alignSelf: 'flex-end' }}>
            <Icon name={icon} size={30} color={color} />
          </View>
        ) : (
          <Label style={{ color }}>{subtitle}</Label>
        )}
      </View>
    </Pressable>
  )
}
export function Grid({ children }: { children: React.ReactNode }) {
  const { colors } = useTheme()
  return (
    <View
      style={{
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: 22,
        overflow: 'hidden',
        backgroundColor: colors.border,
        gap: 1,
      }}
    >
      {children}
    </View>
  )
}
export function GridRow({ children }: { children: React.ReactNode }) {
  return <View style={{ flexDirection: 'row', gap: 1 }}>{children}</View>
}
