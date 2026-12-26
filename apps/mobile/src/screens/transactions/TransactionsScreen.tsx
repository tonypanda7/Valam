import React, { useContext, useState, useCallback } from 'react'
import { View, TextInput, FlatList, Alert, ActivityIndicator } from 'react-native'
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context'
import { useFocusEffect } from '@react-navigation/native'
import { Action, Backdrop, Heading, Label, LedgerView, Pills, layout } from '../../components/Design'
import { transactionAPI } from '../../services/api'
import { useAuth } from '../../hooks/useauth'
import { useTheme } from '../../theme/ThemeContext'
import TransactionCard, { payment } from '../../components/TransactionCard'
import TransactionDetailModal from '../../components/TransactionDetailModal'

type DateFilter = 'all' | '10' | '30'

export default function TransactionsScreen() {
  const { colors } = useTheme()
  const [transactions, setTransactions] = useState<any[]>([])
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(false)
  const [hasMore, setHasMore] = useState(true)
  const [filter, setFilter] = useState<DateFilter>('all')
  const { tools, revision } = useAuth()
  const [selectedTx, setSelectedTx] = useState<any | null>(null)

  const handleManualSync = async () => {
    tools('SMS')
  }

  const fetchTransactions = async (pageNum: number, clear = false) => {
    if (loading && pageNum === 1 && !clear) return
    try {
      setLoading(true)
      const daysParam = filter === 'all' ? undefined : parseInt(filter, 10)
      const res = await transactionAPI.getAll(pageNum, daysParam)
      const newTxs = res.data.Transaction || []
      if (clear) {
        setTransactions(newTxs)
      } else {
        setTransactions((prev) => [...prev, ...newTxs])
      }
      setHasMore(newTxs.length >= 20)
      setPage(pageNum)
    } catch (err) {
      console.error('Error fetching transactions:', err)
    } finally {
      setLoading(false)
    }
  }

  // Refetch when screen gains focus OR filter changes
  useFocusEffect(
    useCallback(() => {
      fetchTransactions(1, true)
    }, [filter, revision]),
  )

  const handleDelete = (id: string) => {
    Alert.alert('Delete Transaction', 'Are you sure you want to delete this transaction record?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await transactionAPI.delete(id)
            fetchTransactions(1, true)
          } catch (err) {
            Alert.alert('Error', 'Failed to delete transaction')
          }
        },
      },
    ])
  }

  const loadMore = () => {
    if (hasMore && !loading) fetchTransactions(page + 1)
  }

  const data = useContext(LedgerView)
  const { bottom } = useSafeAreaInsets()
  const [query, setQuery] = useState('')
  const term = query.trim().toLowerCase()
  const visible =
    term && data
      ? data.rows
          .filter(
            (r) =>
              (filter === 'all' || Date.parse(r.recordedAt) >= Date.now() - Number(filter) * 86400000) &&
              [r.merchant, r.category, r.source, r.reference, r.note, r.day]
                .join(' ')
                .toLowerCase()
                .includes(term),
          )
          .map((r) => ({ ...payment(r, data.accounts), source: r.source }))
      : transactions

  return (
    <SafeAreaView style={{ flex: 1 }} edges={['top']}>
      <Backdrop />
      <FlatList
        data={visible}
        keyExtractor={(item) => item.id}
        refreshing={loading && page === 1}
        onRefresh={() => fetchTransactions(1, true)}
        onEndReached={term ? undefined : loadMore}
        onEndReachedThreshold={0.3}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingTop: 24, paddingHorizontal: 22, paddingBottom: 120 + bottom }}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <View style={{ gap: 28, marginBottom: 28 }}>
            <Heading>Activity</Heading>
            <TextInput
              accessibilityLabel="Search payments"
              placeholder="Search payments"
              value={query}
              onChangeText={setQuery}
              clearButtonMode="while-editing"
              returnKeyType="search"
              placeholderTextColor={colors.foreground + '88'}
              style={[
                layout.input,
                { color: colors.foreground, borderColor: colors.line, backgroundColor: colors.card },
              ]}
            />
            {term !== '' && (
              <View style={[layout.row, { marginVertical: -18 }]}>
                <Action onPress={() => tools('Search')}>Search &amp; filters</Action>
                <Action onPress={handleManualSync}>Sync SMS</Action>
              </View>
            )}
            <Pills
              items={['all', '10', '30'] as const}
              selected={filter}
              onSelect={setFilter}
              format={(v) => (v === 'all' ? 'All' : v + ' days')}
            />
          </View>
        }
        ListEmptyComponent={
          !loading ? (
            <Label kind="small">
              {term ? 'No matching payments.' : 'No payments yet. Add an entry or sync SMS.'}
            </Label>
          ) : null
        }
        ItemSeparatorComponent={() => <View style={{ height: 4 }} />}
        renderItem={({ item }) => (
          <TransactionCard
            transaction={item}
            onDelete={item.source === 'Cash' ? handleDelete : undefined}
            onPress={setSelectedTx}
          />
        )}
        ListFooterComponent={
          <View style={layout.row}>
            {loading && page > 1 && <ActivityIndicator color={colors.primary} />}
            {!term && <Action onPress={() => tools('Search')}>Search &amp; filters</Action>}
            {!term && <Action onPress={handleManualSync}>Sync SMS</Action>}
          </View>
        }
      />
      <TransactionDetailModal
        visible={!!selectedTx}
        transaction={selectedTx}
        onClose={() => setSelectedTx(null)}
        onSave={(txId, newCategory) => {
          setTransactions((prev) =>
            prev.map((t) =>
              t.id === txId ? { ...t, category: newCategory, categorySource: 'MANUAL' } : t,
            ),
          )
          setSelectedTx((prev: any) =>
            prev ? { ...prev, category: newCategory, categorySource: 'MANUAL' } : null,
          )
        }}
      />
    </SafeAreaView>
  )
}
