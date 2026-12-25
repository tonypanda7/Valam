import { BadRequestException, Body, Controller, Headers, Post } from '@nestjs/common'
import { and, eq, sql, desc, inArray } from 'drizzle-orm'
import { createCipheriv, randomBytes, createDecipheriv } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { parse } from 'csv-parse/sync'
import { z } from 'zod'
import { current, db } from './accounts'
import { entries, batches, evidence, rules, banks, members } from './schema'

export function day(d = new Date()) {
  return new Date(+d + 19800000).toISOString().slice(0, 10)
}
export function fail(message: string): never {
  throw new BadRequestException(message)
}
function key() {
  let secret = process.env.IMPORT_KEY
  if (!secret && process.env.NODE_ENV !== 'production') {
    if (!existsSync('.local/import-key'))
      writeFileSync('.local/import-key', randomBytes(32).toString('hex'), { mode: 0o600, flag: 'wx' })
    secret = readFileSync('.local/import-key', 'utf8')
  }
  if (!secret || !/^[a-f0-9]{64}$/i.test(secret)) fail('Configure IMPORT_KEY on the server.')
  return Buffer.from(secret, 'hex')
}
function seal(data: string) {
  const iv = randomBytes(12),
    cipher = createCipheriv('aes-256-gcm', key(), iv)
  return Buffer.concat([iv, cipher.update(data), cipher.final(), cipher.getAuthTag()]).toString('base64')
}
function unseal(data: string): Awaited<ReturnType<typeof normalize>> {
  const payload = Buffer.from(data, 'base64')
  const cipher = createDecipheriv('aes-256-gcm', key(), payload.subarray(0, 12))
  cipher.setAuthTag(payload.subarray(-16))
  return JSON.parse(Buffer.concat([cipher.update(payload.subarray(12, -16)), cipher.final()]).toString())
}
const request = z.object({
  kind: z.enum(['SMS', 'CSV', 'PDF']),
  account: z.string().regex(/^\d{4}$/),
  data: z.string().min(1).max(7000000),
  password: z.string().max(100).optional(),
  confirm: z.boolean().default(false),
  choices: z.record(z.string(), z.union([z.uuid(), z.literal('new')])).default({}),
})
function cents(value: string) {
  const clean = value.replace(/,/g, '')
  if (!/^-?\d{1,10}(\.\d{1,2})?$/.test(clean)) fail('Invalid statement amount.')
  return Math.round(Number(clean) * 100)
}
function date(value: string) {
  return z.iso.date().parse(value.replace(/^(\d\d)[/-](\d\d)[/-](\d{4})$/, '$3-$2-$1'))
}
function sms(line: string, account: string) {
  const suffix = line.match(/(?:a\/c|acct?|account|card)[ .:*x-]*(\d{4})\b/i)?.[1]
  const sum = line.match(/(?:rs\.?|inr|₹)\s*([\d,]+(?:\.\d{1,2})?)/i)?.[1]
  const when = line.match(/\b(\d{4}-\d\d-\d\d|\d\d[/-]\d\d[/-]\d{4})\b/)?.[1]
  const ref = line.match(/(?:ref(?:erence)?(?: no)?|utr|rrn|txn id)[.:# -]*([\da-z-]+)/i)?.[1]
  const name = line.match(/\b(?:to|at|from)\s+(.+?)(?=\s+(?:on|via|ref|utr|avl|upi)|[.;]|$)/i)?.[1]
  const debit = /debited|paid|spent|withdrawn/i.test(line)
  if (
    suffix !== account ||
    !sum ||
    !when ||
    !ref ||
    debit === /credited|received/i.test(line) ||
    /failed|otp|declined|request|unsuccessful/i.test(line)
  )
    fail('Use completed bank alerts with matching A/c, amount, full date and Ref. One per line.')
  return [when, name || 'Bank payment', ref, debit ? sum : '', debit ? '' : sum]
}
async function pdf(data: string, password?: string) {
  const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs')
  const task = getDocument({
    data: new Uint8Array(Buffer.from(data, 'base64')),
    password,
    useSystemFonts: false,
  })
  try {
    const doc = await task.promise
    if (doc.numPages > 50) throw Error()
    const rows: string[][] = []
    for (let p = 1; p <= doc.numPages; p++) {
      const text = await (await doc.getPage(p)).getTextContent()
      const lines = new Map<number, { x: number; s: string }[]>()
      for (const item of text.items)
        if ('str' in item && item.str.trim()) {
          const y = Math.round(item.transform[5])
          const key = [...lines.keys()].find((k) => Math.abs(k - y) <= 2) ?? y
          lines.set(key, [...(lines.get(key) ?? []), { x: item.transform[4], s: item.str.trim() }])
        }
      for (const [, parts] of [...lines].sort(([a], [b]) => b - a)) {
        const line = parts
          .sort((a, b) => a.x - b.x)
          .map((i) => i.s)
          .join(' ')
        if (!/^\d{2,4}[-/]/.test(line)) continue
        const match = line.match(/^(\S+) (.+) (\S+) ([\d,.-]+) ([\d,.-]+) ([\d,.-]+)$/)
        if (!match) throw Error()
        rows.push(match.slice(1).map((v) => (v === '-' ? '' : v)))
      }
    }
    if (!rows.length) throw Error()
    return rows
  } catch {
    fail(
      'Check the PDF password and text table: Date Description Reference Debit Credit Balance. Use - for empty amounts or export CSV.',
    )
  } finally {
    await task.destroy()
  }
}
export async function normalize({ kind, account, data, password }: z.infer<typeof request>) {
  let rows: string[][]
  if (kind === 'SMS')
    rows = data
      .trim()
      .split(/\n+/)
      .map((line) => sms(line, account))
  else if (kind === 'PDF') rows = await pdf(data, password)
  else {
    try {
      rows = parse(data, { trim: true, bom: true, skip_empty_lines: true })
    } catch {
      fail('Malformed CSV.')
    }
    if (!/^date,description,reference,debit,credit(,balance)?$/i.test(rows.shift()?.join(',') || ''))
      fail('Check CSV headers.')
  }
  if (!rows.length || rows.length > 500) fail('Import 1–500 records at a time.')
  let previous: number | undefined,
    last = ''
  const seen = new Set<string>()
  return rows.map(([d, name, ref, dr, cr, b]) => {
    const when = date(d),
      reference = z.string().trim().min(1).max(120).parse(ref).toUpperCase()
    const sourceKey = account + ':' + reference
    const debit = cents(dr || '0'),
      credit = cents(cr || '0'),
      paise = credit - debit
    const balance = b === undefined ? undefined : cents(b)
    if (
      seen.has(sourceKey) ||
      debit < 0 ||
      credit < 0 ||
      Math.abs(paise) > 999999999 ||
      !!debit === !!credit ||
      when < last ||
      (previous !== undefined && previous + paise !== balance)
    )
      fail('Check duplicate references, chronological order, amounts and running balances.')
    previous = balance
    last = when
    seen.add(sourceKey)
    const merchant = z.string().trim().min(1).max(120).parse(name)
    const category =
      paise > 0
        ? 'Income'
        : /swiggy|zomato|cafe|restaurant|food/i.test(name)
          ? 'Food'
          : /bus|uber|ola\b|metro|rail/i.test(name)
            ? 'Transport'
            : /pharma|hospital/i.test(name)
              ? 'Health'
              : /amazon|flipkart/i.test(name)
                ? 'Shopping'
                : /electricity|broadband/i.test(name)
                  ? 'Bills'
                  : 'Other'
    return {
      sourceKey,
      account,
      reference,
      merchant,
      paise,
      category,
      balance,
      recordedAt: new Date(when + 'T12:00:00+05:30'),
      source: kind === 'SMS' ? 'SMS' : 'Statement',
    }
  })
}
export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0]
export async function lock(tx: Tx, id: string) {
  await tx.select({ id: members.id }).from(members).where(eq(members.id, id)).for('update')
}
@Controller('imports')
export class Imports {
  @Post('account')
  async bank(@Headers('authorization') auth: string, @Body() body: unknown) {
    const { id: memberId } = await current(auth)
    const { suffix, name } = z
      .object({ suffix: z.string().regex(/^\d{4}$/), name: z.string().trim().min(1).max(60) })
      .parse(body)
    await db
      .insert(banks)
      .values({ memberId, name, suffix })
      .onConflictDoUpdate({ target: [banks.memberId, banks.suffix], set: { name } })
    return { ok: true }
  }
  @Post('remove')
  async remove(@Headers('authorization') auth: string, @Body() body: unknown) {
    const { id: memberId } = await current(auth)
    const { id } = z.object({ id: z.uuid() }).parse(body)
    return db.transaction(async (tx) => {
      await lock(tx, memberId)
      const [batch] = await tx
        .delete(batches)
        .where(and(eq(batches.id, id), eq(batches.memberId, memberId)))
        .returning()
      if (!batch) fail('Import unavailable.')
      const account = batch.account
      const bankRows = await tx
        .select()
        .from(entries)
        .where(and(eq(entries.memberId, memberId), eq(entries.account, account)))
      const remaining = await tx
        .select()
        .from(batches)
        .where(and(eq(batches.memberId, memberId), eq(batches.account, account)))
        .orderBy(desc(batches.last), desc(batches.createdAt))
      const sources = await tx.select().from(evidence).where(eq(evidence.memberId, memberId))
      const keep = new Map(sources.map((s) => [s.entryId, s]))
      const orphaned = bankRows.filter((e) => !keep.has(e.id)).map((e) => e.id)
      if (orphaned.length)
        await tx.delete(entries).where(and(eq(entries.memberId, memberId), inArray(entries.id, orphaned)))
      for (const row of bankRows) {
        const source = keep.get(row.id)
        if (
          !source ||
          sources.some(
            (s) =>
              s.entryId === row.id &&
              s.fingerprint === row.sourceKey &&
              row.source === (s.kind === 'SMS' ? 'SMS' : 'Statement'),
          )
        )
          continue
        const original = unseal(remaining.find((b) => b.id === source.batchId)!.encrypted).find(
          (r) => r.sourceKey === source.fingerprint,
        )!
        await tx
          .update(entries)
          .set({
            reference: original.reference,
            sourceKey: original.sourceKey,
            source: original.source,
            recordedAt: new Date(original.recordedAt),
            merchant: original.merchant,
          })
          .where(eq(entries.id, row.id))
      }
      let balance: number | null = null,
        asOf: string | null = null
      for (const b of remaining) {
        const ending = unseal(b.encrypted).at(-1)?.balance
        if (ending !== undefined) {
          balance = ending
          asOf = b.last
          break
        }
      }
      await tx
        .update(banks)
        .set({ balance, asOf })
        .where(and(eq(banks.memberId, memberId), eq(banks.suffix, account)))
      return { removed: orphaned.length }
    })
  }
  @Post()
  async upload(@Headers('authorization') auth: string, @Body() body: unknown) {
    const { id: memberId } = await current(auth),
      input = request.parse(body)
    const { account, kind, confirm, choices } = input,
      records = await normalize(input)
    return db.transaction(async (tx) => {
      await lock(tx, memberId)
      const old = await tx
        .select()
        .from(entries)
        .where(
          and(
            eq(entries.memberId, memberId),
            sql`(${entries.account}=${account} or (${entries.account} is null and ${entries.source}='Statement' and ${entries.sourceKey} like ${account + ':%'}))`,
          ),
        )
      const sources = await tx.select().from(evidence).where(eq(evidence.memberId, memberId))
      const categories = await tx.select().from(rules).where(eq(rules.memberId, memberId))
      const byId = new Map(old.map((e) => [e.id, e]))
      const byKey = new Map(old.map((e) => [e.sourceKey, e]))
      const sameKind = new Set<string>()
      for (const s of sources) {
        const entry = byId.get(s.entryId)
        if (!entry) continue
        byKey.set(s.fingerprint, entry)
        if ((s.kind === 'SMS') === (kind === 'SMS')) sameKind.add(entry.id)
      }
      const used = new Set<string>()
      const rows = records.map((row) => {
        row.category =
          categories.find((c) => c.merchant === row.merchant.toLowerCase())?.category ?? row.category
        const exact = byKey.get(row.sourceKey)
        if (
          exact &&
          (exact.paise !== row.paise || Math.abs(+exact.recordedAt - +row.recordedAt) > 86400000)
        )
          fail('Reference conflict: ' + row.reference)
        const candidates = exact
          ? []
          : old.filter(
              (e) =>
                e.source !== row.source &&
                e.paise === row.paise &&
                Math.abs(+e.recordedAt - +row.recordedAt) <= 86400000 &&
                !sameKind.has(e.id),
            )
        const choice = choices[row.reference]
        const match = exact ?? candidates.find((e) => e.id === choice)
        if (confirm && candidates.length && !match && choice !== 'new')
          fail('Review possible matches before confirming.')
        if (match && used.has(match.id)) fail('Cannot match two rows to one payment.')
        if (match) used.add(match.id)
        return { ...row, match: match?.id, candidates }
      })
      if (!confirm) return { rows }
      const last = day(records.at(-1)!.recordedAt),
        balance = records.at(-1)!.balance
      const added = rows.length - used.size
      const [batch] = await tx
        .insert(batches)
        .values({
          memberId,
          account,
          kind,
          encrypted: seal(JSON.stringify(records)),
          first: day(records[0].recordedAt),
          last,
          count: rows.length,
          matched: used.size,
          added,
          checked: balance !== undefined && rows.length > 1,
          confirmedAt: new Date(),
        })
        .returning({ id: batches.id })
      for (const { match, candidates, balance, ...row } of rows) {
        let entryId = match
        if (!entryId)
          entryId = (
            await tx
              .insert(entries)
              .values({ ...row, memberId })
              .returning({ id: entries.id })
          )[0].id
        else if (!byId.get(entryId)?.account)
          await tx
            .update(entries)
            .set({ account, reference: row.reference })
            .where(eq(entries.id, entryId))
        await tx
          .insert(evidence)
          .values({ memberId, batchId: batch.id, entryId, kind, fingerprint: row.sourceKey })
      }
      if (balance !== undefined)
        await tx
          .insert(banks)
          .values({ memberId, suffix: account, name: 'Bank', balance, asOf: last })
          .onConflictDoUpdate({
            target: [banks.memberId, banks.suffix],
            set: { balance, asOf: last },
            setWhere: sql`${banks.asOf} is null or ${banks.asOf} <= ${last}`,
          })
      else
        await tx.insert(banks).values({ memberId, suffix: account, name: 'Bank' }).onConflictDoNothing()
      return { added, existing: used.size }
    })
  }
}
