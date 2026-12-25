import * as Secure from 'expo-secure-store'
import * as Notifications from 'expo-notifications'
import { Platform } from 'react-native'
import { File } from 'expo-file-system'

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
