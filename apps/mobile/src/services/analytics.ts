type Row = { dateTime: Date; category: string; amount: number; type: string }
const range = (rows: Row[], start: Date, end?: Date) =>
  rows.filter((t) => t.dateTime >= start && (!end || t.dateTime <= end))
export const getWeeklyDailyAnalytics = async (rows: Row[], localDateStr?: string) => {
  let today
  if (localDateStr) {
    const parts = localDateStr.split('-')
    if (parts.length === 3) {
      today = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10))
    } else {
      today = new Date()
    }
  } else {
    today = new Date()
  }
  today.setHours(0, 0, 0, 0)

  const sevenDaysAgo = new Date(today)
  sevenDaysAgo.setDate(today.getDate() - 6)

  const transactions = range(rows, sevenDaysAgo)

  const daysList = []
  const daysMap: Record<
    string,
    { day: number; label: string; income: number; expense: number; date: string }
  > = {}
  for (let i = 0; i < 7; i++) {
    const newDate = new Date(sevenDaysAgo)
    newDate.setDate(sevenDaysAgo.getDate() + i)
    const dateStr = `${newDate.getFullYear()}-${String(newDate.getMonth() + 1).padStart(2, '0')}-${String(newDate.getDate()).padStart(2, '0')}`
    const dayObj = {
      day: newDate.getDate(),
      label: `${newDate.getDate()}`,
      expense: 0,
      income: 0,
      date: dateStr,
    }
    daysList.push(dayObj)
    daysMap[dateStr] = dayObj
  }

  transactions.forEach((tx) => {
    const txDate = new Date(tx.dateTime)
    const dateStr = `${txDate.getFullYear()}-${String(txDate.getMonth() + 1).padStart(2, '0')}-${String(txDate.getDate()).padStart(2, '0')}`
    if (daysMap[dateStr]) {
      if (tx.type === 'EXPENSE') {
        daysMap[dateStr].expense += tx.amount
      }
      if (tx.type === 'INCOME') {
        daysMap[dateStr].income += tx.amount
      }
    }
  })

  return daysList
}

export const getMonthlyWeeklyAnalytics = async (rows: Row[], year: number, month: number) => {
  const startMonth = new Date(year, month - 1, 1)
  const endMonth = new Date(year, month, 0, 23, 59, 59)

  const transactions = range(rows, startMonth, endMonth)

  // Build Sun–Sat week boundaries covering this month
  const weeks: {
    label: string
    start: Date
    end: Date
    income: number
    expense: number
  }[] = []

  const cursor = new Date(startMonth)
  cursor.setDate(cursor.getDate() - cursor.getDay())
  cursor.setHours(0, 0, 0, 0)

  let weekNum = 1
  while (cursor <= endMonth) {
    const weekStart = new Date(cursor)
    const weekEnd = new Date(cursor)
    weekEnd.setDate(weekEnd.getDate() + 6)
    weekEnd.setHours(23, 59, 59, 999)
    if (weekEnd >= startMonth) {
      const displayStart = weekStart < startMonth ? startMonth : weekStart
      const displayEnd = weekEnd < endMonth ? weekEnd : endMonth

      const fmt = (d: Date) => `${d.getDate()} ${d.toLocaleString('en-IN', { month: 'short' })}`

      weeks.push({
        label: `Wk ${weekNum} (${fmt(displayStart)}–${fmt(displayEnd)})`,
        start: weekStart,
        end: weekEnd,
        income: 0,
        expense: 0,
      })
      weekNum++
    }
    cursor.setDate(cursor.getDate() + 7)
  }

  transactions.forEach((tx) => {
    const txTime = new Date(tx.dateTime).getTime()
    const week = weeks.find((w) => txTime >= w.start.getTime() && txTime <= w.end.getTime())
    if (!week) return
    if (tx.type === 'EXPENSE') week.expense += tx.amount
    if (tx.type === 'INCOME') week.income += tx.amount
  })

  return weeks.map((w) => ({ label: w.label, expense: w.expense, income: w.income }))
}

