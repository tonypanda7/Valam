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
