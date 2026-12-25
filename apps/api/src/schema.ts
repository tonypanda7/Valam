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
    merchant: text().notNull(),
    category: text().notNull(),
    paise: bigint({ mode: 'number' }).notNull(),
    recordedAt: timestamp('recorded_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index('timeline').on(t.memberId, t.recordedAt, t.id),
    unique('once_per_member').on(t.memberId, t.sourceKey),
    check('amount_bounds', sql`${t.paise} between -999999999 and 999999999 and ${t.paise} <> 0`),
  ],
)