export const getMonthlyAnalytics = async (rows: Row[]) => {
  const fiveMonthsAgo = new Date()
  fiveMonthsAgo.setDate(1)
  fiveMonthsAgo.setMonth(fiveMonthsAgo.getMonth() - 4)

  fiveMonthsAgo.setHours(0, 0, 0, 0)

  const transactions = range(rows, fiveMonthsAgo)

  const months: Record<
    string,
    { income: number; expense: number; net: number; label: string; month: string }
  > = {}

  const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

  for (let i = 0; i < 5; i++) {
    const date = new Date()
    date.setDate(1)
    date.setMonth(date.getMonth() - i)
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
    months[key] = { income: 0, expense: 0, net: 0, label: MONTH_SHORT[date.getMonth()], month: key }
  }

  transactions.forEach((tx) => {
    const txTime = new Date(tx.dateTime)
    const key = `${txTime.getFullYear()}-${String(txTime.getMonth() + 1).padStart(2, '0')}`
    if (!months[key]) return
    if (tx.type === 'EXPENSE') months[key].expense += tx.amount
    if (tx.type === 'INCOME') months[key].income += tx.amount
  })

  Object.values(months).forEach((m) => {
    m.net = m.income - m.expense
  })

  return Object.values(months).sort((a, b) => a.month.localeCompare(b.month))
}

export const getCategoryAnalytics = async (
  rows: Row[],
  period: 'daily' | 'weekly' | 'monthly' = 'monthly',
  dateStr?: string,
) => {
  const targetDate = dateStr ? new Date(dateStr) : new Date()
  let start: Date
  let end: Date

  if (period === 'daily') {
    start = new Date(targetDate)
    start.setHours(0, 0, 0, 0)
    end = new Date(targetDate)
    end.setHours(23, 59, 59, 999)
  } else if (period === 'weekly') {
    const day = targetDate.getDay()
    const diff = targetDate.getDate() - day + (day === 0 ? -6 : 1)
    start = new Date(targetDate)
    start.setDate(diff)
    start.setHours(0, 0, 0, 0)

    end = new Date(start)
    end.setDate(start.getDate() + 6)
    end.setHours(23, 59, 59, 999)
  } else {
    start = new Date(targetDate.getFullYear(), targetDate.getMonth(), 1)
    end = new Date(targetDate.getFullYear(), targetDate.getMonth() + 1, 0, 23, 59, 59, 999)
  }

  const transactions = range(rows, start, end).filter((t) => t.type === 'EXPENSE')

  const categoryAnalytics: Record<string, number> = {}
  let grandTotal = 0

  transactions.forEach((tx) => {
    categoryAnalytics[tx.category] = (categoryAnalytics[tx.category] || 0) + tx.amount
    grandTotal += tx.amount
  })

  return Object.entries(categoryAnalytics)
    .map(([category, amount]) => ({
      category,
      amount,
      percentage: amount > 0 ? Math.round((amount / grandTotal) * 100) : 0,
    }))
    .sort((a, b) => b.amount - a.amount)
}

export const getMonthlySummary = async (rows: Row[]) => {
  const now = new Date()

  const thisMonthStart = new Date(now.getFullYear(), now.getMonth(), 1)
  const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1)
  const lastMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59)

  const thismonthTx = range(rows, thisMonthStart),
    lastMonthTx = range(rows, lastMonthStart, lastMonthEnd),
    totalCount = range(rows, lastMonthStart).length
  const aggreagator = (txt: { amount: number; type: string }[]) => {
    const income = txt.filter((t) => t.type === 'INCOME').reduce((s, t) => s + t.amount, 0)
    const expense = txt.filter((t) => t.type === 'EXPENSE').reduce((s, t) => s + t.amount, 0)
    let net = income - expense
    return { income, expense, net }
  }

  const thisMonth = aggreagator(thismonthTx)
  const lastMonth = aggreagator(lastMonthTx)

  const expenseChange =
    lastMonth.expense > 0
      ? Math.round(((thisMonth.expense - lastMonth.expense) / lastMonth.expense) * 100)
      : 0
  const daysElapsed = new Date().getDate()

  const avgDailySpend = daysElapsed > 0 ? Math.round(thisMonth.expense / daysElapsed) : 0

  return {
    thisMonth,
    lastMonth,
    expenseChange,
    avgDailySpend,
    totalTransactions: totalCount,
  }
}

