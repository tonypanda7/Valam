import React from 'react'
import { View, Text, StyleSheet, TouchableOpacity, Alert } from 'react-native'
import { ArrowUpRight, ArrowDownLeft, Sparkles } from 'lucide-react-native'
import { useTheme } from '../theme/ThemeContext'
import { categoryMeta } from '../theme/categories'
import { fonts } from '../theme/color'

interface BankAccountInfo {
  bankName: string
  accountType?: string
}
interface Transaction {
  id: string
  description: string
  amount: number
  type: 'INCOME' | 'EXPENSE' | 'TRANSFER'
  category: string
  categorySource: 'AI' | 'MANUAL' | 'STATEMENT'
  hasTime?: boolean
  dateTime: string
  bankAccount?: BankAccountInfo
}
interface Props {
  transaction: Transaction
  onDelete?: (id: string) => void
  onPress?: (transaction: Transaction) => void
}

function formatInr(paise: number, isIncome: boolean) {
  const rupees = Math.abs(paise) / 100
  const formatted = rupees.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  return `${isIncome ? '+' : '−'} ₹${formatted}`
}

// No delete button in the new design — long-press keeps the feature without cluttering the row.
export default function TransactionCard({ transaction, onDelete, onPress }: Props) {
  const { colors } = useTheme()
  const isIncome = transaction.type === 'INCOME'
  const meta = categoryMeta(transaction.category)
  const dateLabel = new Date(transaction.dateTime).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
  })

  const confirmDelete = () => {
    if (!onDelete) return
    Alert.alert('Delete Transaction', 'Are you sure you want to delete this transaction?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => onDelete(transaction.id) },
    ])
  }

  return (
    <TouchableOpacity
      style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}
      activeOpacity={onPress ? 0.7 : 1}
      onPress={() => onPress?.(transaction)}
      onLongPress={onDelete ? confirmDelete : undefined}
    >
      <View style={[styles.iconWrap, { backgroundColor: meta.color + '20' }]}>
        {isIncome ? (
          <ArrowDownLeft size={16} color={meta.color} />
        ) : (
          <ArrowUpRight size={16} color={meta.color} />
        )}
      </View>

      <View style={styles.middle}>
        <Text
          style={[styles.desc, { color: colors.foreground, fontFamily: fonts.bodySemi }]}
          numberOfLines={1}
        >
          {isIncome ? 'From ' : transaction.type === 'TRANSFER' ? 'Transfer · ' : 'To '}
          {transaction.description}
        </Text>
        <Text style={[styles.sub, { color: colors.mutedForeground, fontFamily: fonts.body }]}>
          {transaction.bankAccount?.bankName ?? 'Unknown Account'} · {dateLabel}
          {transaction.hasTime
            ? ' · ' +
              new Date(transaction.dateTime).toLocaleTimeString('en-IN', {
                hour: 'numeric',
                minute: '2-digit',
              })
            : ''}
        </Text>
        <View style={styles.badgeRow}>
          <View style={[styles.catChip, { backgroundColor: meta.color + '20' }]}>
            <Text style={[styles.catChipText, { color: meta.color, fontFamily: fonts.bodySemi }]}>
              {meta.label}
            </Text>
          </View>
          {transaction.categorySource === 'AI' ? (
            <View style={styles.engineRow}>
              <Sparkles size={9} color={colors.mutedForeground} />
              <Text
                style={[styles.engineText, { color: colors.mutedForeground, fontFamily: fonts.body }]}
              >
                {' '}
                AI
              </Text>
            </View>
          ) : (
            <Text style={[styles.engineText, { color: colors.mutedForeground, fontFamily: fonts.body }]}>
              {transaction.categorySource === 'STATEMENT' ? 'Statement' : 'Manual'}
            </Text>
          )}
        </View>
      </View>

      <Text
        style={[
          styles.amount,
          { color: isIncome ? '#107657' : colors.foreground, fontFamily: fonts.monoSemi },
        ]}
      >
        {formatInr(transaction.amount, isIncome)}
      </Text>
    </TouchableOpacity>
  )
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 8,
  },
  iconWrap: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  middle: { flex: 1, minWidth: 0 },
  desc: { fontSize: 14 },
  sub: { fontSize: 11, marginTop: 2 },
  badgeRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 5 },
  catChip: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
  catChipText: { fontSize: 10 },
  engineRow: { flexDirection: 'row', alignItems: 'center' },
  engineText: { fontSize: 10 },
  amount: { fontSize: 14, flexShrink: 0 },
})
