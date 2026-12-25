import React, { useState, useCallback } from 'react'
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native'
import { useFocusEffect } from '@react-navigation/native'
import { billAPI } from '../../services/api'
import AmountText from '../../components/AmountText'
import EmptyState from '../../components/EmptyState'
import { useTheme } from '../../theme/ThemeContext'
import { fonts, PINE } from '../../theme/color'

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
  const styles = createStyles(colors)
  const [currentYear, setCurrentYear] = useState(new Date().getFullYear())
  const [currentMonth, setCurrentMonth] = useState(new Date().getMonth() + 1) // 1-indexed
  const [selectedDay, setSelectedDay] = useState<number | null>(new Date().getDate())
  const [calendarBills, setCalendarBills] = useState<Record<string, any[]>>({})
  const [allBills, setAllBills] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState<'calendar' | 'list'>('calendar')

  const loadData = async () => {
    try {
      setLoading(true)
      const [calRes, listRes] = await Promise.all([
        billAPI.calendar(currentYear, currentMonth),
        billAPI.getAll(),
      ])
      setCalendarBills(calRes.data.data || {})
      setAllBills(listRes.data.bills || [])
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
  const firstDayOfWeek = getFirstDayOfWeek(currentYear, currentMonth)

  const daysArray: (number | null)[] = []
  for (let i = 0; i < firstDayOfWeek; i++) {
    daysArray.push(null)
  }
  for (let i = 1; i <= daysInMonth; i++) {
    daysArray.push(i)
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'PAID':
        return '#10b981'
      case 'OVERDUE':
        return '#ef4444'
      case 'DUE_SOON':
        return '#b37b30'
      default:
        return '#407665'
    }
  }

  const selectedBills = selectedDay ? calendarBills[String(selectedDay)] || [] : []

  return (
    <View style={styles.container}>
      {/* Tabs */}
      <View style={styles.tabContainer}>
        <TouchableOpacity
          style={[styles.tabButton, tab === 'calendar' && styles.tabActive]}
          onPress={() => setTab('calendar')}
        >
          <Text style={[styles.tabText, tab === 'calendar' && styles.tabActiveText]}>Calendar View</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tabButton, tab === 'list' && styles.tabActive]}
          onPress={() => setTab('list')}
        >
          <Text style={[styles.tabText, tab === 'list' && styles.tabActiveText]}>All Bills List</Text>
        </TouchableOpacity>
      </View>

      {tab === 'calendar' ? (
        <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
          {/* Calendar Card */}
          <View style={styles.calendarCard}>
            {/* Header controls */}
            <View style={styles.calHeader}>
              <TouchableOpacity onPress={handlePrevMonth} style={styles.arrowBtn}>
                <Text style={styles.arrowText}>❮</Text>
              </TouchableOpacity>
              <Text style={styles.calMonthYear}>
                {MONTH_NAMES[currentMonth - 1]} {currentYear}
              </Text>
              <TouchableOpacity onPress={handleNextMonth} style={styles.arrowBtn}>
                <Text style={styles.arrowText}>❯</Text>
              </TouchableOpacity>
            </View>

            {/* Weekdays */}
            <View style={styles.weekdays}>
              {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((day) => (
                <Text key={day} style={styles.weekdayText}>
                  {day}
                </Text>
              ))}
            </View>

            {/* Days grid */}
            <View style={styles.daysGrid}>
              {daysArray.map((day, index) => {
                if (day === null) {
                  return <View key={`empty-${index}`} style={styles.dayCell} />
                }

                const dayBills = calendarBills[String(day)] || []
                const hasBills = dayBills.length > 0
                const isSelected = selectedDay === day

                const overdueBill = dayBills.find((b) => !b.isPaid && new Date(b.dueDate) < new Date())
                const dotColor = overdueBill ? '#ef4444' : '#407665'

                return (
                  <TouchableOpacity
                    key={`day-${day}`}
                    style={[styles.dayCell, isSelected && styles.selectedDayCell]}
                    onPress={() => setSelectedDay(day)}
                  >
                    <Text style={[styles.dayNumber, isSelected && styles.selectedDayText]}>{day}</Text>
                    {hasBills && (
                      <View
                        style={[styles.billDot, { backgroundColor: isSelected ? colors.card : dotColor }]}
                      />
                    )}
                  </TouchableOpacity>
                )
              })}
            </View>
          </View>

          {/* Selected day bills list */}
          <View style={styles.selectedDayHeader}>
            <Text style={styles.sectionTitle}>
              {selectedDay
                ? `Bills for ${MONTH_NAMES[currentMonth - 1]} ${selectedDay}`
                : 'Select a day to view bills'}
            </Text>
          </View>

          {selectedBills.length > 0 ? (
            selectedBills.map((bill) => {
              const overdue = !bill.isPaid && new Date(bill.dueDate) < new Date()
              const statusColor = bill.isPaid ? '#10b981' : overdue ? '#ef4444' : '#b37b30'
              return (
                <View key={bill.id} style={styles.billCard}>
                  <View style={styles.billMainInfo}>
                    <View>
                      <Text style={styles.billName}>{bill.name}</Text>
                      <Text style={styles.billFrequency}>Recurring: {bill.frequency}</Text>
                    </View>
                    <AmountText paise={bill.amount} style={styles.billAmount} />
                  </View>

                  <View style={styles.billFooter}>
                    <View style={[styles.badge, { backgroundColor: statusColor + '15' }]}>
                      <Text style={[styles.badgeText, { color: statusColor }]}>
                        {bill.isPaid ? 'Paid' : overdue ? 'Overdue' : 'Due Soon'}
                      </Text>
                    </View>
                    <View style={styles.actionRow}>
                      {!bill.isPaid && (
                        <TouchableOpacity style={styles.payBtn} onPress={() => handlePayBill(bill.id)}>
                          <Text style={styles.payBtnText}>Pay</Text>
                        </TouchableOpacity>
                      )}
                      <TouchableOpacity
                        style={styles.deleteBtn}
                        onPress={() => handleDeleteBill(bill.id)}
                      >
                        <Text style={styles.deleteBtnText}>Delete</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              )
            })
          ) : (
            <View style={styles.emptyDayContainer}>
              <Text style={styles.emptyDayText}>No bills due on this day</Text>
            </View>
          )}
        </ScrollView>
      ) : (
        <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
          {allBills.length > 0 ? (
            allBills.map((bill) => {
              const statusColor = getStatusColor(bill.status)
              return (
                <View key={bill.id} style={styles.billCard}>
                  <View style={styles.billMainInfo}>
                    <View>
                      <Text style={styles.billName}>{bill.name}</Text>
                      <Text style={styles.billFrequency}>
                        Due: {new Date(bill.dueDate).toLocaleDateString()} • {bill.frequency}
                      </Text>
                    </View>
                    <AmountText paise={bill.amount} style={styles.billAmount} />
                  </View>

                  <View style={styles.billFooter}>
                    <View style={[styles.badge, { backgroundColor: statusColor + '15' }]}>
                      <Text style={[styles.badgeText, { color: statusColor }]}>{bill.status}</Text>
                    </View>
                    <View style={styles.actionRow}>
                      {!bill.isPaid && (
                        <TouchableOpacity style={styles.payBtn} onPress={() => handlePayBill(bill.id)}>
                          <Text style={styles.payBtnText}>Pay</Text>
                        </TouchableOpacity>
                      )}
                      <TouchableOpacity
                        style={styles.deleteBtn}
                        onPress={() => handleDeleteBill(bill.id)}
                      >
                        <Text style={styles.deleteBtnText}>Delete</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              )
            })
          ) : (
            <EmptyState
              icon="💳"
              title="No bills connected"
              message="Add details of bills and recurring payments to view them on the calendar."
            />
          )}
        </ScrollView>
      )}

      {/* FAB to add a bill */}
      <TouchableOpacity
        style={styles.fab}
        activeOpacity={0.8}
        onPress={() => navigation.navigate('AddBill')}
      >
        <Text style={styles.fabIcon}>+</Text>
      </TouchableOpacity>
    </View>
  )
}

