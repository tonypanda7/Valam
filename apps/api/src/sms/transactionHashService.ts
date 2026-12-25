import crypto from 'crypto'

export const createTransactionHash = (
  userId: string,
  accNum: string,
  amount: number,
  type: string,
  dateTime: Date,
  description: string,
): string => {
  const isDate = new Date(dateTime.toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }))
  const DateString = `${isDate.getFullYear()}-${isDate.getMonth()}-${isDate.getDate()}-${isDate.getHours()}-${isDate.getMinutes()}}`
  const accLast4 = accNum.replace(/\D/g, '').slice(-4)
  const normDescription = description.trim().toLowerCase().slice(0, 40)

  const input = `${userId}|${accLast4}|${amount}|${type}|${DateString}|${normDescription}`
  const hash = crypto.createHash('sha256').update(input).digest('hex')
  return hash
}
