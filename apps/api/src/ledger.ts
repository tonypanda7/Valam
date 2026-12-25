import { BadRequestException, Body, Controller, Get, Headers, Post } from '@nestjs/common'
import { and, desc, eq, gte, lt, sql } from 'drizzle-orm'
import { parse } from 'csv-parse/sync'
import { z } from 'zod'
import { current, db } from './accounts'
import { entries } from './schema'

const amount = z
  .int()
  .min(-999999999)
  .max(999999999)
  .refine((n) => n !== 0)
const label = z.string().trim().min(1).max(120)

function statement(csv: string, account: string) {
  try {
    const records: string[][] = parse(csv, { trim: true, bom: true, skip_empty_lines: true })
    const header = records.shift()?.join(',').toLowerCase()
    if (
      !header?.match(/^date,description,reference,debit,credit(,balance)?$/) ||
      !records.length ||
      records.length > 500
    )
      throw Error()
    const money = (s: string) => {
      if (!/^\d+(\.\d{1,2})?$/.test(s)) throw Error()
      const [a, b = ''] = s.split('.')
      return z.int().parse(Number(a + b.padEnd(2, '0')))
    }
    const seen = new Set<string>()
    let previous: number | undefined
    return records.map(([date, name, ref, debit, credit, balance]) => {
      const sourceKey = `${account}:${label.parse(ref).toUpperCase()}`
      if (seen.has(sourceKey) || !!debit === !!credit) throw Error()
      seen.add(sourceKey)
      const paise = amount.parse(debit ? -money(debit) : money(credit))
      if (balance !== undefined) {
        const ending = money(balance)
        if (previous !== undefined && previous + paise !== ending) throw Error()
        previous = ending
      }
      return {
        sourceKey,
        merchant: label.parse(name),
        paise,
        recordedAt: new Date(z.iso.date().parse(date) + 'T12:00:00+05:30'),
        source: 'Statement',
        category: 'Other',
      }
    })
  } catch {
    throw new BadRequestException('Check CSV dates, references, amounts and running balances.')
  }
}

@Controller('ledger')
export class Ledger {
  @Get()
  async summary(@Headers('authorization') auth: string) {
    const { id } = await current(auth)
    const owner = eq(entries.memberId, id)
    const month = sql`date_trunc('month', now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata'`
    const [totals] = await db
      .select({
        spent: sql<number>`coalesce(sum(-${entries.paise}) filter (where ${entries.paise}<0),0)`.mapWith(
          Number,
        ),
        received:
          sql<number>`coalesce(sum(${entries.paise}) filter (where ${entries.paise}>0),0)`.mapWith(
            Number,
          ),
      })
      .from(entries)
      .where(
        and(
          owner,
          gte(entries.recordedAt, month),
          lt(entries.recordedAt, sql`${month}+interval '1 month'`),
        ),
      )
    const rows = await db
      .select()
      .from(entries)
      .where(owner)
      .orderBy(desc(entries.recordedAt), desc(entries.id))
      .limit(500)
    return { ...totals, rows }
  }
  @Post('cash')
  async cash(@Headers('authorization') auth: string, @Body() body: unknown) {
    const user = await current(auth)
    const input = z
      .strictObject({ merchant: label, category: label, paise: amount, sourceKey: z.uuid() })
      .safeParse(body)
    if (!input.success) throw new BadRequestException('Provide a description and a nonzero amount.')
    await db
      .insert(entries)
      .values({ ...input.data, source: 'Cash', memberId: user.id })
      .onConflictDoNothing()
    return { ok: true }
  }
  @Post('statement')
  async upload(@Headers('authorization') auth: string, @Body() body: unknown) {
    const { id } = await current(auth)
    const input = z
      .strictObject({
        csv: z.string().max(500000),
        account: z.string().regex(/^\d{4}$/),
        confirm: z.boolean(),
      })
      .safeParse(body)
    if (!input.success)
      throw new BadRequestException('Enter the last four account digits and choose a CSV under 500 KB.')
    const rows = statement(input.data.csv, input.data.account)
    if (!input.data.confirm) return { rows }
    const saved = await db
      .insert(entries)
      .values(rows.map((row) => ({ ...row, memberId: id })))
      .onConflictDoNothing()
      .returning({ id: entries.id })
    return { added: saved.length, existing: rows.length - saved.length }
  }
}
