import { useState } from 'react'
import { View, Pressable } from 'react-native'
import { randomUUID } from 'expo-crypto'
import { getDocumentAsync } from 'expo-document-picker'
import { Check, FileUp, Wallet, Landmark, Search } from 'lucide-react-native'
import { Entry, money, paise, Profile, request, Summary } from './data'
import { readCsv } from './device'
import { Button, colors, Field, Item, Link, Note, s, T, type } from './ui'

export function Rows({ rows }: { rows: Entry[] }) {
  return rows.length ? (
    <>
      {rows.map((r) => (
        <Item
          key={r.id || r.recordedAt + r.merchant}
          icon={r.source === 'Cash' ? Wallet : Landmark}
          title={r.merchant}
          hint={`${new Date(r.recordedAt).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' })} · ${r.source} · ${r.category}`}
          value={(r.paise > 0 ? '+' : '−') + money(r.paise)}
        />
      ))}
    </>
  ) : (
    <T style={[s.sub, { marginVertical: 20 }]}>No payments to show yet.</T>
  )
}
function useTask() {
  const [error, report] = useState('')
  const [pending, setPending] = useState(false)
  async function run(fn: () => Promise<void>) {
    report('')
    setPending(true)
    try {
      await fn()
    } catch (e) {
      report((e as Error).message)
    } finally {
      setPending(false)
    }
  }
  return { run, pending, error }
}
export function Cash({ done }: { done: (message: string) => void }) {
  const [value, amount] = useState(''),
    [merchant, describe] = useState(''),
    [income, setIncome] = useState(false)
  const [category, select] = useState('Food')
  const [sourceKey] = useState(() => randomUUID())
  const { run, pending, error } = useTask()
  return (
    <>
      <View style={[s.row, { marginBottom: 24 }]}>
        {['Expense', 'Income'].map((v, i) => (
          <Pressable
            key={v}
            onPress={() => setIncome(!!i)}
            style={[
              s.button,
              { flex: 1, minHeight: 42, backgroundColor: income === !!i ? colors.pine : colors.soft },
            ]}
          >
            <T style={{ color: income === !!i ? 'white' : colors.ink }}>{v}</T>
          </Pressable>
        ))}
      </View>
      <Field
        label="Amount in rupees"
        keyboardType="decimal-pad"
        placeholder="0.00"
        value={value}
        onChangeText={amount}
      />
      <Field label="Description" value={merchant} placeholder="Campus café" onChangeText={describe} />
      {!income && (
        <View style={[s.row, { flexWrap: 'wrap', marginBottom: 24 }]}>
          {['Food', 'Transport', 'Shopping', 'Health', 'Bills', 'Other'].map((c) => (
            <Pressable
              key={c}
              onPress={() => select(c)}
              style={{
                padding: 12,
                borderRadius: 14,
                backgroundColor: category === c ? colors.pine : colors.soft,
              }}
            >
              <T style={{ color: category === c ? 'white' : colors.ink }}>{c}</T>
            </Pressable>
          ))}
        </View>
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
export function Statement({ done }: { done: (message: string) => void }) {
  const [account, setAccount] = useState('')
  const [preview, setPreview] = useState<{ csv: string; rows: Entry[] }>()
  const { run, error, pending } = useTask()
  return preview ? (
    <>
      <T style={s.title}>{preview.rows.length} statement entries</T>
      <T style={[s.sub, { marginVertical: 14 }]}>
        Account •• {account} · Existing references will be skipped.
      </T>
      <Rows rows={preview.rows} />
      <Note value={error} />
      <Button
        label="Confirm import"
        disabled={pending}
        action={() =>
          run(async () => {
            const saved = await request<{ added: number; existing: number }>('ledger/statement', 'POST', {
              account,
              csv: preview.csv,
              confirm: true,
            })
            done(`${saved.added} added · ${saved.existing} already saved`)
          })
        }
      />
      <Link label="Discard preview" action={() => setPreview(undefined)} />
    </>
  ) : (
    <>
      <T style={s.title}>Add a statement.</T>
      <T style={[s.sub, { marginVertical: 16 }]}>
        Choose a CSV with Date, Description, Reference, Debit, Credit and optional Balance. Use YYYY-MM-DD
        dates.
      </T>
      <Field
        label="Last four account digits"
        maxLength={4}
        keyboardType="number-pad"
        value={account}
        onChangeText={setAccount}
      />
      <Note value={error} />
      <Button
        label="Choose CSV"
        icon={FileUp}
        disabled={pending || !/^\d{4}$/.test(account)}
        action={() =>
          run(async () => {
            const pick = await getDocumentAsync({
              type: ['text/csv', 'text/plain', 'application/vnd.ms-excel'],
              copyToCacheDirectory: true,
            })
            if (pick.canceled) return
            const file = pick.assets[0]
            if ((file.size || 0) > 500000) throw Error('Choose a CSV under 500 KB.')
            const csv = await readCsv(file.uri)
            const { rows } = await request<{ rows: Entry[] }>('ledger/statement', 'POST', {
              account,
              csv,
              confirm: false,
            })
            setPreview({ rows, csv })
          })
        }
      />
    </>
  )
}
export function Plan({
  profile,
  spent,
  saved,
}: {
  profile: Profile
  spent: number
  saved: (p: Profile) => void
}) {
  const [value, change] = useState(profile.monthlyLimit ? String(profile.monthlyLimit / 100) : '')
  const { run, error, pending } = useTask()
  const left = (profile.monthlyLimit || 0) - spent
  return (
    <>
      <T style={s.title}>Plan</T>
      <View style={[s.card, { marginVertical: 24 }]}>
        <T style={s.sub}>
          {profile.monthlyLimit ? (left < 0 ? 'Over budget' : 'Left this month') : 'Spent this month'}
        </T>
        <T style={s.amount}>{money(profile.monthlyLimit ? left : spent)}</T>
        {!!profile.monthlyLimit && (
          <>
            <View style={{ height: 8, borderRadius: 4, backgroundColor: '#cdddcf' }}>
              <View
                style={{
                  height: 8,
                  borderRadius: 4,
                  backgroundColor: colors.pine,
                  width: `${Math.min(100, (spent / profile.monthlyLimit) * 100)}%`,
                }}
              />
            </View>
            <T>
              {money(spent)} of {money(profile.monthlyLimit)}
            </T>
          </>
        )}
      </View>
      <Field
        label="Monthly budget in rupees"
        value={value}
        onChangeText={change}
        keyboardType="decimal-pad"
      />
      <Note value={error} />
      <Button
        label="Save budget"
        disabled={pending}
        action={() =>
          run(async () =>
            saved(await request<Profile>('account', 'PATCH', { monthlyLimit: paise(value) })),
          )
        }
      />
    </>
  )
}
export function Activity({ data, ask = false }: { data: Summary; ask?: boolean }) {
  const [query, set] = useState('')
  const phrase = query.trim().toLowerCase()
  const spending = ['spending this month', 'இந்த மாத செலவு', 'इस महीने का खर्च']
  const monthly = spending.includes(phrase)
  const month = (d: Date) =>
    d.toLocaleDateString('en-IN', { month: 'numeric', year: 'numeric', timeZone: 'Asia/Kolkata' })
  const filtered = data.rows.filter((row) =>
    monthly
      ? row.paise < 0 && month(new Date(row.recordedAt)) === month(new Date())
      : `${row.merchant} ${row.category} ${row.source}`.toLowerCase().includes(phrase),
  )
  return (
    <>
      <T style={[s.title, { marginBottom: 22 }]}>{ask ? 'Ask Valam' : 'Activity'}</T>
      <Field
        label={ask ? 'Search your ledger' : 'Search recent transactions'}
        value={query}
        onChangeText={set}
        placeholder="Merchant or category"
      />
      {ask &&
        !phrase &&
        spending.map((q) => (
          <Item key={q} icon={Search} title={q} hint="Monthly spending" action={() => set(q)} />
        ))}
      {ask && phrase && (
        <View style={s.card}>
          <T style={s.sub}>{monthly ? 'Spent this month' : 'Spent in matching entries'}</T>
          <T style={{ fontFamily: type.serif, fontSize: 38 }}>
            {money(monthly ? data.spent : filtered.reduce((n, e) => n - Math.min(e.paise, 0), 0))}
          </T>
        </View>
      )}
      {(!ask || !!phrase) && (
        <>
          <T style={[s.sub, { marginTop: 15 }]}>Recent records · up to 500 entries</T>
          <Rows rows={filtered} />
        </>
      )}
    </>
  )
}
