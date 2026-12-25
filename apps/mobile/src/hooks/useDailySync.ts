import { useEffect } from 'react'
import { AppState, PermissionsAndroid, Platform } from 'react-native'
import { useQueryClient } from '@tanstack/react-query'
import { requireOptionalNativeModule } from 'expo'
import * as SecureStore from 'expo-secure-store'
import { isBankAlert } from '../../../api/src/sms/filter'
import { request, type Profile } from '../data'

export type RawSms = { smsId: string; smsBody: string; sender: string; timeStamp: number }
export const syncPreference = (id: string) => `dailySync.${id}`
export function useDailySync(profile?: Profile | null) {
  const client = useQueryClient()
  useEffect(() => {
    if (Platform.OS !== 'android' || !profile?.reviewTime || !profile.id) return
    const { id, email, reviewTime } = profile
    const [hour, minute] = reviewTime.split(':').map(Number)
    let stopped = false,
      busy = false
    async function check() {
      const now = new Date()
      if (busy || stopped || now.getHours() * 60 + now.getMinutes() < hour * 60 + minute) return
      busy = true
      try {
        const day = now.toDateString(),
          key = syncPreference(id)
        if (
          (await SecureStore.getItemAsync(key)) !== '1' ||
          (await SecureStore.getItemAsync(key + '.last')) === day
        )
          return
        if (!(await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.READ_SMS))) return
        const reader = requireOptionalNativeModule<{ inbox: () => Promise<RawSms[]> }>('BankAlerts')
        if (!reader?.inbox) return
        const messages = (await reader.inbox())
          .slice(0, 500)
          .filter((m) => m.timeStamp >= +now - 7 * 86400000 && isBankAlert(m.sender, m.smsBody))
        if (stopped || client.getQueryData<Profile>(['profile'])?.id !== id) return
        if (messages.length) {
          const status = await request('sms/sync', 'POST', { messages })
          if (stopped) return
          client.setQueryData(['sms-status', email], status)
        }
        await SecureStore.setItemAsync(key + '.last', day)
      } catch {
        console.warn('Daily sync unavailable; retry on resume.')
      } finally {
        busy = false
      }
    }
    void check()
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') void check()
    })
    return () => {
      stopped = true
      subscription.remove()
    }
  }, [client, profile?.id, profile?.email, profile?.reviewTime])
}
