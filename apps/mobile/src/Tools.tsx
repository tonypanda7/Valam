import { BLUE, YELLOW } from './theme/color'
import { useState, useEffect } from 'react'
import { View, Pressable, Platform, PermissionsAndroid, Switch } from 'react-native'
import * as SecureStore from 'expo-secure-store'
import { syncPreference, type RawSms } from './hooks/useDailySync'
import { requireOptionalNativeModule } from 'expo'
import { randomUUID, digestStringAsync, CryptoDigestAlgorithm } from 'expo-crypto'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { getDocumentAsync } from 'expo-document-picker'
import {
  AudioModule,
  RecordingPresets,
  setAudioModeAsync,
  useAudioPlayer,
  useAudioRecorder,
} from 'expo-audio'
import { Check, Wallet, Landmark, Mic } from 'lucide-react-native'
import { Entry, money, paise, Profile, request, Summary, signed } from './data'
import { readBinary, readCsv } from './device'
import { isBankAlert } from '../../api/src/sms/filter'
import { Button, Field, Item, Link, Note, T, useUI } from './ui'

type Done = { done: (message: string) => void }
export function useTask() {
  const [error, report] = useState(''),
    [pending, wait] = useState(false)
  async function run(fn: () => Promise<void>) {
    if (pending) return
    report('')
    wait(true)
    try {
      await fn()
    } catch (e) {
      report((e as Error).message)
    } finally {
      wait(false)
    }
  }
  return { error, pending, run }
}
export function Choices({
  items,
  value,
  set,
}: {
  items: string[]
  value: string
  set: (v: string) => void
}) {
  const { s, colors } = useUI()
  return (
    <View style={[s.row, { flexWrap: 'wrap', marginVertical: 12 }]}>
      {items.map((v) => (
        <Pressable
          key={v}
          onPress={() => set(v)}
          style={{
            backgroundColor: v === value ? YELLOW : colors.muted,
            paddingHorizontal: 10,
            minHeight: 44,
            justifyContent: 'center',
            alignItems: 'center',
            flexGrow: 1,
            borderRadius: 12,
          }}
        >
          <T
            style={{
              color: v === value ? BLUE : colors.foreground,
              fontWeight: v === value ? '600' : '300',
              fontSize: 15,
            }}
          >
            {v}
          </T>
        </Pressable>
      ))}
    </View>
  )
}
export function Rows({ rows, open }: { rows: Entry[]; open?: (row: Entry) => void }) {
  const { s } = useUI()
  const [limit, more] = useState(40)
  return rows.length ? (
    <>
      {rows.slice(0, limit).map((r) => (
        <Item
          key={r.id || r.reference}
          icon={r.source === 'Cash' ? Wallet : Landmark}
          title={r.merchant}
          hint={`${r.day || r.recordedAt.slice(0, 10)} · ${r.source}${r.verified ? ' ✓' : ''} · ${r.category}${r.pairs?.length ? ' · Linked' : ''}`}
          value={(r.paise > 0 ? '+' : '−') + money(r.paise)}
          action={open ? () => open(r) : undefined}
        />
      ))}
      {rows.length > limit && <Link label="Show more" action={() => more(limit + 40)} />}
    </>
  ) : (
    <T style={[s.sub, { marginVertical: 15 }]}>No matching payments.</T>
  )
}
function Voice({ fill }: { fill: (t: string) => void }) {
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY)
  const [live, set] = useState(false)
  const { pending, run, error } = useTask()
  return (
    <>
      <Note value={error} />
      <Button
        icon={Mic}
        label={live ? 'Finish recording' : pending ? 'Working…' : 'Speak'}
        disabled={pending}
        action={() =>
          run(async () => {
            if (!live) {
              if (!(await AudioModule.requestRecordingPermissionsAsync()).granted)
                throw Error('Allow microphone access.')
              await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true })
              await recorder.prepareToRecordAsync()
              recorder.record({ forDuration: 25 })
              set(true)
              return
            }
            set(false)
            await recorder.stop()
            await setAudioModeAsync({ allowsRecording: false })
            if (!recorder.uri) throw Error('No recording.')
            const audio = await readBinary(recorder.uri)
            fill(
              (
                await request<{ text: string }>('voice/transcribe', 'POST', {
                  audio,
                  web: Platform.OS === 'web',
                })
              ).text,
            )
          })
        }
      />
    </>
  )
}
export function Cash({ done, profile }: Done & { profile: Profile }) {
  const [value, amount] = useState(''),
    [merchant, describe] = useState(''),
    [kind, choose] = useState('Expense'),
    [category, select] = useState('Food')
  const [sourceKey] = useState(() => randomUUID())
  const { run, pending, error } = useTask()
  const income = kind === 'Income'
  return (
    <>
      {profile.settings.voice && (
        <Voice
          fill={(text) => {
            amount(text.replace(/,/g, '').match(/\d+(?:\.\d+)?/)?.[0] ?? '')
            describe(text)
            choose(/received|income|வரவு|आय/i.test(text) ? 'Income' : 'Expense')
          }}
        />
      )}
      <Choices items={['Expense', 'Income']} value={kind} set={choose} />
      <Field
        label="Amount in rupees"
        keyboardType="decimal-pad"
        placeholder="0.00"
        value={value}
        onChangeText={amount}
      />
      <Field label="Description" value={merchant} placeholder="Campus café" onChangeText={describe} />
      {!income && (
        <Choices
          items={['Food', 'Transport', 'Shopping', 'Health', 'Bills', 'Other']}
          value={category}
          set={select}
        />
      )}
      <Note value={error} />
      <Button
        label={income ? 'Save income' : 'Save expense'}
        icon={Check}
        disabled={pending}
        action={() =>
          run(async () => {
            await request('ledger/cash', 'POST', {
              merchant,
              sourceKey,
              category: income ? 'Income' : category,
              paise: paise(value) * (income ? 1 : -1),
            })
            done('Cash entry saved.')
          })
        }
      />
    </>
  )
}
type Preview = Entry & { match?: string; candidates: Entry[]; reference: string }
type SyncState = { running: boolean; success: number; skipped: number; failed: number }
function SmsSync({ profile }: { profile: Profile }) {
  const { s } = useUI()
  const [daily, setDaily] = useState(false)
  useEffect(() => {
    if (Platform.OS === 'android')
      void SecureStore.getItemAsync(syncPreference(profile.id)).then((v) => setDaily(v === '1'))
  }, [profile.id])
  const [sms, paste] = useState('')
  const { run, error, pending } = useTask()
  const client = useQueryClient()
  const key = ['sms-status', profile.email]
  const status = useQuery({
    queryKey: key,
    queryFn: async () => {
      const state = await request<SyncState>('sms/status')
      if (client.getQueryData<SyncState>(key)?.running)
        void client.invalidateQueries({ queryKey: ['ledger'] })
      return state
    },
    refetchInterval: (q) => (q.state.data?.running ? 4000 : false),
  })
  const job = status.data
  async function submit(messages: RawSms[]) {
    const bank = messages.filter((m) => isBankAlert(m.sender, m.smsBody))
    if (!bank.length) throw Error('No matching bank alerts. Check the sender ID and SMS permission.')
    const result = await request<SyncState>('sms/sync', 'POST', { messages: bank })
    client.setQueryData(key, { ...job, ...result })
    await status.refetch()
  }
  async function sync() {
    const native = requireOptionalNativeModule<{ inbox: () => Promise<RawSms[]> }>('BankAlerts')
    if (!native?.inbox) throw Error('Install the updated Android APK to sync your inbox.')
    if ((await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.READ_SMS)) !== 'granted')
      throw Error('Allow SMS access in Android Settings to sync.')
    await submit(await native.inbox())
  }
  return (
    <>
      <T style={s.sub}>
        Sync the last 90 days across supported banks. Matching alerts are sent to Valam and processed by
        Sarvam AI. Transactions are saved automatically.
      </T>
      {job && (
        <View style={[s.card, { marginVertical: 16 }]}>
          <T style={s.bold}>{job.running ? 'Syncing · you can leave this screen' : 'Last sync'}</T>
          <T>
            {job.success} imported · {job.skipped} skipped · {job.failed} failed
          </T>
          {!!job.failed && <T style={s.sub}>Check the server’s SMS model connection, then retry.</T>}
        </View>
      )}
      <Note value={error || status.error?.message || ''} />
      {Platform.OS === 'android' ? (
        <>
          <Button
            label={job?.running ? 'Syncing…' : 'Sync bank SMS'}
            disabled={!job || pending || job.running}
            action={() => run(sync)}
          />
          <View style={[s.between, { marginVertical: 14 }]}>
            <T style={[s.sub, { flex: 1 }]}>
              Sync matching alerts with Sarvam when you open Valam after your daily review time.
            </T>
            <Switch
              value={daily}
              disabled={pending}
              onValueChange={(value) =>
                run(async () => {
                  if (value && !profile.reviewTime)
                    throw Error('Set your daily review time in Settings first.')
                  if (
                    value &&
                    (await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.READ_SMS)) !==
                      'granted'
                  )
                    throw Error('Allow SMS access for daily sync.')
                  await SecureStore.setItemAsync(syncPreference(profile.id), value ? '1' : '0')
                  setDaily(value)
                })
              }
            />
          </View>
        </>
      ) : (
        <>
          <Field
            label="Bank alerts · one per line"
            multiline
            style={[s.input, { height: 160 }]}
            value={sms}
            onChangeText={paste}
            placeholder="[AD-CANBNK-S] Acct XXX862 Dr. INR 65.00"
          />
          <Button
            label="Sync pasted alerts"
            disabled={!job || pending || job.running}
            action={() =>
              run(async () => {
                const messages = await Promise.all(
                  sms
                    .trim()
                    .split(/\n+/)
                    .map(async (line) => {
                      const match = line.trim().match(/^\[([^\]]+)\]\s*(.+)$/)
                      if (!match) throw Error('Start each alert with its sender, e.g. [AD-CANBNK-S].')
                      return {
                        sender: match[1],
                        smsBody: match[2],
                        smsId: await digestStringAsync(CryptoDigestAlgorithm.SHA256, line),
                        timeStamp: Date.now(),
                      }
                    }),
                )
                await submit(messages)
              })
            }
          />
        </>
      )}
    </>
  )
}
export function Statement({
  done,
  profile,
  initial = 'CSV',
}: Done & { profile: Profile; initial?: string }) {
  const { s } = useUI()
  const [account, change] = useState(''),
    [kind, mode] = useState(initial),
    [locked, setLocked] = useState(''),
    [password, unlock] = useState('')
  const [preview, set] = useState<{ rows: Preview[]; data: string; kind: string }>(),
    [choices, pick] = useState<Record<string, string>>({})
  const { run, pending, error } = useTask()
  async function load() {
    let data = locked,
      format = kind
    if (!data) {
      const result = await getDocumentAsync({
        type:
          kind === 'CSV' ? ['text/csv', 'text/plain', 'application/vnd.ms-excel'] : 'application/pdf',
      })
      if (result.canceled) return
      const file = result.assets[0]
      if ((file.size || 0) > 5000000) throw Error('Choose a file under 5 MB.')
      data = kind === 'CSV' ? await readCsv(file.uri) : await readBinary(file.uri)
      if (kind === 'Vision') {
        data = (await request<{ csv: string }>('vision', 'POST', { data })).csv
        format = 'CSV'
      }
    }
    const { rows } = await request<{ rows: Preview[] }>('imports', 'POST', {
      account,
      data,
      kind: format,
      password,
    }).catch((e) => {
      if (kind === 'PDF' && e.message.includes('PDF password')) setLocked(data)
      throw e
    })
    setLocked('')
    pick({})
    set({
      rows,
      data,
      kind: format,
    })
  }
  if (preview) {
    const matches = preview.rows.filter((r) => r.match).length
    const review = preview.rows.filter((r) => r.candidates.length > 0)
    return (
      <>
        <T style={s.title}>Review {preview.rows.length} entries</T>
        <T style={s.sub}>
          •• {account} · {matches} matched · {review.length} to review ·{' '}
          {preview.rows.length - matches - review.length} new
        </T>
        {review.map((r) => (
          <View key={r.reference} style={[s.card, { marginTop: 12 }]}>
            <T style={s.bold}>
              {r.merchant} · {signed(r.paise)} · {r.reference}
            </T>
            <T>Same payment?</T>
            {r.candidates.map((c) => (
              <Link
                key={c.id}
                label={`${choices[r.reference] === c.id ? '✓ ' : ''}${c.merchant} · ${c.reference} · ${c.recordedAt.slice(0, 10)}`}
                action={() => pick({ ...choices, [r.reference]: c.id })}
              />
            ))}
            <Link
              label={(choices[r.reference] === 'new' ? '✓ ' : '') + 'Keep separate'}
              action={() => pick({ ...choices, [r.reference]: 'new' })}
            />
          </View>
        ))}
        <Rows rows={preview.rows} />
        <Note value={error} />
        <Button
          label="Confirm import"
          disabled={pending || review.some((r) => !choices[r.reference])}
          action={() =>
            run(async () => {
              const saved = await request<{ added: number; existing: number }>('imports', 'POST', {
                account,
                data: preview.data,
                kind: preview.kind,
                password,
                confirm: true,
                choices,
              })
              done(`${saved.added} added · ${saved.existing} matched`)
            })
          }
        />
        <Link label="Discard preview" action={() => set(undefined)} />
      </>
    )
  }
  return (
    <>
      <Choices
        items={profile.settings.documents ? ['CSV', 'PDF', 'SMS', 'Vision'] : ['CSV', 'PDF', 'SMS']}
        value={kind}
        set={(v) => {
          mode(v)
          setLocked('')
          unlock('')
        }}
      />
      {kind === 'SMS' ? (
        <SmsSync profile={profile} />
      ) : (
        <>
          <T style={[s.sub, { marginBottom: 16 }]}>
            {kind === 'PDF'
              ? 'Choose a bank statement with selectable text. Review the extracted transactions before saving.'
              : kind === 'Vision'
                ? 'Send a redacted PDF to Sarvam Document AI. Review all extracted rows before saving.'
                : 'Oldest first: Date, Description, Reference, Debit, Credit, Balance. Use YYYY-MM-DD.'}
          </T>
          <Field
            label="Last four account digits"
            maxLength={4}
            keyboardType="number-pad"
            value={account}
            onChangeText={change}
          />
          {!!locked && (
            <>
              <Field label="PDF password" secureTextEntry value={password} onChangeText={unlock} />
              <Link
                label="Choose another PDF"
                action={() => {
                  setLocked('')
                  unlock('')
                }}
              />
            </>
          )}
          <Note value={error} />
          <Button
            label={
              pending
                ? 'Reading…'
                : locked
                  ? 'Unlock statement'
                  : kind === 'Vision'
                    ? 'Choose PDF for Sarvam'
                    : `Choose ${kind}`
            }
            disabled={pending || !/^\d{4}$/.test(account)}
            action={() => run(load)}
          />
        </>
      )}
    </>
  )
}
export function Activity({
  data,
  profile,
  ask,
  open,
}: {
  data: Summary
  profile: Profile
  ask: boolean
  open: (r: Entry) => void
}) {
  const { s, colors } = useUI()
  const [query, set] = useState(''),
    [filter, select] = useState('All'),
    [expanded, expand] = useState(false),
    [from, start] = useState(''),
    [until, end] = useState(''),
    [direction, choose] = useState('Both'),
    [account, change] = useState('')
  const [result, answer] = useState<{
    answer: string
    rows: Entry[]
    groups: Record<string, number>
    filters: { from: string; to: string; category?: string; merchant?: string }
  }>()
  const player = useAudioPlayer()
  const { run, pending, error } = useTask()
  const search = (question: string) =>
    run(async () => {
      set(question)
      answer(undefined)
      answer(await request('finance/query', 'POST', { question }))
    })
  const filtered = data.rows.filter(
    (r) =>
      (filter === 'All' || filter === r.source || (filter === 'Verified' && r.verified)) &&
      (!from || r.day >= from) &&
      (!until || r.day <= until) &&
      (!account || r.account === account) &&
      (direction === 'Both' || (direction === 'Debit' ? r.paise < 0 : r.paise > 0)) &&
      [r.merchant, r.category, r.source, r.reference, r.note, r.day]
        .join(' ')
        .toLowerCase()
        .includes(query.toLowerCase().trim()),
  )
  return (
    <>
      <Field
        hideLabel={ask}
        label={ask ? 'Ask about your money' : 'Search transactions'}
        value={query}
        onChangeText={(v) => {
          set(v)
          answer(undefined)
        }}
        placeholder={ask ? 'Food spending this month' : 'Merchant, category or reference'}
        onSubmitEditing={() => ask && search(query)}
      />
      {!ask ? (
        <>
          <Choices items={['All', 'Cash', 'SMS', 'Statement', 'Verified']} value={filter} set={select} />
          <Link
            label={expanded ? 'Hide filters' : 'Date, direction & account'}
            action={() => expand(!expanded)}
          />
          {expanded && (
            <>
              <Choices items={['Both', 'Debit', 'Credit']} value={direction} set={choose} />
              <Field label="From" placeholder="YYYY-MM-DD" value={from} onChangeText={start} />
              <Field label="Through" placeholder="YYYY-MM-DD" value={until} onChangeText={end} />
              <Field
                label="Account suffix"
                keyboardType="number-pad"
                maxLength={4}
                value={account}
                onChangeText={change}
              />
              <Link
                label="Clear filters"
                action={() => {
                  start('')
                  end('')
                  choose('Both')
                  change('')
                  select('All')
                }}
              />
            </>
          )}
          <T style={s.sub}>{filtered.length} records · tap to edit or link</T>
          <Rows rows={filtered} open={open} />
        </>
      ) : (
        <>
          {!result && (
            <View style={{ gap: 8, marginBottom: 28, marginTop: 13 }}>
              {[
                ['Spending this month', 'Food spending last month'],
                ['இந்த மாத செலவு', 'इस महीने का खर्च'],
              ].map((pair) => (
                <View key={pair[0]} style={s.row}>
                  {pair.map((q) => (
                    <Pressable
                      accessibilityRole="button"
                      key={q}
                      onPress={() => search(q)}
                      accessibilityHint={profile.settings.ai ? 'Sarvam search' : 'Local search'}
                      style={{
                        backgroundColor: colors.muted,
                        borderRadius: 12,
                        flex: 1,
                        minHeight: 44,
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: 6,
                      }}
                    >
                      <T style={{ textAlign: 'center', fontSize: 13 }}>{q}</T>
                    </Pressable>
                  ))}
                </View>
              ))}
            </View>
          )}
          <Button
            label={pending ? 'Working…' : 'Search'}
            disabled={pending || !query}
            action={() => search(query)}
          />
          <View style={{ height: 10 }} />
          {profile.settings.voice ? (
            <Voice
              fill={(q) => {
                set(q)
                answer(undefined)
              }}
            />
          ) : (
            <T style={s.sub}>Enable voice in Profile to speak a question.</T>
          )}
          <Note value={error} />
          {result && (
            <>
              <View style={[s.card, { marginVertical: 16 }]}>
                <T style={s.title}>{result.answer}</T>
                <T style={s.sub}>
                  {result.filters.from} – {result.filters.to} · {result.filters.category}{' '}
                  {result.filters.merchant}
                </T>
                {Object.entries(result.groups).map(([k, v]) => (
                  <View style={s.between} key={k}>
                    <T>{k}</T>
                    <T style={s.bold}>{money(v)}</T>
                  </View>
                ))}
                {profile.settings.voice && (
                  <Link
                    label="Read aloud"
                    action={() =>
                      run(async () => {
                        const { audio } = await request<{ audio: string }>('voice/speak', 'POST', {
                          text: result.answer,
                        })
                        player.replace({ uri: 'data:audio/wav;base64,' + audio })
                        player.play()
                      })
                    }
                  />
                )}
              </View>
              <Rows rows={result.rows} open={open} />
            </>
          )}
        </>
      )}
    </>
  )
}
