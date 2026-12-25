import React, { useState, useCallback } from 'react'
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useFocusEffect } from '@react-navigation/native'
import { ChevronLeft, Sparkles, ArrowUpRight, ArrowDownLeft } from 'lucide-react-native'
import { useTheme } from '../../theme/ThemeContext'
import { fonts, PINE, GREEN } from '../../theme/color'
import { reviewAPI } from '../../services/api'
import { CATEGORY_META, REVIEW_CATEGORIES } from '../../theme/categories'

export default function ReviewScreen({ navigation }: any) {
  const { colors } = useTheme()
  const [loading, setLoading] = useState(true)
  const [queue, setQueue] = useState<any[]>([])
  const [selected, setSelected] = useState<Record<string, string>>({})
  const [applyToAll, setApplyToAll] = useState<Record<string, boolean>>({})
  const [submittingId, setSubmittingId] = useState<string | null>(null)

  const fetchQueue = async () => {
    try {
      setLoading(true)
      const res = await reviewAPI.getQueue()
      setQueue(res.data.transactions || [])
    } catch (err) {
      console.error('Failed to retrieve review queue:', err)
      Alert.alert('Error', 'Failed to retrieve review queue')
    } finally {
      setLoading(false)
    }
  }

  useFocusEffect(
    useCallback(() => {
      fetchQueue()
    }, []),
  )

  const dismiss = (id: string) => setQueue((p) => p.filter((t) => t.id !== id))

  const handleConfirm = async (tx: any) => {
    const category = selected[tx.id]
    if (!category) {
      Alert.alert('Select a category', 'Please choose a category before confirming.')
      return
    }
    try {
      setSubmittingId(tx.id)
      await reviewAPI.correct(tx.id, category, !!applyToAll[tx.id])
      dismiss(tx.id)
    } catch (err: any) {
      Alert.alert('Error', err.response?.data?.message || 'Failed to update category')
    } finally {
      setSubmittingId(null)
    }
  }

  if (loading && queue.length === 0) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
        <View style={[styles.loader, { backgroundColor: colors.background }]}>
          <ActivityIndicator size="large" color={PINE} />
        </View>
      </SafeAreaView>
    )
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={[styles.backBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
          >
            <ChevronLeft size={18} color={colors.foreground} />
          </TouchableOpacity>
          <View>
            <Text style={[styles.titleLg, { color: colors.foreground, fontFamily: fonts.display }]}>
              AI Review
            </Text>
            <Text
              style={[
                styles.caption,
                { color: colors.mutedForeground, marginTop: 1, fontFamily: fonts.body },
              ]}
            >
              Transactions needing your input
            </Text>
          </View>
        </View>

        {queue.length === 0 ? (
          <View style={{ alignItems: 'center', paddingVertical: 60 }}>
            <View style={[styles.doneIconWrap, { backgroundColor: GREEN + '18' }]}>
              <Sparkles size={28} color={GREEN} />
            </View>
            <Text style={[styles.bodyBold, { color: colors.foreground, fontFamily: fonts.bodySemi }]}>
              All caught up!
            </Text>
            <Text
              style={[
                styles.caption,
                { color: colors.mutedForeground, marginTop: 4, fontFamily: fonts.body },
              ]}
            >
              No pending transactions to review
            </Text>
          </View>
        ) : (
          queue.map((tx) => {
            const isIncome = tx.type === 'INCOME'
            const isSubmitting = submittingId === tx.id
            const activeCat = selected[tx.id]
            const dateLabel = new Date(tx.dateTime).toLocaleDateString('en-IN', {
              day: 'numeric',
              month: 'short',
              ...(tx.hasTime ? ({ hour: 'numeric', minute: '2-digit' } as const) : {}),
            })
            return (
              <View
                key={tx.id}
                style={[styles.card, { backgroundColor: colors.card, borderColor: PINE + '30' }]}
              >
                <View style={styles.cardTop}>
                  <View style={{ flex: 1 }}>
                    <Text
                      style={[styles.bodyBold, { color: colors.foreground, fontFamily: fonts.bodySemi }]}
                    >
                      {tx.description}
                    </Text>
                    <Text
                      style={[
                        styles.caption,
                        { color: colors.mutedForeground, marginTop: 2, fontFamily: fonts.body },
                      ]}
                    >
                      {tx.bankAccount?.bankName ?? 'Unknown account'} · {dateLabel}
                    </Text>
                    {tx.reviewReason && (
                      <Text
                        style={[
                          styles.caption,
                          { color: PINE, marginTop: 4, fontFamily: fonts.bodyMedium },
                        ]}
                      >
                        {tx.reviewReason}
                      </Text>
                    )}
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    {isIncome ? (
                      <ArrowDownLeft size={13} color={GREEN} />
                    ) : (
                      <ArrowUpRight size={13} color={colors.foreground} />
                    )}
                    <Text
                      style={[
                        styles.monoSm,
                        {
                          color: isIncome ? GREEN : colors.foreground,
                          fontFamily: fonts.monoSemi,
                          marginLeft: 2,
                        },
                      ]}
                    >
                      {isIncome ? '+' : '−'} ₹
                      {(Math.abs(tx.amount) / 100).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </Text>
                  </View>
                </View>

                <Text
                  style={[
                    styles.labelCaps,
                    { color: colors.mutedForeground, marginBottom: 8, fontFamily: fonts.bodyBold },
                  ]}
                >
                  SELECT CATEGORY
                </Text>
                <View style={styles.chipsRow}>
                  {REVIEW_CATEGORIES.map((cat) => {
                    const active = activeCat === cat
                    const meta = CATEGORY_META[cat]
                    return (
                      <TouchableOpacity
                        key={cat}
                        onPress={() => setSelected((p) => ({ ...p, [tx.id]: cat }))}
                        style={[
                          styles.chip,
                          { backgroundColor: active ? colors.foreground : colors.muted },
                        ]}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            {
                              color: active ? colors.card : colors.mutedForeground,
                              fontFamily: fonts.bodySemi,
                            },
                          ]}
                        >
                          {meta.label}
                        </Text>
                      </TouchableOpacity>
                    )
                  })}
                </View>

                <TouchableOpacity
                  onPress={() => setApplyToAll((p) => ({ ...p, [tx.id]: !p[tx.id] }))}
                  style={styles.applyAllRow}
                  activeOpacity={0.7}
                >
                  <View
                    style={[
                      styles.checkbox,
                      {
                        borderColor: colors.border,
                        backgroundColor: applyToAll[tx.id] ? colors.foreground : 'transparent',
                      },
                    ]}
                  />
                  <Text
                    style={[
                      styles.caption,
                      { color: colors.mutedForeground, marginLeft: 8, flex: 1, fontFamily: fonts.body },
                    ]}
                  >
                    Apply to similar transactions from this merchant
                  </Text>
                </TouchableOpacity>

                <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
                  <TouchableOpacity
                    onPress={() => handleConfirm(tx)}
                    disabled={!activeCat || isSubmitting}
                    style={[
                      styles.primaryBtn,
                      { flex: 1, backgroundColor: colors.foreground, opacity: activeCat ? 1 : 0.4 },
                    ]}
                  >
                    {isSubmitting ? (
                      <ActivityIndicator size="small" color={colors.card} />
                    ) : (
                      <Text style={[styles.chipText, { color: colors.card, fontFamily: fonts.bodyBold }]}>
                        Confirm
                      </Text>
                    )}
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => dismiss(tx.id)}
                    style={[styles.primaryBtn, { flex: 1, backgroundColor: colors.muted }]}
                  >
                    <Text
                      style={[styles.chipText, { color: colors.foreground, fontFamily: fonts.bodyBold }]}
                    >
                      Skip
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            )
          })
        )}
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  loader: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  scrollContent: { padding: 16, paddingBottom: 32 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 20 },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneIconWrap: {
    width: 64,
    height: 64,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  card: { borderWidth: 1, borderRadius: 16, padding: 16, marginBottom: 12 },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', gap: 8, marginBottom: 10 },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 12 },
  chip: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10 },
  chipText: { fontSize: 12 },
  applyAllRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(128,128,128,0.2)',
  },
  checkbox: { width: 16, height: 16, borderRadius: 4, borderWidth: 1.5 },
  primaryBtn: { borderRadius: 14, paddingVertical: 12, alignItems: 'center' },
  titleLg: { fontSize: 24 },
  bodyBold: { fontSize: 14 },
  caption: { fontSize: 12 },
  labelCaps: { fontSize: 10, letterSpacing: 1.2 },
  monoSm: { fontSize: 13 },
})
