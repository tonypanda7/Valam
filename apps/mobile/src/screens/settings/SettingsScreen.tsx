import React, { useState, useContext, useCallback } from 'react'
import { View, ScrollView, Pressable, Alert, Platform, Switch } from 'react-native'
import { useFocusEffect } from '@react-navigation/native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useAuth } from '../../hooks/useauth'
import { useTheme } from '../../theme/ThemeContext'
import { YELLOW, BLUE } from '../../theme/color'
import { reviewAPI } from '../../services/api'
import { displayTime } from '../../data'
import { Icon, Label, LedgerView, layout, type IconName } from '../../components/Design'

function Group({ children }: { children: React.ReactNode }) {
  const { colors } = useTheme()
  return (
    <View
      style={{
        borderRadius: 22,
        backgroundColor: colors.card,
        paddingVertical: 2,
        paddingHorizontal: 16,
      }}
    >
      {React.Children.map(children, (child, i) => (
        <View style={{ borderTopWidth: i ? 1 : 0, borderColor: colors.muted }}>{child}</View>
      ))}
    </View>
  )
}
function Row({
  icon,
  label,
  value,
  onPress,
}: {
  icon?: IconName
  label: string
  value?: string
  onPress: () => void
}) {
  const { colors } = useTheme()
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={[layout.row, { minHeight: 58, gap: 14 }]}
    >
      {icon && <Icon name={icon} color={colors.foreground} />}
      <Label style={{ flex: 1 }}>{label}</Label>
      {!!value && <Label kind="small">{value}</Label>}
      {icon && <Label kind="small">›</Label>}
    </Pressable>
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

  const data = useContext(LedgerView)
  const { bottom } = useSafeAreaInsets()
  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ gap: 28, paddingHorizontal: 22, paddingBottom: 120 + bottom }}
    >
      <Group>
        <View style={[layout.row, { minHeight: 58, gap: 14 }]}>
          <View
            style={[layout.center, { backgroundColor: YELLOW, width: 44, height: 44, borderRadius: 22 }]}
          >
            <Label kind="bold" style={{ color: BLUE }}>
              {user.name.charAt(0).toUpperCase()}
            </Label>
          </View>
          <View style={[layout.col, { flex: 1 }]}>
            <Label>{user.name}</Label>
            <Label kind="small">{user.email}</Label>
          </View>
        </View>
      </Group>
      <Group>
        <Row
          icon="budget"
          label="Connected accounts"
          value={String((data?.accounts.length ?? 0) + 1)}
          onPress={() => navigation.navigate('Accounts')}
        />
        <Row icon="imp" label="Import statement" onPress={() => tools('Import')} />
        <Row icon="activity" label="Import history" onPress={() => tools('Import history')} />
        <Row icon="sync" label="Sync SMS" onPress={handleManualSmsSync} />
      </Group>
      <Group>
        <Row icon="budget" label="Dues and reminders" onPress={() => navigation.navigate('Bills')} />
        <Row
          icon="sync"
          label="Daily review"
          value={displayTime(user.dailyReviewTime)}
          onPress={() => tools('Daily review')}
        />
      </Group>
      <Group>
        <Row
          icon="ask"
          label="Answer language & privacy"
          value={user.settings.language}
          onPress={() => tools('Profile')}
        />
        <View style={[layout.row, { minHeight: 58, gap: 14 }]}>
          <Icon name="insights" color={colors.foreground} />
          <Label style={{ flex: 1 }}>Dark mode</Label>
          <Switch
            accessibilityLabel="Dark mode"
            trackColor={{ true: BLUE, false: '#c5cde0' }}
            thumbColor="#fff"
            value={dark}
            onValueChange={toggleDark}
          />
        </View>
      </Group>
      <Group>
        <Row
          icon="activity"
          label="Review"
          value={String(reviewCount)}
          onPress={() => navigation.navigate('Review')}
        />
        <Row icon="ask" label="Ask Valam" onPress={() => tools('Ask')} />
        <Row icon="budget" label="Spending plan" onPress={() => tools('Plan')} />
        <Row icon="insights" label="Insights" onPress={() => tools('Insights')} />
      </Group>
      <Group>
        <Row label="Sign out" onPress={handleSignOut} />
      </Group>
    </ScrollView>
  )
}
