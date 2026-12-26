import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { ActivityIndicator, View } from 'react-native'
import { useFocusEffect } from '@react-navigation/native'
import Svg, { Circle, Path, Polyline, Text as Caption } from 'react-native-svg'
import { useAuth } from '../../hooks/useauth'
import { useTheme } from '../../theme/ThemeContext'
import { YELLOW } from '../../theme/color'
import { analyticsAPI } from '../../services/api'
import { money, signed } from '../../data'
import { Action, Bar, Heading, Hero, Label, Page, Pills, layout } from '../../components/Design'
const periods = ['daily', 'weekly', 'monthly'] as const
type Period = (typeof periods)[number]
const capitalize = (v: string) => v.charAt(0).toUpperCase() + v.slice(1).toLowerCase()
export default function InsightsScreen() {
  const { tools, revision } = useAuth()
  const { colors } = useTheme()
  const [loading, setLoading] = useState(true)
  const [summary, setSummary] = useState<any>(null)
  const [period, setPeriod] = useState<Period>('daily')
  const [daily, setDaily] = useState<any[]>([])
  const [weekly, setWeekly] = useState<any[]>([])
  const [monthly, setMonthly] = useState<any[]>([])
  const [categories, setCategories] = useState<any[]>([])
  const [selectedPoint, setSelectedPoint] = useState<any>(null)

  // Category specific states for Dashboard
  const [catPeriod, setCatPeriod] = useState<Period>('monthly')
  const [catDate, setCatDate] = useState<Date>(new Date())
  const [catLoading, setCatLoading] = useState(false)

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

      const [summaryRes, dailyRes, weeklyRes, monthlyRes] = await Promise.all([
        analyticsAPI.summary().catch(() => ({ data: { data: null } })),
        analyticsAPI
          .daily(nowVal.getFullYear(), nowVal.getMonth() + 1, localDateStr)
          .catch(() => ({ data: { data: [] } })),
        analyticsAPI
          .weekly(nowVal.getFullYear(), nowVal.getMonth() + 1)
          .catch(() => ({ data: { data: [] } })),
        analyticsAPI.monthly().catch(() => ({ data: { data: [] } })),
      ])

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
          label = d.label
            ? d.label
                .match(/\((\d+) .*?–(\d+)/)
                ?.slice(1)
                .join('–') || d.label.split(' (')[0]
            : ''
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
  const top = Math.ceil(Math.max(1000, ...chartData.map((d) => d.value)) / 1000) * 1000
  const x = (i: number) => 52 + (i * 270) / Math.max(1, chartData.length - 1)
  const y = (v: number) => 160 - (v / top) * 140
  const now = new Date()
  const month = now.toLocaleString('en-IN', { month: 'long' })
  const [width, setWidth] = useState(336)
  function pointAt(position: number) {
    const i = Math.round((((position * 336) / width - 52) * (chartData.length - 1)) / 270)
    setSelectedPoint(chartData[i] ?? null)
  }
  return (
    <Page>
      <Heading>Insights</Heading>
      <Hero label={'Net spending, ' + month} value={money(expense)} />
      <Pills items={periods} selected={period} onSelect={setPeriod} format={capitalize} />
      {loading && !summary ? (
        <ActivityIndicator color={colors.primary} />
      ) : (
        <View
          onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
          onStartShouldSetResponder={() => true}
          onResponderGrant={(e) => pointAt(e.nativeEvent.locationX)}
          onResponderMove={(e) => pointAt(e.nativeEvent.locationX)}
          onResponderRelease={() => setSelectedPoint(null)}
          onResponderTerminate={() => setSelectedPoint(null)}
          accessibilityRole="image"
          accessibilityLabel={
            period +
            ' spending, ' +
            chartData.map((d) => d.fullLabel + ' ' + money(d.value * 100)).join(', ')
          }
        >
          <View pointerEvents="none">
            <Svg viewBox="0 0 336 200" width="100%" height={(width * 200) / 336}>
              {[0, 0.5, 1].map((f) => (
                <React.Fragment key={f}>
                  <Path d={`M48 ${y(top * f)}H326`} stroke={colors.muted} />
                  <Caption
                    x={42}
                    y={y(top * f) + 4}
                    fontSize={11}
                    textAnchor="end"
                    fill={colors.mutedForeground}
                  >
                    ₹{(top * f) / 1000}k
                  </Caption>
                </React.Fragment>
              ))}
              {!!chartData.length && (
                <Polyline
                  points={chartData.map((d, i) => x(i) + ',' + y(d.value)).join(' ')}
                  fill="none"
                  stroke={colors.primary}
                  strokeWidth={3}
                  strokeLinejoin="round"
                />
              )}
              {chartData.map((d, i) => (
                <React.Fragment key={i}>
                  <Circle
                    cx={x(i)}
                    cy={y(d.value)}
                    r={4}
                    fill={YELLOW}
                    stroke={colors.primary}
                    strokeWidth={2}
                  />
                  <Caption
                    x={x(i)}
                    y={178}
                    textAnchor="middle"
                    fontSize={11}
                    fill={colors.mutedForeground}
                  >
                    {d.label}
                  </Caption>
                </React.Fragment>
              ))}
              <Caption x={187} y={196} textAnchor="middle" fontSize={11} fill={colors.mutedForeground}>
                {period === 'monthly' ? 'Month, ' + now.getFullYear() : 'Date, ' + month}
              </Caption>
            </Svg>
          </View>
          {selectedPoint && (
            <View
              pointerEvents="none"
              style={{
                position: 'absolute',
                alignSelf: 'center',
                top: '35%',
                backgroundColor: colors.muted,
                padding: 12,
                borderRadius: 12,
              }}
            >
              <Label>
                {selectedPoint.fullLabel} · {money(selectedPoint.value * 100)}
              </Label>
            </View>
          )}
        </View>
      )}
      <View style={layout.section}>
        <Label kind="heading">Categories</Label>
        {catLoading ? (
          <ActivityIndicator color={colors.primary} />
        ) : categories.length ? (
          categories.map((c) => (
            <React.Fragment key={c.category}>
              <View style={layout.row}>
                <Label>{capitalize(c.category)}</Label>
                <Label kind="bold">{money(c.amount)}</Label>
              </View>
              <Bar fraction={c.percentage / 100} />
            </React.Fragment>
          ))
        ) : (
          <Label kind="small">No spending for this period.</Label>
        )}
        <View style={layout.row}>
          <Action onPress={goPrevCatPeriod}>‹</Action>
          <Label>{getCatPeriodLabel()}</Label>
          <Action onPress={goNextCatPeriod} disabled={isCurrentCatPeriod()}>
            ›
          </Action>
        </View>
        <Pills items={periods} selected={catPeriod} onSelect={setCatPeriod} format={capitalize} />
      </View>
      <View style={[layout.card, { backgroundColor: colors.muted }]}>
        <View style={layout.row}>
          <Label>Income</Label>
          <Label kind="bold">{money(income)}</Label>
        </View>
        <View style={layout.row}>
          <Label>Savings</Label>
          <Label kind="bold">{signed(savings)}</Label>
        </View>
        <Label kind="small">Spending vs last month · {expenseChange}%</Label>
        <Action onPress={() => tools('Insights')}>Spending details &amp; alerts ›</Action>
      </View>
    </Page>
  )
}
