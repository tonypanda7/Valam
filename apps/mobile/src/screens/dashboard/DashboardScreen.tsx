import React, { useCallback, useContext, useState } from 'react'
import { ActivityIndicator, Pressable, ScrollView, View, useWindowDimensions } from 'react-native'
import { useFocusEffect } from '@react-navigation/native'
import { transactionAPI } from '../../services/api'
import { useAuth } from '../../hooks/useauth'
import { useTheme } from '../../theme/ThemeContext'
import { BLUE, YELLOW, fonts } from '../../theme/color'
import { money, type Entry } from '../../data'
import TransactionDetailModal from '../../components/TransactionDetailModal'
import TransactionCard, { payment, type Transaction } from '../../components/TransactionCard'
import {
  Action,
  Grid,
  GridRow,
  Hero,
  Label,
  LedgerView,
  Page,
  Tile,
  layout,
} from '../../components/Design'
import { Due } from '../../components/Due'

function dayKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function Week({ rows, today }: { rows: Entry[]; today: Date }) {
  const { colors, dark } = useTheme()
  const todayIndex = (today.getDay() + 6) % 7
  const size = Math.max(24, Math.min(38, Math.floor((useWindowDimensions().width - 68) / 7) - 6))
  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((name, index) => {
    const date = new Date(today)
    date.setDate(date.getDate() - todayIndex + index)
    return { name, date, key: dayKey(date), current: todayIndex === index, amount: 0 }
  })
  for (const row of rows) {
    const day = days.find((d) => d.key === row.day)
    if (day) day.amount += row.net
  }
  const max = Math.max(1, ...days.map((d) => d.amount))
  return (
    <View style={[layout.row, { gap: 4 }]}>
      {days.map(({ name, date, key, current, amount }) => {
        const fraction = amount / max
        return (
          <View
            key={key}
            style={{ flex: 1, alignItems: 'center', gap: 4 }}
            accessibilityLabel={`${name} ${date.getDate()}, ${money(amount)}`}
          >
            <Label numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: 12, lineHeight: 15 }}>
              {current ? 'Today' : name}
            </Label>
            <View>
              {current && (
                <View
                  style={{
                    position: 'absolute',
                    top: -4,
                    left: -4,
                    right: -4,
                    bottom: -4,
                    borderRadius: 30,
                    borderWidth: 1,
                    borderColor: colors.line,
                  }}
                />
              )}
              <View
                style={[
                  layout.center,
                  {
                    width: size,
                    height: size,
                    borderRadius: 24,
                    borderWidth: 1,
                    borderColor: '#9bb5e6',
                    overflow: 'hidden',
                  },
                ]}
              >
                <View
                  style={{
                    position: 'absolute',
                    bottom: 0,
                    width: '100%',
                    height: `${fraction * 100}%`,
                    backgroundColor: dark && fraction <= 0.5 ? '#716e30' : YELLOW,
                  }}
                />
                <Label
                  style={{
                    fontSize: 14,
                    color: fraction > 0.5 ? BLUE : colors.foreground,
                    fontWeight: current ? '700' : '300',
                  }}
                >
                  {date.getDate()}
                </Label>
              </View>
            </View>
          </View>
        )
      })}
    </View>
  )
}

