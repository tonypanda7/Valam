import React, { useState, useCallback, useEffect, useMemo } from 'react'
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Dimensions,
  Animated,
  Platform,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useFocusEffect } from '@react-navigation/native'
import { LineChart, PieChart } from 'react-native-gifted-charts'
import { Wifi, Plus, ArrowUpRight, ArrowDownLeft } from 'lucide-react-native'
import { useAuth } from '../../hooks/useauth'
import { useTheme } from '../../theme/ThemeContext'
import { fonts, PINE, GREEN } from '../../theme/color'
import { transactionAPI, reviewAPI, analyticsAPI } from '../../services/api'
import TransactionDetailModal from '../../components/TransactionDetailModal'
import TransactionCard from '../../components/TransactionCard'
import EmptyState from '../../components/EmptyState'

const { width: SCREEN_WIDTH } = Dimensions.get('window')
const PIE_COLORS = [
  '#145944',
  '#407665',
  '#b37b30',
  '#2f807b',
  '#107657',
  '#627853',
  '#ac6348',
  '#14b8a6',
]

type Period = 'daily' | 'weekly' | 'monthly'

export default function DashboardScreen({ navigation }: any) {
  const [selected, setSelected] = useState<any>(null)
  const { user, tools, revision } = useAuth()
  const { colors, dark } = useTheme()
  const [loading, setLoading] = useState(true)
  const [reviewCount, setReviewCount] = useState(0)
  const [recentTransactions, setRecentTransactions] = useState<any[]>([])

  const handleManualSync = async () => {
    tools('SMS')
  }

  const [summary, setSummary] = useState<any>(null)
  const [period, setPeriod] = useState<Period>('monthly')
  const [daily, setDaily] = useState<any[]>([])
  const [weekly, setWeekly] = useState<any[]>([])
  const [monthly, setMonthly] = useState<any[]>([])
  const [categories, setCategories] = useState<any[]>([])
  const [selectedPoint, setSelectedPoint] = useState<any>(null)

  // Category specific states for Dashboard
  const [catPeriod, setCatPeriod] = useState<Period>('monthly')
  const [catDate, setCatDate] = useState<Date>(new Date())
  const [catLoading, setCatLoading] = useState(false)

  const catAnimVal = React.useRef(new Animated.Value(0)).current

  useEffect(() => {
    catAnimVal.setValue(0)
    Animated.timing(catAnimVal, {
      toValue: 1,
      duration: 600,
      useNativeDriver: true,
    }).start()
  }, [catPeriod, catDate, categories])

  const catRotate = catAnimVal.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  })
  const catScale = catAnimVal.interpolate({
    inputRange: [0, 1],
    outputRange: [0.3, 1],
  })

  useEffect(() => {
    setSelectedPoint(null)
  }, [period])

  const goPrevCatPeriod = () => {
    const nextDate = new Date(catDate)
    if (catPeriod === 'daily') {
      nextDate.setDate(nextDate.getDate() - 1)
    } else if (catPeriod === 'weekly') {
      nextDate.setDate(nextDate.getDate() - 7)
    } else {
      nextDate.setMonth(nextDate.getMonth() - 1)
    }
    setCatDate(nextDate)
  }

  const goNextCatPeriod = () => {
    const nextDate = new Date(catDate)
    if (catPeriod === 'daily') {
      nextDate.setDate(nextDate.getDate() + 1)
    } else if (catPeriod === 'weekly') {
      nextDate.setDate(nextDate.getDate() + 7)
    } else {
      nextDate.setMonth(nextDate.getMonth() + 1)
    }
    if (nextDate.getTime() > new Date().getTime()) {
      setCatDate(new Date())
    } else {
      setCatDate(nextDate)
    }
  }

  const isCurrentCatPeriod = () => {
    const today = new Date()
    if (catPeriod === 'daily') {
      return (
        catDate.getFullYear() === today.getFullYear() &&
        catDate.getMonth() === today.getMonth() &&
        catDate.getDate() === today.getDate()
      )
    } else if (catPeriod === 'weekly') {
      const getStartOfWeek = (d: Date) => {
        const day = d.getDay()
        const diff = d.getDate() - day + (day === 0 ? -6 : 1)
        const res = new Date(d)
        res.setDate(diff)
        res.setHours(0, 0, 0, 0)
        return res
      }
      return getStartOfWeek(catDate).getTime() >= getStartOfWeek(today).getTime()
    } else {
      return catDate.getFullYear() === today.getFullYear() && catDate.getMonth() === today.getMonth()
    }
  }

  const getCatPeriodLabel = () => {
    if (catPeriod === 'daily') {
      return catDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
    } else if (catPeriod === 'weekly') {
      const day = catDate.getDay()
      const diff = catDate.getDate() - day + (day === 0 ? -6 : 1)
      const start = new Date(catDate)
      start.setDate(diff)
      const end = new Date(start)
      end.setDate(start.getDate() + 6)
      const fmt = (d: Date) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
      return `${fmt(start)} - ${fmt(end)}`
    } else {
      return catDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
    }
  }

  const fetchDashboardData = async () => {
    try {
      setLoading(true)
      const nowVal = new Date()
      const localDateStr = `${nowVal.getFullYear()}-${String(nowVal.getMonth() + 1).padStart(2, '0')}-${String(nowVal.getDate()).padStart(2, '0')}`

      const [transactionsRes, reviewCountRes, summaryRes, dailyRes, weeklyRes, monthlyRes] =
        await Promise.all([
          transactionAPI.getAll(1),
          reviewAPI.getCount().catch(() => ({ data: { transactionsCount: 0 } })),
          analyticsAPI.summary().catch(() => ({ data: { data: null } })),
          analyticsAPI
            .daily(nowVal.getFullYear(), nowVal.getMonth() + 1, localDateStr)
            .catch(() => ({ data: { data: [] } })),
          analyticsAPI
            .weekly(nowVal.getFullYear(), nowVal.getMonth() + 1)
            .catch(() => ({ data: { data: [] } })),
          analyticsAPI.monthly().catch(() => ({ data: { data: [] } })),
        ])

      setRecentTransactions((transactionsRes.data.Transaction || []).slice(0, 4))
      setReviewCount(reviewCountRes.data.transactionsCount || 0)
      setSummary(summaryRes.data.data)
      setDaily(dailyRes.data.data || [])
      setWeekly(weeklyRes.data.data || [])
      setMonthly(monthlyRes.data.data || [])
    } catch (error) {
      console.error('Error loading dashboard data:', error)
    } finally {
      setLoading(false)
    }
  }

  const loadCategories = async (p: Period, dateObj: Date) => {
    try {
      setCatLoading(true)
      const dateStr = `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, '0')}-${String(dateObj.getDate()).padStart(2, '0')}`
      const res = await analyticsAPI.categories(undefined, p, dateStr)
      setCategories(res.data.data || [])
    } catch (err) {
      console.error('Error loading category analytics:', err)
    } finally {
      setCatLoading(false)
    }
  }

  useFocusEffect(
    useCallback(() => {
      fetchDashboardData()
      loadCategories(catPeriod, catDate)
    }, [catPeriod, catDate, revision]),
  )

  const thisMonth = summary?.thisMonth
  const expense = thisMonth?.expense ?? 0
  const income = thisMonth?.income ?? 0
  const savings = income - expense
  const expenseChange = summary?.expenseChange ?? 0

  // Chart data — single "amount spent" series, matching design's area/line chart
  const chartSource = period === 'daily' ? daily : period === 'weekly' ? weekly : monthly
  const chartData = useMemo(
    () =>
      chartSource.map((d: any, i: number) => {
        let label = ''
        let fullLabel = ''
        if (period === 'daily') {
          if (d.date) {
            const parts = d.date.split('-')
            if (parts.length === 3) {
              const day = parseInt(parts[2], 10)
              label = String(day)

              const year = parseInt(parts[0], 10)
              const month = parseInt(parts[1], 10) - 1
              const dateObj = new Date(year, month, day)
              fullLabel = isNaN(dateObj.getTime())
                ? d.date
                : dateObj.toLocaleDateString('en-US', {
                    weekday: 'short',
                    month: 'short',
                    day: 'numeric',
                  })
            }
          }
        } else if (period === 'weekly') {
          label = d.label ? d.label.split(' ')[0] + ' ' + d.label.split(' ')[1] : ''
          fullLabel = d.label || ''
        } else {
          label = d.label || (d.month ? d.month.slice(5) : '')
          fullLabel = d.label || d.month || ''
        }
        return {
          value: (d.expense ?? 0) / 100,
          label: label,
          fullLabel: fullLabel,
          index: i,
        }
      }),
    [chartSource, period],
  )
  const maxChartValue = Math.max(...chartData.map((d) => d.value), 100)

  const pieData = categories.slice(0, 6).map((c: any, i: number) => ({
    value: c.percentage,
    color: PIE_COLORS[i % PIE_COLORS.length],
    text: '',
  }))
  const chartW = Math.min(SCREEN_WIDTH, 390) - 80
  const chartWidth = chartW - 60
  const initialSpacing = 20
  const endSpacing = 20
  const chartSpacing =
    chartData.length > 1 ? (chartWidth - initialSpacing - endSpacing) / (chartData.length - 1) : 40

  const memoizedChart = useMemo(
    () => (
      <LineChart
        key={period}
        data={chartData}
        width={chartW - 60}
        height={160}
        curved
        areaChart
        color={PINE}
        startFillColor={PINE}
        startOpacity={0.22}
        endOpacity={0.02}
        thickness={2}
        rulesColor={colors.border}
        rulesType="dashed"
        rulesThickness={1}
        xAxisThickness={1}
        xAxisColor={colors.border}
        yAxisThickness={1}
        yAxisColor={colors.border}
        yAxisTextStyle={{ fontSize: 9, color: colors.mutedForeground, fontFamily: fonts.mono }}
        yAxisLabelWidth={45}
        formatYLabel={(val) => '₹' + Math.round(Number(val))}
        noOfSections={3}
        maxValue={maxChartValue * 1.15}
        xAxisLabelTextStyle={{ fontSize: 9, color: colors.mutedForeground, fontFamily: fonts.mono }}
        isAnimated
        initialSpacing={initialSpacing}
        endSpacing={endSpacing}
        spacing={chartSpacing}
        pointerConfig={
          Platform.OS === 'web'
            ? undefined
            : {
                pointerStripUptoDataPoint: true,
                pointerStripColor: PINE + '88',
                pointerStripWidth: 1,
                strokeDashArray: [2, 5],
                pointerColor: PINE,
                radius: 4,
                activatePointersOnLongPress: false,
                autoAdjustPointerLabelPosition: false,
                pointerLabelComponent: () => null,
                resetPointerIndexOnRelease: true,
              }
        }
        getPointerProps={(pointerProps: any) => {
          const idx = pointerProps.pointerIndex
          if (idx !== undefined && idx !== -1) {
            const pt = chartData[idx]
            if (pt) {
              setSelectedPoint(pt)
            }
          } else {
            setSelectedPoint(null)
          }
        }}
      />
    ),
    [
      chartData,
      chartW,
      chartSpacing,
      colors.border,
      colors.mutedForeground,
      maxChartValue,
      initialSpacing,
      endSpacing,
      period,
    ],
  )

  if (loading && !summary && recentTransactions.length === 0) {
    return (
      <View style={[styles.loadingContainer, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={PINE} />
      </View>
    )
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <ScrollView
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text
              style={[styles.labelCaps, { color: colors.mutedForeground, fontFamily: fonts.bodyBold }]}
            >
              WELCOME BACK,
            </Text>
            <Text
              numberOfLines={1}
              style={[styles.display, { color: colors.foreground, fontFamily: fonts.display }]}
            >
              {user?.name || 'Valam User'}
            </Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TouchableOpacity
              style={[styles.pillBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
              accessibilityLabel="Add transaction"
              onPress={() => navigation.navigate('AddTransaction')}
              activeOpacity={0.8}
            >
              <Plus size={13} color={colors.mutedForeground} />
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.pillBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
              onPress={handleManualSync}
              activeOpacity={0.8}
            >
              <Wifi size={13} color={colors.mutedForeground} />
              <Text
                style={[
                  styles.caption,
                  { color: colors.mutedForeground, marginLeft: 4, fontFamily: fonts.body },
                ]}
              >
                Sync SMS
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* AI Review alert (kept from existing workflow) */}
        {reviewCount > 0 && (
          <TouchableOpacity
            style={[styles.reviewBanner, { backgroundColor: PINE + '14', borderColor: PINE + '30' }]}
            onPress={() => navigation.navigate('Review')}
            activeOpacity={0.8}
          >
            <Text style={[styles.caption, { color: PINE, fontFamily: fonts.bodySemi, flex: 1 }]}>
              {reviewCount} {reviewCount === 1 ? 'transaction needs' : 'transactions need'} review
            </Text>
            <ArrowUpRight size={14} color={PINE} />
          </TouchableOpacity>
        )}

        {/* Expense Card */}
        {selected && (
          <TransactionDetailModal
            visible
            transaction={selected}
            onClose={() => setSelected(null)}
            onSave={() => {
              setSelected(null)
              void fetchDashboardData()
            }}
          />
        )}
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 14 }}>
          {(['Import', 'Ask', 'Add cash'] as const).map((name) => (
            <TouchableOpacity
              key={name}
              style={{ flex: 1, backgroundColor: colors.muted, paddingVertical: 11, borderRadius: 14 }}
              onPress={() => tools(name)}
            >
              <Text style={{ textAlign: 'center', fontFamily: fonts.bodySemi, color: colors.foreground }}>
                {name === 'Ask' ? 'Ask Valam' : name}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
        <View style={[styles.expenseCard, { backgroundColor: dark ? '#17332a' : '#12392e' }]}>
          <Text style={{ color: '#c6e3cd', fontSize: 10, fontFamily: fonts.bodyBold, letterSpacing: 2 }}>
            THIS MONTH'S EXPENSE
          </Text>
          <Text style={[styles.monoXl, { color: '#ffffff', marginTop: 8, fontFamily: fonts.monoSemi }]}>
            ₹
            {(expense / 100).toLocaleString('en-IN', {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 }}>
            <Text style={{ color: '#c6dbcf', fontSize: 12, fontFamily: fonts.body }}>
              vs last month
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              {expenseChange === 0 ? null : expenseChange > 0 ? (
                <ArrowUpRight size={12} color="#ffbf9f" />
              ) : (
                <ArrowDownLeft size={12} color="#9de0b9" />
              )}
              <Text
                style={{
                  color: expenseChange > 0 ? '#ffbf9f' : '#9de0b9',
                  fontSize: 12,
                  fontFamily: fonts.bodyBold,
                }}
              >
                {Math.abs(expenseChange)}%
              </Text>
            </View>
          </View>
          <View style={{ flexDirection: 'row', gap: 12, marginTop: 16 }}>
            <View style={styles.expenseStat}>
              <Text style={styles.expenseStatLabel}>INCOME</Text>
              <Text
                style={[styles.monoBase, { color: '#ffffff', marginTop: 2, fontFamily: fonts.monoSemi }]}
              >
                ₹{(income / 100).toLocaleString('en-IN', { maximumFractionDigits: 0 })}
              </Text>
            </View>
            <View style={styles.expenseStat}>
              <Text style={styles.expenseStatLabel}>SAVINGS</Text>
              <Text
                style={[styles.monoBase, { color: '#ffffff', marginTop: 2, fontFamily: fonts.monoSemi }]}
              >
                ₹{(savings / 100).toLocaleString('en-IN', { maximumFractionDigits: 0 })}
              </Text>
            </View>
          </View>
        </View>

        {/* Analytics */}
        <View style={{ marginTop: 20 }}>
          <View style={styles.sectionHeaderRow}>
            <Text style={[styles.sectionTitle, { color: colors.foreground, fontFamily: fonts.bodySemi }]}>
              Analytics
            </Text>
            <View style={[styles.segmentBg, { backgroundColor: colors.muted }]}>
              {(['daily', 'weekly', 'monthly'] as Period[]).map((p) => (
                <TouchableOpacity
                  key={p}
                  onPress={() => setPeriod(p)}
                  style={[styles.segmentBtn, period === p && { backgroundColor: colors.foreground }]}
                >
                  <Text
                    style={[
                      styles.segmentText,
                      {
                        color: period === p ? colors.card : colors.mutedForeground,
                        fontFamily: fonts.bodyBold,
                      },
                    ]}
                  >
                    {p === 'daily' ? 'Daily' : p === 'weekly' ? 'Weekly' : 'Monthly'}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
          <View
            style={[
              styles.card,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
                paddingVertical: 16,
                paddingHorizontal: 12,
              },
            ]}
          >
            {chartData.length > 0 ? (
              <>
                {/* Legend & Y-Axis Label */}
                <View
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: 16,
                    paddingHorizontal: 4,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 10,
                      color: colors.mutedForeground,
                      fontFamily: fonts.bodyBold,
                      letterSpacing: 1.5,
                    }}
                  >
                    EXPENSE (₹)
                  </Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: PINE }} />
                    <Text
                      style={{
                        fontSize: 11,
                        color: colors.foreground,
                        fontFamily: fonts.body,
                        fontWeight: '500',
                      }}
                    >
                      Spending
                    </Text>
                  </View>
                </View>

                {/* Wrapping View for static center scoreboard */}
                <View style={{ position: 'relative', width: chartW, alignSelf: 'center' }}>
                  {memoizedChart}

                  {/* Absolutely Centered Overlay Tooltip */}
                  {(() => {
                    const activePoint = selectedPoint
                    if (!activePoint) return null
                    return (
                      <View
                        pointerEvents="none"
                        style={{
                          position: 'absolute',
                          top: 58, // vertical center of 160px canvas minus half of tooltip height (22px)
                          left: 45, // account for Y-axis labels
                          right: 0,
                          alignItems: 'center',
                          justifyContent: 'center',
                          zIndex: 10,
                        }}
                      >
                        <View
                          style={{
                            paddingHorizontal: 12,
                            paddingVertical: 6,
                            borderRadius: 6,
                            backgroundColor: '#1a1a2e',
                            borderWidth: 1,
                            borderColor: PINE + '60',
                            alignItems: 'center',
                            justifyContent: 'center',
                            alignSelf: 'center', // shrink to fit text precisely
                            shadowColor: '#000',
                            shadowOffset: { width: 0, height: 2 },
                            shadowOpacity: 0.3,
                            shadowRadius: 3,
                            elevation: 5,
                          }}
                        >
                          <Text
                            style={{
                              color: '#94a3b8',
                              fontSize: 8,
                              fontFamily: fonts.body,
                              marginBottom: 2,
                              textAlign: 'center',
                            }}
                          >
                            {activePoint.fullLabel}
                          </Text>
                          <Text
                            style={{
                              color: '#fff',
                              fontSize: 10,
                              fontFamily: fonts.monoSemi,
                              textAlign: 'center',
                            }}
                          >
                            ₹
                            {Number(activePoint.value).toLocaleString('en-IN', {
                              maximumFractionDigits: 0,
                            })}
                          </Text>
                        </View>
                      </View>
                    )
                  })()}
                </View>

                {/* X-Axis Label */}
                <Text
                  style={{
                    fontSize: 10,
                    color: colors.mutedForeground,
                    fontFamily: fonts.bodyBold,
                    textAlign: 'center',
                    marginTop: 12,
                    letterSpacing: 1.5,
                  }}
                >
                  {period === 'daily'
                    ? 'LAST 7 DAYS'
                    : period === 'weekly'
                      ? 'WEEKS OF THE MONTH'
                      : 'LAST 5 MONTHS'}
                </Text>
              </>
            ) : (
              <Text
                style={[
                  styles.caption,
                  {
                    color: colors.mutedForeground,
                    textAlign: 'center',
                    paddingVertical: 40,
                    fontFamily: fonts.body,
                  },
                ]}
              >
                No data for this period yet
              </Text>
            )}
          </View>
        </View>

        {/* Category */}
        <View style={{ marginTop: 20 }}>
          <Text
            style={[
              styles.sectionTitle,
              { color: colors.foreground, marginBottom: 12, fontFamily: fonts.bodySemi },
            ]}
          >
            Category
          </Text>
          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            {/* Category Toggles */}
            <View style={[styles.segmentBg, { backgroundColor: colors.muted, marginBottom: 12 }]}>
              {(['daily', 'weekly', 'monthly'] as Period[]).map((p) => (
                <TouchableOpacity
                  key={p}
                  style={[
                    styles.segmentBtn,
                    { flex: 1, alignItems: 'center' },
                    catPeriod === p && { backgroundColor: colors.card },
                  ]}
                  onPress={() => setCatPeriod(p)}
                >
                  <Text
                    style={[
                      styles.segmentText,
                      {
                        color: catPeriod === p ? colors.foreground : colors.mutedForeground,
                        fontFamily: fonts.bodyBold,
                      },
                    ]}
                  >
                    {p === 'daily' ? 'Daily' : p === 'weekly' ? 'Weekly' : 'Monthly'}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Category Date Navigation */}
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 12,
                marginBottom: 16,
              }}
            >
              <TouchableOpacity
                onPress={goPrevCatPeriod}
                style={{ paddingHorizontal: 8, paddingVertical: 4 }}
              >
                <Text
                  style={{
                    fontSize: 20,
                    fontWeight: '700',
                    color: colors.foreground,
                    fontFamily: fonts.bodyBold,
                  }}
                >
                  ‹
                </Text>
              </TouchableOpacity>
              <Text
                style={{
                  fontSize: 14,
                  fontWeight: '700',
                  color: colors.foreground,
                  fontFamily: fonts.bodyBold,
                  textAlign: 'center',
                }}
              >
                {getCatPeriodLabel()}
              </Text>
              <TouchableOpacity
                onPress={goNextCatPeriod}
                disabled={isCurrentCatPeriod()}
                style={{ paddingHorizontal: 8, paddingVertical: 4 }}
              >
                <Text
                  style={[
                    { fontSize: 20, fontWeight: '700', fontFamily: fonts.bodyBold },
                    isCurrentCatPeriod()
                      ? { color: colors.mutedForeground }
                      : { color: colors.foreground },
                  ]}
                >
                  ›
                </Text>
              </TouchableOpacity>
            </View>

            <View style={{ position: 'relative' }}>
              {categories.length > 0 ? (
                <View
                  style={{ flexDirection: 'row', alignItems: 'center', opacity: catLoading ? 0.45 : 1 }}
                >
                  <Animated.View style={{ transform: [{ rotate: catRotate }, { scale: catScale }] }}>
                    <PieChart
                      key={catPeriod + '-' + catDate.getTime()}
                      data={pieData}
                      radius={70}
                      innerRadius={48}
                      innerCircleColor={colors.card}
                    />
                  </Animated.View>
                  <View style={{ flex: 1, marginLeft: 16, gap: 8 }}>
                    {categories.slice(0, 6).map((cat: any, i: number) => (
                      <View
                        key={cat.category}
                        style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}
                      >
                        <View
                          style={{
                            width: 8,
                            height: 8,
                            borderRadius: 4,
                            backgroundColor: PIE_COLORS[i % PIE_COLORS.length],
                          }}
                        />
                        <Text
                          style={[
                            styles.captionSm,
                            { color: colors.foreground, flex: 1, fontFamily: fonts.body },
                          ]}
                          numberOfLines={1}
                        >
                          {cat.category}
                        </Text>
                        <Text
                          style={[
                            styles.captionMono,
                            { color: colors.mutedForeground, fontFamily: fonts.mono },
                          ]}
                        >
                          {cat.percentage}%
                        </Text>
                      </View>
                    ))}
                  </View>
                </View>
              ) : (
                !catLoading && (
                  <Text
                    style={[
                      styles.caption,
                      {
                        color: colors.mutedForeground,
                        textAlign: 'center',
                        paddingVertical: 20,
                        fontFamily: fonts.body,
                      },
                    ]}
                  >
                    No spending recorded for this period yet
                  </Text>
                )
              )}

              {catLoading && (
                <View
                  style={[
                    StyleSheet.absoluteFill,
                    { justifyContent: 'center', alignItems: 'center', backgroundColor: 'transparent' },
                  ]}
                >
                  <ActivityIndicator size="small" color={PINE} />
                </View>
              )}
            </View>
          </View>
        </View>

        {/* Recent */}
        <View style={{ marginTop: 20 }}>
          <View style={styles.sectionHeaderRow}>
            <Text style={[styles.sectionTitle, { color: colors.foreground, fontFamily: fonts.bodySemi }]}>
              Recent
            </Text>
            <TouchableOpacity onPress={() => navigation.navigate('Transactions')}>
              <Text style={[styles.caption, { color: PINE, fontFamily: fonts.bodySemi }]}>See All</Text>
            </TouchableOpacity>
          </View>
          {recentTransactions.length === 0 ? (
            <EmptyState
              icon="✨"
              title="No transactions yet"
              message="Transactions synced from SMS or added manually will appear here."
            />
          ) : (
            recentTransactions.map((tx: any) => (
              <TransactionCard key={tx.id} transaction={tx} onPress={setSelected} />
            ))
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  scrollContent: { padding: 16, paddingBottom: 120 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  pillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  reviewBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 16,
  },
  expenseCard: { backgroundColor: '#12392e', borderRadius: 20, padding: 20 },
  expenseStat: { flex: 1, backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 14, padding: 12 },
  expenseStatLabel: {
    color: '#c6dbcf',
    fontSize: 10,
    letterSpacing: 1.5,
    fontWeight: '600',
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  card: { borderWidth: 1, borderRadius: 16, padding: 16 },
  segmentBg: { flexDirection: 'row', borderRadius: 12, padding: 4, gap: 4 },
  segmentBtn: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 9 },
  segmentText: { fontSize: 12 },
  display: { fontSize: 30, marginTop: 2 },
  sectionTitle: { fontSize: 16 },
  labelCaps: { fontSize: 10, letterSpacing: 1.5 },
  caption: { fontSize: 12 },
  captionSm: { fontSize: 11 },
  captionMono: { fontSize: 11 },
  monoXl: { fontSize: 30 },
  monoBase: { fontSize: 15 },
})
