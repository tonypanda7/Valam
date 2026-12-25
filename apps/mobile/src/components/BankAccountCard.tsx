import React from 'react'
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native'
import AmountText from './AmountText'
import { useTheme } from '../theme/ThemeContext'

interface BankAccount {
  id: string
  bankName: string
  accountType: 'SAVINGS' | 'CURRENT' | 'CASH' | 'CREDIT'
  accountNumber: string
  balance: number
  color: string
}

interface Props {
  account: BankAccount
  onDelete?: (id: string, bankName: string) => void
}

export default function BankAccountCard({ account, onDelete }: Props) {
  const { colors } = useTheme()
  // Mask account number to show last 4 digits
  const maskedNumber =
    account.accountType === 'CASH'
      ? 'Wallet'
      : account.accountNumber.length > 4
        ? `•••• •••• •••• ${account.accountNumber.slice(-4)}`
        : `•••• ${account.accountNumber}`

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.card,
          borderColor: colors.border,
          borderLeftColor: account.color || '#12392e',
        },
      ]}
    >
      <View style={styles.cardHeader}>
        <View>
          <Text style={[styles.bankName, { color: colors.foreground }]}>{account.bankName}</Text>
          <View style={[styles.badge, { backgroundColor: colors.muted }]}>
            <Text style={[styles.badgeText, { color: colors.mutedForeground }]}>
              {account.accountType}
            </Text>
          </View>
        </View>
        {onDelete && account.accountType !== 'CASH' && (
          <TouchableOpacity
            style={styles.deleteBtn}
            onPress={() => onDelete(account.id, account.bankName)}
            activeOpacity={0.6}
          >
            <Text style={styles.deleteText}>Delete</Text>
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.numberContainer}>
        <Text style={[styles.cardNumber, { color: colors.mutedForeground }]}>{maskedNumber}</Text>
      </View>

      <View style={styles.cardFooter}>
        <View>
          <Text style={styles.balanceLabel}>BALANCE</Text>
          <AmountText
            paise={account.balance}
            style={[styles.balanceAmount, { color: colors.foreground }]}
          />
        </View>
        <View style={[styles.colorIndicator, { backgroundColor: account.color || '#12392e' }]} />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 20,
    marginBottom: 14,
    borderLeftWidth: 6,
    borderWidth: 1,
    borderColor: '#f1f5f9',
    shadowColor: '#12392e',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  bankName: {
    fontSize: 18,
    fontWeight: '700',
    color: '#12392e',
    marginBottom: 4,
  },
  badge: {
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    alignSelf: 'flex-start',
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#475569',
    textTransform: 'uppercase',
  },
  deleteBtn: {
    backgroundColor: '#fef2f2',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#fee2e2',
  },
  deleteText: {
    color: '#ef4444',
    fontSize: 11,
    fontWeight: '600',
  },
  numberContainer: {
    marginVertical: 18,
  },
  cardNumber: {
    fontSize: 14,
    fontFamily: 'Courier',
    color: '#475569',
    letterSpacing: 2,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },
  balanceLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: '#94a3b8',
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  balanceAmount: {
    fontSize: 22,
    fontWeight: '700',
    color: '#12392e',
  },
  colorIndicator: {
    width: 24,
    height: 16,
    borderRadius: 4,
  },
})