export default function DashboardScreen({ navigation }: any) {
  const { user, tools, pending, revision } = useAuth()
  const { colors } = useTheme()
  const data = useContext(LedgerView)
  const [filter, setFilter] = useState('all')
  const [selected, setSelected] = useState<Transaction | null>(null)
  // Keep the existing on-focus refresh for the first activity page.
  const [firstPage, setFirstPage] = useState<Transaction[]>([])
  useFocusEffect(
    useCallback(() => {
      let active = true
      transactionAPI
        .getAll(1)
        .then(({ data }) => {
          if (active) setFirstPage(data.Transaction.slice(0, 4) as Transaction[])
        })
        .catch((error) => console.error('Error loading recent transactions:', error))
      return () => {
        active = false
      }
    }, [revision]),
  )
  const today = new Date()
  const names = user.name.trim().split(/\s+/)
  const initials = names
    .slice(0, 2)
    .map((n) => n[0])
    .join('')
    .toUpperCase()
  if (!data)
    return (
      <Page>
        <ActivityIndicator color={colors.primary} />
      </Page>
    )
  const accounts = [
    { id: 'all', short: 'All', name: 'All accounts' },
    ...data.accounts.map((a) => {
      const short = a.name.split(' ')[0]
      const duplicate = data.accounts.filter((b) => b.name.split(' ')[0] === short).length > 1
      return {
        id: a.suffix,
        short: duplicate ? `${short} ••${a.suffix}` : short,
        name: `${a.name} ••${a.suffix}`,
      }
    }),
    { id: 'cash', short: 'Cash', name: 'Cash' },
  ]
  const account = accounts.find((a) => a.id === filter) ?? accounts[0]
  const all = account.id === 'all'
  const rows = all ? data.rows : data.rows.filter((r) => (r.account || 'cash') === account.id)
  const month = new Date(Date.now() + 19800000).toISOString().slice(0, 7)
  const spent = all
    ? data.spent
    : rows.reduce((sum, r) => sum + (r.day.startsWith(month) ? r.net : 0), 0)
  const limit = user.monthlyLimit
  const dues = data.plans
    .filter((p) => p.kind === 'Bill' && !p.completed)
    .sort((a, b) => a.due.localeCompare(b.due))
  const recent = rows.slice(0, 4)
  const yesterday = new Date(today)
  yesterday.setDate(today.getDate() - 1)
  return (
    <Page>
      <View style={layout.row}>
        <View style={{ flex: 1 }}>
          <Label
            numberOfLines={1}
            adjustsFontSizeToFit
            style={{
              fontFamily: fonts.display,
              fontSize: 28,
              lineHeight: 33,
              marginBottom: 2,
              fontWeight: '500',
            }}
          >
            Welcome, {names[0]}
          </Label>
          <Label kind="small">
            {today.toLocaleDateString('en-GB', { weekday: 'long' }) +
              ', ' +
              today.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}
          </Label>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Profile"
          onPress={() => navigation.navigate('Settings')}
          style={[layout.button, { backgroundColor: colors.muted, paddingHorizontal: 14 }]}
        >
          <Label>{initials}</Label>
        </Pressable>
      </View>
      <View style={{ gap: 10, alignItems: 'center' }}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ width: '100%', flexGrow: 0 }}
          contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', gap: 2 }}
        >
          {accounts.map((a) => (
            <Pressable
              key={a.id}
              accessibilityRole="button"
              accessibilityState={{ selected: a.id === account.id }}
              onPress={() => setFilter(a.id)}
              style={[
                layout.center,
                {
                  paddingHorizontal: 12,
                  minHeight: 36,
                  borderRadius: 99,
                  backgroundColor: a.id === account.id ? YELLOW : 'transparent',
                },
              ]}
            >
              <Label
                style={{
                  fontSize: 13,
                  color: a.id === account.id ? BLUE : colors.foreground,
                  fontWeight: a.id === account.id ? '600' : '300',
                }}
              >
                {a.short}
              </Label>
            </Pressable>
          ))}
        </ScrollView>
        <Hero
          large
          label={all ? 'Total spent across all accounts' : 'Spent from ' + account.name}
          value={money(spent)}
        />
        <Label kind="small">
          {all
            ? limit
              ? `${money(Math.max(0, limit - spent))} left of ${money(limit)}`
              : 'Spent this month'
            : `${data.spent ? Math.round((spent / data.spent) * 100) : 0}% of all spending`}
        </Label>
      </View>
      <Week rows={rows} today={today} />
      <Grid>
        <GridRow>
          <Tile
            title="Add an entry"
            subtitle="Cash, card or account"
            icon="add"
            wide
            accent="primary"
            onPress={() => navigation.navigate('AddTransaction')}
          />
          <Tile title="Sync SMS" icon="sync" onPress={() => tools('SMS')} />
        </GridRow>
        <GridRow>
          <Tile title="Import" icon="imp" onPress={() => tools('Import')} />
          <Tile
            title={pending + ' to review'}
            subtitle="Categories"
            icon="activity"
            accent="yellow"
            onPress={() => navigation.navigate('Review')}
          />
          <Tile title="Ask" icon="ask" onPress={() => tools('Ask')} />
        </GridRow>
      </Grid>
      <View style={layout.section}>
        <View style={layout.row}>
          <Label kind="heading">Upcoming dues</Label>
          <Action onPress={() => navigation.navigate('Bills')}>View all ›</Action>
        </View>
        <View style={[layout.card, { backgroundColor: colors.muted }]}>
          {dues.slice(0, 2).map((d) => (
            <Due key={d.id} {...d} date={new Date(d.due + 'T00:00:00')} />
          ))}
          {!dues.length && <Label>Nothing due</Label>}
        </View>
      </View>
      <View style={layout.section}>
        <View style={layout.row}>
          <Label kind="heading">Recent payments</Label>
          <Action onPress={() => navigation.navigate('Transactions')}>View all ›</Action>
        </View>
        <View>
          {recent.map((r, i) => (
            <React.Fragment key={r.id}>
              {r.day !== recent[i - 1]?.day && (
                <Label kind="small">
                  {r.day === dayKey(today)
                    ? 'Today'
                    : r.day === dayKey(yesterday)
                      ? 'Yesterday'
                      : new Date(r.day + 'T12:00:00').toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                        })}
                </Label>
              )}
              <TransactionCard
                transaction={all && firstPage[i]?.id === r.id ? firstPage[i] : payment(r, data.accounts)}
                onPress={setSelected}
              />
            </React.Fragment>
          ))}
          {!recent.length && <Label kind="small">No payments yet.</Label>}
        </View>
      </View>
      <Action onPress={() => tools('Add cash')}>Add cash</Action>
      <TransactionDetailModal
        visible={!!selected}
        transaction={selected}
        onClose={() => setSelected(null)}
        onSave={() => setSelected(null)}
      />
    </Page>
  )
}
