import React, { useState, useCallback } from 'react'
import { View, FlatList, Alert, ActivityIndicator } from 'react-native'
import { useFocusEffect } from '@react-navigation/native'
import { bankAPI } from '../../services/api'
import BankAccountCard from '../../components/BankAccountCard'
import { useAuth } from '../../hooks/useauth'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Button } from '../../ui'
import { Label, layout } from '../../components/Design'
import { signed } from '../../data'

import { useTheme } from '../../theme/ThemeContext'

export default function AccountsScreen() {
  const { colors } = useTheme()
  const [accounts, setAccounts] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  const fetchAccounts = async () => {
    try {
      setLoading(true)
      const res = await bankAPI.getAll()
      setAccounts(res.data.acc || [])
    } catch (error) {
      Alert.alert('Error', 'Failed to retrieve accounts')
    } finally {
      setLoading(false)
    }
  }

  useFocusEffect(
    useCallback(() => {
      fetchAccounts()
    }, []),
  )

  const handleDeleteAccount = (id: string, bankName: string) => {
    Alert.alert(
      'Delete Account',
      `Are you sure you want to remove ${bankName}? This will fail if there are active transactions associated with it.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await bankAPI.delete(id)
              Alert.alert('Success', 'Account deleted')
              fetchAccounts()
            } catch (err: any) {
              const msg =
                err.response?.data?.message ||
                'Could not delete account. Make sure it has no transactions.'
              Alert.alert('Error', msg)
            }
          },
        },
      ],
    )
  }

  const totalBalance = accounts
    .filter((a) => a.accountType !== 'CASH')
    .reduce((sum, acc) => sum + acc.balance, 0)

  const { tools } = useAuth()
  const { bottom } = useSafeAreaInsets()
  if (loading && !accounts.length) return <ActivityIndicator color={colors.primary} />
  return (
    <FlatList
      data={accounts}
      keyExtractor={(item) => item.id}
      refreshing={loading}
      onRefresh={fetchAccounts}
      contentContainerStyle={{ paddingHorizontal: 22, paddingBottom: 120 + bottom }}
      ListEmptyComponent={<Label>No accounts connected</Label>}
      renderItem={({ item }) => <BankAccountCard account={item} onDelete={handleDeleteAccount} />}
      ListFooterComponent={
        <View style={{ gap: 28, marginTop: 28 }}>
          <View style={layout.row}>
            <Label>Total bank balance</Label>
            <Label kind="bold">{signed(totalBalance)}</Label>
          </View>
          <Button label="Add or rename account" action={() => tools('Import history')} />
        </View>
      }
    />
  )
}
