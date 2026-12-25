import React, { useState, useCallback } from 'react'
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Alert, Platform } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useFocusEffect } from '@react-navigation/native'
import {
  Sun,
  Moon,
  Sparkles,
  CreditCard,
  RefreshCw,
  Bell,
  SlidersHorizontal,
  ChevronRight,
  Clock,
  LogOut,
} from 'lucide-react-native'
import { useAuth } from '../../hooks/useauth'
import { useTheme } from '../../theme/ThemeContext'
import { fonts, PINE } from '../../theme/color'
import { reviewAPI } from '../../services/api'

function SettingRow({
  icon: Icon,
  label,
  sub,
  badge,
  onPress,
  right,
  colors,
}: {
  icon: React.ComponentType<any>
  label: string
  sub?: string
  badge?: string
  onPress?: () => void
  right?: React.ReactNode
  colors: any
}) {
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={onPress ? 0.7 : 1}
      disabled={!onPress}
      style={[styles.row, { backgroundColor: colors.card, borderColor: colors.border }]}
    >
      <View style={[styles.iconBox, { backgroundColor: colors.muted }]}>
        <Icon size={18} color={colors.foreground} />
      </View>
      <View style={{ flex: 1, marginLeft: 12 }}>
        <Text style={[styles.bodyBold, { color: colors.foreground, fontFamily: fonts.bodySemi }]}>
          {label}
        </Text>
        {sub && (
          <Text
            style={[
              styles.caption,
              { color: colors.mutedForeground, marginTop: 2, fontFamily: fonts.body },
            ]}
          >
            {sub}
          </Text>
        )}
      </View>
      {right}
      {badge && (
        <View style={[styles.badge, { backgroundColor: PINE, marginLeft: 8 }]}>
          <Text style={styles.badgeText}>{badge}</Text>
        </View>
      )}
      {onPress && <ChevronRight size={16} color={colors.mutedForeground} style={{ marginLeft: 4 }} />}
    </TouchableOpacity>
  )
}

