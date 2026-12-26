import React from 'react'
import { View } from 'react-native'
import { Action, Label, layout } from './Design'
import { signed } from '../data'
import { useTheme } from '../theme/ThemeContext'

interface BankAccount {
  id: string
  bankName: string
  accountType: 'SAVINGS' | 'CURRENT' | 'CASH' | 'CREDIT'
  accountNumber: string
  balance: number | null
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
        layout.row,
        { paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.muted },
      ]}
    >
      <View style={[layout.col, { flex: 1 }]}>
        <Label>
          {account.bankName} · {maskedNumber}
        </Label>
        <Label kind="small">{account.accountType}</Label>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <Label kind="bold">{account.balance === null ? '—' : signed(account.balance)}</Label>
        {onDelete && account.accountType !== 'CASH' && (
          <Action onPress={() => onDelete(account.id, account.bankName)}>Delete</Action>
        )}
      </View>
    </View>
  )
}
