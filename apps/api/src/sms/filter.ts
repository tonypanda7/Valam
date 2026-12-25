// Shared with the Expo inbox reader. Keep this module free of server dependencies.
const bankIds = new Set([
  'AXISBK',
  'AXIS',
  'CANBNK',
  'CANARA',
  'CANARA BANK',
  'INDBNK',
  'HDFCBK',
  'HDFC',
  'ICICIB',
  'ICICI',
  'SBIN',
  'SBI',
  'SBIBNK',
  'SBIINB',
  'KOTAK',
  'KOTAKB',
  'PAYTM',
])
const telecom = [
  'AIRTEL',
  'AIRINF',
  'AIRPRM',
  'AIRTL',
  'VODAFO',
  'VODAF',
  'VDFN',
  'VIINDI',
  'IDEA',
  'BSNL',
  'MTNL',
  'RJIO',
  'JIOSMS',
  'JIOPRO',
  'JIOOFR',
  'JIOCARE',
  'JIOINF',
  'TATAPL',
  'TATASK',
  'TATADO',
  'DISHTV',
  'ACTFIB',
  'HATHWY',
]
const noise = [
  'otp',
  'password',
  'offer',
  'cashback',
  'reward',
  'insurance',
  'newsletter',
  'kyc',
  'minimum due',
  'due date',
  'statement',
  'failed',
]
const signals = [
  'debited',
  'credited',
  'withdrawn',
  'deposited',
  'spent',
  'transfer',
  'rs.',
  'inr',
  'a/c',
  'acct',
  'xxxx',
  'bal',
]

export function isBankAlert(sender: string, body: string) {
  const id = sender
    .toUpperCase()
    .replace(/^[A-Z]{2}-/, '')
    .replace(/-[A-Z]$/, '')
  return !telecom.some((prefix) => id.startsWith(prefix)) && bankIds.has(id) && transactionText(body)
}

function transactionText(body: string) {
  const text = body.toLowerCase()
  return !noise.some((word) => text.includes(word)) && signals.some((word) => text.includes(word))
}

const fullDate = /\b(\d{4}-\d\d-\d\d|\d\d[/-]\d\d[/-]\d{4})\b/
export function inboxLines(messages: { sender: string; body: string; timestamp: number }[]) {
  return messages.flatMap(({ sender, body, timestamp }) => {
    if (!sender || !body || !isBankAlert(sender, body)) return []
    const received = new Date(timestamp + 19800000).toISOString().slice(0, 10)
    return [`[${sender}] ${body}${fullDate.test(body) ? '' : ` on ${received}`}`]
  })
}

// Pasted messages can lack sender metadata. Never treat an unknown sender as absent.
export function acceptedLines(data: string) {
  return data
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => {
      const match = line.match(/^\[([^\]]*)\]\s*(.*)$/)
      if (match) return isBankAlert(match[1], match[2])
      return !line.startsWith('[') && transactionText(line)
    })
}

export function payment(line: string, account: string) {
  const text = line.replace(/^\[[^\]]*\]\s*/, '')
  const suffix = text.match(/(?:a\/c|acct?|account|card)[ .:*x-]*(?:no\.?\s*)?[x* ]*\d*?(\d{4})\b/i)?.[1]
  const sum = text.match(/(?:rs\.?|inr|₹)\s*([\d,]+(?:\.\d{1,2})?)/i)?.[1]
  const when = text.match(fullDate)?.[1]
  const ref = text.match(/(?:ref(?:erence)?(?: no)?|utr|rrn|txn id)[.:# -]*([\da-z-]+)/i)?.[1]
  const name = text.match(/\b(?:to|at|from)\s+(.+?)(?=\s+(?:on|via|ref|utr|avl|upi)|[.;]|$)/i)?.[1]
  const debit = /debited|paid|spent|withdrawn|transferred to/i.test(text)
  const credit = /credited|received|deposited|transferred from/i.test(text)
  if (
    suffix !== account ||
    !sum ||
    !when ||
    !ref ||
    debit === credit ||
    /declined|request|unsuccessful/i.test(text)
  )
    return []
  return [[when, name || 'Bank payment', ref, debit ? sum : '', debit ? '' : sum]]
}