export default function SettingsScreen({ navigation }: any) {
  const { user, signOut, tools, revision } = useAuth()
  const { colors, dark, toggleDark } = useTheme()
  const [reviewCount, setReviewCount] = useState(0)

  const handleManualSmsSync = async () => {
    tools('SMS')
  }

  const fetchReviewCount = async () => {
    try {
      const res = await reviewAPI.getCount()
      setReviewCount(res.data.transactionsCount || 0)
    } catch (err) {
      console.log('Error fetching review count in settings:', err)
    }
  }

  useFocusEffect(
    useCallback(() => {
      fetchReviewCount()
    }, [revision]),
  )

  const handleSignOut = () => {
    if (Platform.OS === 'web') return signOut()
    Alert.alert('Sign Out', 'Are you sure you want to sign out of your account?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out',
        style: 'destructive',
        onPress: async () => {
          try {
            await signOut()
          } catch (err) {
            Alert.alert('Error', 'Failed to sign out')
          }
        },
      },
    ])
  }

  const dailyReviewTime = (user as any)?.dailyReviewTime || 'Not set'

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <ScrollView
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Text
          style={[
            styles.display,
            { color: colors.foreground, fontFamily: fonts.display, marginBottom: 20 },
          ]}
        >
          Settings
        </Text>

        {/* Profile */}
        <View
          style={[
            styles.row,
            { backgroundColor: colors.card, borderColor: colors.border, marginBottom: 20 },
          ]}
        >
          <View style={[styles.avatar, { backgroundColor: PINE }]}>
            <Text style={styles.avatarText}>{user?.name?.charAt(0).toUpperCase() || 'U'}</Text>
          </View>
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={[styles.bodyBold, { color: colors.foreground, fontFamily: fonts.bodySemi }]}>
              {user?.name || 'User'}
            </Text>
            <Text
              style={[
                styles.caption,
                { color: colors.mutedForeground, marginTop: 2, fontFamily: fonts.body },
              ]}
            >
              {user?.email || 'email@example.com'}
            </Text>
          </View>
        </View>

        {/* Appearance */}
        <Text style={[styles.sectionCaps, { color: colors.mutedForeground, fontFamily: fonts.bodyBold }]}>
          APPEARANCE
        </Text>
        <TouchableOpacity
          onPress={toggleDark}
          activeOpacity={0.7}
          style={[
            styles.row,
            { backgroundColor: colors.card, borderColor: colors.border, marginBottom: 16 },
          ]}
        >
          <View style={[styles.iconBox, { backgroundColor: colors.muted }]}>
            {dark ? (
              <Moon size={18} color={colors.foreground} />
            ) : (
              <Sun size={18} color={colors.foreground} />
            )}
          </View>
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={[styles.bodyBold, { color: colors.foreground, fontFamily: fonts.bodySemi }]}>
              Dark Mode
            </Text>
            <Text
              style={[
                styles.caption,
                { color: colors.mutedForeground, marginTop: 2, fontFamily: fonts.body },
              ]}
            >
              {dark ? 'Dark theme enabled' : 'Light theme enabled'}
            </Text>
          </View>
          <View style={[styles.toggle, { backgroundColor: dark ? '#107657' : colors.muted }]}>
            <View
              style={[
                styles.toggleThumb,
                { backgroundColor: '#ffffff', transform: [{ translateX: dark ? 22 : 2 }] },
              ]}
            />
          </View>
        </TouchableOpacity>

        {/* AI Classification */}
        <Text style={[styles.sectionCaps, { color: colors.mutedForeground, fontFamily: fonts.bodyBold }]}>
          AI CLASSIFICATION
        </Text>
        <TouchableOpacity
          onPress={() => navigation.navigate('Review')}
          activeOpacity={0.7}
          style={[
            styles.row,
            { backgroundColor: colors.card, borderColor: PINE + '30', marginBottom: 16 },
          ]}
        >
          <View style={[styles.iconBox, { backgroundColor: PINE + '18' }]}>
            <Sparkles size={18} color={PINE} />
          </View>
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={[styles.bodyBold, { color: colors.foreground, fontFamily: fonts.bodySemi }]}>
              AI Pending Review
            </Text>
            <Text
              style={[
                styles.caption,
                { color: colors.mutedForeground, marginTop: 2, fontFamily: fonts.body },
              ]}
            >
              Transactions needing your classification
            </Text>
          </View>
          {reviewCount > 0 && (
            <View style={[styles.badge, { backgroundColor: PINE, marginRight: 6 }]}>
              <Text style={styles.badgeText}>{reviewCount}</Text>
            </View>
          )}
          <ChevronRight size={16} color={colors.mutedForeground} />
        </TouchableOpacity>

        <SettingRow
          icon={CreditCard}
          label="Import statement"
          sub="PDF, CSV or Vision"
          onPress={() => tools('Import')}
          colors={colors}
        />
        <SettingRow
          icon={Clock}
          label="Import history"
          sub="Coverage and statement management"
          onPress={() => tools('Import history')}
          colors={colors}
        />
        <SettingRow
          icon={Sparkles}
          label="Ask Valam"
          sub="Search by text or voice"
          onPress={() => tools('Ask')}
          colors={colors}
        />
        <SettingRow
          icon={SlidersHorizontal}
          label="Spending plan"
          sub="Monthly limits and forecasts"
          onPress={() => tools('Plan')}
          colors={colors}
        />
        <SettingRow
          icon={CreditCard}
          label="Insights"
          sub="Spending breakdown"
          onPress={() => tools('Insights')}
          colors={colors}
        />
        {/* Accounts */}
        <Text style={[styles.sectionCaps, { color: colors.mutedForeground, fontFamily: fonts.bodyBold }]}>
          ACCOUNTS
        </Text>
        <SettingRow
          icon={CreditCard}
          label="Connected Accounts"
          sub="View and manage linked bank accounts"
          onPress={() => navigation.navigate('Accounts')}
          colors={colors}
        />
        <SettingRow
          icon={RefreshCw}
          label="Sync SMS"
          sub="Import transactions from bank SMS"
          onPress={handleManualSmsSync}
          colors={colors}
        />
        <SettingRow
          icon={Clock}
          label="Daily Review Time"
          sub="When you get notified to check transactions"
          onPress={() => tools('Daily review')}
          colors={colors}
          right={
            <Text
              style={[
                styles.caption,
                { color: colors.mutedForeground, marginRight: 6, fontFamily: fonts.bodyMedium },
              ]}
            >
              {dailyReviewTime}
            </Text>
          }
        />

        {/* Notifications */}
        <Text
          style={[
            styles.sectionCaps,
            { color: colors.mutedForeground, marginTop: 4, fontFamily: fonts.bodyBold },
          ]}
        >
          NOTIFICATIONS
        </Text>
        <SettingRow
          icon={Bell}
          label="Bills & Reminders"
          sub="Manage upcoming payments"
          onPress={() => navigation.navigate('Bills')}
          colors={colors}
        />

        {/* App */}
        <Text
          style={[
            styles.sectionCaps,
            { color: colors.mutedForeground, marginTop: 4, fontFamily: fonts.bodyBold },
          ]}
        >
          APP
        </Text>
        <SettingRow
          icon={SlidersHorizontal}
          label="Preferences"
          sub="Voice, language and privacy"
          onPress={() => tools('Profile')}
          colors={colors}
        />

        {/* Sign out — existing critical functionality, kept from prior UI */}
        <TouchableOpacity
          onPress={handleSignOut}
          activeOpacity={0.8}
          style={[styles.row, styles.signOut, { marginTop: 12 }]}
        >
          <View style={[styles.iconBox, { backgroundColor: '#fee2e2' }]}>
            <LogOut size={18} color="#ef4444" />
          </View>
          <Text
            style={[styles.bodyBold, { color: '#ef4444', marginLeft: 12, fontFamily: fonts.bodySemi }]}
          >
            Sign Out
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  scrollContent: { padding: 16, paddingBottom: 100 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginBottom: 8,
  },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  avatar: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#fff', fontSize: 18, fontWeight: '700' },
  badge: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
  badgeText: { fontSize: 10, fontWeight: '700', color: '#fff' },
  toggle: { width: 48, height: 26, borderRadius: 13, justifyContent: 'center' },
  toggleThumb: { width: 22, height: 22, borderRadius: 11, position: 'absolute' },
  signOut: { backgroundColor: '#fef2f2', borderColor: '#fee2e2' },
  display: { fontSize: 30 },
  sectionCaps: { fontSize: 11, letterSpacing: 1.5, marginBottom: 8, paddingHorizontal: 4 },
  bodyBold: { fontSize: 14 },
  caption: { fontSize: 12 },
})
