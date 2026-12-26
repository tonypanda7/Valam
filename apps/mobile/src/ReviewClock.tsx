import { useState } from 'react'
import { TextInput, View, Pressable, Platform } from 'react-native'
import { Bell, Check, ChevronDown, ChevronUp } from 'lucide-react-native'
import { Button, Header, Link, Note, T, useUI } from './ui'
import { displayTime, Profile, request } from './data'
import { remind } from './device'

const pad = (n: number) => `${n}`.padStart(2, '0')
function Unit({
  name,
  value,
  set,
  max,
  min,
}: {
  name: string
  value: string
  set: (s: string) => void
  max: number
  min: number
}) {
  const { s, colors } = useUI()
  const move = (delta: number) => {
    const n = Number(value) + delta
    set(pad(n > max ? min : n < min ? max : n))
  }
  return (
    <View style={{ alignItems: 'center', flex: 1 }}>
      <Pressable accessibilityLabel={`Increase ${name}`} onPress={() => move(1)} style={{ padding: 11 }}>
        <ChevronUp color={colors.primary} />
      </Pressable>
      <TextInput
        accessibilityLabel={name}
        keyboardType="number-pad"
        selectTextOnFocus
        maxLength={2}
        value={value}
        onChangeText={(text) => set(text.replace(/\D/g, ''))}
        onBlur={() => {
          if (value) set(pad(+value))
        }}
        style={{
          width: '100%',
          height: 94,
          padding: 0,
          textAlign: 'center',
          fontWeight: '600',
          fontVariant: ['tabular-nums'],
          fontSize: 47,
          color: colors.foreground,
          backgroundColor: colors.muted,
          borderRadius: 20,
        }}
      />
      <Pressable
        accessibilityLabel={`Decrease ${name}`}
        onPress={() => move(-1)}
        style={{ padding: 11 }}
      >
        <ChevronDown color={colors.primary} />
      </Pressable>
      <T style={[s.sub, { fontSize: 11, letterSpacing: 1.5 }]}>{name.toUpperCase()}</T>
    </View>
  )
}

export function ReviewClock({
  profile,
  done,
  back,
}: {
  profile: Profile
  done: (profile: Profile, notice: string) => void
  back: () => void
}) {
  const { s, colors } = useUI()
  const [hh, mm] = (profile.reviewTime || '20:00').split(':').map(Number)
  const [hour, setHour] = useState(pad(hh % 12 || 12))
  const [minute, setMinute] = useState(pad(mm))
  const [period, setPeriod] = useState(hh >= 12 ? 'PM' : 'AM')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const valid = +hour >= 1 && +hour <= 12 && minute !== '' && +minute < 60
  const time = pad((+hour % 12) + (period === 'PM' ? 12 : 0)) + ':' + pad(+minute)
  const editing = !!profile.onboardedAt
  async function save(reviewTime: string | null) {
    if (saving) return
    setSaving(true)
    try {
      const updated = await request<Profile>('account', 'PATCH', { reviewTime })
      let notice = ''
      try {
        await remind(reviewTime)
      } catch {
        notice = 'Time saved. Enable notifications in device settings to receive reminders.'
      }
      done(updated, notice)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setSaving(false)
    }
  }
  return (
    <>
      <Header name="Daily review" back={back} />
      <T style={s.title}>When should we{'\n'}check in?</T>
      <T style={[s.sub, { marginTop: 12 }]}>
        Set a daily time to review your spending and add missing cash payments.
      </T>
      <View style={[s.row, { marginVertical: 29 }]}>
        <Unit name="Hours" min={1} max={12} value={hour} set={setHour} />
        <T style={[s.bold, { fontSize: 36, marginBottom: 28 }]}>:</T>
        <Unit name="Minutes" min={0} max={59} value={minute} set={setMinute} />
        <View style={{ gap: 6, marginBottom: 21, marginLeft: 4 }}>
          {['AM', 'PM'].map((p) => (
            <Pressable
              key={p}
              accessibilityRole="button"
              accessibilityState={{ selected: p === period }}
              onPress={() => setPeriod(p)}
              style={{
                backgroundColor: p === period ? '#ffff99' : colors.muted,
                width: 57,
                borderRadius: 13,
                height: 44,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <T style={[s.bold, { color: p === period ? '#0f52ba' : colors.foreground }]}>{p}</T>
            </Pressable>
          ))}
        </View>
      </View>
      <View style={[s.card, s.row]}>
        <Bell color={colors.primary} size={20} />
        <View style={{ flex: 1 }}>
          <T style={s.bold}>
            {valid ? `Every day at ${displayTime(time)}` : 'Use 01–12 hours and 00–59 minutes'}
          </T>
          <T style={[s.sub, { fontSize: 12 }]}>
            {Platform.OS === 'web'
              ? 'Preview only · notifications on mobile'
              : 'Your device’s local time'}
          </T>
        </View>
      </View>
      <Note value={error} />
      <View style={{ flex: 1, minHeight: 26 }} />
      <Button
        label={editing ? 'Save changes' : 'Save & continue'}
        disabled={!valid || saving}
        icon={Check}
        action={() => save(time)}
      />
      <Link label={editing ? 'Turn off reminders' : 'Skip for now'} action={() => save(null)} />
    </>
  )
}
