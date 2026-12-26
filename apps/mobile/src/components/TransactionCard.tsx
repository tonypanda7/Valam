import React from 'react'
import { View, TouchableOpacity, Alert } from 'react-native'
import { useTheme } from '../theme/ThemeContext'
import { Label, layout } from './Design'
import { money, type Entry, type Summary } from '../data'

const shades = [
  ['#0f52ba', '#ffffff'],
  ['#ffff99', '#0f52ba'],
  ['#cfe0ff', '#0a3a86'],
  ['#ffe766', '#0a3a86'],
  ['#0a2f6e', '#ffff99'],
  ['#fff6b8', '#0f52ba'],
  ['#7fa6ea', '#08234f'],
]
interface BankAccountInfo {
  bankName: string
  accountType?: string
}
export interface Transaction {
  id: string
  description: string
  amount: number
  type: 'INCOME' | 'EXPENSE' | 'TRANSFER'
  category: string
  categorySource: 'AI' | 'MANUAL' | 'STATEMENT'
  hasTime?: boolean
  note?: string
  dateTime: string
  bankAccount?: BankAccountInfo
}
interface Props {
  transaction: Transaction
  onDelete?: (id: string) => void
  onPress?: (transaction: Transaction) => void
}

// Search and account previews can include entries outside the currently loaded activity page.
export function payment(row: Entry, accounts: Summary['accounts']): Transaction {
  const bank = accounts.find((a) => a.suffix === row.account)
  return {
    id: row.id,
    description: row.merchant,
    amount: Math.abs(row.paise),
    note: row.note,
    type: (row.smsType ?? (row.paise > 0 ? 'INCOME' : 'EXPENSE')) as Transaction['type'],
    category: row.category === 'Bills' ? 'UTILITIES' : row.category.toUpperCase(),
    categorySource: (row.classification?.categorySource ??
      (row.source === 'Statement' ? 'STATEMENT' : 'MANUAL')) as Transaction['categorySource'],
    dateTime: row.recordedAt,
    hasTime: row.source !== 'Statement',
    bankAccount: { bankName: row.account ? `${bank?.name || 'Bank'} ••${row.account}` : 'Cash' },
  }
}

export default function TransactionCard({ transaction, onDelete, onPress }: Props) {
  const { colors } = useTheme()
  const isIncome = transaction.type === 'INCOME'
  const name = transaction.description || 'Payment'
  const [backgroundColor, color] = shades[Array.from(name).reduce((a, x) => a + x.charCodeAt(0), 0) % 7]
  const date = new Date(transaction.dateTime)
  const elapsed = Date.now() - date.getTime()
  const dateLabel = transaction.hasTime
    ? elapsed >= 0 && elapsed < 60000
      ? 'Now'
      : date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })
    : date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
  const category = transaction.category
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/(^|\s)\S/g, (x) => x.toUpperCase())
  const confirmDelete = () => {
    if (!onDelete) return
    Alert.alert('Delete Transaction', 'Are you sure you want to delete this transaction?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => onDelete(transaction.id) },
    ])
  }

  return (
    <TouchableOpacity
      accessibilityRole="button"
      style={[layout.row, { gap: 14, paddingVertical: 10 }]}
      activeOpacity={onPress ? 0.7 : 1}
      onPress={() => onPress?.(transaction)}
      onLongPress={onDelete ? confirmDelete : undefined}
    >
      <View style={[layout.center, { width: 44, height: 44, borderRadius: 22, backgroundColor }]}>
        <Label kind="bold" style={{ color }}>
          {Array.from(name)[0]}
        </Label>
      </View>
      <View style={[layout.col, { flex: 1 }]}>
        <Label numberOfLines={1}>{name}</Label>
        <Label kind="small" numberOfLines={1}>
          {dateLabel} · {transaction.bankAccount?.bankName.split(' ')[0] ?? 'Unknown'}
        </Label>
      </View>
      <View style={[layout.col, { alignItems: 'flex-end', maxWidth: '42%' }]}>
        <Label
          kind="bold"
          numberOfLines={1}
          adjustsFontSizeToFit
          style={{ color: isIncome ? colors.primary : colors.foreground }}
        >
          {isIncome ? '+' : '−'}
          {money(transaction.amount)}
        </Label>
        <Label kind="small" numberOfLines={1}>
          {category}
        </Label>
      </View>
    </TouchableOpacity>
  )
}
