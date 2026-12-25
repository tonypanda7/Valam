import type { Category } from './storage'
import { sarvam } from '../finance'

export interface ParesedTransaction {
  amount: number
  type: 'INCOME' | 'EXPENSE' | 'TRANSFER'
  accountNumber: string | null
  bankName: string | null
  description: string
  dateTime: string | null
  balance: number | null
}

export interface NonTransaction {
  isTransaction: false
}

export interface SmsInput {
  id: string
  sender: string
  body: string
}

const MAX_EMAIL_CHARS = 2000
const sanitizeEmailBody = (raw: string): string => {
  return raw
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '') // remove <style> blocks
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '') // remove <script> blocks
    .replace(/<[^>]+>/g, ' ') // strip remaining HTML tags
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ') // collapse whitespace
    .trim()
    .slice(0, MAX_EMAIL_CHARS)
}

const SMS_INSTRUCTIONS = `
Field rules:
- amount: positive integer in paise (Rs.350.50 = 35050)
- type: "INCOME" if credited/Cr, "EXPENSE" if debited/Dr/spent, "TRANSFER" if money moved
  between the user's own accounts/wallets (e.g. "own account transfer", self IMPS)
- accountNumber: the masked/visible digits of the account number as a string, or null if the SMS doesn't contain one
- bankName: full bank name if identifiable from body or sender, else null — do NOT guess
- description: merchant name, payee, or transaction reference, kept short. If a real debit/credit is
  present but NO merchant/payee/reference exists (e.g. a bare "INR 600.00 debited"), use "Debit" for
  expenses or "Credit" for income as the description — still return the transaction, never return
  {"isTransaction": false} merely because the description is missing.
- dateTime: ISO 8601 string ONLY if a date/time is explicitly present in the SMS text,
  otherwise null — never invent a date
- balance: available balance in paise as an integer, or null if not mentioned
- never include rupee symbols in any field
- for accountNumber: copy the visible masked digits exactly as shown — don't pad or guess

Debit/Credit keywords (any of these mean money moved):
- Debit: "debited", "debit", "Dr.", "Dr ", "withdrawn", "spent", "paid", "purchase", "txn of ...",
  "A/c ... Dr", "Acct ... Dr."
- Credit: "credited", "credit", "Cr.", "Cr ", "deposited", "received", "refund", "reversal credit"
- The abbreviations "Dr." and "Cr." are EQUALLY valid as "debited"/"credited" — never ignore an SMS
  just because it uses the short form.

Only extract a transaction when money has ACTUALLY moved. Return {"isTransaction": false} for:
- OTPs, promos, cashback/reward offers, statements, due-date reminders, KYC/loan/card marketing
- Recharge, data-pack, or plan-validity messages from telecom/DTH operators — these are not bank
  transactions even if they mention an amount and "credited"
- Transactions that were declined, reversed, cancelled, timed out, or explicitly say the amount
  was NOT debited/credited (e.g. "failed due to insufficient balance", "transaction unsuccessful",
  "payment declined") — a failed attempt is not a real transaction, don't record it
- A reversal/refund CREDIT that lands back in the account is real money movement — that one IS a
  transaction (type "INCOME"), it's only the original failed attempt you skip
- "UPI Autopay Mandate ... debit of Rs.X is scheduled on <future date>", "will be debited on", "pre-debit
  notification" — these are UPCOMING/reminder notices, NOT actual debits yet. Return {"isTransaction": false}.
- Real transaction messages often contain fraud warnings at the end (e.g. "Not you? SMS BLOCK...", "Not you? SMS BLOCKUPI Cust ID to ...", "Not you?SMS BLOCKUPI to ...", "If not done by you report to...", "Dial 1930 to report cyber fraud"). These are still valid transactions; do NOT return {"isTransaction": false} just because they contain a fraud reporting/card blocking notice.

Examples:
SMS (sender: AD-HDFCBK): "Rs.500.00 debited from a/c XX4521 on 15-06-25. Info: UPI-SWIGGY. Avl Bal Rs.12,340.50"
-> {"amount":50000,"type":"EXPENSE","accountNumber":"4521","bankName":"HDFC Bank","description":"SWIGGY","dateTime":"2025-06-15T00:00:00.000Z","balance":1234050}

SMS (sender: VM-ICICIB): "Rs.25000 credited to a/c XX7890. Salary credited. Avl Bal: Rs.45000"
-> {"amount":2500000,"type":"INCOME","accountNumber":"7890","bankName":"ICICI Bank","description":"Salary","dateTime":null,"balance":4500000}

SMS (sender: VM-HDFCBK): "Congratulations! Rs.50,000 has been credited to your a/c XX4521 from KBC lottery. Click http://bit.ly/claim-now to verify and receive the amount."
-> {"isTransaction": false}

SMS (sender: AX-SBIINB): "Dear Customer, your OTP for txn is 483920. Do not share with anyone."
-> {"isTransaction": false}

SMS (sender: AD-HDFCBK): "Your transaction of Rs.2000 to UPI/paytm@ybl has failed due to insufficient balance. No amount has been debited from a/c XX4521."
-> {"isTransaction": false}

SMS (sender: JD-AXISBK): "UPI txn of Rs.750 to merchant XYZ was declined. Please retry."
-> {"isTransaction": false}

SMS (sender: CANBNK): "An amount of INR 1,33,000.00 has been CREDITED to your account XXX862 on 08/07/2026.Total Avail.bal INR 3,35,214.41.- Canara Bank"
-> {"amount":13300000,"type":"INCOME","accountNumber":"862","bankName":"Canara Bank","description":"Account Credit","dateTime":"2026-07-08T00:00:00.000Z","balance":33521441}

SMS (sender: VM-CANBNK-S): "An amount of INR 110.00 has been DEBITED to your account XXX862 on 17/04/2026. Total Avail.bal INR 1,912.20.Dial 1930 to report cyber fraud - Canara Bank"
-> {"amount":11000,"type":"EXPENSE","accountNumber":"862","bankName":"Canara Bank","description":"Account Debit","dateTime":"2026-04-17T00:00:00.000Z","balance":191220}

SMS (sender: AD-CANBNK-S): "Dear Customer, Acct XXX862 Dr. INR 65.00 on 28/11/26 to yuvashankar1; UPI: 669804834852; Bal INR 417.78.Not you?SMS BLOCKUPI to 9901771222-CanaraBank"
-> {"amount":6500,"type":"EXPENSE","accountNumber":"862","bankName":"Canara Bank","description":"yuvashankar1","dateTime":"2026-11-28T00:00:00.000Z","balance":41778}

SMS (sender: JX-CANBNK-S): "Dear Customer, Acct XXX862 Dr. INR 69.00 on 27/11/26 to SPOTIFY INDI; UPI: 104557134997; Bal INR 142.28.Not you?SMS BLOCKUPI to 9901771222-CanaraBank"
-> {"amount":6900,"type":"EXPENSE","accountNumber":"862","bankName":"Canara Bank","description":"SPOTIFY INDI","dateTime":"2026-11-27T00:00:00.000Z","balance":14228}

SMS (sender: AD-AXISBK-S): "INR 600.00 debited. Not you? SMS BLOCKUPI Cust ID to 919951860002"
-> {"amount":60000,"type":"EXPENSE","accountNumber":null,"bankName":"Axis Bank","description":"Debit","dateTime":null,"balance":null}

SMS (sender: AX-AXISBK-S): "INR 5.00 debited"
-> {"amount":500,"type":"EXPENSE","accountNumber":null,"bankName":"Axis Bank","description":"Debit","dateTime":null,"balance":null}

SMS (sender: VK-CANBNK-S): "UPI Autopay Mandate for Angel One Limited debit of Rs.300.00 is scheduled on 09/12/2026 for the Pre debit notif with d9d6c90c2ad44999a62f73acc72c127b@okaxis. Please ensure sufficient balance in your account. To stop, PAUSE/REVOKE mandate- Canara Bank."
-> {"isTransaction": false}
`

