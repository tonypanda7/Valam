import { useState } from 'react'
import { View } from 'react-native'
import { FileUp, ShieldCheck, Wallet, Clock } from 'lucide-react-native'
import { Brand, Button, Field, Header, Item, Link, Note, T, useUI } from './ui'
import { request } from './data'
import { saveToken } from './device'

export function Welcome({ signedIn }: { signedIn: () => Promise<void> }) {
  const { s, colors } = useUI()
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
            <T style={[s.amount, { lineHeight: 49 }]}>Make money make sense.</T>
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
            <ShieldCheck color={colors.primary} size={68} />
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
      {page !== 'welcome' && (
        <View style={[s.row, { justifyContent: 'center', marginBottom: 22 }]}>
          {['welcome', 'features', 'privacy'].map((p) => (
            <View
              key={p}
              style={{
                height: 7,
                width: 7,
                borderRadius: 4,
                borderWidth: 1,
                borderColor: colors.primary,
                backgroundColor: page === p ? colors.primary : 'transparent',
              }}
            />
          ))}
        </View>
      )}
      <Button
        label={
          page === 'welcome' ? 'Get started' : page === 'features' ? 'Continue' : 'Create an account'
        }
        action={() => show(page === 'welcome' ? 'features' : page === 'features' ? 'privacy' : 'create')}
      />
      <Link label="I already have an account" action={() => show('login')} />
    </>
  )
}
