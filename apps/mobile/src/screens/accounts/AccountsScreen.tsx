import React, { useState, useCallback } from 'react'
import { View, Text, FlatList, StyleSheet, Alert, ActivityIndicator } from 'react-native'
import { useFocusEffect } from '@react-navigation/native'
import { bankAPI } from '../../services/api'
import BankAccountCard from '../../components/BankAccountCard'
import EmptyState from '../../components/EmptyState'
import AmountText from '../../components/AmountText'
import { useTheme } from '../../theme/ThemeContext'
import { fonts } from '../../theme/color'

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

  if (loading && accounts.length === 0) {
    return (
      <View style={[styles.loader, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color="#407665" />
      </View>
    )
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {accounts.length > 0 && (
        <View
          style={[
            styles.summaryCard,
            {
              backgroundColor: colors.foreground === '#FAFAFA' ? colors.card : '#12392e',
              borderColor: colors.border,
              borderWidth: colors.foreground === '#FAFAFA' ? 1 : 0,
            },
          ]}
        >
          <Text style={styles.summaryLabel}>Total Bank Balance</Text>
          <AmountText paise={totalBalance} style={styles.summaryBalance} />
        </View>
      )}

      <FlatList
        data={accounts}
        keyExtractor={(item: any) => item.id}
        refreshing={loading}
        onRefresh={fetchAccounts}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <EmptyState
            icon="🏦"
            title="No accounts connected"
            message="Configure SMS Sync under Settings to auto-sync transactions and bank accounts."
          />
        }
        renderItem={({ item }: any) => <BankAccountCard account={item} onDelete={handleDeleteAccount} />}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loader: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  summaryCard: {
    backgroundColor: '#12392e',
    margin: 16,
    marginBottom: 8,
    padding: 20,
    borderRadius: 16,
    shadowColor: '#12392e',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  summaryLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#94a3b8',
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  summaryBalance: {
    fontSize: 28,
    fontWeight: '700',
    color: '#ffffff',
  },
  listContent: {
    padding: 16,
    paddingTop: 8,
    paddingBottom: 32,
  },
})
