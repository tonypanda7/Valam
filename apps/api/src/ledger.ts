import { Body, Controller, Get, Headers, Post } from '@nestjs/common'
import { and, desc, eq, sql } from 'drizzle-orm'
import { z } from 'zod'
import { current, db } from './accounts'
import { banks, batches, entries, evidence, links, milestones, plans, rules } from './schema'
import { day, fail, lock } from './imports'
import { extractIdentifier, UserUpdateCategory } from './sms/classificationServices'

import { counterparty } from './counterparty'

const amount = z
  .int()
  .min(-999999999)
  .max(999999999)
  .refine((n) => n !== 0)
const label = z.string().trim().min(1).max(120)
export async function ledger(id: string) {
  const rows = await db
    .select()
    .from(entries)
    .where(eq(entries.memberId, id))
    .orderBy(desc(entries.recordedAt), desc(entries.id))
  const pairs = await db
    .select({ ...{ debit: links.debit, credit: links.credit, kind: links.kind }, amount: entries.paise })
    .from(links)
    .innerJoin(entries, eq(entries.id, links.credit))
    .where(eq(links.memberId, id))
  const sources = await db.select().from(evidence).where(eq(evidence.memberId, id))
  const verified = new Set(sources.filter((s) => s.kind !== 'SMS').map((s) => s.entryId))
  const related = new Map<string, typeof pairs>()
  for (const p of pairs)
    for (const id of [p.credit, p.debit]) related.set(id, [...(related.get(id) ?? []), p])
  return rows.map((row) => {
    const joined = related.get(row.id) ?? []
    const offset = joined.reduce((n, p) => n + p.amount, 0)
    return {
      ...row,
      merchant: row.source === 'Cash' ? row.merchant : counterparty(row.merchant),
      narration: row.source === 'Cash' ? undefined : row.merchant,
      day: day(row.recordedAt),
      pairs: joined,
      net: row.paise < 0 && row.smsType !== 'TRANSFER' ? -row.paise - offset : 0,
      income: row.paise > 0 && !joined.length ? row.paise : 0,
      verified: verified.has(row.id),
    }
  })
}
@Controller('ledger')
export class Ledger {
  @Get()
  async summary(@Headers('authorization') auth: string) {
    const { id } = await current(auth)
    const rows = await ledger(id),
      monthly = rows.filter((r) => r.day.startsWith(day().slice(0, 7)))
    const history = await db
      .select({
        id: batches.id,
        account: batches.account,
        kind: batches.kind,
        first: batches.first,
        last: batches.last,
        checked: batches.checked,
        count: batches.count,
        matched: batches.matched,
        added: batches.added,
      })
      .from(batches)
      .where(eq(batches.memberId, id))
      .orderBy(desc(batches.createdAt))
    const accounts = await db.select().from(banks).where(eq(banks.memberId, id))
    const goals = await db.select().from(plans).where(eq(plans.memberId, id)).orderBy(plans.due)
    const progress = await db
      .select({ item: milestones })
      .from(milestones)
      .innerJoin(plans, eq(plans.id, milestones.planId))
      .where(eq(plans.memberId, id))
      .orderBy(desc(milestones.createdAt))
    return {
      rows,
      history,
      accounts,
      plans: goals.map((g) => {
        const contributions = progress.map((p) => p.item).filter((p) => p.planId === g.id)
        return { ...g, contributions, saved: contributions.reduce((sum, p) => sum + p.amount, 0) }
      }),
      spent: monthly.reduce((n, r) => n + r.net, 0),
      received: monthly.reduce((n, r) => n + r.income, 0),
      gross: monthly.reduce((n, r) => n - Math.min(0, r.paise), 0),
    }
  }
  @Post('cash')
  async cash(@Headers('authorization') auth: string, @Body() body: unknown) {
    const { id: memberId } = await current(auth)
    const data = z
      .object({
        merchant: label,
        category: label,
        paise: amount,
        sourceKey: z.uuid(),
        account: z
          .string()
          .regex(/^\d{4}$/)
          .optional(),
        note: z.string().max(500).optional(),
        transfer: z.boolean().optional(),
      })
      .parse(body)
    const { transfer, ...fields } = data
    if (
      data.account &&
      !(
        await db
          .select()
          .from(banks)
          .where(and(eq(banks.memberId, memberId), eq(banks.suffix, data.account)))
      ).length
    )
      fail('Account unavailable.')
    await db
      .insert(entries)
      .values({ ...fields, source: 'Cash', memberId, smsType: transfer ? 'TRANSFER' : null })
      .onConflictDoNothing()
    return { ok: true }
  }
  @Post('correct')
  async correct(@Headers('authorization') auth: string, @Body() body: unknown) {
    const { id: memberId } = await current(auth)
    const { id, category, apply } = z
      .object({ id: z.uuid(), category: label, apply: z.boolean() })
      .parse(body)
    const [row] = await db
      .select()
      .from(entries)
      .where(and(eq(entries.memberId, memberId), eq(entries.id, id)))
    if (!row) fail('Entry unavailable.')
    return UserUpdateCategory(memberId, category, id, apply)
  }
  @Post('remove-bank')
  async removeBank(@Headers('authorization') auth: string, @Body() body: unknown) {
    const { id: memberId } = await current(auth)
    const { suffix } = z.object({ suffix: z.string().regex(/^\d{4}$/) }).parse(body)
    return db.transaction(async (tx) => {
      await lock(tx, memberId)
      if (
        (
          await tx
            .select()
            .from(entries)
            .where(and(eq(entries.memberId, memberId), eq(entries.account, suffix)))
            .limit(1)
        ).length
      )
        fail('Account has transactions.')
      await tx.delete(banks).where(and(eq(banks.memberId, memberId), eq(banks.suffix, suffix)))
      return { ok: true }
    })
  }
  @Post('edit')
  async edit(@Headers('authorization') auth: string, @Body() body: unknown) {
    const { id: memberId } = await current(auth)
    const { id, remove, remember, ...fields } = z
      .object({
        id: z.uuid(),
        remove: z.boolean().optional(),
        remember: z.boolean().optional(),
        merchant: label,
        category: label,
        note: z.string().max(500),
        paise: amount,
      })
      .parse(body)
    return db.transaction(async (tx) => {
      await lock(tx, memberId)
      const owned = and(eq(entries.memberId, memberId), eq(entries.id, id))
      const [row] = await tx.select().from(entries).where(owned)
      if (!row) fail('Entry unavailable.')
      if (remove || fields.paise !== row.paise) {
        if (row.source !== 'Cash') fail('Statement and SMS amounts are read-only.')
        const [pair] = await tx
          .select()
          .from(links)
          .where(sql`${links.debit}=${id} or ${links.credit}=${id}`)
        if (pair) fail('Unlink this payment first.')
      }
      if (remove) await tx.delete(entries).where(owned)
      else {
        await tx
          .update(entries)
          .set({
            ...fields,
            merchant:
              row.source !== 'Cash' && fields.merchant === counterparty(row.merchant)
                ? row.merchant
                : fields.merchant,
            ...(fields.category !== row.category
              ? { classification: { categorySource: 'MANUAL', needsReview: false } }
              : {}),
          })
          .where(owned)
        if (remember)
          await tx
            .insert(rules)
            .values({
              memberId,
              merchant: row.smsId ? extractIdentifier(row.merchant) : row.merchant.toLowerCase(),
              category: fields.category,
            })
            .onConflictDoUpdate({
              target: [rules.memberId, rules.merchant],
              set: { category: fields.category, origin: 'MANUAL' },
            })
      }
      return { ok: true }
    })
  }
  @Post('link')
  async link(@Headers('authorization') auth: string, @Body() body: unknown) {
    const { id: memberId } = await current(auth)
    const { debit, credit, kind } = z
      .object({
        debit: z.uuid(),
        credit: z.uuid(),
        kind: z.enum(['Refund', 'Reimbursement', 'Transfer', 'Unlink']),
      })
      .parse(body)
    return db.transaction(async (tx) => {
      await lock(tx, memberId)
      if (kind === 'Unlink')
        await tx
          .delete(links)
          .where(and(eq(links.memberId, memberId), eq(links.credit, credit), eq(links.debit, debit)))
      else {
        const rows = await tx
          .select()
          .from(entries)
          .where(and(eq(entries.memberId, memberId), sql`${entries.id} in (${debit},${credit})`))
        const d = rows.find((r) => r.id === debit),
          c = rows.find((r) => r.id === credit)
        const existing = await tx
          .select({ amount: entries.paise, credit: links.credit })
          .from(links)
          .innerJoin(entries, eq(links.credit, entries.id))
          .where(
            and(eq(links.memberId, memberId), sql`${links.debit}=${debit} or ${links.credit}=${credit}`),
          )
        if (
          !d ||
          !c ||
          c.paise <= 0 ||
          existing.some((e) => e.credit === credit) ||
          existing.reduce((n, e) => n + e.amount, c.paise) > -d.paise ||
          (kind === 'Transfer' && c.paise !== -d.paise)
        )
          fail('Choose an unlinked credit within the remaining expense. Transfers must match exactly.')
        await tx.insert(links).values({ memberId, debit, credit, kind })
      }
      return { ok: true }
    })
  }
  @Post('plan')
  async plan(@Headers('authorization') auth: string, @Body() body: unknown) {
    const { id: memberId } = await current(auth)
    const positive = z.int().positive().max(999999999)
    const input = z
      .discriminatedUnion('action', [
        z.object({
          action: z.literal('create'),
          kind: z.enum(['Goal', 'Bill', 'Budget']),
          name: label,
          amount: positive,
          due: z.iso.date().optional(),
          frequency: z.enum(['Once', 'Daily', 'Weekly', 'Monthly', 'Yearly']).optional(),
          emoji: z.string().max(32).optional(),
          description: z.string().max(500).optional(),
          reminder: z.int().min(0).max(30).optional(),
        }),
        z.object({ action: z.literal('remove'), id: z.uuid() }),
        z.object({ action: z.literal('update'), id: z.uuid(), amount: positive }),
        z.object({
          action: z.literal('complete'),
          id: z.uuid(),
          amount: positive.optional(),
          note: z.string().max(500).optional(),
        }),
      ])
      .parse(body)
    return db.transaction(async (tx) => {
      await lock(tx, memberId)
      if (input.action === 'create') {
        const { action, ...fields } = input
        if (fields.kind === 'Bill' && !fields.due) fail('Set a bill date.')
        await tx.insert(plans).values({ ...fields, memberId })
      } else {
        const owned = and(eq(plans.id, input.id), eq(plans.memberId, memberId))
        const [plan] = await tx.select().from(plans).where(owned)
        if (!plan) fail('Plan unavailable.')
        if (input.action === 'remove') await tx.delete(plans).where(owned)
        else if (input.action === 'update')
          await tx.update(plans).set({ amount: input.amount }).where(owned)
        else if (plan.kind === 'Goal' && input.amount)
          await tx.insert(milestones).values({ planId: plan.id, amount: input.amount, note: input.note })
        else if (plan.kind === 'Bill' && !plan.completed)
          await tx
            .update(plans)
            .set(
              plan.frequency && plan.frequency !== 'Once'
                ? {
                    due: sql`(${plans.due}+${({ Daily: '1 day', Weekly: '7 days', Monthly: '1 month', Yearly: '1 year' } as Record<string, string>)[plan.frequency]}::interval)::date`,
                  }
                : { completed: true },
            )
            .where(owned)
        else fail('Check plan details.')
      }
      return { ok: true }
    })
  }
}