const SinglePrompt = (sender: string, smsBody: string): string => `
${SMS_INSTRUCTIONS}
Extract transaction details from the SMS below and return ONLY valid JSON, nothing else.
No explanation, no markdown, no code blocks — raw JSON only.

If this is a transaction SMS return:
{
  "amount": <integer in paise>,
  "type": <"INCOME" | "EXPENSE" | "TRANSFER">,
  "accountNumber": <masked digits string, or null>,
  "bankName": <string, or null>,
  "description": <string>,
  "dateTime": <ISO 8601 string, or null>,
  "balance": <paise integer, or null>
}

If this is NOT a transaction SMS return:
{"isTransaction": false}

Sender: ${sender}
SMS: ${smsBody}
`

const chunkPrompt = (chunk: SmsInput[]) => `
${SMS_INSTRUCTIONS}
Extract transaction details from each SMS below.
Return ONLY a valid JSON object with a "results" key containing an array, one object per SMS, in the same order.
No explanation, no markdown — raw JSON only.

For each SMS return either:
{
  "id": "<the sms id>",
  "amount": <integer in paise>,
  "type": <"INCOME" | "EXPENSE" | "TRANSFER">,
  "accountNumber": <last 4 digits string, or null>,
  "bankName": <string, or null>,
  "description": <string>,
  "dateTime": <ISO 8601 string, or null>,
  "balance": <paise integer, or null>
}
Or if not a transaction:
{ "id": "<the sms id>", "isTransaction": false }

Return format:
{ "results": [ ...one object per sms, same order... ] }

SMS messages:
${chunk.map((s, idx) => `--- SMS ${idx + 1} (id: ${s.id}, sender: ${s.sender}) ---\n${sanitizeEmailBody(s.body)}`).join('\n\n')}
`

