import React, { useState, useEffect } from 'react'
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native'
import { bankAPI, transactionAPI } from '../../services/api'
import { useTheme } from '../../theme/ThemeContext'
import { lightColors } from '../../theme/color'
import AmountText from '../../components/AmountText'

const CATEGORIES = [
  { label: '🍔 Food', value: 'FOOD' },
  { label: '🚗 Transport', value: 'TRANSPORT' },
  { label: '🛍️ Shopping', value: 'SHOPPING' },
  { label: '💊 Health', value: 'HEALTH' },
  { label: '💡 Utilities', value: 'UTILITIES' },
  { label: '🎬 Entertainment', value: 'ENTERTAINMENT' },
  { label: '💰 Salary', value: 'SALARY' },
  { label: '📈 Investment', value: 'INVESTMENT' },
  { label: '🔄 Transfer', value: 'TRANSFER' },
  { label: '📦 Other', value: 'OTHER' },
]

export default function AddTransactionScreen({ navigation, route }: any) {
  const { colors } = useTheme()
  const styles = makeStyles(colors)
  const [loading, setLoading] = useState(false)
  const [accounts, setAccounts] = useState<any[]>([])
  const [loadingAccounts, setLoadingAccounts] = useState(true)

  // Form State
  const [amount, setAmount] = useState('')
  const [description, setDescription] = useState('')
  const [type, setType] = useState<'EXPENSE' | 'INCOME' | 'TRANSFER'>('EXPENSE')
  const [bankAccountId, setBankAccountId] = useState('')
  const [category, setCategory] = useState('OTHER')
  const [note, setNote] = useState('')

  useEffect(() => {
    const fetchAccounts = async () => {
      try {
        const res = await bankAPI.getAll()
        const fetchedAccounts = res.data.acc || []
        setAccounts(fetchedAccounts)
        if (fetchedAccounts.length > 0) {
          // If we should use cash, check if a CASH account exists, otherwise fallback to first
          const useCash = route?.params?.useCashAccount
          const cashAcc = useCash ? fetchedAccounts.find((a: any) => a.accountType === 'CASH') : null
          setBankAccountId(cashAcc ? cashAcc.id : fetchedAccounts[0].id)
        }
      } catch (err) {
        Alert.alert('Error', 'Failed to retrieve accounts list')
      } finally {
        setLoadingAccounts(false)
      }
    }
    fetchAccounts()
  }, [route?.params])

  // Prefill params if navigating with data (e.g. from notification actions)
  useEffect(() => {
    if (route?.params?.prefillType) {
      setType(route.params.prefillType)
    }
    if (route?.params?.prefillCategory) {
      setCategory(route.params.prefillCategory)
    }
    if (route?.params?.prefillDescription) {
      setDescription(route.params.prefillDescription)
    }
  }, [route?.params])

  const handleSubmit = async () => {
    const numericAmount = parseFloat(amount)
    if (!amount || isNaN(numericAmount) || numericAmount <= 0) {
      Alert.alert('Error', 'Please enter a valid amount')
      return
    }
    if (!description.trim()) {
      Alert.alert('Error', 'Please enter a description')
      return
    }
    if (!bankAccountId) {
      Alert.alert('Error', 'You need to select a bank account first')
      return
    }

    try {
      setLoading(true)
      const amountInCents = Math.round(numericAmount * 100)

      // 1. Create the base transaction
      await transactionAPI.add({
        bankAccountId,
        type,
        amount: amountInCents,
        description: description.trim(),
        category,
        note: note.trim(),
      })
      Alert.alert('Success', 'Transaction logged successfully!')
      navigation.goBack()
    } catch (err: any) {
      Alert.alert('Error', err.response?.data?.message || 'Failed to record transaction')
    } finally {
      setLoading(false)
    }
  }

  const previewPaise = Math.round((parseFloat(amount) || 0) * 100)

  if (loadingAccounts) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#407665" />
      </View>
    )
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        {/* Transaction Type Picker */}
        <Text style={styles.label}>Transaction Type</Text>
        <View style={styles.toggleRow}>
          {(['EXPENSE', 'INCOME', 'TRANSFER'] as const).map((t) => (
            <TouchableOpacity
              key={t}
              style={[styles.toggleBtn, type === t && styles.activeToggle]}
              onPress={() => {
                setType(t)
                if (t === 'INCOME') setCategory('SALARY')
                else if (t === 'TRANSFER') setCategory('TRANSFER')
                else setCategory('OTHER')
              }}
            >
              <Text style={[styles.toggleText, type === t && styles.activeToggleText]}>{t}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Account Selector */}
        <Text style={styles.label}>Select Bank Account</Text>
        {accounts.length === 0 ? (
          <View style={styles.warningContainer}>
            <Text style={styles.warningText}>
              ⚠️ No bank accounts found. Please link an account first.
            </Text>
          </View>
        ) : (
          <View style={styles.accountSelector}>
            {accounts.map((acc: any) => (
              <TouchableOpacity
                key={acc.id}
                style={[styles.accountOption, bankAccountId === acc.id && styles.selectedOption]}
                onPress={() => setBankAccountId(acc.id)}
              >
                <View style={styles.optionHeader}>
                  <Text style={styles.optionText}>{acc.bankName}</Text>
                  <Text style={styles.optionSub}>
                    {acc.accountType === 'CASH' ? 'Wallet' : '•••• ' + acc.accountNumber.slice(-4)}
                  </Text>
                </View>
                <Text style={styles.optionBalance}>Balance: ₹{(acc.balance / 100).toFixed(2)}</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* Amount Input */}
        <Text style={styles.label}>Amount (₹)</Text>
        <View style={styles.amountInputContainer}>
          <TextInput
            style={styles.input}
            placeholder="0.00"
            keyboardType="decimal-pad"
            value={amount}
            onChangeText={setAmount}
          />
          {previewPaise > 0 && (
            <View style={styles.previewContainer}>
              <Text style={styles.previewLabel}>Preview: </Text>
              <AmountText paise={previewPaise} type={type} showSign />
            </View>
          )}
        </View>

        {/* Description Input */}
        <Text style={styles.label}>Description</Text>
        <TextInput
          style={styles.input}
          placeholder="e.g., Grocery store, salary deposit"
          value={description}
          onChangeText={setDescription}
        />

        {/* Category Selection */}
        <Text style={styles.label}>Category</Text>
        <View style={styles.categoriesGrid}>
          {CATEGORIES.map((cat) => (
            <TouchableOpacity
              key={cat.value}
              style={[styles.categoryChip, category === cat.value && styles.activeCategoryChip]}
              onPress={() => setCategory(cat.value)}
            >
              <Text
                style={[styles.categoryChipText, category === cat.value && styles.activeCategoryChipText]}
              >
                {cat.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Notes Input */}
        <Text style={styles.label}>Notes (Optional)</Text>
        <TextInput
          style={[styles.input, { height: 80, textAlignVertical: 'top' }]}
          placeholder="Add details..."
          multiline
          value={note}
          onChangeText={setNote}
        />

        {/* Submit Button */}
        <TouchableOpacity
          style={[styles.submitBtn, (accounts.length === 0 || loading) && styles.disabledBtn]}
          onPress={handleSubmit}
          disabled={loading || accounts.length === 0}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.submitBtnText}>Save Transaction</Text>
          )}
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

const makeStyles = (colors: typeof lightColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    scrollContent: {
      padding: 16,
      paddingBottom: 40,
    },
    centered: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      backgroundColor: colors.background,
    },
    label: {
      fontSize: 14,
      fontWeight: '700',
      color: colors.foreground,
      marginTop: 18,
      marginBottom: 8,
      textTransform: 'uppercase',
      letterSpacing: 0.5,
    },
    toggleRow: {
      flexDirection: 'row',
      gap: 8,
    },
    toggleBtn: {
      flex: 1,
      padding: 14,
      backgroundColor: colors.card,
      borderRadius: 12,
      alignItems: 'center',
      borderWidth: 1,
      borderColor: colors.border,
    },
    activeToggle: {
      backgroundColor: colors.foreground,
      borderColor: colors.foreground,
    },
    toggleText: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.mutedForeground,
    },
    activeToggleText: {
      color: colors.card,
    },
    accountSelector: {
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      overflow: 'hidden',
    },
    accountOption: {
      padding: 14,
      borderBottomWidth: 1,
      borderBottomColor: '#f1f5f9',
    },
    selectedOption: {
      backgroundColor: colors.muted,
      borderLeftWidth: 4,
      borderLeftColor: '#407665',
    },
    optionHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginBottom: 4,
    },
    optionText: {
      fontWeight: '600',
      fontSize: 14,
      color: colors.foreground,
    },
    optionSub: {
      fontSize: 12,
      color: colors.mutedForeground,
    },
    optionBalance: {
      fontSize: 12,
      color: colors.mutedForeground,
    },
    warningContainer: {
      backgroundColor: '#fff1f2',
      padding: 16,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: '#ffe4e6',
    },
    warningText: {
      color: '#e11d48',
      fontSize: 13,
      fontWeight: '500',
    },
    input: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      padding: 14,
      fontSize: 15,
      backgroundColor: colors.card,
      color: colors.foreground,
    },
    amountInputContainer: {
      gap: 8,
    },
    previewContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingLeft: 4,
    },
    previewLabel: {
      fontSize: 13,
      color: colors.mutedForeground,
    },
    categoriesGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    categoryChip: {
      backgroundColor: colors.card,
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderRadius: 99,
      borderWidth: 1,
      borderColor: colors.border,
    },
    activeCategoryChip: {
      backgroundColor: colors.muted,
      borderColor: '#407665',
    },
    categoryChipText: {
      fontSize: 13,
      fontWeight: '500',
      color: colors.mutedForeground,
    },
    activeCategoryChipText: {
      color: colors.foreground,
      fontWeight: '600',
    },
    submitBtn: {
      backgroundColor: colors.foreground,
      borderRadius: 12,
      padding: 16,
      alignItems: 'center',
      marginTop: 32,
      shadowColor: colors.foreground,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 4,
      elevation: 2,
    },
    disabledBtn: {
      backgroundColor: '#cbd5e1',
    },
    submitBtnText: {
      color: colors.card,
      fontWeight: '600',
      fontSize: 16,
    },
  })
