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
import {
  ChevronLeft,
  ChevronRight,
  Calendar,
  Plus,
  Target,
  Trash2,
  Trophy,
  Check,
} from 'lucide-react-native'
import { useTheme } from '../../theme/ThemeContext'
import { fonts, PINE, GREEN } from '../../theme/color'
import { billAPI, goalAPI } from '../../services/api'
import { getBillVisual } from '../../utils/BillVisuals'
import EmptyState from '../../components/EmptyState'

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']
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
const GOAL_COLOR = '#b37b30'

const formatInrAbs = (paise: number) =>
  `₹${(paise / 100).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`

export default function BudgetScreen({ navigation }: any) {
  const { colors, dark } = useTheme()
  const now = new Date()
  const [calYear, setCalYear] = useState(now.getFullYear())
  const [calMonth, setCalMonth] = useState(now.getMonth() + 1) // 1-indexed
  const [selectedDay, setSelectedDay] = useState<number | null>(now.getDate())

  const [loading, setLoading] = useState(true)
  const [calendarBills, setCalendarBills] = useState<Record<string, any[]>>({})
  const [bills, setBills] = useState<any[]>([])
  const [goals, setGoals] = useState<any[]>([])
  const [payingId, setPayingId] = useState<string | null>(null)

  const loadData = async () => {
    try {
      setLoading(true)
      const [calRes, billsRes, goalsRes] = await Promise.all([
        billAPI.calendar(calYear, calMonth),
        billAPI.getAll(),
        goalAPI.getAll(),
      ])
      setCalendarBills(calRes.data.data || {})
      setBills(billsRes.data.bills || [])
      setGoals(goalsRes.data.goals || [])
    } catch (error) {
      console.error('Error loading budget data:', error)
      Alert.alert('Error', 'Failed to load bills and goals')
    } finally {
      setLoading(false)
    }
  }

  useFocusEffect(
    useCallback(() => {
      loadData()
    }, [calYear, calMonth]),
  )

  const handlePrevMonth = () => {
    let nextMonth = calMonth - 1
    let nextYear = calYear
    if (calMonth === 1) {
      nextMonth = 12
      nextYear = calYear - 1
    }
    setCalMonth(nextMonth)
    setCalYear(nextYear)
    const isCurrent = nextYear === now.getFullYear() && nextMonth === now.getMonth() + 1
    setSelectedDay(isCurrent ? now.getDate() : null)
  }
  const handleNextMonth = () => {
    let nextMonth = calMonth + 1
    let nextYear = calYear
    if (calMonth === 12) {
      nextMonth = 1
      nextYear = calYear + 1
    }
    setCalMonth(nextMonth)
    setCalYear(nextYear)
    const isCurrent = nextYear === now.getFullYear() && nextMonth === now.getMonth() + 1
    setSelectedDay(isCurrent ? now.getDate() : null)
  }

  const handlePayBill = async (id: string) => {
    try {
      setPayingId(id)
      await billAPI.pay(id)
      loadData()
    } catch (err) {
      Alert.alert('Error', 'Failed to mark bill as paid')
    } finally {
      setPayingId(null)
    }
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

  const handleDeleteBill = (bill: any) => {
    Alert.alert('Delete Bill', `Remove recurring bill "${bill.name}"? This cannot be undone.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await billAPI.delete(bill.id)
            loadData()
          } catch (err) {
            Alert.alert('Error', 'Failed to delete bill')
          }
        },
      },
    ])
  }

  // Goal deadlines that fall within the displayed month -> calendar dots
  const goalDeadlineDays = new Set(
    goals
      .filter((g) => g.deadline)
      .map((g) => new Date(g.deadline))
      .filter((d) => d.getFullYear() === calYear && d.getMonth() + 1 === calMonth)
      .map((d) => d.getDate()),
  )

  const dayBills = selectedDay ? calendarBills[String(selectedDay)] || [] : []
  const dayGoals = selectedDay
    ? goals.filter((g) => {
        if (!g.deadline) return false
        const d = new Date(g.deadline)
        return d.getFullYear() === calYear && d.getMonth() + 1 === calMonth && d.getDate() === selectedDay
      })
    : []
  const hasInlineItems = dayBills.length > 0 || dayGoals.length > 0

  const daysInMonth = new Date(calYear, calMonth, 0).getDate()
  const firstDayOfWeek = new Date(calYear, calMonth - 1, 1).getDay()
  const isCurrentMonth = calYear === now.getFullYear() && calMonth === now.getMonth() + 1

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <ScrollView
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Text
          style={[
            styles.display,
            { color: colors.foreground, fontFamily: fonts.display, marginBottom: 16 },
          ]}
        >
          Budget
        </Text>

        {/* Calendar */}
        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.card,
              borderColor: colors.border,
              marginBottom: 20,
              flexDirection: 'column',
              alignItems: 'stretch',
            },
          ]}
        >
          <View style={styles.calHeader}>
            <TouchableOpacity
              onPress={handlePrevMonth}
              style={[styles.calNavBtn, { backgroundColor: colors.muted }]}
            >
              <ChevronLeft size={16} color={colors.foreground} />
            </TouchableOpacity>
            <Text style={[styles.bodyBold, { color: colors.foreground, fontFamily: fonts.bodyBold }]}>
              {MONTH_NAMES[calMonth - 1]} {calYear}
            </Text>
            <TouchableOpacity
              onPress={handleNextMonth}
              style={[styles.calNavBtn, { backgroundColor: colors.muted }]}
            >
              <ChevronRight size={16} color={colors.foreground} />
            </TouchableOpacity>
          </View>

          <View style={styles.calGrid}>
            {WEEKDAYS.map((d) => (
              <Text
                key={d}
                style={[
                  styles.calDayLabel,
                  { color: colors.mutedForeground, fontFamily: fonts.bodyBold },
                ]}
              >
                {d}
              </Text>
            ))}
          </View>

          <View style={styles.calGrid}>
            {Array.from({ length: firstDayOfWeek }).map((_, i) => (
              <View key={`e${i}`} style={styles.calCell} />
            ))}
            {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((d) => {
              const hasBill = !!calendarBills[String(d)]?.length
              const hasGoalDeadline = goalDeadlineDays.has(d)
              const isToday = isCurrentMonth && d === now.getDate()
              const isSelected = selectedDay === d
              return (
                <TouchableOpacity
                  key={d}
                  style={[styles.calCell, { alignItems: 'center', justifyContent: 'center' }]}
                  onPress={() => setSelectedDay(d)}
                  activeOpacity={0.7}
                >
                  <View
                    style={[
                      styles.calDay,
                      isToday
                        ? isSelected
                          ? { borderWidth: 1.5, borderColor: colors.foreground }
                          : { backgroundColor: colors.foreground }
                        : isSelected
                          ? { backgroundColor: colors.foreground }
                          : null,
                    ]}
                  >
                    <Text
                      style={[
                        styles.calDayText,
                        {
                          color: isToday
                            ? isSelected
                              ? colors.foreground
                              : colors.background
                            : isSelected
                              ? colors.background
                              : colors.foreground,
                          fontFamily: isSelected || isToday ? fonts.bodyBold : fonts.bodyMedium,
                        },
                      ]}
                    >
                      {d}
                    </Text>
                    {(hasBill || hasGoalDeadline) && (
                      <View
                        style={{
                          flexDirection: 'row',
                          gap: 2,
                          position: 'absolute',
                          bottom: 2,
                          left: 0,
                          right: 0,
                          justifyContent: 'center',
                        }}
                      >
                        {hasBill && <View style={[styles.calDot, { backgroundColor: PINE }]} />}
                        {hasGoalDeadline && (
                          <View style={[styles.calDot, { backgroundColor: GOAL_COLOR }]} />
                        )}
                      </View>
                    )}
                  </View>
                </TouchableOpacity>
              )
            })}
          </View>

          {/* Selected Day Schedule Feed (INLINE) */}
          {hasInlineItems && (
            <View style={{ marginTop: 12, gap: 8 }}>
              {dayBills.map((bill: any) => {
                const { Icon, color } = getBillVisual(bill.name)
                return (
                  <View
                    key={`inline-bill-${bill.id}`}
                    style={[
                      styles.inlineScheduleItem,
                      { backgroundColor: colors.muted, borderColor: colors.border },
                    ]}
                  >
                    <View
                      style={[
                        styles.iconBox,
                        { backgroundColor: color + '20', width: 28, height: 28, borderRadius: 8 },
                      ]}
                    >
                      <Icon size={12} color={color} />
                    </View>
                    <View style={{ flex: 1, marginLeft: 10 }}>
                      <Text
                        style={[
                          styles.bodyBold,
                          { color: colors.foreground, fontFamily: fonts.bodySemi, fontSize: 13 },
                        ]}
                        numberOfLines={1}
                      >
                        {bill.name}
                      </Text>
                      <Text
                        style={[
                          styles.caption,
                          { color: PINE, marginTop: 1, fontFamily: fonts.body, fontSize: 10 },
                        ]}
                      >
                        Bill Due
                      </Text>
                    </View>
                    <Text
                      style={[
                        styles.monoSm,
                        {
                          color: colors.foreground,
                          marginRight: 8,
                          fontFamily: fonts.monoSemi,
                          fontSize: 12,
                        },
                      ]}
                    >
                      {formatInrAbs(bill.amount)}
                    </Text>
                    <TouchableOpacity
                      onPress={() => handlePayBill(bill.id)}
                      disabled={!!payingId}
                      style={{ paddingHorizontal: 8, paddingVertical: 10 }}
                    >
                      <Text style={{ fontFamily: fonts.bodySemi, color: colors.foreground }}>
                        {payingId === bill.id ? '…' : 'Paid'}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => handleDeleteBill(bill)}
                      style={[styles.calNavBtn, { backgroundColor: colors.muted }]}
                      activeOpacity={0.7}
                    >
                      <Trash2 size={13} color={colors.mutedForeground} />
                    </TouchableOpacity>
                  </View>
                )
              })}

              {dayGoals.map((goal: any) => (
                <TouchableOpacity
                  key={`inline-goal-${goal.id}`}
                  activeOpacity={0.8}
                  onPress={() => navigation.navigate('GoalDetail', { id: goal.id })}
                  style={[
                    styles.inlineScheduleItem,
                    { backgroundColor: colors.muted, borderColor: colors.border },
                  ]}
                >
                  <View
                    style={[
                      styles.iconBox,
                      { backgroundColor: GOAL_COLOR + '20', width: 28, height: 28, borderRadius: 8 },
                    ]}
                  >
                    <Target size={12} color={GOAL_COLOR} />
                  </View>
                  <View style={{ flex: 1, marginLeft: 10 }}>
                    <Text
                      style={[
                        styles.bodyBold,
                        { color: colors.foreground, fontFamily: fonts.bodySemi, fontSize: 13 },
                      ]}
                      numberOfLines={1}
                    >
                      {goal.emoji} {goal.name}
                    </Text>
                    <Text
                      style={[
                        styles.caption,
                        { color: GOAL_COLOR, marginTop: 1, fontFamily: fonts.body, fontSize: 10 },
                      ]}
                    >
                      Goal Deadline
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.monoSm,
                      {
                        color: colors.foreground,
                        marginRight: 8,
                        fontFamily: fonts.monoSemi,
                        fontSize: 12,
                      },
                    ]}
                  >
                    {formatInrAbs(goal.targetAmount)}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          )}

          {/* Legend */}
          <View style={{ flexDirection: 'row', gap: 16, marginTop: hasInlineItems ? 12 : 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: PINE }} />
              <Text style={[styles.caption, { color: colors.mutedForeground, fontFamily: fonts.body }]}>
                Bill due dates
              </Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: GOAL_COLOR }} />
              <Text style={[styles.caption, { color: colors.mutedForeground, fontFamily: fonts.body }]}>
                Goal deadlines
              </Text>
            </View>
          </View>
        </View>

        {loading && bills.length === 0 && goals.length === 0 ? (
          <ActivityIndicator size="large" color={PINE} style={{ marginTop: 20 }} />
        ) : (
          <>
            {/* Recurring Bills */}
            <View style={styles.sectionHeaderRow}>
              <Text
                style={[styles.sectionTitle, { color: colors.foreground, fontFamily: fonts.bodySemi }]}
              >
                Recurring Bills
              </Text>
              <TouchableOpacity
                style={[styles.smallAddBtn, { backgroundColor: PINE + '14' }]}
                onPress={() => navigation.navigate('AddBill')}
                activeOpacity={0.8}
              >
                <Plus size={13} color={PINE} />
                <Text
                  style={[styles.captionSm, { color: PINE, marginLeft: 3, fontFamily: fonts.bodyBold }]}
                >
                  Add
                </Text>
              </TouchableOpacity>
            </View>

            {bills.length === 0 ? (
              <EmptyState
                icon="💳"
                title="No bills yet"
                message="Add recurring bills to see them here and on the calendar."
              />
            ) : (
              bills.map((bill) => {
                const { Icon, color } = getBillVisual(bill.name)
                const dueDay = new Date(bill.dueDate).getDate()
                return (
                  <View
                    key={bill.id}
                    style={[
                      styles.card,
                      { backgroundColor: colors.card, borderColor: colors.border, marginBottom: 8 },
                    ]}
                  >
                    <View style={[styles.iconBox, { backgroundColor: color + '20' }]}>
                      <Icon size={16} color={color} />
                    </View>
                    <View style={{ flex: 1, marginLeft: 12 }}>
                      <Text
                        style={[
                          styles.bodyBold,
                          { color: colors.foreground, fontFamily: fonts.bodySemi },
                        ]}
                      >
                        {bill.name}
                      </Text>
                      <Text
                        style={[
                          styles.caption,
                          { color: colors.mutedForeground, marginTop: 2, fontFamily: fonts.body },
                        ]}
                      >
                        Due on {dueDay}
                        {dueDay === 1 ? 'st' : dueDay === 2 ? 'nd' : dueDay === 3 ? 'rd' : 'th'} ·{' '}
                        {bill.frequency.charAt(0) + bill.frequency.slice(1).toLowerCase()}
                      </Text>
                    </View>
                    <Text
                      style={[
                        styles.monoSm,
                        { color: colors.foreground, marginRight: 10, fontFamily: fonts.monoSemi },
                      ]}
                    >
                      {formatInrAbs(bill.amount)}
                    </Text>
                    <TouchableOpacity
                      onPress={() => handleDeleteBill(bill)}
                      style={[styles.calNavBtn, { backgroundColor: colors.muted }]}
                      activeOpacity={0.7}
                    >
                      <Trash2 size={13} color={colors.mutedForeground} />
                    </TouchableOpacity>
                  </View>
                )
              })
            )}

            {/* Goals */}
            <View style={[styles.sectionHeaderRow, { marginTop: 12 }]}>
              <Text
                style={[styles.sectionTitle, { color: colors.foreground, fontFamily: fonts.bodySemi }]}
              >
                Goals
              </Text>
              <TouchableOpacity
                style={[styles.smallAddBtn, { backgroundColor: PINE + '14' }]}
                onPress={() => navigation.navigate('AddGoal')}
                activeOpacity={0.8}
              >
                <Plus size={13} color={PINE} />
                <Text
                  style={[styles.captionSm, { color: PINE, marginLeft: 3, fontFamily: fonts.bodyBold }]}
                >
                  Add
                </Text>
              </TouchableOpacity>
            </View>

            {goals.length === 0 ? (
              <View
                style={[
                  styles.card,
                  {
                    backgroundColor: colors.card,
                    borderColor: colors.border,
                    alignItems: 'center',
                    paddingVertical: 32,
                    flexDirection: 'column',
                  },
                ]}
              >
                <Trophy size={28} color={colors.mutedForeground} />
                <Text
                  style={[
                    styles.caption,
                    { color: colors.mutedForeground, marginTop: 8, fontFamily: fonts.body },
                  ]}
                >
                  No goals yet. Add your first goal!
                </Text>
              </View>
            ) : (
              goals.map((goal) => {
                const pct = Math.min((goal.savedAmount / goal.targetAmount) * 100, 100)
                return (
                  <View
                    key={goal.id}
                    style={[
                      styles.card,
                      {
                        backgroundColor: colors.card,
                        borderColor: colors.border,
                        marginBottom: 10,
                        flexDirection: 'column',
                        alignItems: 'stretch',
                      },
                    ]}
                  >
                    <View
                      style={{
                        flexDirection: 'row',
                        justifyContent: 'space-between',
                        alignItems: 'flex-start',
                        marginBottom: 10,
                      }}
                    >
                      <TouchableOpacity
                        activeOpacity={0.7}
                        onPress={() => navigation.navigate('GoalDetail', { id: goal.id })}
                        style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}
                      >
                        <View style={[styles.iconBox, { backgroundColor: GOAL_COLOR + '20' }]}>
                          <Target size={15} color={GOAL_COLOR} />
                        </View>
                        <View>
                          <Text
                            style={[
                              styles.bodyBold,
                              { color: colors.foreground, fontFamily: fonts.bodySemi },
                            ]}
                          >
                            {goal.emoji} {goal.name}
                          </Text>
                          {goal.deadline && (
                            <Text
                              style={[
                                styles.caption,
                                { color: colors.mutedForeground, marginTop: 1, fontFamily: fonts.body },
                              ]}
                            >
                              By{' '}
                              {new Date(goal.deadline).toLocaleDateString('en-IN', {
                                day: '2-digit',
                                month: 'short',
                                year: 'numeric',
                              })}
                            </Text>
                          )}
                        </View>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => handleDeleteGoal(goal)}
                        style={[styles.calNavBtn, { backgroundColor: colors.muted }]}
                        activeOpacity={0.7}
                      >
                        <Trash2 size={13} color={colors.mutedForeground} />
                      </TouchableOpacity>
                    </View>
                    <TouchableOpacity
                      activeOpacity={0.7}
                      onPress={() => navigation.navigate('GoalDetail', { id: goal.id })}
                    >
                      <View
                        style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}
                      >
                        <Text
                          style={[
                            styles.monoSm,
                            { color: colors.foreground, fontFamily: fonts.monoSemi },
                          ]}
                        >
                          {formatInrAbs(goal.savedAmount)}
                        </Text>
                        <Text
                          style={[
                            styles.captionMono,
                            { color: colors.mutedForeground, fontFamily: fonts.mono },
                          ]}
                        >
                          {formatInrAbs(goal.targetAmount)}
                        </Text>
                      </View>
                      <View style={[styles.progressTrack, { backgroundColor: colors.muted }]}>
                        <View
                          style={[styles.progressFill, { width: `${pct}%`, backgroundColor: GOAL_COLOR }]}
                        />
                      </View>
                      <Text
                        style={[
                          styles.caption,
                          { color: colors.mutedForeground, marginTop: 6, fontFamily: fonts.body },
                        ]}
                      >
                        {formatInrAbs(goal.targetAmount - goal.savedAmount)} more to go · {pct.toFixed(0)}
                        % saved
                      </Text>
                    </TouchableOpacity>
                  </View>
                )
              })
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  scrollContent: { padding: 16, paddingBottom: 100 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  calHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  calNavBtn: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  calGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  calDayLabel: { width: `${100 / 7}%` as any, textAlign: 'center', fontSize: 10, paddingVertical: 4 },
  calCell: { width: `${100 / 7}%` as any, height: 36, alignItems: 'center', justifyContent: 'center' },
  calDay: {
    width: 28,
    height: 28,
    borderRadius: 10,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  calDayText: { fontSize: 12 },
  calDot: { width: 4, height: 4, borderRadius: 2 },
  calTagBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 10,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  smallAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  addGoalBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  progressTrack: { height: 8, borderRadius: 4, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 4 },
  display: { fontSize: 30 },
  sectionTitle: { fontSize: 16 },
  bodyBold: { fontSize: 14 },
  caption: { fontSize: 12 },
  captionSm: { fontSize: 11 },
  captionMono: { fontSize: 11 },
  monoSm: { fontSize: 13 },
  inlineScheduleItem: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 4,
  },
})
