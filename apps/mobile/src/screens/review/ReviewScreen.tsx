import React, { useState, useCallback } from 'react'
import { View, ScrollView, Pressable, ActivityIndicator, Alert } from 'react-native'
import { useFocusEffect } from '@react-navigation/native'
import { useTheme } from '../../theme/ThemeContext'
import { BLUE, YELLOW } from '../../theme/color'
import { Label, Hero, layout } from '../../components/Design'
import { Button } from '../../ui'
import { money } from '../../data'
import { reviewAPI } from '../../services/api'
import { CATEGORY_META, REVIEW_CATEGORIES } from '../../theme/categories'

export default function ReviewScreen() {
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

  if (loading && !queue.length) return <ActivityIndicator color={colors.primary} />
  return (
    <ScrollView contentContainerStyle={{ gap: 28, paddingHorizontal: 22, paddingBottom: 80 }}>
      {!queue.length && <Hero label="Queue" value="All caught up" />}
      {queue.map((tx) => {
        const active = selected[tx.id],
          submitting = submittingId === tx.id
        const date = new Date(tx.dateTime).toLocaleDateString('en-IN', {
          day: 'numeric',
          month: 'short',
          ...(tx.hasTime ? { hour: 'numeric', minute: '2-digit' } : {}),
        })
        return (
          <View key={tx.id} style={[layout.card, { backgroundColor: colors.muted }]}>
            <View style={layout.row}>
              <Label kind="heading" style={{ flex: 1 }}>
                {tx.description}
              </Label>
              <Label kind="bold">
                {tx.type === 'INCOME' ? '+' : '−'}
                {money(tx.amount)}
              </Label>
            </View>
            <Label kind="small">
              {tx.bankAccount?.bankName} · {date}
            </Label>
            {!!tx.reviewReason && <Label kind="small">{tx.reviewReason}</Label>}
            <Label kind="small">Pick a category</Label>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {REVIEW_CATEGORIES.map((cat) => (
                <Pressable
                  key={cat}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active === cat }}
                  onPress={() => setSelected((p) => ({ ...p, [tx.id]: cat }))}
                  style={[
                    layout.button,
                    { paddingHorizontal: 12, backgroundColor: active === cat ? YELLOW : colors.card },
                  ]}
                >
                  <Label style={active === cat && { color: BLUE, fontWeight: '600' }}>
                    {CATEGORY_META[cat].label}
                  </Label>
                </Pressable>
              ))}
            </View>
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: !!applyToAll[tx.id] }}
              onPress={() => setApplyToAll((p) => ({ ...p, [tx.id]: !p[tx.id] }))}
              style={layout.row}
            >
              <View
                style={[
                  layout.center,
                  { width: 22, height: 22, borderRadius: 6, borderWidth: 1, borderColor: colors.line },
                ]}
              >
                {applyToAll[tx.id] && <Label>✓</Label>}
              </View>
              <Label kind="small" style={{ flex: 1 }}>
                Apply to similar transactions from this merchant
              </Label>
            </Pressable>
            <Button
              label={submitting ? 'Saving…' : 'Confirm'}
              action={() => handleConfirm(tx)}
              disabled={!active || submitting}
            />
            <Pressable
              style={[layout.button, { backgroundColor: colors.card }]}
              onPress={() => dismiss(tx.id)}
            >
              <Label>Skip</Label>
            </Pressable>
          </View>
        )
      })}
    </ScrollView>
  )
}
