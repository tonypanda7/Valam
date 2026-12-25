import { useState } from 'react'
import { View } from 'react-native'
import Svg, { Path, Circle } from 'react-native-svg'
import { FileUp, ShieldCheck, Wallet, Clock, ArrowRight } from 'lucide-react-native'
import { Brand, Button, colors, Field, Header, Item, Link, Note, s, T } from './ui'
import { request } from './data'
import { saveToken } from './device'

function Landscape() {
  return (
    <Svg width="100%" height={275} viewBox="0 0 330 290">
      <Circle cx={226} cy={87} r={45} fill="#f7bc78" />
      <Path fill="#e2ebdc" d="M0 270V180Q55 125 150 200T330 124V270Z" />
      <Path fill="#94b8a1" d="M0 201Q83 266 186 191T330 180V270H0Z" />
      <Path fill="#185740" d="M0 270V230Q70 160 229 230L330 260V270Z" />
      <Path d="M151 224Q123 144 165 60" stroke={colors.ink} strokeWidth={4} fill="none" />
      <Path
        fill="#1c664a"
        d="M145 163Q73 165 52 89Q140 90 145 163M146 125Q162 46 238 47Q224 128 146 125M157 82Q102 64 125 9Q167 28 157 82"
      />
      <Path d="M78 111L145 163M208 70L146 125" stroke={colors.paper} fill="none" />
    </Svg>
  )
}
export function Welcome({ signedIn }: { signedIn: () => Promise<void> }) {
  const [page, show] = useState<'welcome' | 'features' | 'privacy' | 'create' | 'login'>('welcome')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [again, confirm] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [reset, recover] = useState(false),
    [code, setCode] = useState('')
  const creating = page === 'create'
  async function submit() {
    if (creating && password !== again) return setError('Passwords must match.')
    setBusy(true)
    try {
      const { token } = await request<{ token: string }>(`account/${page}`, 'POST', {
        name,
        email: email.trim(),
        password,
      })
      await saveToken(token)
      await signedIn()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  if (reset)
    return (
      <>
        <Header name="Reset password" back={() => recover(false)} />
        <T style={s.sub}>If registered, your email will receive a code valid for 15 minutes.</T>
        <Field label="Reset code" value={code} onChangeText={setCode} />
        <Field label="New password" value={password} onChangeText={setPassword} secureTextEntry />
        <Note value={error} />
        <Button
          label="Change password"
          disabled={busy}
          action={async () => {
            setBusy(true)
            try {
              await request('account/reset', 'POST', { email: email.trim(), password, code })
              recover(false)
              setCode('')
              setPassword('')
              setError('')
            } catch (e) {
              setError((e as Error).message)
            } finally {
              setBusy(false)
            }
          }}
        />
      </>
    )
  if (page === 'login' || creating)
    return (
      <>
        <Header
          name={creating ? 'Register' : 'Sign in'}
          back={() => {
            show('welcome')
            setError('')
          }}
        />
        <T style={s.title}>{creating ? 'Start your ledger.' : 'Welcome back.'}</T>
        <T style={[s.sub, { marginVertical: 15 }]}>
          {creating ? 'Let’s set up your Valam account.' : 'Sign in to your personal ledger.'}
        </T>
        {creating && <Field label="Name" value={name} onChangeText={setName} autoComplete="name" />}
        <Field
          label="Email"
          autoCapitalize="none"
          keyboardType="email-address"
          value={email}
          onChangeText={setEmail}
        />
        <Field
          label="Password"
          placeholder="At least 8 characters"
          secureTextEntry
          value={password}
          onChangeText={setPassword}
        />
        {creating && (
          <Field label="Confirm password" secureTextEntry value={again} onChangeText={confirm} />
        )}
        <Note value={error} />
        <Button disabled={busy} label={creating ? 'Create account' : 'Sign in'} action={submit} />
        {!creating && (
          <Link
            label="Email a password reset code"
            action={async () => {
              if (busy) return
              setBusy(true)
              try {
                await request('account/forgot', 'POST', { email: email.trim() })
                setPassword('')
                setError('')
                recover(true)
              } catch (e) {
                setError((e as Error).message)
              } finally {
                setBusy(false)
              }
            }}
          />
        )}
        <Link
          label={creating ? 'Already registered? Sign in' : 'New to Valam? Create account'}
          action={() => {
            show(creating ? 'login' : 'create')
            setError('')
          }}
        />
      </>
    )
  return (
    <>
      <View style={s.between}>
        <Brand />
        <Link label="Skip →" action={() => show('create')} />
      </View>
      <View style={{ flex: 1, justifyContent: 'center', paddingVertical: 22, gap: 14 }}>
        {page === 'welcome' ? (
          <>
            <Landscape />
            <T style={[s.title, { fontSize: 38, lineHeight: 43 }]}>Make money{'\n'}make sense.</T>
            <T style={[s.sub, { fontSize: 16, lineHeight: 24 }]}>
              See what you spend, from bank statements to the cash in your pocket.
            </T>
          </>
        ) : page === 'features' ? (
          <>
            <T style={s.title}>One daily habit.</T>
            <Item
              icon={FileUp}
              title="Import a statement"
              hint="Review PDF, CSV or bank alerts before saving."
              value="01"
            />
            <Item
              icon={Wallet}
              title="Add cash payments"
              hint="Keep small purchases in view."
              value="02"
            />
            <Item
              icon={Clock}
              title="Review at your own pace"
              hint="Choose any hour and minute."
              value="03"
            />
          </>
        ) : (
          <>
            <ShieldCheck color={colors.pine} size={68} />
            <T style={s.title}>You’re in control.</T>
            <T style={s.sub}>
              Only records you choose to add are saved to your account. You don’t need to share your bank
              login.
            </T>
            <View style={s.card}>
              <T>Daily reminders are optional. Change the time or turn them off from your profile.</T>
            </View>
          </>
        )}
      </View>
      <View style={[s.row, { justifyContent: 'center', marginBottom: 22 }]}>
        {['welcome', 'features', 'privacy'].map((p) => (
          <View
            key={p}
            style={{
              height: 7,
              width: 7,
              borderRadius: 4,
              borderWidth: 1,
              borderColor: colors.green,
              backgroundColor: page === p ? colors.green : 'transparent',
            }}
          />
        ))}
      </View>
      <Button
        label={
          page === 'welcome' ? 'Get started' : page === 'features' ? 'Continue' : 'Create an account'
        }
        icon={ArrowRight}
        action={() => show(page === 'welcome' ? 'features' : page === 'features' ? 'privacy' : 'create')}
      />
      <Link label="I already have an account" action={() => show('login')} />
    </>
  )
}