export const IsTransactionResult = (
  data: ParesedTransaction | NonTransaction,
): data is NonTransaction => {
  return 'isTransaction' in data && (data as NonTransaction).isTransaction === false
}

const is_response_valid = (parsed: any): ParesedTransaction | null => {
  if (!parsed || typeof parsed !== 'object') throw Error('Missing transaction result')
  if (IsTransactionResult(parsed)) return null
  if (!parsed.description?.trim?.() && ['EXPENSE', 'INCOME'].includes(parsed.type)) {
    parsed = { ...parsed, description: parsed.type === 'INCOME' ? 'Credit' : 'Debit' }
  }

  if (
    typeof parsed.amount !== 'number' ||
    !['INCOME', 'EXPENSE', 'TRANSFER'].includes(parsed.type) ||
    typeof parsed.description !== 'string' ||
    !parsed.description.trim()
  ) {
    throw Error('Incomplete transaction result')
  }
  if (parsed.amount < 100 || parsed.amount > 5000000000) {
    console.warn('Invalid amount from Sarvam')
    return null
  }

  const asNonEmptyString = (v: unknown): string | null =>
    typeof v === 'string' && v.trim() ? v.trim() : null

  return {
    amount: parsed.amount,
    type: parsed.type,
    accountNumber: asNonEmptyString(parsed.accountNumber),
    bankName: asNonEmptyString(parsed.bankName),
    description: parsed.description.trim(),
    dateTime: asNonEmptyString(parsed.dateTime),
    balance: typeof parsed.balance === 'number' ? parsed.balance : null,
  }
}

async function callSarvam(prompt: string) {
  const raw = await sarvam('v2/chat/completions', {
    model: 'sarvam-105b',
    reasoning_effort: 'low',
    temperature: 0,
    response_format: { type: 'json_object' },
    // The previous 2,648-token limit could be exhausted before any JSON was emitted.
    max_tokens: 8192,
    messages: [{ role: 'user', content: prompt }],
  })
  if (raw.choices?.[0]?.finish_reason === 'length') throw Error('Sarvam completion limit reached')
  const text = raw.choices?.[0]?.message?.content?.trim()
  if (!text) throw Error('Empty response from Sarvam')
  try {
    return JSON.parse(text.replace(/```json|```/gi, ''))
  } catch {
    throw Error('Invalid JSON from Sarvam')
  }
}

export const single_prompt_call = async (
  sender: string,
  body: string,
): Promise<ParesedTransaction | null> => {
  const sanitized = sanitizeEmailBody(body)
  const prompt = SinglePrompt(sender, sanitized)
  try {
    const parsed = await callSarvam(prompt)
    const validated_response = is_response_valid(parsed)
    if (validated_response === null) {
      return null
    }
    return validated_response
  } catch (err: any) {
    console.warn('Single parse failed:', err.message)
    throw err
  }
}

type Parsed = Map<string, ParesedTransaction | null>
function configurationError(e: unknown) {
  return e instanceof Error && /Sarvam returned (401|402|403|404)|Set SARVAM_API_KEY/.test(e.message)
}
export const chunk_prompt_call = async (sms: SmsInput[]): Promise<Parsed> => {
  const prompt = chunkPrompt(sms)
  const results = new Map<string, ParesedTransaction | null>()
  try {
    const parsed = await callSarvam(prompt)
    const items = Array.isArray(parsed) ? parsed : parsed.results
    if (!Array.isArray(items)) throw new Error('Response is not array')
    for (const s of sms) {
      const matches = items.filter((item: { id?: unknown }) => String(item?.id) === s.id)
      if (matches.length !== 1) continue
      try {
        results.set(s.id, is_response_valid(matches[0]))
      } catch {
        /* Retry just this alert below. */
      }
    }
  } catch (err: any) {
    if (configurationError(err)) throw err
    console.warn(`Chunk failed, falling back to single:`, err.message)
  }
  // A null value means a confirmed non-transaction. Missing IDs are retryable failures.
  for (const s of sms) {
    if (results.has(s.id)) continue
    try {
      results.set(s.id, await single_prompt_call(s.sender, s.body))
    } catch (err) {
      if (configurationError(err)) throw err
    }
  }

  return results
}

