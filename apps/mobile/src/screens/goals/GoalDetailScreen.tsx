import React, { useState, useCallback } from 'react'
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
} from 'react-native'
import { useFocusEffect } from '@react-navigation/native'
import { goalAPI } from '../../services/api'
import AmountText from '../../components/AmountText'
import { useTheme } from '../../theme/ThemeContext'
import { fonts } from '../../theme/color'

export default function GoalDetailScreen({ route, navigation }: any) {
  const { colors } = useTheme()
  const styles = createStyles(colors)
  const { id } = route.params
  const [goal, setGoal] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [contributeAmount, setContributeAmount] = useState('')
  const [contributeNote, setContributeNote] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const fetchGoalDetails = async () => {
    try {
      setLoading(true)
      const res = await goalAPI.getOne(id)
      setGoal(res.data.goal)
    } catch (error) {
      console.error('Error fetching goal details:', error)
      Alert.alert('Error', 'Failed to retrieve goal details')
      navigation.goBack()
    } finally {
      setLoading(false)
    }
  }

  useFocusEffect(
    useCallback(() => {
      fetchGoalDetails()
    }, [id]),
  )

  const handleContribute = async () => {
    if (!contributeAmount) {
      Alert.alert('Error', 'Please enter an amount')
      return
    }

    const rupees = parseFloat(contributeAmount)
    if (isNaN(rupees) || rupees <= 0) {
      Alert.alert('Error', 'Please enter a valid amount')
      return
    }

    const paise = Math.round(rupees * 100)

    try {
      setSubmitting(true)
      const res = await goalAPI.contribute(id, paise, contributeNote.trim() || undefined)
      Alert.alert('Success', res.data.message || 'Contribution added!')
      setContributeAmount('')
      setContributeNote('')
      fetchGoalDetails()
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.message || 'Failed to add contribution')
    } finally {
      setSubmitting(false)
    }
  }

  const handleDelete = () => {
    Alert.alert(
      'Delete Goal',
      'Are you sure you want to delete this saving goal? This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              setLoading(true)
              await goalAPI.delete(id)
              Alert.alert('Success', 'Goal deleted')
              navigation.goBack()
            } catch (error) {
              Alert.alert('Error', 'Failed to delete goal')
              setLoading(false)
            }
          },
        },
      ],
    )
  }

  if (loading && !goal) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator size="large" color="#407665" />
      </View>
    )
  }

  const insights = goal?.insights || {}
  const progress = insights.progressPct ?? 0

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.headerCard}>
          <Text style={styles.emoji}>{goal?.emoji || '🎯'}</Text>
          <Text style={styles.name}>{goal?.name}</Text>
          {goal?.description ? <Text style={styles.description}>{goal.description}</Text> : null}

          <View style={styles.progressContainer}>
            <View style={styles.progressBarBg}>
              <View
                style={[
                  styles.progressBarFill,
                  { width: `${progress}%`, backgroundColor: progress === 100 ? '#10b981' : '#407665' },
                ]}
              />
            </View>
            <View style={styles.progressInfo}>
              <Text style={styles.progressPct}>{progress}% Saved</Text>
              <View style={styles.amounts}>
                <AmountText paise={goal?.savedAmount} style={styles.savedAmount} />
                <Text style={styles.slash}> / </Text>
                <AmountText paise={goal?.targetAmount} style={styles.targetAmount} />
              </View>
            </View>
          </View>
        </View>

        {/* Insights Section */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Insights & Strategy</Text>
          <View style={styles.insightGrid}>
            <View style={styles.insightItem}>
              <Text style={styles.insightLabel}>Status</Text>
              <Text
                style={[
                  styles.insightValue,
                  {
                    color:
                      insights.status === 'ON_TRACK' || insights.status === 'COMPLETED'
                        ? '#10b981'
                        : insights.status === 'BEHIND'
                          ? '#b37b30'
                          : '#ef4444',
                  },
                ]}
              >
                {insights.status?.replace('_', ' ')}
              </Text>
            </View>
            <View style={styles.insightItem}>
              <Text style={styles.insightLabel}>Days Left</Text>
              <Text style={styles.insightValue}>
                {insights.daysLeft !== null ? insights.daysLeft : 'N/A'}
              </Text>
            </View>
            <View style={styles.insightItem}>
              <Text style={styles.insightLabel}>Weekly Required</Text>
              {insights.weeklyRequired ? (
                <AmountText paise={insights.weeklyRequired} style={styles.insightValueAmount} />
              ) : (
                <Text style={styles.insightValue}>N/A</Text>
              )}
            </View>
            <View style={styles.insightItem}>
              <Text style={styles.insightLabel}>Monthly Required</Text>
              {insights.monthlyRequired ? (
                <AmountText paise={insights.monthlyRequired} style={styles.insightValueAmount} />
              ) : (
                <Text style={styles.insightValue}>N/A</Text>
              )}
            </View>
          </View>
        </View>

        {/* Contribution Form */}
        {!goal?.isCompleted && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Add Savings</Text>
            <TextInput
              style={styles.input}
              placeholder="Amount (₹) e.g. 500"
              value={contributeAmount}
              onChangeText={setContributeAmount}
              keyboardType="numeric"
            />
            <TextInput
              style={styles.input}
              placeholder="Note (optional) e.g. Monthly transfer"
              value={contributeNote}
              onChangeText={setContributeNote}
            />
            <TouchableOpacity style={styles.btn} onPress={handleContribute} disabled={submitting}>
              {submitting ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.btnText}>Contribute to Goal</Text>
              )}
            </TouchableOpacity>
          </View>
        )}

        {/* History */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Contribution History</Text>
          {goal?.contributions && goal.contributions.length > 0 ? (
            goal.contributions.map((c: any) => (
              <View key={c.id} style={styles.historyRow}>
                <View>
                  <Text style={styles.historyDate}>{new Date(c.createdAt).toLocaleDateString()}</Text>
                  {c.note ? <Text style={styles.historyNote}>{c.note}</Text> : null}
                </View>
                <AmountText paise={c.amount} type="INCOME" style={styles.historyAmount} />
              </View>
            ))
          ) : (
            <Text style={styles.emptyText}>No contributions made yet.</Text>
          )}
        </View>

        {/* Delete button */}
        <TouchableOpacity style={styles.deleteBtn} onPress={handleDelete}>
          <Text style={styles.deleteBtnText}>Delete Saving Goal</Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

const createStyles = (colors: any) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    content: { padding: 16, paddingBottom: 40, gap: 16 },
    loader: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      backgroundColor: colors.background,
    },
    headerCard: {
      backgroundColor: colors.card,
      borderRadius: 20,
      padding: 24,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
    },
    emoji: { fontSize: 64, marginBottom: 12 },
    name: {
      fontSize: 22,
      fontWeight: '700',
      color: colors.foreground,
      marginBottom: 6,
      textAlign: 'center',
      fontFamily: fonts.bodyBold,
    },
    description: {
      fontSize: 14,
      color: colors.mutedForeground,
      marginBottom: 20,
      textAlign: 'center',
      lineHeight: 20,
      fontFamily: fonts.body,
    },
    progressContainer: { width: '100%', marginTop: 8 },
    progressBarBg: {
      height: 8,
      borderRadius: 4,
      backgroundColor: colors.border,
      overflow: 'hidden',
      marginBottom: 10,
    },
    progressBarFill: { height: '100%', borderRadius: 4 },
    progressInfo: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    progressPct: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.mutedForeground,
      fontFamily: fonts.bodySemi,
    },
    amounts: { flexDirection: 'row', alignItems: 'center' },
    savedAmount: { fontSize: 14, fontWeight: '700', color: colors.foreground, fontFamily: fonts.mono },
    slash: { fontSize: 12, color: colors.mutedForeground },
    targetAmount: {
      fontSize: 14,
      color: colors.mutedForeground,
      fontWeight: '500',
      fontFamily: fonts.mono,
    },
    card: {
      backgroundColor: colors.card,
      borderRadius: 16,
      padding: 16,
      borderWidth: 1,
      borderColor: colors.border,
    },
    cardTitle: {
      fontSize: 16,
      fontWeight: '700',
      color: colors.foreground,
      marginBottom: 14,
      fontFamily: fonts.bodyBold,
    },
    insightGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
    insightItem: {
      width: '47%',
      backgroundColor: colors.muted,
      borderRadius: 12,
      padding: 12,
      borderWidth: 1,
      borderColor: colors.border,
    },
    insightLabel: {
      fontSize: 11,
      color: colors.mutedForeground,
      fontWeight: '600',
      marginBottom: 4,
      textTransform: 'uppercase',
      fontFamily: fonts.bodyBold,
    },
    insightValue: {
      fontSize: 15,
      fontWeight: '700',
      color: colors.foreground,
      fontFamily: fonts.monoSemi,
    },
    insightValueAmount: { fontSize: 15, fontWeight: '700' },
    input: {
      borderWidth: 1.5,
      borderColor: colors.border,
      borderRadius: 12,
      padding: 12,
      fontSize: 15,
      marginBottom: 12,
      backgroundColor: colors.card,
      color: colors.foreground,
    },
    btn: { backgroundColor: colors.foreground, borderRadius: 12, padding: 14, alignItems: 'center' },
    btnText: { color: colors.card, fontSize: 15, fontWeight: '600', fontFamily: fonts.bodyBold },
    historyRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    historyDate: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.foreground,
      fontFamily: fonts.bodySemi,
    },
    historyNote: { fontSize: 12, color: colors.mutedForeground, marginTop: 2, fontFamily: fonts.body },
    historyAmount: { fontSize: 14, fontWeight: '700', color: colors.foreground, fontFamily: fonts.mono },
    emptyText: {
      color: colors.mutedForeground,
      fontSize: 13,
      textAlign: 'center',
      paddingVertical: 10,
      fontFamily: fonts.body,
    },
    deleteBtn: {
      padding: 16,
      alignItems: 'center',
      backgroundColor: colors.muted,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
    },
    deleteBtnText: { color: '#ef4444', fontSize: 15, fontWeight: '700', fontFamily: fonts.bodyBold },
  })
