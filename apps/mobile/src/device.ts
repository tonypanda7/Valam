import * as Secure from 'expo-secure-store'
import * as Notifications from 'expo-notifications'
import { Platform } from 'react-native'
import { File } from 'expo-file-system'
import type { Goal } from './data'
export const readBinary = (uri: string) => new File(uri).base64()
export async function billAlerts(items: Goal[]) {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync()
  for (const a of scheduled)
    if (a.identifier.startsWith('bill:'))
      await Notifications.cancelScheduledNotificationAsync(a.identifier)
  const active = items.filter((i) => i.kind === 'Bill' && !i.completed)
  if (!active.length) return
  if (Platform.OS === 'android')
    await Notifications.setNotificationChannelAsync('bills', {
      name: 'Bills',
      importance: Notifications.AndroidImportance.DEFAULT,
    })
  if (!(await Notifications.requestPermissionsAsync()).granted)
    throw Error('Allow notifications for bill reminders.')
  for (const bill of active) {
    const date = new Date(bill.due + 'T09:00:00')
    date.setDate(date.getDate() - bill.reminder)
    if (+date > Date.now())
      await Notifications.scheduleNotificationAsync({
        identifier: 'bill:' + bill.id,
        content: { title: 'Upcoming bill', body: `${bill.name} · due ${bill.due}` },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date, channelId: 'bills' },
      })
  }
}

const key = 'valam.session'
export const readToken = () => Secure.getItemAsync(key)
export const saveToken = (value: string) =>
  value ? Secure.setItemAsync(key, value) : Secure.deleteItemAsync(key)
export const readCsv = (uri: string) => new File(uri).text()
export async function remind(time: string | null) {
  const identifier = 'daily-ledger'
  await Notifications.cancelScheduledNotificationAsync(identifier)
  if (!time) return
  if (Platform.OS === 'android')
    await Notifications.setNotificationChannelAsync(identifier, {
      name: 'Daily review',
      importance: Notifications.AndroidImportance.DEFAULT,
    })
  const access = await Notifications.requestPermissionsAsync()
  if (!access.granted) throw Error('Enable notifications to receive daily reminders.')
  const [hour, minute] = time.split(':').map(Number)
  await Notifications.scheduleNotificationAsync({
    identifier,
    content: { title: 'Daily review', body: 'Check today’s spending and add any cash payments.' },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour,
      minute,
      channelId: identifier,
    },
  })
}
