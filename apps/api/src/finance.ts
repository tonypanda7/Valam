import { Body, Controller, Headers, Post } from '@nestjs/common'
import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { current, db } from './accounts'
import { ledger } from './ledger'
import { day, fail } from './imports'
import { plans } from './schema'

export async function sarvam(path: string, data?: object) {
  const key = process.env.SARVAM_API_KEY
  if (!key) fail('Set SARVAM_API_KEY on the API server to use this feature.')
  const form = data instanceof FormData
  const response = await fetch('https://api.sarvam.ai/' + path, {
    method: data ? 'POST' : 'GET',
    headers: { 'api-subscription-key': key, ...(form ? {} : { 'Content-Type': 'application/json' }) },
    body: form ? data : JSON.stringify(data),
    signal: AbortSignal.timeout(45000),
  }).catch(() => fail('Sarvam unavailable. Try again.'))
  if (!response.ok) fail(`Sarvam returned ${response.status}. Check API access and credits.`)
  return response.json()
}
const filters = z.strictObject({
  from: z.iso.date(),
  to: z.iso.date(),
  category: z.string().max(120).optional(),
  merchant: z.string().max(120).optional(),
  group: z.enum(['category', 'merchant', 'day']).optional(),
  metric: z.enum(['net', 'income']),
})
const shift = (n: number) => day(new Date(Date.now() + 86400000 * n))
function local(question: string, rows: Awaited<ReturnType<typeof ledger>>) {
  const q = question.toLowerCase(),
    today = day()
  let from = today.slice(0, 8) + '01',
    to = today
  if (/last month|கடந்த மாத|पिछले महीने/.test(q)) {
    to = shift(-Number(today.slice(-2)))
    from = to.slice(0, 8) + '01'
  } else if (/today|இன்று|आज/.test(q)) from = today
  else if (/yesterday|நேற்று|कल/.test(q)) from = to = shift(-1)
  else if (/week|வார|सप्ताह|हफ्त/.test(q)) from = shift(-6)
  else if (/all time|எல்லா|कुल समय/.test(q)) from = '1900-01-01'
  const aliases = {
    Food: /food|உணவ|खान|भोजन/,
    Transport: /transport|பயண|यात्रा/,
    Shopping: /shopping|खरीदारी/,
    Health: /health|மருத்துவ|स्वास्थ्य/,
    Bills: /bills|बिल/,
  }
  const category =
    Object.entries(aliases).find(([, re]) => re.test(q))?.[0] ??
    rows.find((r) => q.includes(r.category.toLowerCase()))?.category
  const merchant = rows
    .filter((r) => r.merchant.length > 1 && q.includes(r.merchant.toLowerCase()))
    .sort((a, b) => b.merchant.length - a.merchant.length)[0]?.merchant
  const income = /income|received|வரவு|வருமான|आय|कमाई/.test(q)
  if (!income && !category && !merchant && !/spen[dt]|expense|செலவ|खर्च/.test(q))
    fail('Try “food spending this month” or enable Sarvam in Profile.')
  return filters.parse({
    from,
    to,
    merchant,
    category,
    metric: income ? 'income' : 'net',
    group: /by merchant/.test(q) ? 'merchant' : 'category',
  })
}
@Controller()
export class Finance {
  @Post('vision')
  async vision(@Headers('authorization') auth: string, @Body() body: unknown) {
    const { settings } = await current(auth)
    if (!settings.documents) fail('Enable document extraction in Profile.')
    const { data } = z.object({ data: z.string().max(7000000) }).parse(body)
    const form = new FormData()
    const fields = ['date', 'description', 'reference', 'debit', 'credit', 'balance']
    const properties = Object.fromEntries(
      fields.map((name) => [
        name,
        {
          type: 'string',
          description:
            name === 'date'
              ? 'Posting date YYYY-MM-DD'
              : name === 'debit' || name === 'credit'
                ? `${name} in INR as printed. Preserve a printed dash as "-", never infer a zero.`
                : name,
        },
      ]),
    )
    form.append(
      'file',
      new Blob([new Uint8Array(Buffer.from(data, 'base64'))], { type: 'application/pdf' }),
      'statement.pdf',
    )
    form.append(
      'schema',
      JSON.stringify({
        type: 'object',
        properties: {
          rows: {
            type: 'array',
            description: 'Every transaction oldest first, exclude opening and closing totals',
            items: { type: 'object', properties },
          },
        },
      }),
    )
    form.append('language', 'en-IN')
    form.append('output_format', 'json')
    const { job_id } = await sarvam('doc-ai/v1/job/extract', form)
    const path = 'doc-ai/v1/job/' + encodeURIComponent(job_id)
    for (let attempt = 0; attempt < 45; attempt++) {
      await new Promise((resolve) => setTimeout(resolve, 2000))
      const { status } = await sarvam(path + '/status')
      if (status === 'completed') {
        const { result, annotations, usage } = await sarvam(path + '/results')
        if (usage?.pages_failed || !Array.isArray(result?.rows) || !result.rows.length)
          fail('Incomplete extraction. Use CSV.')
        const rows = result.rows.map((row: Record<string, string | null>, i: number) =>
          fields
            .map((key) => {
              if (!(annotations?.rows?.[i]?.[key]?.confidence >= 0.9))
                fail('Low-confidence document. Use CSV.')
              if (
                (key === 'debit' || key === 'credit') &&
                (row[key] === null || /^[-–—]$/.test(String(row[key]).trim()))
              )
                return '""'
              if (row[key] == null) fail('Incomplete extraction. Use CSV.')
              return '"' + String(row[key]).replaceAll('"', '""') + '"'
            })
            .join(','),
        )
        // The import preview validates one nonzero side per payment and running balances.
        return { csv: [fields.join(','), ...rows].join('\n') }
      }
      if (['failed', 'rejected', 'partially_completed'].includes(status))
        fail('Document extraction failed. Use CSV.')
    }
    fail('Document extraction timed out.')
  }
  @Post('finance/query')
  async query(@Headers('authorization') auth: string, @Body() body: unknown) {
    const { id, settings } = await current(auth)
    const { question } = z.object({ question: z.string().trim().min(1).max(400) }).parse(body)
    const all = await ledger(id)
    let f: z.infer<typeof filters>
    if (settings.ai) {
      const clean = question.replace(
        /\S+@\S+|\b[A-Z]{4}0[A-Z0-9]{6}\b|\b[A-Z]{5}\d{4}[A-Z]\b|(?:\d[ -]?){4,}/gi,
        '[private]',
      )
      const result = await sarvam('v2/chat/completions', {
        model: 'sarvam-105b',
        reasoning_effort: 'low',
        messages: [
          {
            role: 'system',
            content: `Today in India is ${day()}. Return JSON only: {from:YYYY-MM-DD,to:YYYY-MM-DD,metric:"net"|"income",group:"merchant"|"category"|"day",category?:string,merchant?:string}. Default current month. Categories Food, Transport, Health, Bills, Shopping, Other. Omit unspecified filters.`,
          },
          { role: 'user', content: clean },
        ],
      })
      try {
        f = filters.parse(JSON.parse(result.choices[0].message.content.replace(/```json|```/g, '')))
      } catch {
        fail('Could not verify the filters. Rephrase your question.')
      }
    } else f = local(question, all)
    if (f.from > f.to) fail('Invalid date range.')
    const rows = all.filter(
      (r) =>
        r.day >= f.from &&
        r.day <= f.to &&
        (f.metric === 'net' ? r.paise < 0 : r.income > 0) &&
        (!f.category || r.category.toLowerCase() === f.category.toLowerCase()) &&
        (!f.merchant || r.merchant.toLowerCase().includes(f.merchant.toLowerCase())),
    )
    const groups: Record<string, number> = Object.create(null)
    let total = 0
    for (const r of rows) {
      const key = r[f.group ?? 'category']
      groups[key] = (groups[key] ?? 0) + r[f.metric]
      total += r[f.metric]
    }
    const label =
      settings.language === 'ta-IN'
        ? f.metric === 'net'
          ? 'செலவு'
          : 'வரவு'
        : settings.language === 'hi-IN'
          ? f.metric === 'net'
            ? 'खर्च'
            : 'आय'
          : f.metric === 'net'
            ? 'Net spending'
            : 'Income'
    return {
      rows,
      groups,
      total,
      filters: f,
      answer: `${label}: ₹${(total / 100).toLocaleString('en-IN')}`,
    }
  }
  @Post('finance/forecast')
  async forecast(@Headers('authorization') auth: string, @Body() body: unknown) {
    const { id } = await current(auth)
    const { balance, purchase } = z
      .object({ balance: z.int().min(-1e12).max(1e12), purchase: z.int().min(0).max(1e10) })
      .parse(body)
    const rows = await ledger(id)
    const variable = rows
      .filter((r) => r.day >= shift(-29) && r.day <= day() && r.category.toLowerCase() !== 'bills')
      .reduce((n, r) => n + r.net, 0)
    const bills = (await db.select().from(plans).where(eq(plans.memberId, id)))
      .filter((p) => p.kind === 'Bill' && !p.completed && p.due && p.due <= shift(30))
      .reduce((n, p) => n + p.amount, 0)
    const expected = balance - purchase - variable - bills,
      range = Math.round(variable * 0.2)
    return { expected, low: expected - range, high: expected + range, bills, variable }
  }
  @Post('voice/transcribe')
  async listen(@Headers('authorization') auth: string, @Body() body: unknown) {
    const { settings } = await current(auth)
    if (!settings.voice) fail('Enable voice in Profile first.')
    const { audio, web } = z
      .object({ audio: z.string().min(20).max(7000000), web: z.boolean() })
      .parse(body)
    const form = new FormData()
    form.append(
      'file',
      new Blob([new Uint8Array(Buffer.from(audio, 'base64'))], {
        type: web ? 'audio/webm' : 'audio/mp4',
      }),
      web ? 'voice.webm' : 'voice.m4a',
    )
    form.append('model', 'saaras:v4')
    form.append('language_code', 'unknown')
    const result = await sarvam('speech-to-text', form)
    return { text: z.string().min(1).parse(result.transcript) }
  }
  @Post('voice/speak')
  async speak(@Headers('authorization') auth: string, @Body() body: unknown) {
    const { settings } = await current(auth)
    if (!settings.voice) fail('Enable voice in Profile first.')
    const { text } = z.object({ text: z.string().max(100) }).parse(body)
    const result = await sarvam('text-to-speech', {
      model: 'bulbul:v4-flash',
      target_language_code: settings.language,
      text,
    })
    return { audio: z.string().parse(result.audios[0]) }
  }
}
