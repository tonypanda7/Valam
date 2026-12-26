import React, { useState, useCallback } from 'react'
import { View, FlatList, Pressable, ActivityIndicator } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useFocusEffect } from '@react-navigation/native'
import { goalAPI } from '../../services/api'
import { money } from '../../data'
import { useTheme } from '../../theme/ThemeContext'
import { Button } from '../../ui'
import { Label, layout, Bar } from '../../components/Design'
export default function GoalsScreen({ navigation }: any) {
  const { colors } = useTheme()
  const { bottom } = useSafeAreaInsets()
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

  if (loading && !goals.length) return <ActivityIndicator color={colors.primary} />
  return (
    <FlatList
      data={goals}
      keyExtractor={(item) => item.id}
      refreshing={loading}
      onRefresh={fetchGoals}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ gap: 28, paddingHorizontal: 22, paddingBottom: 120 + bottom }}
      ListEmptyComponent={<Label kind="small">No savings goals yet.</Label>}
      renderItem={({ item }) => {
        const progress = item.insights?.progressPct ?? 0
        return (
          <Pressable
            accessibilityRole="button"
            onPress={() => navigation.navigate('GoalDetail', { id: item.id })}
            style={[layout.card, { backgroundColor: colors.muted }]}
          >
            <View style={layout.row}>
              <Label kind="heading" style={{ flex: 1 }}>
                {item.emoji ? item.emoji + ' ' : ''}
                {item.name}
              </Label>
              <Label kind="bold">{progress}%</Label>
            </View>
            <Bar fraction={progress / 100} />
            <View style={layout.row}>
              <Label>{money(item.savedAmount)} saved</Label>
              <Label kind="bold">of {money(item.targetAmount)}</Label>
            </View>
            <Label kind="small">
              {getStatusLabel(item.insights?.status)}
              {item.due ? ' · ' + item.due : ''}
              {item.insights?.monthlyRequired
                ? ' · ' + money(item.insights.monthlyRequired) + '/mo'
                : ''}
            </Label>
            <Label kind="bold" style={{ color: colors.primary }}>
              Add savings &amp; details ›
            </Label>
          </Pressable>
        )
      }}
      ListFooterComponent={<Button label="New goal" action={() => navigation.navigate('AddGoal')} />}
    />
  )
}
