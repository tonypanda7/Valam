import React, { useState, useCallback } from 'react'
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator } from 'react-native'
import { useFocusEffect } from '@react-navigation/native'
import { goalAPI } from '../../services/api'
import AmountText from '../../components/AmountText'
import EmptyState from '../../components/EmptyState'
import { useTheme } from '../../theme/ThemeContext'
import { fonts } from '../../theme/color'

export default function GoalsScreen({ navigation }: any) {
  const { colors } = useTheme()
  const styles = createStyles(colors)
  const [goals, setGoals] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  const fetchGoals = async () => {
    try {
      setLoading(true)
      const res = await goalAPI.getAll()
      setGoals(res.data.goals || [])
    } catch (error) {
      console.error('Error fetching goals:', error)
    } finally {
      setLoading(false)
    }
  }

  useFocusEffect(
    useCallback(() => {
      fetchGoals()
    }, []),
  )

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'COMPLETED':
        return '#10b981'
      case 'ON_TRACK':
        return '#10b981'
      case 'BEHIND':
        return '#b37b30'
      case 'OVERDUE':
        return '#ef4444'
      default:
        return '#64766d'
    }
  }

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'COMPLETED':
        return 'Completed'
      case 'ON_TRACK':
        return 'On Track'
      case 'BEHIND':
        return 'Behind'
      case 'OVERDUE':
        return 'Overdue'
      default:
        return 'No Deadline'
    }
  }

  if (loading && goals.length === 0) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator size="large" color="#407665" />
      </View>
    )
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={goals}
        keyExtractor={(item) => item.id}
        refreshing={loading}
        onRefresh={fetchGoals}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <EmptyState
            icon="🎯"
            title="No saving goals set"
            message="Create a goal to start saving automatically and get smart savings insights."
          />
        }
        renderItem={({ item }) => {
          const insights = item.insights || {}
          const progress = insights.progressPct ?? 0
          const statusColor = getStatusColor(insights.status)

          return (
            <TouchableOpacity
              style={styles.card}
              activeOpacity={0.7}
              onPress={() => navigation.navigate('GoalDetail', { id: item.id })}
            >
              <View style={styles.cardHeader}>
                <Text style={styles.emoji}>{item.emoji || '🎯'}</Text>
                <View style={styles.headerInfo}>
                  <Text style={styles.goalName} numberOfLines={1}>
                    {item.name}
                  </Text>
                  {insights.status && (
                    <View style={[styles.badge, { backgroundColor: statusColor + '15' }]}>
                      <Text style={[styles.badgeText, { color: statusColor }]}>
                        {getStatusLabel(insights.status)}
                      </Text>
                    </View>
                  )}
                </View>
              </View>

              <View style={styles.progressSection}>
                <View style={styles.progressBarBg}>
                  <View
                    style={[
                      styles.progressBarFill,
                      { width: `${progress}%`, backgroundColor: statusColor },
                    ]}
                  />
                </View>
                <View style={styles.progressTextRow}>
                  <Text style={styles.percentageText}>{progress}% saved</Text>
                  <View style={styles.amounts}>
                    <AmountText paise={item.savedAmount} style={styles.savedAmount} />
                    <Text style={styles.divider}> / </Text>
                    <AmountText paise={item.targetAmount} style={styles.targetAmount} />
                  </View>
                </View>
              </View>

              {insights.monthlyRequired &&
                insights.monthlyRequired > 0 &&
                insights.status !== 'COMPLETED' && (
                  <View style={styles.insightsRow}>
                    <Text style={styles.insightLabel}>Required savings:</Text>
                    <AmountText paise={insights.monthlyRequired} style={styles.insightValue} />
                    <Text style={styles.insightSuffix}>/mo</Text>
                  </View>
                )}
            </TouchableOpacity>
          )
        }}
      />

      <TouchableOpacity
        style={styles.fab}
        activeOpacity={0.8}
        onPress={() => navigation.navigate('AddGoal')}
      >
        <Text style={styles.fabIcon}>+</Text>
      </TouchableOpacity>
    </View>
  )
}

const createStyles = (colors: any) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    loader: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      backgroundColor: colors.background,
    },
    list: {
      padding: 16,
      paddingBottom: 88,
      gap: 16,
    },
    card: {
      backgroundColor: colors.card,
      borderRadius: 16,
      padding: 16,
      borderWidth: 1,
      borderColor: colors.border,
    },
    cardHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 16,
    },
    emoji: {
      fontSize: 32,
      marginRight: 14,
    },
    headerInfo: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 12,
    },
    goalName: {
      fontSize: 16,
      fontWeight: '700',
      color: colors.foreground,
      flex: 1,
      fontFamily: fonts.bodyBold,
    },
    badge: {
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 6,
    },
    badgeText: {
      fontSize: 11,
      fontWeight: '600',
    },
    progressSection: {
      marginBottom: 12,
    },
    progressBarBg: {
      height: 8,
      borderRadius: 4,
      backgroundColor: colors.border,
      overflow: 'hidden',
      marginBottom: 8,
    },
    progressBarFill: {
      height: '100%',
      borderRadius: 4,
    },
    progressTextRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    percentageText: {
      fontSize: 12,
      color: colors.mutedForeground,
      fontWeight: '600',
      fontFamily: fonts.bodySemi,
    },
    amounts: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    savedAmount: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.foreground,
      fontFamily: fonts.mono,
    },
    divider: {
      fontSize: 12,
      color: colors.mutedForeground,
    },
    targetAmount: {
      fontSize: 13,
      color: colors.mutedForeground,
      fontWeight: '500',
      fontFamily: fonts.mono,
    },
    insightsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.muted,
      borderRadius: 8,
      padding: 10,
      marginTop: 4,
    },
    insightLabel: {
      fontSize: 12,
      color: colors.mutedForeground,
      fontWeight: '500',
      marginRight: 6,
      fontFamily: fonts.body,
    },
    insightValue: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.foreground,
      fontFamily: fonts.monoSemi,
    },
    insightSuffix: {
      fontSize: 11,
      color: colors.mutedForeground,
      marginLeft: 2,
      fontFamily: fonts.body,
    },
    fab: {
      position: 'absolute',
      bottom: 24,
      right: 24,
      width: 56,
      height: 56,
      borderRadius: 28,
      backgroundColor: colors.foreground,
      justifyContent: 'center',
      alignItems: 'center',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.2,
      shadowRadius: 6,
      elevation: 5,
    },
    fabIcon: {
      fontSize: 28,
      color: colors.card,
      fontWeight: '300',
      lineHeight: 32,
    },
  })
