import { QueryClient } from '@tanstack/react-query'
import { randomUUID } from 'expo-crypto'
import { request, type Entry, type Profile, type Summary } from '../data'
import { billAlerts } from '../device'
import * as stats from './analytics'

export const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
// The dashboard, review queue and charts all use the same member-scoped snapshot.
function snapshot() {
  const profile = client.getQueryData<Profile>(['profile'])
  if (!profile) throw Error('Session expired')
  return client.fetchQuery({
    queryKey: ['ledger', profile.email],
    queryFn: () => request<Summary>('ledger'),
    staleTime: 10000,
  })
}
async function save(path: string, body: object) {
  const profile = client.getQueryData<Profile>(['profile'])
  if (!profile) throw Error('Session expired')
  const result = await request('ledger/' + path, 'POST', body)
  await client.invalidateQueries({ queryKey: ['ledger', profile.email] })
  if (path === 'plan' && client.getQueryData<Profile>(['profile'])?.email === profile.email)
    await billAlerts((await snapshot()).plans).catch(() => {})
  return result
}
export const pending = (r: Entry) =>
  r.classification?.needsReview ??
  (r.source === 'Statement' && ['OTHER', 'INCOME'].includes(r.category.toUpperCase()))
function transaction(row: Entry, data: Summary) {
  const bank = data.accounts.find((a) => a.suffix === row.account)
  return {
    id: row.id,
    description: row.merchant,
    amount: Math.abs(row.paise),
    note: row.note,
    type: row.smsType ?? (row.paise > 0 ? 'INCOME' : 'EXPENSE'),
    category: row.category === 'Bills' ? 'UTILITIES' : row.category.toUpperCase(),
    categorySource:
      row.classification?.categorySource ?? (row.source === 'Statement' ? 'STATEMENT' : 'MANUAL'),
    reviewReason: row.classification?.reviewReason,
    source: row.source,
    dateTime: row.recordedAt,
    hasTime: row.source !== 'Statement',
    bankAccount: { bankName: row.account ? `${bank?.name || 'Bank'} ••${row.account}` : 'Cash' },
  }
}
export const bankAPI = {
  async getAll() {
    const { accounts, rows } = await snapshot()
    const acc = accounts.map((a) => ({
      id: a.suffix,
      bankName: a.name,
      accountType: 'BANK',
      accountNumber: a.suffix,
      balance: a.balance,
    }))
    acc.push({
      id: 'cash',
      accountType: 'CASH',
      bankName: 'Cash',
      accountNumber: '',
      balance: rows.filter((r) => !r.account && r.source === 'Cash').reduce((sum, r) => sum + r.paise, 0),
    })
    return { data: { acc } }
  },
  delete: (suffix: string) => save('remove-bank', { suffix }),
}
export const transactionAPI = {
  async getAll(page = 1, days?: number) {
    const data = await snapshot()
    const rows = data.rows.filter(
      (r) => !days || Date.parse(r.recordedAt) >= Date.now() - days * 86400000,
    )
    return {
      data: { Transaction: rows.slice((page - 1) * 20, page * 20).map((r) => transaction(r, data)) },
    }
  },
  add: (d: {
    bankAccountId: string
    type: string
    amount: number
    description: string
    category: string
    note: string
  }) =>
    save('cash', {
      account: d.bankAccountId === 'cash' ? undefined : d.bankAccountId,
      transfer: d.type === 'TRANSFER',
      merchant: d.description,
      paise: d.type === 'INCOME' ? d.amount : -d.amount,
      category: d.category,
      note: d.note,
      sourceKey: randomUUID(),
    }),
  edit: (id: string, { category }: { category: string }) =>
    save('correct', { id, category, apply: false }),
  async delete(id: string) {
    const row = (await snapshot()).rows.find((r) => r.id === id)
    if (!row) throw Error('Transaction unavailable.')
    return save('edit', { ...row, note: row.note ?? '', remove: true })
  },
}
export const reviewAPI = {
  async getQueue() {
    const data = await snapshot()
    return { data: { transactions: data.rows.filter(pending).map((r) => transaction(r, data)) } }
  },
  async getCount() {
    return { data: { transactionsCount: (await snapshot()).rows.filter(pending).length } }
  },
  correct: (id: string, category: string, apply: boolean) => save('correct', { id, category, apply }),
}
async function totals() {
  return (await snapshot()).rows
    .filter((r) => r.net || r.income)
    .map((r) => ({
      amount: r.net || r.income,
      category: r.category.toUpperCase(),
      type: r.net ? 'EXPENSE' : 'INCOME',
      dateTime: new Date(r.day + 'T12:00:00'),
    }))
}
const report = <T>(data: T) => ({ data: { data } })
export const analyticsAPI = {
  summary: async () => report(await stats.getMonthlySummary(await totals())),
  daily: async (_y: number, _m: number, date: string) =>
    report(await stats.getWeeklyDailyAnalytics(await totals(), date)),
  weekly: async (y: number, m: number) =>
    report(await stats.getMonthlyWeeklyAnalytics(await totals(), y, m)),
  monthly: async () => report(await stats.getMonthlyAnalytics(await totals())),
  categories: async (_month: undefined, period: 'daily' | 'weekly' | 'monthly', date: string) =>
    report(await stats.getCategoryAnalytics(await totals(), period, date)),
}
async function goals() {
  return (await snapshot()).plans
    .filter((p) => p.kind === 'Goal')
    .map((p) => {
      const goal = {
        ...p,
        targetAmount: p.amount,
        savedAmount: p.saved,
        isCompleted: p.saved >= p.amount,
        deadline: p.due ? new Date(p.due + 'T23:59:59') : null,
        createdAt: new Date(p.createdAt),
      }
      const insights = stats.getGoalAnalytics(goal)
      return { ...goal, insights: { ...insights, progressPct: insights.progress } }
    })
}
const remove = (id: string) => save('plan', { action: 'remove', id })
export const goalAPI = {
  getAll: async () => ({ data: { goals: await goals() } }),
  getOne: async (id: string) => ({ data: { goal: (await goals()).find((g) => g.id === id) } }),
  create: (g: {
    name: string
    targetAmount: number
    emoji: string
    description?: string
    deadline?: string
  }) => save('plan', { ...g, action: 'create', kind: 'Goal', amount: g.targetAmount, due: g.deadline }),
  async contribute(id: string, amount: number, note?: string) {
    await save('plan', { action: 'complete', id, amount, note })
    return { data: { message: 'Contribution added!' } }
  },
  delete: remove,
}
async function bills() {
  return (await snapshot()).plans
    .filter((p) => p.kind === 'Bill' && !p.completed)
    .map((p) => {
      const dueDate = new Date(p.due + 'T00:00:00')
      const days = Math.ceil((+dueDate - Date.now()) / 86400000)
      return {
        ...p,
        dueDate,
        frequency: (p.frequency || 'Once').toUpperCase(),
        isPaid: false,
        status: days < 0 ? 'OVERDUE' : days <= p.reminder ? 'DUE_SOON' : 'UPCOMING',
      }
    })
}
export const billAPI = {
  getAll: async () => ({ data: { bills: await bills() } }),
  calendar: async (y: number, m: number) => report(stats.calendar(await bills(), y, m)),
  create: (b: {
    name: string
    amount: number
    dueDate: string
    frequency: string
    description?: string
    reminderDays: number
  }) =>
    save('plan', {
      ...b,
      action: 'create',
      kind: 'Bill',
      due: b.dueDate,
      frequency: b.frequency[0] + b.frequency.slice(1).toLowerCase(),
      reminder: b.reminderDays,
    }),
  pay: (id: string) => save('plan', { action: 'complete', id }),
  delete: remove,
}