export const getGoalAnalytics = (goal: {
  targetAmount: number
  savedAmount: number
  deadline: Date | null
  createdAt: Date
}) => {
  const remaining = goal.targetAmount - goal.savedAmount
  const progress = Math.min(Math.round((goal.savedAmount / goal.targetAmount) * 100), 100)

  if (!goal.deadline || remaining <= 0) {
    return {
      progress,
      remaining,
      daysLeft: null,
      weeksRequirement: null,
      monthsRequirement: null,
      isOnTrack: remaining <= 0,
      isOverdue: false,
      status: remaining <= 0 ? 'COMPLETED' : 'NO_DEADLINE',
    }
  }

  const now = new Date()
  const msLeft = goal.deadline.getTime() - now.getTime()
  const daysLeft = Math.max(0, Math.ceil(msLeft / (1000 * 60 * 60 * 24)))
  const weeksLeft = daysLeft / 7
  const monthsLeft = daysLeft / 30.44

  const weeklyRequired = weeksLeft > 0 ? Math.ceil(remaining / weeksLeft) : null
  const monthlyRequired = monthsLeft > 0 ? Math.ceil(remaining / monthsLeft) : null

  // On-track check: expected savings at this point in time
  const totalDays = Math.ceil(
    (goal.deadline.getTime() - goal.createdAt.getTime()) / (1000 * 60 * 60 * 24),
  )
  const daysElapsed = totalDays - daysLeft
  const expectedSaved = totalDays > 0 ? Math.floor((daysElapsed / totalDays) * goal.targetAmount) : 0
  const isOnTrack = goal.savedAmount >= expectedSaved
  const isOverdue = daysLeft === 0 && remaining > 0

  return {
    progress,
    remaining,
    daysLeft,
    weeklyRequired,
    monthlyRequired,
    isOnTrack,
    isOverdue,
    expectedSaved,
    status: isOverdue ? 'OVERDUE' : isOnTrack ? 'ON_TRACK' : 'BEHIND',
  }
}

export function calendar<T extends { dueDate: Date; frequency: string }>(
  bills: T[],
  year: number,
  month: number,
) {
  const end = new Date(year, month, 0, 23, 59, 59)

  const grouped: Record<string, typeof bills> = {}
  const daysInMonth = end.getDate()

  for (let day = 1; day <= daysInMonth; day++) {
    const currentDayDateOnly = new Date(year, month - 1, day)

    const dayBills = bills.filter((bill) => {
      const origDate = new Date(bill.dueDate)
      const origDateOnly = new Date(origDate.getFullYear(), origDate.getMonth(), origDate.getDate())

      // If the day is before the original start date (first due date), it doesn't occur
      if (currentDayDateOnly < origDateOnly) {
        return false
      }

      // Check recurrence
      if (bill.frequency === 'DAILY') {
        return true
      }

      if (bill.frequency === 'WEEKLY') {
        // Occurs if it is the same day of the week
        return currentDayDateOnly.getDay() === origDateOnly.getDay()
      }

      if (bill.frequency === 'MONTHLY') {
        // Occurs if it is the same day of the month
        const origDayNum = origDateOnly.getDate()
        if (currentDayDateOnly.getDate() === origDayNum) {
          return true
        }
        // If the original due date is 29, 30, 31, and the current day is the last day of this month, and the month is shorter
        const lastDayOfCurrentMonth = new Date(year, month, 0).getDate()
        if (origDayNum > lastDayOfCurrentMonth && day === lastDayOfCurrentMonth) {
          return true
        }
        return false
      }

      if (bill.frequency === 'YEARLY') {
        return (
          currentDayDateOnly.getMonth() === origDateOnly.getMonth() &&
          currentDayDateOnly.getDate() === origDateOnly.getDate()
        )
      }

      // One-off (unspecified or single occurrence)
      return (
        currentDayDateOnly.getFullYear() === origDateOnly.getFullYear() &&
        currentDayDateOnly.getMonth() === origDateOnly.getMonth() &&
        currentDayDateOnly.getDate() === origDateOnly.getDate()
      )
    })

    if (dayBills.length > 0) {
      // Map bills so that their dueDate matches the specific calendar day we display
      // (This makes formatting the due date in frontend show the correct day)
      grouped[String(day)] = dayBills.map((bill) => {
        const adjustedBill = { ...bill }
        const adjustedDate = new Date(bill.dueDate)
        adjustedDate.setFullYear(year, month - 1, day)

        adjustedBill.dueDate = adjustedDate
        return adjustedBill
      })
    }
  }

  return grouped
}
