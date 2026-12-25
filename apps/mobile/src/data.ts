import { Platform } from 'react-native'
import { readToken } from './device'

const origin =
  process.env.EXPO_PUBLIC_API_URL ??
  (__DEV__ ? `http://${Platform.OS === 'android' ? '10.0.2.2' : '127.0.0.1'}:3200` : '')
export type Profile = {
  id: string
  settings: { language: string; voice: boolean; ai: boolean; documents: boolean }
  name: string
  email: string
  onboardedAt: string | null
  reviewTime: string | null
  monthlyLimit: number | null
}
export type Entry = {
  narration?: string
  smsType?: string
  classification?: { categorySource: string; needsReview: boolean; reviewReason?: string }
  account?: string
  reference?: string
  note?: string
  day: string
  verified: boolean
  net: number
  income: number
  pairs: { debit: string; credit: string; amount: number; kind: string }[]
  id: string
  merchant: string
  category: string
  source: string
  paise: number
  recordedAt: string
}
export type Goal = {
  createdAt: string
  description?: string
  emoji?: string
  contributions: { id: string; amount: number; createdAt: string; note?: string }[]
  id: string
  name: string
  kind: string
  amount: number
  saved: number
  due: string
  frequency: string
  completed: boolean
  reminder: number
}
export type Summary = {
  spent: number
  received: number
  rows: Entry[]
  gross: number
  plans: Goal[]
  accounts: { name: string; suffix: string; balance: number | null; asOf: string | null }[]
  history: {
    id: string
    kind: string
    account: string
    first: string
    last: string
    checked: boolean
    matched: number
    count: number
    added: number
  }[]
}
export const signed = (n: number) => (n < 0 ? '−' : '') + money(n)
export async function request<T>(path: string, method = 'GET', body?: object): Promise<T> {
  const token = await readToken()
  const response = await fetch(origin + '/' + path, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  const data = await response.json()
  if (!response.ok) throw Error(data.message || 'Try again.')
  return data
}
export function money(n: number) {
  return (
    '₹' +
    (Math.abs(n) / 100).toLocaleString('en-IN', {
      minimumFractionDigits: n % 100 ? 2 : 0,
      maximumFractionDigits: 2,
    })
  )
}
export function paise(s: string) {
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(s) || Number(s) <= 0)
    throw Error('Enter a positive amount with up to two decimals.')
  const [r, p = ''] = s.split('.')
  return Number(r + p.padEnd(2, '0'))
}
export function displayTime(time: string | null) {
  if (!time) return 'Off'
  const [h, m] = time.split(':')
  return `${+h % 12 || 12}:${m} ${+h >= 12 ? 'PM' : 'AM'}`
}
