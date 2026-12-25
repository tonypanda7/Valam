import React, { useState } from 'react'
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  TouchableWithoutFeedback,
  ActivityIndicator,
  ScrollView,
} from 'react-native'
import { X, ChevronDown, Calendar, CreditCard, Sparkles, FileText, Check } from 'lucide-react-native'
import { useTheme } from '../theme/ThemeContext'
import { fonts } from '../theme/color'
import { useAuth } from '../hooks/useauth'
import { transactionAPI } from '../services/api'
import AmountText from './AmountText'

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
  dateTime: string
  bankAccount?: BankAccountInfo
  hasTime?: boolean
  note?: string
}

interface Props {
  visible: boolean
  transaction: Transaction | null
  onClose: () => void
  onSave: (transactionId: string, newCategory: string) => void
}

const SELECTABLE_CATEGORIES = [
  { label: '🍔 Food & Dining', value: 'FOOD', color: '#145944' },
  { label: '🚗 Transport', value: 'TRANSPORT', color: '#407665' },
  { label: '🛍️ Shopping', value: 'SHOPPING', color: '#b37b30' },
  { label: '💊 Health', value: 'HEALTH', color: '#107657' },
  { label: '💡 Utilities', value: 'UTILITIES', color: '#2f807b' },
  { label: '🎬 Entertainment', value: 'ENTERTAINMENT', color: '#ac6348' },
  { label: '💰 Salary', value: 'SALARY', color: '#16a34a' },
  { label: '📈 Investment', value: 'INVESTMENT', color: '#627853' },
  { label: '🔄 Transfer', value: 'TRANSFER', color: '#0ea5e9' },
  { label: '📦 Other', value: 'OTHER', color: '#7a7a8a' },
]

const getCategoryIconLabel = (value: string) => {
  switch (value.toUpperCase()) {
    case 'FOOD':
      return '🍔 Food & Dining'
    case 'TRANSPORT':
      return '🚗 Transport'
    case 'SHOPPING':
      return '🛍️ Shopping'
    case 'HEALTH':
      return '💊 Health'
    case 'UTILITIES':
      return '💡 Utilities'
    case 'ENTERTAINMENT':
      return '🎬 Entertainment'
    case 'SALARY':
      return '💰 Salary'
    case 'INVESTMENT':
      return '📈 Investment'
    case 'TRANSFER':
      return '🔄 Transfer'
    case 'OTHER':
      return '📦 Other'
    default:
      return value || 'Unidentified'
  }
}

