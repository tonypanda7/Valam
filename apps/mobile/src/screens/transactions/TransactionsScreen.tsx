import React, { useState, useCallback } from 'react'
import {
  View,
  Text,
  SectionList,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useFocusEffect } from '@react-navigation/native'
import { RefreshCw, Plus } from 'lucide-react-native'
import { transactionAPI } from '../../services/api'
import { useAuth } from '../../hooks/useauth'
import { useTheme } from '../../theme/ThemeContext'
import { fonts, PINE } from '../../theme/color'
import TransactionCard from '../../components/TransactionCard'
import EmptyState from '../../components/EmptyState'
import TransactionDetailModal from '../../components/TransactionDetailModal'

type DateFilter = 'all' | '10' | '30'

export default function TransactionsScreen({ navigation }: any) {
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

  const groupTransactionsByMonth = (txs: any[]) => {
    const sectionsMap: { [key: string]: any[] } = {}
    txs.forEach((tx) => {
      const date = tx.dateTime ? new Date(tx.dateTime) : null
      const monthYear =
        date && !isNaN(date.getTime())
          ? date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
          : 'Unspecified Date'

      if (!sectionsMap[monthYear]) {
        sectionsMap[monthYear] = []
      }
      sectionsMap[monthYear].push(tx)
    })

    return Object.keys(sectionsMap).map((title) => ({
      title,
      data: sectionsMap[title],
    }))
  }

  const groupedSections = groupTransactionsByMonth(transactions)

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <SectionList
          sections={groupedSections}
          keyExtractor={(item: any) => item.id}
          refreshing={loading && page === 1}
          onRefresh={() => fetchTransactions(1, true)}
          onEndReached={loadMore}
          onEndReachedThreshold={0.3}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          ListHeaderComponent={
            <View style={{ marginBottom: 8 }}>
              <View style={styles.header}>
                <Text style={[styles.display, { color: colors.foreground, fontFamily: fonts.display }]}>
                  Transactions
                </Text>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <TouchableOpacity
                    style={[styles.pillBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
                    onPress={() => navigation.navigate('AddTransaction')}
                    activeOpacity={0.8}
                  >
                    <Plus size={14} color={colors.mutedForeground} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.pillBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
                    onPress={handleManualSync}
                    activeOpacity={0.8}
                  >
                    <RefreshCw size={13} color={colors.mutedForeground} />
                    <Text
                      style={[styles.pillText, { color: colors.mutedForeground, fontFamily: fonts.body }]}
                    >
                      Sync SMS
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              <TouchableOpacity
                style={{ alignSelf: 'flex-start', paddingBottom: 10 }}
                onPress={() => tools('Search')}
              >
                <Text style={{ fontFamily: fonts.bodySemi, color: colors.foreground }}>
                  Search & filters
                </Text>
              </TouchableOpacity>
              {/* Filter Pills */}
              <View style={styles.filterRow}>
                {(['all', '10', '30'] as const).map((f) => (
                  <TouchableOpacity
                    key={f}
                    style={[
                      styles.filterPill,
                      {
                        backgroundColor: filter === f ? colors.foreground : colors.card,
                        borderColor: colors.border,
                      },
                    ]}
                    onPress={() => setFilter(f)}
                    activeOpacity={0.8}
                  >
                    <Text
                      style={[
                        styles.filterPillText,
                        {
                          color: filter === f ? colors.card : colors.mutedForeground,
                          fontFamily: filter === f ? fonts.bodyBold : fonts.body,
                        },
                      ]}
                    >
                      {f === 'all' ? 'All' : f === '10' ? 'Last 10 Days' : 'Last 30 Days'}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          }
          ListEmptyComponent={
            !loading ? (
              <EmptyState
                icon="💸"
                title="No transactions found"
                message="Configure SMS Sync or add transactions manually to start tracking your finances."
              />
            ) : null
          }
          renderSectionHeader={({ section: { title } }) => (
            <View style={[styles.sectionHeader, { backgroundColor: colors.background }]}>
              <Text
                style={[
                  styles.sectionHeaderTitle,
                  { color: colors.mutedForeground, fontFamily: fonts.bodyBold },
                ]}
              >
                {title.toUpperCase()}
              </Text>
            </View>
          )}
          renderItem={({ item }: any) => (
            <TransactionCard
              transaction={item}
              onDelete={item.source === 'Cash' ? handleDelete : undefined}
              onPress={setSelectedTx}
            />
          )}
          ListFooterComponent={
            loading && page > 1 ? (
              <ActivityIndicator style={styles.footerLoader} size="small" color={PINE} />
            ) : null
          }
        />
      </View>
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

const styles = StyleSheet.create({
  container: { flex: 1 },
  listContent: { padding: 16, paddingBottom: 100 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  display: { fontSize: 26 },
  pillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  pillText: { fontSize: 12, marginLeft: 4 },
  footerLoader: { padding: 16 },
  filterRow: { flexDirection: 'row', gap: 8, marginTop: 4, marginBottom: 8 },
  filterPill: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, borderWidth: 1 },
  filterPillText: { fontSize: 11 },
  sectionHeader: { paddingVertical: 10, paddingHorizontal: 4, marginTop: 12, marginBottom: 4 },
  sectionHeaderTitle: { fontSize: 11, letterSpacing: 1 },
})
