import prisma from './storage'
import { concurrentSarvamCall } from './sarvamService'
import { createTransactionHash } from './transactionHashService'
import { io } from './events'
import { classifyTransaction } from './classificationServices'
export interface RawSms {
  smsBody: string
  smsId: string
  sender: string
  timeStamp: number
}

export interface SmsSyncResult {
  success: number
  skipped: number
  failed: number
  errors: string[]
}

// Common DLT sender-ID codes -> full bank name. Sender IDs look like "AD-HDFCBK" or "VM-ICICIB":
// a 2-letter carrier prefix, a dash, then a bank code (sometimes with a trailing "-S"/"-T").
const SENDER_BANK_MAP: Record<string, string> = {
  AXISBK: 'Axis Bank',
  AXIS: 'Axis Bank',
  CANBNK: 'Canara Bank',
  CANARA: 'Canara Bank',
  Canara: 'Canara Bank',
  'CANARA BANK': 'Canara Bank',
  INDBNK: 'Indian Bank',
  HDFCBK: 'HDFC Bank',
  HDFC: 'HDFC Bank',
  ICICIB: 'ICICI Bank',
  ICICI: 'ICICI Bank',
  SBIN: 'State Bank of India',
  SBI: 'State Bank of India',
  SBIBNK: 'State Bank of India',
  SBIINB: 'State Bank of India',
  KOTAK: 'Kotak Mahindra Bank',
  KOTAKB: 'Kotak Mahindra Bank',
  PAYTM: 'Paytm Payments Bank',
}

const TELECOM_PROMO_REGEX =
  /^(AIRTEL|AIRINF|AIRPRM|AIRTL|VODAFO|VODAF|VDFN|VIINDI|IDEA|BSNL|MTNL|RJIO|JIOSMS|JIOPRO|JIOOFR|JIOCARE|JIOINF|TATAPL|TATASK|TATADO|DISHTV|ACTFIB|HATHWY)/i

const activeBanks = new Set<string>([
  'Canara Bank',
  'Axis Bank',
  'Indian Bank',
  'HDFC Bank',
  'ICICI Bank',
  'State Bank of India',
  'Kotak Mahindra Bank',
  'Paytm Payments Bank',
])

// ── Normalization helpers ──────────────────────────────────────────────────
// Canonical bank name map — all known variations → single canonical form
const CANONICAL_BANK_NAMES: Record<string, string> = {
  'canara bank': 'Canara Bank',
  'axis bank': 'Axis Bank',
  'indian bank': 'Indian Bank',
  'hdfc bank': 'HDFC Bank',
  hdfc: 'HDFC Bank',
  'icici bank': 'ICICI Bank',
  icici: 'ICICI Bank',
  sbi: 'State Bank of India',
  'state bank of india': 'State Bank of India',
}
/** Normalize bankName to a canonical form. Case-insensitive, trimmed. */
const normalizeBankName = (raw: string): string => {
  const lower = raw.trim().toLowerCase()
  return CANONICAL_BANK_NAMES[lower] ?? raw.trim()
}
/** Normalize accountNumber: strip leading zeros, keep only digits. */
const normalizeAccountNumber = (raw: string): string => {
  const digits = raw.replace(/\D/g, '')
  // Remove leading zeros: "0862" → "862", but keep at least 1 digit
  return digits.replace(/^0+/, '') || '0'
}

export const isBankSender = (sender: string): boolean => {
  const core = sender
    .replace(/^[A-Z]{2}-/i, '')
    .replace(/-[A-Z]$/i, '')
    .toUpperCase()
  if (TELECOM_PROMO_REGEX.test(core)) return false
  return activeBanks.has(SENDER_BANK_MAP[core])
}

export const extractBankFromSender = (sender: string): string => {
  const core = sender
    .replace(/^[A-Z]{2}-/i, '')
    .replace(/-[A-Z]$/i, '')
    .toUpperCase()
  for (const code of Object.keys(SENDER_BANK_MAP)) {
    if (core.includes(code)) return SENDER_BANK_MAP[code]
  }
  return core || 'Unknown Bank'
}
// Matches transaction-related bank SMS — noise filtered first
const TRANSACTION_BODY_REGEX =
  /debited|credited|withdrawn|deposited|spent|transfer|rs\.|inr|a\/c|acct|xxxx|bal/i
const NOISE_REGEX =
  /otp|password|offer|cashback|reward|loan offer|insurance|newsletter|kyc|minimum due|due date|statement|failed/i

export const isSMS = (sender: string, body: string): boolean => {
  if (!isBankSender(sender)) {
    return false
  }

  if (NOISE_REGEX.test(body)) {
    return false
  }

  return TRANSACTION_BODY_REGEX.test(body)
}

