import { useState, useEffect, useRef } from 'react'
import {
  View,
  Modal,
  ScrollView,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  BackHandler,
} from 'react-native'
import { Clock, FileUp, Plus, LogOut } from 'lucide-react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { SessionContext } from '../src/hooks/useauth'
import { useDailySync } from '../src/hooks/useDailySync'
import { Navigation } from '../src/navigation'
import { ThemeProvider } from '../src/theme/ThemeContext'
import { pending } from '../src/services/api'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { displayTime, Profile, request, Summary } from '../src/data'
import { readToken, saveToken, remind, billAlerts } from '../src/device'
import { Brand, Button, colors, Header, Item, Link, s, T } from '../src/ui'
import { ReviewClock } from '../src/ReviewClock'
import { Welcome } from '../src/Welcome'
import { Activity, Cash, Statement } from '../src/Tools'
import { Plan, Preferences, Coverage, Detail, Insights } from '../src/Screens'
import type { Entry } from '../src/data'

type Page =
  | 'Home'
  | 'Ask'
  | 'Plan'
  | 'Search'
  | 'Daily review'
  | 'Profile'
  | 'Import'
  | 'SMS'
  | 'Add cash'
  | 'Set up'
  | 'Entry'
  | 'Import history'
  | 'Insights'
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
  useDailySync(profile)
  useEffect(() => {
    if (!profile?.onboardedAt) return
    void remind(profile.reviewTime).catch((e) => tell(e.message))
  }, [profile?.email])
  const syncing = useQuery({
    queryKey: ['sms-status', profile?.email],
    queryFn: () =>
      request<{ running: boolean; success: number; skipped: number; failed: number }>('sms/status'),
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
    go('Home')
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
    if (active === 'Import' || active === 'SMS' || active === 'Add cash')
      return (
        <>
          <Header name={active} back={back} />
          {active !== 'Add cash' ? (
            <Statement initial={active === 'SMS' ? 'SMS' : 'CSV'} profile={profile} done={saved} />
          ) : (
            <Cash profile={profile} done={saved} />
          )}
        </>
      )
    if (ledger.error) return <Link label="Couldn’t load entries. Retry" action={() => ledger.refetch()} />
    if (!ledger.data) return <ActivityIndicator color={colors.pine} />
    if (active === 'Home') return null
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
          <Header name="Transaction" back={back} />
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
  const panel = (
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
        {['Plan', 'Ask', 'Search'].includes(active) && <Header name="Valam" back={back} />}
        {render()}
      </ScrollView>
    </KeyboardAvoidingView>
  )
  if (!profile?.onboardedAt) return <SafeAreaView style={{ flex: 1 }}>{panel}</SafeAreaView>
  return (
    <SessionContext.Provider
      value={{
        user: { ...profile, dailyReviewTime: profile.reviewTime },
        signOut: logout,
        tools: go,
        edit: (id) => {
          select(id)
          go('Entry')
        },
        pending: ledger.data?.rows.filter(pending).length ?? 0,
        revision: ledger.dataUpdatedAt,
      }}
    >
      <ThemeProvider>
        <Navigation />
        {active !== 'Home' && (
          <Modal visible animationType="slide" onRequestClose={back}>
            <SafeAreaView style={{ flex: 1, backgroundColor: colors.paper }}>{panel}</SafeAreaView>
          </Modal>
        )}
        {active === 'Home' && !!notice && (
          <View
            pointerEvents="none"
            style={[s.card, { position: 'absolute', top: 35, left: 20, right: 20 }]}
          >
            <T>{notice}</T>
          </View>
        )}
      </ThemeProvider>
    </SessionContext.Provider>
  )
}
