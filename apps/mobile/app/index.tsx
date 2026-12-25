import { useState, useEffect, useRef } from 'react'
import {
  View,
  Pressable,
  ScrollView,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  BackHandler,
} from 'react-native'
import {
  AudioLines,
  ChartNoAxesColumn,
  House,
  ReceiptText,
  Clock,
  FileUp,
  Plus,
  LogOut,
  Mic,
} from 'lucide-react-native'
import Svg, { Path, Defs, LinearGradient, Stop, Circle } from 'react-native-svg'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { displayTime, Profile, request, Summary, money } from '../src/data'
import { readToken, saveToken, remind, billAlerts } from '../src/device'
import { Brand, Button, colors, Dot, Header, Item, Link, s, T, type } from '../src/ui'
import { ReviewClock } from '../src/ReviewClock'
import { Welcome } from '../src/Welcome'
import { Activity, Cash, Rows, Statement } from '../src/Tools'
import { Plan, Preferences, Coverage, Detail, Insights } from '../src/Screens'
import type { Entry } from '../src/data'

const tabs = ['Home', 'Activity', 'Ask', 'Plan'] as const
type Page =
  | (typeof tabs)[number]
  | 'Daily review'
  | 'Profile'
  | 'Import'
  | 'Add cash'
  | 'Set up'
  | 'Entry'
  | 'Import history'
  | 'Insights'
type Go = (page: Page) => void
function Trend({ rows }: { rows: Summary['rows'] }) {
  const dates = Array.from({ length: 7 }, (_, i) => new Date(Date.now() - (6 - i) * 86400000))
  const day = (d: Date) => d.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' })
  const values = dates.map((d) =>
    rows.filter((r) => day(new Date(r.recordedAt)) === day(d)).reduce((n, r) => n + r.net, 0),
  )
  const peak = Math.max(1, ...values)
  const y = (v: number) => 80 - (66 * v) / peak
  const path = values.map((v, i) => `${i ? 'L' : 'M'}${5 + i * 50} ${y(v)}`).join(' ')
  return (
    <View style={{ marginVertical: 15 }}>
      <Svg height={88} width="100%" viewBox="0 0 310 88" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id="fade" x1="0" x2="0" y1="0" y2="1">
            <Stop offset="0" stopColor="#86cbaa" stopOpacity=".6" />
            <Stop offset="1" stopColor="#86cbaa" stopOpacity=".02" />
          </LinearGradient>
        </Defs>
        {[16, 48, 80].map((n) => (
          <Path key={n} d={`M0 ${n}h310`} stroke="#c1cec4" strokeDasharray="3 4" />
        ))}
        <Path d={`${path} L305 88 H5 Z`} fill="url(#fade)" />
        <Path d={path} stroke="#20795d" strokeWidth="2.5" strokeLinejoin="round" fill="none" />
        <Circle cx={305} cy={y(values[6])} r={4} stroke={colors.ink} fill="#e89054" />
      </Svg>
      <View style={s.between}>
        {dates.map((d) => (
          <T key={+d} style={[s.sub, { fontSize: 11 }]}>
            {d.toLocaleDateString('en-IN', { weekday: 'narrow', timeZone: 'Asia/Kolkata' })}
          </T>
        ))}
      </View>
    </View>
  )
}
function Dashboard({
  profile,
  data,
  go,
  open,
}: {
  profile: Profile
  data: Summary
  go: Go
  open: (r: Entry) => void
}) {
  return (
    <>
      <View style={[s.between, { marginBottom: 26 }]}>
        <Brand />
        <View style={s.row}>
          <Dot icon={Clock} label="Daily review" onPress={() => go('Daily review')} />
          <Pressable
            accessibilityLabel="Profile"
            onPress={() => go('Profile')}
            style={[s.circle, { backgroundColor: colors.pine }]}
          >
            <T style={[s.bold, { color: 'white' }]}>
              {profile.name
                .split(/\s+/)
                .slice(0, 2)
                .map((p) => p[0])
                .join('')
                .toUpperCase()}
            </T>
          </Pressable>
        </View>
      </View>
      <View style={s.between}>
        <T style={s.bold}>Spending this month</T>
        <Link label="Insights →" action={() => go('Insights')} />
      </View>
      <T style={s.amount}>{money(data.spent)}</T>
      <T style={{ color: colors.green, fontSize: 14 }}>↳ {money(data.received)} received</T>
      {data.gross > data.spent && (
        <T style={s.sub}>
          {money(data.gross)} paid − {money(data.gross - data.spent)} linked
        </T>
      )}
      <Trend rows={data.rows} />
      <Pressable style={[s.button, { paddingHorizontal: 18 }]} onPress={() => go('Ask')}>
        <Mic size={20} color="white" />
        <T style={[s.bold, { color: 'white', flex: 1 }]}>Ask Valam</T>
        <View style={{ flexDirection: 'row', gap: 3, alignItems: 'center' }}>
          {Array.from({ length: 19 }, (_, i) => (
            <View
              key={i}
              style={{
                backgroundColor: 'white',
                height: 5 + Math.abs(Math.sin(i * 4)) * Math.sin((i * Math.PI) / 19) * 19,
                width: 2,
                borderRadius: 1,
              }}
            />
          ))}
        </View>
      </Pressable>
      <View style={[s.row, { marginTop: 12 }]}>
        {(['Import', 'Add cash'] as const).map((p, i) => (
          <Pressable
            key={p}
            onPress={() => go(p)}
            style={[
              s.row,
              {
                borderColor: colors.line,
                borderWidth: 1,
                borderRadius: 18,
                justifyContent: 'center',
                height: 45,
                flex: i ? 1 : 1.85,
              },
            ]}
          >
            {i ? <Plus size={17} color={colors.ink} /> : <FileUp size={17} color={colors.ink} />}
            <T style={[s.bold, { fontSize: 14 }]}>{i ? 'Cash' : 'Import statement'}</T>
          </Pressable>
        ))}
      </View>
      <View style={[s.between, { marginTop: 12 }]}>
        <T style={{ fontFamily: type.serif, fontSize: 21 }}>Recent activity</T>
        <Link label="See all" action={() => go('Activity')} />
      </View>
      <Rows rows={data.rows.slice(0, 3)} open={open} />
      <Link label="Import history & coverage" action={() => go('Import history')} />
    </>
  )
}

