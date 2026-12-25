import { useState } from 'react'
import { View, Pressable, Platform, PermissionsAndroid } from 'react-native'
import { requireOptionalNativeModule } from 'expo'
import { randomUUID } from 'expo-crypto'
import { getDocumentAsync } from 'expo-document-picker'
import {
  AudioModule,
  RecordingPresets,
  setAudioModeAsync,
  useAudioPlayer,
  useAudioRecorder,
} from 'expo-audio'
import { Check, Wallet, Landmark, Mic, Search } from 'lucide-react-native'
import { Entry, money, paise, Profile, request, Summary, signed } from './data'
import { readBinary, readCsv } from './device'
import { acceptedLines, inboxLines, payment } from '../../api/src/sms/filter'
import { Button, colors, Field, Item, Link, Note, s, T } from './ui'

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
  return (
    <View style={[s.row, { flexWrap: 'wrap', marginVertical: 12 }]}>
      {items.map((v) => (
        <Pressable
          key={v}
          onPress={() => set(v)}
          style={{
            backgroundColor: v === value ? colors.pine : colors.soft,
            padding: 11,
            borderRadius: 14,
          }}
        >
          <T style={{ color: v === value ? 'white' : colors.ink, fontSize: 14 }}>{v}</T>
        </Pressable>
      ))}
    </View>
  )
}
export function Rows({ rows, open }: { rows: Entry[]; open?: (row: Entry) => void }) {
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
export function Statement({ done, profile }: Done & { profile: Profile }) {
  const [account, change] = useState(''),
    [kind, mode] = useState('CSV'),
    [sms, paste] = useState(''),
    [password, unlock] = useState('')
  const [preview, set] = useState<{ rows: Preview[]; data: string; kind: string; skipped: number }>(),
    [choices, pick] = useState<Record<string, string>>({})
  const { run, pending, error } = useTask()
  async function load() {
    let data = sms,
      format = kind
    if (kind === 'SMS') {
      data = acceptedLines(sms)
        .filter((line) => payment(line, account).length)
        .join('\n')
      if (!data)
        throw Error('No completed bank alerts with matching account, amount, date and reference.')
    } else {
      const result = await getDocumentAsync({
        type: kind === 'CSV' ? ['text/csv', 'text/plain', 'application/vnd.ms-excel'] : 'application/pdf',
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
    })
    pick({})
    set({
      rows,
      data,
      kind: format,
      skipped: kind === 'SMS' ? sms.split(/\n/).filter((line) => line.trim()).length - rows.length : 0,
    })
  }
  if (preview) {
    const matches = preview.rows.filter((r) => r.match).length
    const review = preview.rows.filter((r) => r.candidates.length > 0)
    return (
      <>
        <T style={s.title}>Review {preview.rows.length} entries</T>
        {preview.skipped > 0 && <T style={s.sub}>{preview.skipped} alerts filtered or incomplete</T>}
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
      <T style={s.title}>Bring in records.</T>
      <Choices
        items={profile.settings.documents ? ['CSV', 'PDF', 'SMS', 'Vision'] : ['CSV', 'PDF', 'SMS']}
        value={kind}
        set={mode}
      />
      <T style={[s.sub, { marginBottom: 16 }]}>
        {kind === 'SMS'
          ? 'Check each alert before sending it to your Valam server. Include A/c, amount, date and reference.'
          : kind === 'Vision'
            ? 'Send a redacted PDF to Sarvam Document AI. Review all extracted rows before saving.'
            : 'Oldest first: Date, Description, Reference, Debit, Credit, Balance. Use YYYY-MM-DD. For text PDFs, use - in empty amount columns.'}
      </T>
      <Field
        label="Last four account digits"
        maxLength={4}
        keyboardType="number-pad"
        value={account}
        onChangeText={change}
      />
      {kind === 'PDF' && (
        <Field label="PDF password (optional)" secureTextEntry value={password} onChangeText={unlock} />
      )}
      {kind === 'SMS' && (
        <>
          {Platform.OS === 'android' && (
            <Link
              label="Read recent bank alerts"
              action={() =>
                run(async () => {
                  const native = requireOptionalNativeModule<{
                    read: (suffix: string) => Promise<Parameters<typeof inboxLines>[0]>
                  }>('BankAlerts')
                  if (!native) throw Error('Install the Android development build or paste alerts below.')
                  if (!/^\d{4}$/.test(account)) throw Error('Enter the last four digits.')
                  if (
                    (await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.READ_SMS)) !==
                    'granted'
                  )
                    throw Error('Permission denied. Paste alerts instead.')
                  const alerts = inboxLines(await native.read(account))
                    .filter((line) => payment(line, account).length)
                    .slice(-500)
                  if (!alerts.length) throw Error('No matching alerts in 90 days.')
                  paste(alerts.join('\n'))
                })
              }
            />
          )}
          <Field
            label="Bank alerts · one per line"
            multiline
            style={[s.input, { height: 160 }]}
            value={sms}
            onChangeText={paste}
            placeholder="A/c 4821 debited Rs 2400 to Cafe on 2026-12-22 Ref V001"
          />
        </>
      )}
      <Note value={error} />
      <Button
        label={
          pending
            ? 'Reading…'
            : kind === 'SMS'
              ? 'Preview alerts'
              : kind === 'Vision'
                ? 'Choose PDF for Sarvam'
                : `Choose ${kind}`
        }
        disabled={pending || !/^\d{4}$/.test(account)}
        action={() => run(load)}
      />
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
      <T style={[s.title, { marginBottom: 18 }]}>{ask ? 'Ask Valam' : 'Activity'}</T>
      <Field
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
          {result ? (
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
          ) : (
            ['Spending this month', 'இந்த மாத செலவு', 'इस महीने का खर्च', 'Food spending last month'].map(
              (q) => (
                <Item
                  key={q}
                  icon={Search}
                  title={q}
                  hint={profile.settings.ai ? 'Sarvam search' : 'Local search'}
                  action={() => search(q)}
                />
              ),
            )
          )}
        </>
      )}
    </>
  )
}