export const syncSmsForUser = async (userId: string, messages: RawSms[]) => {
  const result: SmsSyncResult = { success: 0, skipped: 0, failed: 0, errors: [] }

  if (messages.length === 0) return result
  console.log(`[SmsSync] ${messages.length} raw SMS received for user ${userId}`)

  const bankSms = messages.filter((m) => isSMS(m.sender, m.smsBody))
  const filteredSms = messages.length - bankSms.length
  result.skipped += filteredSms

  console.log(`[SmsSync] ${bankSms.length} bank SMS after filter (${filteredSms} noise filtered)`)

  if (bankSms.length === 0) return result

  const smsIds = bankSms.map((m) => m.smsId)

  const existingSms = await prisma.importedSms.findMany({
    where: { userId, smsId: { in: smsIds } },
    select: { smsId: true },
  })
  const dupSms = new Set(existingSms.map((m) => m.smsId))
  const newSms = bankSms.filter((m) => !dupSms.has(m.smsId))
  const dupSmsCount = bankSms.length - newSms.length
  result.skipped += dupSmsCount
  console.log(`[SmsSync] ${newSms.length} new SMS to parse (${dupSmsCount} already imported)`)

  if (newSms.length === 0) return result
  const classifications: Promise<void>[] = []

  try {
    const processed = await concurrentSarvamCall(
      newSms.map((m) => ({ id: m.smsId, body: m.smsBody, sender: m.sender })),
      async (parsed) => {
        for (const [smsId, transaction] of parsed) {
          if (!transaction) {
            result.skipped++
            console.log(`[SmsSync] SMS ${smsId} not identified as a transaction`)
            continue
          }
          try {
            const sms = newSms.find((m) => m.smsId === smsId)!
            const deviceDate = new Date(sms.timeStamp)
            const extractedDate = transaction.dateTime ? new Date(transaction.dateTime) : null
            const ONE_DAY_MS = 24 * 60 * 60 * 1000
            const finalDate =
              extractedDate &&
              !isNaN(extractedDate.getTime()) &&
              Math.abs(extractedDate.getTime() - deviceDate.getTime()) < ONE_DAY_MS
                ? extractedDate
                : deviceDate
            const rawAccountNumber = transaction.accountNumber ?? '0000'
            const rawBankName = transaction.bankName ?? extractBankFromSender(sms.sender)

            let bankAcc = null
            const bankName = normalizeBankName(rawBankName)
            const accountNumber = normalizeAccountNumber(rawAccountNumber)
            if (accountNumber) {
              bankAcc = await prisma.bankAccount.findFirst({ where: { userId, bankName, accountNumber } })
            }
            if (bankAcc) {
              // Yes then use that
              bankAcc = await prisma.bankAccount.update({
                where: { id: bankAcc.id },
                data: {
                  ...(transaction.balance != null && { balance: transaction.balance }),
                  lastSyncedAt: new Date(),
                },
              })
            } else {
              // Step 2: Check if bankName exists for that user
              const existingBank = await prisma.bankAccount.findFirst({
                where: { userId, bankName },
              })

              if (existingBank) {
                // Yes then use that acc the first one that comes
                bankAcc = existingBank

                // "later update": If existing acc is 'UNKNOWN' and we have a valid accountNumber now, update it
                if (bankAcc.accountNumber === 'UNKNOWN' && accountNumber) {
                  bankAcc = await prisma.bankAccount.update({
                    where: { id: bankAcc.id },
                    data: {
                      accountNumber,
                      ...(transaction.balance != null && { balance: transaction.balance }),
                      lastSyncedAt: new Date(),
                    },
                  })
                  console.log(
                    `[SmsSync] Upgraded bank account ${bankAcc.id} number from 'UNKNOWN' to '${accountNumber}'`,
                  )
                } else {
                  // Just update balance/timestamp
                  bankAcc = await prisma.bankAccount.update({
                    where: { id: bankAcc.id },
                    data: {
                      ...(transaction.balance != null && { balance: transaction.balance }),
                      lastSyncedAt: new Date(),
                    },
                  })
                }
              } else {
                // Step 3: If no (bank name doesn't exist for user) check if acc num is valid
                const finalAccNumber = accountNumber || 'UNKNOWN'
                bankAcc = await prisma.bankAccount.create({
                  data: {
                    userId,
                    accountNumber: finalAccNumber,
                    bankName,
                    accountType: 'SAVINGS',
                    balance: transaction.balance ?? 0,
                  },
                })
              }
            }
            const savedTransaction = await prisma.transaction.create({
              data: {
                userId,
                bankAccountId: bankAcc.id,
                smsId,
                type: transaction.type,
                amount: transaction.amount,
                description: transaction.description,
                dateTime: finalDate,
                category: 'UNIDENTIFIED',
                categorySource: 'AI',
                needsReview: true,
                source: 'SMS',
                transactionHash: createTransactionHash(
                  userId,
                  accountNumber,
                  transaction.amount,
                  transaction.type,
                  finalDate,
                  transaction.description,
                ),
              },
            })
            // The ledger saves the SMS ID atomically with the transaction.

            // Classify async — don't block the loop
            classifications.push(
              classifyTransaction(userId, savedTransaction.id, savedTransaction.description).catch(() =>
                console.warn('[SmsSync] Classification failed'),
              ),
            )

            io.to(userId).emit('new_transaction', { transaction: savedTransaction })
            result.success++
          } catch (err: any) {
            if (err.code === 'P2002') {
              // transactionHash or smsId unique constraint — safe to skip
              result.skipped++
              console.log(`[SmsSync] Duplicate skipped (smsId: ${smsId})`)
              continue
            }
            result.failed++
            result.errors.push(`Failed (smsId: ${smsId})`)
            console.error('[SmsSync] Save failed')
          }
        }
      },
    )
    result.failed += newSms.filter((m) => !processed.has(m.smsId)).length
  } catch (err: any) {
    result.failed = messages.length - result.skipped - result.success
    result.errors.push(`Sarvam batch failed: ${err.message}`)
    console.error(`[SmsSync] Sarvam call failed: ${err.message}`)
  }
  await Promise.all(classifications)
  io.to(userId).emit('sync_complete', {
    synced: result.success,
    skipped: result.skipped,
    failed: result.failed,
  })

  console.log(
    `[SmsSync] Done — success: ${result.success}, skipped: ${result.skipped}, failed: ${result.failed}`,
  )
  return result
}