const createStyles = (colors: any) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    tabContainer: {
      flexDirection: 'row',
      backgroundColor: colors.card,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      paddingHorizontal: 16,
    },
    tabButton: {
      flex: 1,
      paddingVertical: 14,
      alignItems: 'center',
      borderBottomWidth: 2,
      borderBottomColor: 'transparent',
    },
    tabActive: { borderBottomColor: PINE },
    tabText: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.mutedForeground,
      fontFamily: fonts.bodyBold,
    },
    tabActiveText: { color: colors.foreground },
    scroll: { flex: 1 },
    scrollContent: { padding: 16, paddingBottom: 88, gap: 16 },
    calendarCard: {
      backgroundColor: colors.card,
      borderRadius: 20,
      padding: 16,
      borderWidth: 1,
      borderColor: colors.border,
    },
    calHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 16,
    },
    calMonthYear: {
      fontSize: 16,
      fontWeight: '700',
      color: colors.foreground,
      fontFamily: fonts.bodyBold,
    },
    arrowBtn: { padding: 8, width: 36, height: 36, justifyContent: 'center', alignItems: 'center' },
    arrowText: {
      fontSize: 14,
      color: colors.mutedForeground,
      fontWeight: '700',
      fontFamily: fonts.bodyBold,
    },
    weekdays: {
      flexDirection: 'row',
      justifyContent: 'space-around',
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      paddingBottom: 8,
      marginBottom: 8,
    },
    weekdayText: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.mutedForeground,
      width: '13.5%',
      textAlign: 'center',
      fontFamily: fonts.bodySemi,
    },
    daysGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-start' },
    dayCell: {
      width: '14.28%',
      height: 42,
      justifyContent: 'center',
      alignItems: 'center',
      marginVertical: 2,
      borderRadius: 10,
    },
    selectedDayCell: { backgroundColor: colors.foreground },
    dayNumber: { fontSize: 14, fontWeight: '500', color: colors.foreground, fontFamily: fonts.mono },
    selectedDayText: { color: colors.card, fontWeight: '700' },
    billDot: { width: 5, height: 5, borderRadius: 2.5, marginTop: 4 },
    selectedDayHeader: { marginTop: 8 },
    sectionTitle: {
      fontSize: 15,
      fontWeight: '700',
      color: colors.foreground,
      fontFamily: fonts.bodyBold,
    },
    billCard: {
      backgroundColor: colors.card,
      borderRadius: 16,
      padding: 16,
      borderWidth: 1,
      borderColor: colors.border,
      gap: 12,
    },
    billMainInfo: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
    billName: { fontSize: 16, fontWeight: '700', color: colors.foreground, fontFamily: fonts.bodyBold },
    billFrequency: { fontSize: 12, color: colors.mutedForeground, marginTop: 4, fontFamily: fonts.body },
    billAmount: { fontSize: 16, fontWeight: '700', color: colors.foreground, fontFamily: fonts.monoSemi },
    billFooter: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      borderTopWidth: 1,
      borderTopColor: colors.border,
      paddingTop: 12,
    },
    badge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
    badgeText: { fontSize: 11, fontWeight: '600' },
    actionRow: { flexDirection: 'row', gap: 8 },
    payBtn: { backgroundColor: '#10b981', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
    payBtnText: { color: '#ffffff', fontSize: 12, fontWeight: '600' },
    deleteBtn: {
      backgroundColor: colors.muted,
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: colors.border,
    },
    deleteBtnText: { color: '#ef4444', fontSize: 12, fontWeight: '600' },
    emptyDayContainer: {
      backgroundColor: colors.card,
      borderRadius: 16,
      padding: 24,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
    },
    emptyDayText: {
      fontSize: 13,
      color: colors.mutedForeground,
      fontWeight: '500',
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
