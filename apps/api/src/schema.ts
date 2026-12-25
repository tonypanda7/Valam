import {
  pgTable,
  uuid,
  text,
  timestamp,
  integer,
  bigint,
  index,
  unique,
  check,
  date,
  boolean,
  jsonb,
} from 'drizzle-orm/pg-core'
import { sql } from 'drizzle-orm'

export const members = pgTable('members', {
  id: uuid().primaryKey().defaultRandom(),
  email: text().notNull().unique(),
  name: text().notNull(),
  passwordHash: text('password_hash').notNull(),
  reviewTime: text('review_time'),
  onboardedAt: timestamp('onboarded_at', { withTimezone: true }),
  monthlyLimit: integer('monthly_limit'),
  resetDigest: text('reset_digest'),
  resetExpires: timestamp('reset_expires', { withTimezone: true }),
  settings: jsonb()
    .$type<{ language: string; ai: boolean; voice: boolean; documents: boolean }>()
    .notNull()
    .default({ language: 'en-IN', ai: false, voice: false, documents: false }),
})

export const sessions = pgTable('sessions', {
  digest: text().primaryKey(),
  memberId: uuid('member_id')
    .notNull()
    .references(() => members.id, { onDelete: 'cascade' }),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
})

export const entries = pgTable(
  'entries',
  {
    id: uuid().primaryKey().defaultRandom(),
    memberId: uuid('member_id')
      .notNull()
      .references(() => members.id, { onDelete: 'cascade' }),
    sourceKey: text('source_key').notNull(),
    source: text().notNull(),
    account: text(),
    reference: text(),
    smsId: text('sms_id'),
    smsType: text('sms_type'),
    classification: jsonb().$type<{
      categorySource?: string
      categoryConfidence?: number
      needsReview?: boolean
      reviewReason?: string | null
    }>(),
    note: text(),
    merchant: text().notNull(),
    category: text().notNull(),
    paise: bigint({ mode: 'number' }).notNull(),
    recordedAt: timestamp('recorded_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index('timeline').on(t.memberId, t.recordedAt, t.id),
    unique('once_per_member').on(t.memberId, t.sourceKey),
    unique('sms_per_member').on(t.memberId, t.smsId),
    check('amount_bounds', sql`${t.paise} between -5000000000 and 5000000000 and ${t.paise} <> 0`),
  ],
)

const owner = () =>
  uuid('member_id')
    .notNull()
    .references(() => members.id, { onDelete: 'cascade' })
const created = () => timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
export const banks = pgTable(
  'banks',
  {
    id: uuid().defaultRandom().primaryKey(),
    memberId: owner(),
    name: text().notNull(),
    suffix: text().notNull(),
    balance: bigint({ mode: 'number' }),
    asOf: date('as_of'),
  },
  (t) => [unique().on(t.memberId, t.suffix)],
)

export const batches = pgTable(
  'batches',
  {
    id: uuid().defaultRandom().primaryKey(),
    memberId: owner(),
    account: text().notNull(),
    kind: text().notNull(),
    encrypted: text().notNull(),
    first: date().notNull(),
    last: date().notNull(),
    count: integer().notNull(),
    checked: boolean().notNull(),
    matched: integer(),
    added: integer(),
    createdAt: created(),
    confirmedAt: timestamp('confirmed_at', { withTimezone: true }),
  },
  (t) => [index().on(t.memberId, t.createdAt)],
)
export const evidence = pgTable(
  'evidence',
  {
    memberId: owner(),
    batchId: uuid('batch_id')
      .notNull()
      .references(() => batches.id, { onDelete: 'cascade' }),
    entryId: uuid('entry_id')
      .notNull()
      .references(() => entries.id, { onDelete: 'cascade' }),
    fingerprint: text().notNull(),
    kind: text().notNull(),
  },
  (t) => [
    unique().on(t.batchId, t.entryId),
    index().on(t.memberId, t.fingerprint),
    index().on(t.entryId),
  ],
)
export const links = pgTable(
  'links',
  {
    memberId: owner(),
    debit: uuid()
      .notNull()
      .references(() => entries.id, { onDelete: 'cascade' }),
    credit: uuid()
      .primaryKey()
      .references(() => entries.id, { onDelete: 'cascade' }),
    kind: text().notNull(),
    createdAt: created(),
  },
  (t) => [index().on(t.memberId, t.debit)],
)
export const rules = pgTable(
  'rules',
  {
    memberId: owner(),
    merchant: text().notNull(),
    category: text().notNull(),
    origin: text().notNull().default('MANUAL'),
    useCount: integer('use_count').notNull().default(1),
  },
  (t) => [unique().on(t.memberId, t.merchant)],
)
export const plans = pgTable(
  'plans',
  {
    id: uuid().defaultRandom().primaryKey(),
    memberId: owner(),
    kind: text().notNull(),
    name: text().notNull(),
    amount: integer().notNull(),
    due: date(),
    frequency: text(),
    emoji: text(),
    description: text(),
    reminder: integer().notNull().default(1),
    completed: boolean().notNull().default(false),
    createdAt: created(),
  },
  (t) => [index().on(t.memberId, t.kind)],
)
export const milestones = pgTable('milestones', {
  note: text(),
  id: uuid().defaultRandom().primaryKey(),
  planId: uuid('plan_id')
    .notNull()
    .references(() => plans.id, { onDelete: 'cascade' }),
  amount: integer().notNull(),
  createdAt: created(),
})