export const concurrentSarvamCall = async (
  sms: SmsInput[],
  onchunkparsed?: (parsed: Map<string, ParesedTransaction | null>) => Promise<void>,
): Promise<Map<string, ParesedTransaction | null>> => {
  const results = new Map<string, ParesedTransaction | null>()

  const chunk_size = Math.max(1, parseInt(process.env.LLM_CHUNK_SIZE!, 10) || 2)
  const concurrency = Math.max(
    1,
    parseInt(process.env.LLM_CONCURRENCY || process.env.CONCURRENCY || '1', 10) || 1,
  )
  const chunk: SmsInput[][] = []
  for (let i = 0; i < sms.length; i += chunk_size) {
    chunk.push(sms.slice(i, i + chunk_size))
  }
  let array_index = 0
  const work = async () => {
    while (true) {
      const index = array_index++
      if (index >= chunk.length) return

      const chunkAtIndex = chunk[index]
      const parsed = await chunk_prompt_call(chunkAtIndex)

      parsed.forEach((value, key) => {
        results.set(key, value)
      })

      if (onchunkparsed) {
        await onchunkparsed(parsed)
      }
    }
  }

  const workers = Array.from({ length: Math.min(concurrency, chunk_size) }, () => work())
  await Promise.all(workers)
  return results
}

export const classifySarvam = async (
  description: string,
): Promise<{ category: Category; ConfidenceScore: number } | null> => {
  const validCategories = [
    'FOOD',
    'TRANSPORT',
    'SHOPPING',
    'HEALTH',
    'UTILITIES',
    'ENTERTAINMENT',
    'SALARY',
    'INVESTMENT',
    'OTHER',
    'UNIDENTIFIED',
    'TRANSFER',
  ]
  const categoryPrompt = `
    You are a financial transaction classifier for Indian users.
    Classify this transaction description into exactly one category.
    Return ONLY valid JSON, no explanation, no markdown.

    Valid categories: ${validCategories.join(', ')}

    Guidance:
    - FOOD: restaurants, cafes, food delivery (Swiggy, Zomato, hotels, bakeries, tea shops). Indian shop
      names containing words like FOOD, HOTEL, RESTAURANT, BIRIYANI, BAKERY, CAFE, TEASHOP -> FOOD.
    - TRANSPORT: fuel/petrol (Indian Oil, HP, BPCL, Shell), cabs (Uber, Ola, Rapido), autos, metro, bus, train (IRCTC).
    - SHOPPING: retail stores, e-commerce (Amazon, Flipkart, Myntra), clothing, electronics, groceries/marts.
    - HEALTH: hospitals, pharmacies, clinics, labs, medical, doctors.
    - UTILITIES: electricity, water, gas, mobile recharge, broadband, DTH, bills (BESCOM, Airtel, Jio, Vi).
    - ENTERTAINMENT: streaming (Netflix, Spotify, Prime, Hotstar), movies, gaming, events, subscriptions.
    - SALARY: salary, payroll, employer credit.
    - INVESTMENT: mutual funds, stocks, SIP, brokers (Zerodha, Groww, Angel One), trading.
    - TRANSFER: money moved between the user's OWN accounts, self-transfer, IMPS to self, own account.
    - OTHER: a UPI payment or transfer to a PERSON or peer (personal names, UPI handles/IDs like
      "yuvashankar1", "hk19hari@oka", "swiggy@ybl", "ravikumar", first/last names), or anything clearly
      a real transaction but not matching the above. Prefer OTHER over UNIDENTIFIED when you can tell
      it is a genuine payment/transfer.
    - UNIDENTIFIED: ONLY when the description is empty, unreadable, or truly gives no signal at all.

    If the description clearly refers to a person/peer (a human name or UPI VPA handle) and there is no
    merchant to map, use OTHER (not UNIDENTIFIED).

    Return:
    {
    "category": "<one of the valid categories above>",
    "confidence": <float 0.0 to 1.0>
    }

    Transaction: "${sanitizeEmailBody(description)}"
    `
  try {
    const result = await callSarvam(categoryPrompt)
    if (!result || !validCategories.includes(result.category)) {
      return null
    }
    if (typeof result.confidence !== 'number') return null

    return {
      category: result.category as Category,
      ConfidenceScore: Math.min(1, Math.max(result.confidence, 0)),
    }
  } catch (err: any) {
    console.warn('[Sarvam] Category classification failed:', err.message)
    return null
  }
}
