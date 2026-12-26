import React, { useState, useCallback } from 'react'
import { View, ScrollView, Pressable, ActivityIndicator, Alert } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useFocusEffect } from '@react-navigation/native'
import { useTheme } from '../../theme/ThemeContext'
import { BLUE, YELLOW } from '../../theme/color'
import { billAPI, goalAPI } from '../../services/api'
import { Action, Label, layout } from '../../components/Design'
import { Due } from '../../components/Due'
import { Button } from '../../ui'

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

export default function BillsScreen({ navigation }: any) {
  const { colors } = useTheme()
  const { bottom } = useSafeAreaInsets()
  const [goals, setGoals] = useState<any[]>([])
  const [currentYear, setCurrentYear] = useState(new Date().getFullYear())
  const [currentMonth, setCurrentMonth] = useState(new Date().getMonth() + 1) // 1-indexed
  const [selectedDay, setSelectedDay] = useState<number | null>(new Date().getDate())
  const [calendarBills, setCalendarBills] = useState<Record<string, any[]>>({})
  const [allBills, setAllBills] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  const loadData = async () => {
    try {
      setLoading(true)
      const [calRes, listRes, goalRes] = await Promise.all([
        billAPI.calendar(currentYear, currentMonth),
        billAPI.getAll(),
        goalAPI.getAll(),
      ])
      setCalendarBills(calRes.data.data || {})
      setAllBills(listRes.data.bills || [])
      setGoals(goalRes.data.goals || [])
    } catch (error) {
      console.error('Error fetching bills:', error)
      Alert.alert('Error', 'Failed to retrieve bills data')
    } finally {
      setLoading(false)
    }
  }

  useFocusEffect(
    useCallback(() => {
      loadData()
    }, [currentYear, currentMonth]),
  )

  const handlePrevMonth = () => {
    if (currentMonth === 1) {
      setCurrentMonth(12)
      setCurrentYear((prev) => prev - 1)
    } else {
      setCurrentMonth((prev) => prev - 1)
    }
    setSelectedDay(null)
  }

  const handleNextMonth = () => {
    if (currentMonth === 12) {
      setCurrentMonth(1)
      setCurrentYear((prev) => prev + 1)
    } else {
      setCurrentMonth((prev) => prev + 1)
    }
    setSelectedDay(null)
  }

  const handlePayBill = async (id: string) => {
    try {
      setLoading(true)
      await billAPI.pay(id)
      Alert.alert('Success', 'Bill marked as paid! Next instance created.')
      loadData()
    } catch (error) {
      Alert.alert('Error', 'Failed to pay bill')
      setLoading(false)
    }
  }

  const handleDeleteBill = (id: string) => {
    Alert.alert(
      'Delete Bill',
      'Are you sure you want to delete this bill reminder? Recurring instances will stop.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              setLoading(true)
              await billAPI.delete(id)
              Alert.alert('Success', 'Bill deleted')
              loadData()
            } catch (error) {
              Alert.alert('Error', 'Failed to delete bill')
              setLoading(false)
            }
          },
        },
      ],
    )
  }

  // Generate Calendar Grid
  const getDaysInMonth = (year: number, month: number) => new Date(year, month, 0).getDate()
  const getFirstDayOfWeek = (year: number, month: number) => new Date(year, month - 1, 1).getDay()

  const daysInMonth = getDaysInMonth(currentYear, currentMonth)
  const firstDayOfWeek = (getFirstDayOfWeek(currentYear, currentMonth) + 6) % 7

  const daysArray: (number | null)[] = []
  for (let i = 0; i < firstDayOfWeek; i++) {
    daysArray.push(null)
  }
  for (let i = 1; i <= daysInMonth; i++) {
    daysArray.push(i)
  }

  const handleDeleteGoal = (goal: any) => {
    Alert.alert('Delete Goal', `Remove "${goal.name}"? This cannot be undone.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await goalAPI.delete(goal.id)
            loadData()
          } catch (err) {
            Alert.alert('Error', 'Failed to delete goal')
          }
        },
      },
    ])
  }

  const deadlines = goals.filter(
    (g) =>
      g.deadline &&
      g.deadline.getMonth() + 1 === currentMonth &&
      g.deadline.getFullYear() === currentYear,
  )
  const selectedBills = selectedDay ? calendarBills[String(selectedDay)] || [] : []
  const renderDue = (bill: any) => (
    <Due
      key={bill.id}
      {...bill}
      date={bill.dueDate}
      pay={() => handlePayBill(bill.id)}
      remove={() => handleDeleteBill(bill.id)}
      busy={loading}
    />
  )
  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ paddingHorizontal: 22, paddingBottom: 120 + bottom, gap: 28 }}
    >
      <View style={layout.section}>
        <View style={layout.row}>
          <Pressable
            accessibilityLabel="Previous month"
            style={[layout.button, { backgroundColor: colors.muted }]}
            onPress={handlePrevMonth}
          >
            <Label>‹</Label>
          </Pressable>
          <Label kind="heading">
            {MONTH_NAMES[currentMonth - 1]} {currentYear}
          </Label>
          <Pressable
            accessibilityLabel="Next month"
            style={[layout.button, { backgroundColor: colors.muted }]}
            onPress={handleNextMonth}
          >
            <Label>›</Label>
          </Pressable>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 4 }}>
          {Array.from('MTWTFSS').map((d, i) => (
            <Label key={i} kind="small" style={{ width: '14.2857%', textAlign: 'center' }}>
              {d}
            </Label>
          ))}
          {daysArray.map((d, i) => {
            const due = d && calendarBills[String(d)]?.length
            return (
              <View key={i} style={[layout.center, { width: '14.2857%' }]}>
                {d !== null && (
                  <Pressable
                    onPress={() => setSelectedDay(d)}
                    style={[
                      layout.center,
                      {
                        width: '94%',
                        maxWidth: 48,
                        height: 44,
                        borderRadius: 24,
                        backgroundColor: due ? YELLOW : 'transparent',
                        borderWidth: selectedDay === d ? 2 : 0,
                        borderColor: colors.primary,
                      },
                    ]}
                  >
                    <Label style={due ? { color: BLUE, fontWeight: '600' } : undefined}>{d}</Label>
                    {deadlines.some((g) => g.deadline.getDate() === d) && (
                      <View
                        style={{
                          position: 'absolute',
                          bottom: 4,
                          width: 5,
                          height: 5,
                          borderRadius: 3,
                          backgroundColor: due ? BLUE : colors.primary,
                        }}
                      />
                    )}
                  </Pressable>
                )}
              </View>
            )
          })}
        </View>
        {selectedBills.map(renderDue)}
        {deadlines
          .filter((g) => g.deadline.getDate() === selectedDay)
          .map((g) => (
            <View key={g.id} style={layout.row}>
              <Action onPress={() => navigation.navigate('GoalDetail', { id: g.id })}>{g.name} ›</Action>
              <Action onPress={() => handleDeleteGoal(g)}>Delete goal</Action>
            </View>
          ))}
      </View>
      <View style={layout.section}>
        <Label kind="heading">All dues</Label>
        {loading ? (
          <ActivityIndicator color={colors.primary} />
        ) : allBills.length ? (
          allBills.map(renderDue)
        ) : (
          <Label>Nothing due</Label>
        )}
      </View>
      <Button label="Add a due" action={() => navigation.navigate('AddBill')} />
    </ScrollView>
  )
}