export default function Index() {
  const client = useQueryClient()
  const [page, go] = useState<Page>('Home')
  const [selection, select] = useState('')
  function open(row: Entry) {
    select(row.id)
    go('Entry')
  }
  const [notice, tell] = useState('')
  const scroll = useRef<ScrollView>(null)
  const user = useQuery({
    queryKey: ['profile'],
    queryFn: async () => ((await readToken()) ? request<Profile>('account') : null),
  })
  const profile = user.data
  useEffect(() => {
    if (!profile?.onboardedAt) return
    void remind(profile.reviewTime).catch((e) => tell(e.message))
  }, [profile?.email])
  const syncing = useQuery({
    queryKey: ['sms-status', profile?.email],
    queryFn: () =>
      request<{ running: boolean; success: number; skipped: number; failed: number }>(
        'sms/status',
      ),
    enabled: !!profile && page === 'Home',
    refetchInterval: (q) => (q.state.data?.running ? 5000 : false),
  })
  const ledger = useQuery({
    queryKey: ['ledger', profile?.email],
    queryFn: () => request<Summary>('ledger'),
    enabled: !!profile,
    refetchInterval: syncing.data?.running ? 10000 : false,
  })
  const wasSyncing = useRef(false)
  useEffect(() => {
    if (wasSyncing.current && syncing.data && !syncing.data.running) {
      void ledger.refetch()
      tell(`SMS sync · ${syncing.data.success} imported · ${syncing.data.failed} failed`)
    }
    wasSyncing.current = !!syncing.data?.running
  }, [syncing.data])
  const active = profile && !profile.onboardedAt && page === 'Home' ? 'Set up' : page
  const alertsFor = useRef('')
  useEffect(() => {
    if (!profile || !ledger.data) {
      alertsFor.current = ''
      return
    }
    if (alertsFor.current === profile.email) return
    alertsFor.current = profile.email
    void billAlerts(ledger.data.plans).catch((e) => tell(e.message))
  }, [profile?.email, ledger.data])
  function back() {
    go(active === 'Daily review' && profile?.onboardedAt ? 'Profile' : 'Home')
  }
  useEffect(() => {
    scroll.current?.scrollTo({ y: 0, animated: false })
    const handler = BackHandler.addEventListener('hardwareBackPress', () => {
      if (page === 'Home') return false
      back()
      return true
    })
    return () => handler.remove()
  }, [active, profile?.email])
  useEffect(() => {
    if (notice) {
      const t = setTimeout(() => tell(''), 5000)
      return () => clearTimeout(t)
    }
  }, [notice])
  function updated(p: Profile, message: string) {
    client.setQueryData(['profile'], p)
    go('Home')
    tell(message)
  }
  async function logout() {
    await request('account/session', 'DELETE').catch(() => {})
    await remind(null).catch(() => {})
    await billAlerts([]).catch(() => {})
    await saveToken('')
    client.removeQueries({ queryKey: ['ledger'] })
    client.removeQueries({ queryKey: ['sms-status'] })
    client.setQueryData(['profile'], null)
    go('Home')
  }
  function saved(message: string) {
    void ledger.refetch()
    go('Home')
    tell(message)
  }
  function render() {
    if (user.isLoading) return <ActivityIndicator color={colors.pine} />
    if (user.error)
      return (
        <>
          <T>Unable to load your session.</T>
          <Link label="Retry" action={() => user.refetch()} />
          <Link label="Sign out" action={logout} />
        </>
      )
    if (!profile)
      return (
        <Welcome
          signedIn={async () => {
            await user.refetch()
          }}
        />
      )
    if (active === 'Set up')
      return (
        <>
          <Brand />
          <View style={{ flex: 1, justifyContent: 'center', gap: 16 }}>
            <T style={s.title}>Bring in your money.</T>
            <T style={s.sub}>Start with a statement or record a cash payment. You can do both later.</T>
            <Item
              icon={FileUp}
              title="Import a statement"
              hint="Review CSV, PDF or SMS alerts"
              action={() => go('Import')}
            />
            <Item
              icon={Plus}
              title="Track cash"
              hint="Add your first payment"
              action={() => go('Add cash')}
            />
          </View>
          <Button label="Continue" action={() => go('Daily review')} />
          <Link label="Sign out" action={logout} />
        </>
      )
    if (active === 'Daily review') return <ReviewClock profile={profile} back={back} done={updated} />
    if (active === 'Profile')
      return (
        <>
          <Header name="Profile" back={back} />
          <T style={s.title}>{profile.name}</T>
          <T style={s.sub}>{profile.email}</T>
          <Item
            icon={Clock}
            title="Daily review"
            hint={displayTime(profile.reviewTime)}
            action={() => go('Daily review')}
          />
          <Item icon={LogOut} title="Sign out" hint="End this session" action={logout} />
          <Item
            icon={FileUp}
            title="Accounts & imports"
            hint="Manage accounts and remove statements"
            action={() => go('Import history')}
          />
          <Preferences profile={profile} save={(p) => updated(p, 'Preferences saved.')} logout={logout} />
        </>
      )
    if (active === 'Import' || active === 'Add cash')
      return (
        <>
          <Header name={active} back={back} />
          {active === 'Import' ? (
            <Statement profile={profile} done={saved} />
          ) : (
            <Cash profile={profile} done={saved} />
          )}
        </>
      )
    if (ledger.error) return <Link label="Couldn’t load entries. Retry" action={() => ledger.refetch()} />
    if (!ledger.data) return <ActivityIndicator color={colors.pine} />
    if (active === 'Home') return <Dashboard profile={profile} data={ledger.data} go={go} open={open} />
    if (active === 'Import history')
      return (
        <>
          <Header name={active} back={back} />
          <Coverage
            data={ledger.data}
            refresh={async () => {
              await ledger.refetch({ throwOnError: true })
            }}
          />
        </>
      )
    if (active === 'Insights')
      return (
        <>
          <Header name={active} back={back} />
          <Insights data={ledger.data} profile={profile} />
        </>
      )
    if (active === 'Entry') {
      const row = ledger.data.rows.find((r) => r.id === selection)
      return (
        <>
          <Header name="Transaction" back={() => go('Activity')} />
          {row && <Detail row={row} data={ledger.data} done={saved} />}
        </>
      )
    }
    if (active === 'Plan')
      return (
        <Plan
          profile={profile}
          data={ledger.data}
          refresh={async () => {
            const result = await ledger.refetch({ throwOnError: true })
            await billAlerts(result.data!.plans)
          }}
          saved={(p) => updated(p, 'Monthly budget saved.')}
        />
      )
    return (
      <Activity key={active} data={ledger.data} profile={profile} open={open} ask={active === 'Ask'} />
    )
  }
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        ref={scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ flexGrow: 1, padding: 22 }}
      >
        {!!notice && (
          <View style={[s.card, { marginBottom: 12 }]}>
            <T>{notice}</T>
          </View>
        )}
        {render()}
      </ScrollView>
      {!!profile?.onboardedAt && tabs.some((t) => t === active) && (
        <View
          style={[
            s.between,
            {
              borderTopColor: colors.line,
              borderTopWidth: 1,
              paddingHorizontal: 22,
              paddingVertical: 11,
            },
          ]}
        >
          {tabs.map((name, i) => {
            const Icon = [House, ReceiptText, AudioLines, ChartNoAxesColumn][i]
            const color = active === name ? colors.pine : colors.muted
            return (
              <Pressable
                key={name}
                accessibilityRole="tab"
                accessibilityState={{ selected: active === name }}
                onPress={() => go(name)}
                style={{ alignItems: 'center', width: 60, gap: 4 }}
              >
                <Icon size={22} color={color} strokeWidth={active === name ? 2.6 : 1.8} />
                <T style={[s.bold, { color, fontSize: 11 }]}>{name}</T>
              </Pressable>
            )
          })}
        </View>
      )}
    </KeyboardAvoidingView>
  )
}