export default function TransactionDetailModal({ visible, transaction, onClose, onSave }: Props) {
  const { edit } = useAuth()
  const { colors } = useTheme()
  const [showDropdown, setShowDropdown] = useState(false)
  const [savingCategory, setSavingCategory] = useState<string | null>(null)

  if (!transaction) return null

  const handleCategoryChange = async (catValue: string) => {
    if (catValue === transaction.category) {
      setShowDropdown(false)
      return
    }
    try {
      setSavingCategory(catValue)
      await transactionAPI.edit(transaction.id, { category: catValue })
      onSave(transaction.id, catValue)
      setShowDropdown(false)
    } catch (err: any) {
      console.error('Failed to change category:', err)
      alert('Error: Failed to change category. Please try again.')
    } finally {
      setSavingCategory(null)
    }
  }

  const formatDateTime = (dateStr: string) => {
    try {
      const d = new Date(dateStr)
      if (isNaN(d.getTime())) return 'Unspecified Date'
      const datePart = d.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })
      const timePart = d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })
      return transaction?.hasTime ? `${datePart} at ${timePart}` : datePart
    } catch (e) {
      return dateStr
    }
  }

  const detailRows = [
    {
      icon: <CreditCard size={15} color={colors.mutedForeground} />,
      label: transaction.type === 'INCOME' ? 'From' : 'To',
      value: transaction.description,
    },
    {
      icon: <Calendar size={15} color={colors.mutedForeground} />,
      label: transaction.hasTime ? 'Date & Time' : 'Date',
      value: formatDateTime(transaction.dateTime),
    },
    {
      icon: <CreditCard size={15} color={colors.mutedForeground} />,
      label: transaction.type === 'INCOME' ? 'To' : 'From',
      value: `${transaction.bankAccount?.bankName ?? 'Unknown Account'}${transaction.bankAccount?.accountType ? ` · ${transaction.bankAccount.accountType}` : ''}`,
    },
    {
      icon: <Sparkles size={15} color={colors.mutedForeground} />,
      label: 'Categorized by',
      value:
        transaction.categorySource === 'AI'
          ? 'AI Auto-classification'
          : transaction.categorySource === 'STATEMENT'
            ? 'Statement'
            : 'Manual Entry',
    },
  ]

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={styles.backdrop}>
          <TouchableWithoutFeedback>
            <View
              style={[styles.modalCard, { backgroundColor: colors.card, borderColor: colors.border }]}
            >
              {/* Header */}
              <View style={styles.headerRow}>
                <Text style={[styles.modalTitle, { color: colors.foreground }]}>Transaction Details</Text>
                <TouchableOpacity
                  onPress={onClose}
                  accessibilityLabel="Close transaction"
                  style={[styles.closeButton, { backgroundColor: colors.muted }]}
                  activeOpacity={0.7}
                >
                  <X size={16} color={colors.mutedForeground} />
                </TouchableOpacity>
              </View>

              <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ paddingBottom: 10 }}
              >
                {/* Amount & Description */}
                <View style={styles.amountContainer}>
                  <AmountText
                    paise={transaction.amount}
                    type={transaction.type}
                    style={styles.amountText}
                    showSign
                  />
                  <Text style={[styles.descriptionText, { color: colors.foreground }]} numberOfLines={2}>
                    {transaction.description}
                  </Text>
                </View>

                {/* Divider */}
                <View style={[styles.divider, { backgroundColor: colors.border }]} />

                {/* Details Grid */}
                <View style={styles.detailsContainer}>
                  {detailRows.map((row, idx) => (
                    <View key={idx} style={styles.detailRow}>
                      <View style={styles.detailLabelCol}>
                        {row.icon}
                        <Text style={[styles.detailLabel, { color: colors.mutedForeground }]}>
                          {row.label}
                        </Text>
                      </View>
                      <Text style={[styles.detailValue, { color: colors.foreground }]} numberOfLines={2}>
                        {row.value}
                      </Text>
                    </View>
                  ))}
                </View>

                {/* Notes (Optional) */}
                <TouchableOpacity
                  onPress={() => {
                    onClose()
                    edit(transaction.id)
                  }}
                  style={{ paddingVertical: 14 }}
                >
                  <Text style={{ color: colors.foreground, fontFamily: fonts.bodySemi }}>
                    Edit details & link payments →
                  </Text>
                </TouchableOpacity>
                {transaction.note ? (
                  <View
                    style={[
                      styles.noteContainer,
                      { backgroundColor: colors.muted, borderColor: colors.border },
                    ]}
                  >
                    <View style={styles.noteHeader}>
                      <FileText size={13} color={colors.mutedForeground} />
                      <Text style={[styles.noteLabel, { color: colors.mutedForeground }]}> Notes</Text>
                    </View>
                    <Text style={[styles.noteText, { color: colors.foreground }]}>
                      {transaction.note}
                    </Text>
                  </View>
                ) : null}

                {/* Divider if notes were shown */}
                {transaction.note ? (
                  <View style={[styles.divider, { backgroundColor: colors.border, marginTop: 0 }]} />
                ) : null}

                {/* Category Section */}
                <View>
                  <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>Category</Text>
                  <TouchableOpacity
                    style={[
                      styles.dropdownButton,
                      { backgroundColor: colors.muted, borderColor: colors.border },
                    ]}
                    onPress={() => setShowDropdown(!showDropdown)}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.dropdownButtonText, { color: colors.foreground }]}>
                      {getCategoryIconLabel(transaction.category)}
                    </Text>
                    <ChevronDown
                      size={16}
                      color={colors.mutedForeground}
                      style={{ transform: [{ rotate: showDropdown ? '180deg' : '0deg' }] }}
                    />
                  </TouchableOpacity>

                  {/* Dropdown Options */}
                  {showDropdown && (
                    <View
                      style={[
                        styles.dropdownList,
                        { backgroundColor: colors.muted, borderColor: colors.border },
                      ]}
                    >
                      <ScrollView style={{ maxHeight: 180 }} nestedScrollEnabled>
                        {SELECTABLE_CATEGORIES.map((cat) => {
                          const isSelected = transaction.category === cat.value
                          const isSavingThis = savingCategory === cat.value
                          return (
                            <TouchableOpacity
                              key={cat.value}
                              style={[
                                styles.dropdownItem,
                                { borderBottomColor: colors.border },
                                isSelected && { backgroundColor: cat.color + '15' },
                              ]}
                              onPress={() => handleCategoryChange(cat.value)}
                              disabled={savingCategory !== null}
                            >
                              <Text
                                style={[
                                  styles.dropdownItemText,
                                  { color: colors.foreground },
                                  isSelected && { color: cat.color, fontFamily: fonts.bodySemi },
                                ]}
                              >
                                {cat.label}
                              </Text>
                              {isSavingThis ? (
                                <ActivityIndicator size="small" color={cat.color} />
                              ) : isSelected ? (
                                <Check size={14} color={cat.color} />
                              ) : null}
                            </TouchableOpacity>
                          )
                        })}
                      </ScrollView>
                    </View>
                  )}
                </View>
              </ScrollView>
            </View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  )
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 400,
    maxHeight: '85%',
    borderRadius: 24,
    borderWidth: 1,
    padding: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 5,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 18,
    fontFamily: fonts.bodyBold,
  },
  closeButton: {
    padding: 6,
    borderRadius: 10,
  },
  amountContainer: {
    alignItems: 'center',
    marginVertical: 12,
  },
  amountText: {
    fontSize: 32,
    fontFamily: fonts.monoSemi,
  },
  descriptionText: {
    fontSize: 16,
    fontFamily: fonts.bodySemi,
    textAlign: 'center',
    marginTop: 8,
    paddingHorizontal: 8,
  },
  divider: {
    height: 1,
    width: '100%',
    marginVertical: 20,
  },
  detailsContainer: {
    gap: 14,
    marginBottom: 20,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 16,
  },
  detailLabelCol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  detailLabel: {
    fontSize: 13,
    fontFamily: fonts.body,
  },
  detailValue: {
    fontSize: 13,
    fontFamily: fonts.bodySemi,
    flexShrink: 1,
    textAlign: 'right',
  },
  noteContainer: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    marginTop: 6,
    marginBottom: 20,
  },
  noteHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  noteLabel: {
    fontSize: 11,
    fontFamily: fonts.bodyBold,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  noteText: {
    fontSize: 13,
    fontFamily: fonts.body,
    lineHeight: 18,
  },
  sectionTitle: {
    fontSize: 11,
    fontFamily: fonts.bodyBold,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 8,
  },
  dropdownButton: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  dropdownButtonText: {
    fontSize: 14,
    fontFamily: fonts.bodySemi,
  },
  dropdownList: {
    borderRadius: 12,
    borderWidth: 1,
    marginTop: 6,
    overflow: 'hidden',
  },
  dropdownItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  dropdownItemText: {
    fontSize: 13,
    fontFamily: fonts.body,
  },
})
