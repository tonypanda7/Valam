import React, { useState, useEffect } from 'react'
import {
  View,
  TextInput,
  Pressable,
  Alert,
  ActivityIndicator,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native'
import { bankAPI, transactionAPI } from '../../services/api'
import { useTheme } from '../../theme/ThemeContext'
import { Label, Pills, layout } from '../../components/Design'
import { BLUE, YELLOW, fonts } from '../../theme/color'
import { Button } from '../../ui'
import { signed } from '../../data'
const CATEGORIES = [
  { label: 'Food', value: 'FOOD' },
  { label: 'Transport', value: 'TRANSPORT' },
  { label: 'Shopping', value: 'SHOPPING' },
  { label: 'Bills', value: 'UTILITIES' },
  { label: 'Health', value: 'HEALTH' },
  { label: 'Entertainment', value: 'ENTERTAINMENT' },
  { label: 'Salary', value: 'SALARY' },
  { label: 'Investment', value: 'INVESTMENT' },
  { label: 'Transfer', value: 'TRANSFER' },
  { label: 'Other', value: 'OTHER' },
]

export default function AddTransactionScreen({ navigation, route }: any) {
  const { colors } = useTheme()
  const [choosing, setChoosing] = useState(false)
  const [notesOpen, setNotesOpen] = useState(false)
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

  const amountSize = Math.min(46, 350 / Math.max(1, amount.length))
  const account = accounts.find((a) => a.id === bankAccountId)
  const input = [
    layout.input,
    { color: colors.foreground, borderColor: colors.line, backgroundColor: colors.card },
  ]
  const accountName = (a: any) =>
    a.accountType === 'CASH' ? a.bankName : a.bankName + ' ••' + a.accountNumber.slice(-4)
  if (loadingAccounts) return <ActivityIndicator color={colors.primary} />
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ gap: 28, paddingHorizontal: 22, paddingBottom: 64 }}
        keyboardShouldPersistTaps="handled"
      >
        <Pills
          items={['EXPENSE', 'INCOME', 'TRANSFER'] as const}
          selected={type}
          format={(v) => v[0] + v.slice(1).toLowerCase()}
          onSelect={(t) => {
            setType(t)
            if (t === 'INCOME') setCategory('SALARY')
            else if (t === 'TRANSFER') setCategory('TRANSFER')
            else setCategory('OTHER')
          }}
        />
        {accounts.length === 0 ? (
          <Label>No bank accounts found. Please link an account first.</Label>
        ) : (
          <View style={layout.col}>
            <Pressable
              accessibilityLabel="Account"
              accessibilityRole="button"
              accessibilityState={{ expanded: choosing }}
              onPress={() => setChoosing(!choosing)}
              style={[
                layout.input,
                layout.row,
                { borderColor: colors.line, backgroundColor: colors.card },
              ]}
            >
              <Label>{account ? accountName(account) : 'Select account'}</Label>
              <Label>⌄</Label>
            </Pressable>
            {choosing &&
              accounts.map((a) => (
                <Pressable
                  key={a.id}
                  style={[
                    layout.row,
                    layout.button,
                    {
                      paddingHorizontal: 12,
                      backgroundColor: a.id === bankAccountId ? YELLOW : colors.muted,
                    },
                  ]}
                  onPress={() => {
                    setBankAccountId(a.id)
                    setChoosing(false)
                  }}
                >
                  <Label style={a.id === bankAccountId && { color: BLUE }}>{accountName(a)}</Label>
                  <Label kind="small" style={a.id === bankAccountId && { color: BLUE }}>
                    {a.balance == null ? '—' : signed(a.balance)}
                  </Label>
                </Pressable>
              ))}
          </View>
        )}
        <View style={{ alignItems: 'center', gap: 4 }}>
          <Label kind="small">Enter amount</Label>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
            <Label kind="hero" style={{ fontSize: amountSize }}>
              ₹
            </Label>
            <TextInput
              accessibilityLabel="Amount"
              keyboardType="decimal-pad"
              value={amount}
              onChangeText={setAmount}
              placeholder="0"
              placeholderTextColor={colors.foreground}
              style={{
                fontSize: amountSize,
                fontWeight: '600',
                fontFamily: fonts.display,
                color: colors.foreground,
                padding: 0,
                width: Math.min(240, Math.max(1, amount.length) * amountSize * 0.67),
              }}
            />
          </View>
        </View>
        <Pills items={['50', '100', '500', '1000']} format={(v) => '₹' + v} onSelect={setAmount} />
        <TextInput
          style={input}
          accessibilityLabel="Description"
          placeholderTextColor={colors.mutedForeground}
          placeholder="What was it for?"
          value={description}
          onChangeText={setDescription}
        />
        <ScrollView horizontal contentContainerStyle={{ gap: 8 }}>
          {CATEGORIES.map((cat) => (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: category === cat.value }}
              key={cat.value}
              onPress={() => setCategory(cat.value)}
              style={[
                layout.button,
                {
                  backgroundColor: category === cat.value ? YELLOW : colors.muted,
                  paddingHorizontal: 12,
                },
              ]}
            >
              <Label style={category === cat.value && { color: BLUE, fontWeight: '600' }}>
                {cat.label}
              </Label>
            </Pressable>
          ))}
        </ScrollView>
        <View style={{ gap: 8 }}>
          {['123', '456', '789', '.0⌫'].map((row) => (
            <View key={row} style={layout.row}>
              {Array.from(row).map((k) => (
                <Pressable
                  key={k}
                  accessibilityRole="button"
                  accessibilityLabel={k === '⌫' ? 'Backspace' : k}
                  onPress={() =>
                    setAmount((v) =>
                      k === '⌫' ? v.slice(0, -1) : k === '.' && v.includes('.') ? v : v + k,
                    )
                  }
                  style={[layout.button, { flex: 1, backgroundColor: colors.muted }]}
                >
                  <Label style={{ fontSize: 20, lineHeight: 25 }}>{k}</Label>
                </Pressable>
              ))}
            </View>
          ))}
        </View>
        <View style={{ gap: 12 }}>
          <Label kind="small">
            {CATEGORIES.find((c) => c.value === category)?.label} ·{' '}
            {type === 'INCOME' ? '+' : type === 'EXPENSE' ? '−' : ''}
            {signed(Math.round((parseFloat(amount) || 0) * 100))}
          </Label>
          {notesOpen ? (
            <TextInput
              style={[...input, { height: 80 }]}
              accessibilityLabel="Notes"
              placeholderTextColor={colors.mutedForeground}
              placeholder="Notes (optional)"
              multiline
              value={note}
              onChangeText={setNote}
            />
          ) : (
            <Pressable onPress={() => setNotesOpen(true)}>
              <Label style={{ color: colors.primary }}>+ Add a note</Label>
            </Pressable>
          )}
          <Button
            label={loading ? 'Saving…' : 'Save entry'}
            action={handleSubmit}
            disabled={loading || !accounts.length}
          />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  )
}
