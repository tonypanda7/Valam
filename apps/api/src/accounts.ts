import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  Headers,
  Patch,
  Post,
  UnauthorizedException,
} from '@nestjs/common'
import { and, eq, gt } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/node-postgres'
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { z } from 'zod'
import { members, sessions } from './schema'
import { createTransport } from 'nodemailer'

export const db = drizzle(process.env.DATABASE_URL!)
const derive = promisify(scrypt)
const fields = {
  id: members.id,
  name: members.name,
  email: members.email,
  reviewTime: members.reviewTime,
  onboardedAt: members.onboardedAt,
  monthlyLimit: members.monthlyLimit,
  settings: members.settings,
}
const credentials = z.object({
  email: z.email().max(254).toLowerCase(),
  password: z.string().min(8).max(128),
})
function digest(token: string) {
  return createHash('sha256').update(token).digest('hex')
}
function sessionKey(auth?: string) {
  if (!auth?.startsWith('Bearer ')) throw new UnauthorizedException()
  return digest(auth.slice(7))
}
export async function current(auth: string) {
  const [user] = await db
    .select(fields)
    .from(sessions)
    .innerJoin(members, eq(sessions.memberId, members.id))
    .where(and(eq(sessions.digest, sessionKey(auth)), gt(sessions.expiresAt, new Date())))
  if (!user) throw new UnauthorizedException()
  return user
}
async function signIn(memberId: string) {
  const token = randomBytes(32).toString('hex')
  await db
    .insert(sessions)
    .values({ memberId, digest: digest(token), expiresAt: new Date(Date.now() + 30 * 86400000) })
  return { token }
}

@Controller('account')
export class Accounts {
  @Post('forgot')
  async forgot(@Body() body: unknown) {
    const { email } = credentials.pick({ email: true }).parse(body)
    if (!process.env.SMTP_URL || !process.env.MAIL_FROM)
      throw new BadRequestException('Password recovery needs email configured on this server.')
    const code = randomBytes(16).toString('hex')
    const [user] = await db
      .update(members)
      .set({ resetDigest: digest(code), resetExpires: new Date(Date.now() + 900000) })
      .where(eq(members.email, email))
      .returning({ id: members.id })
    if (user)
      void createTransport(process.env.SMTP_URL)
        .sendMail({
          from: process.env.MAIL_FROM,
          to: email,
          subject: 'Valam password reset',
          text: `Paste this code within 15 minutes: ${code}`,
        })
        .catch(() => console.error('Password recovery delivery failed'))
    return { ok: true }
  }
  @Post('reset')
  async reset(@Body() body: unknown) {
    const { email, password, code } = credentials
      .extend({ code: z.string().trim().length(32) })
      .parse(body)
    const salt = randomBytes(16).toString('hex')
    const key = (await derive(password, salt, 64)) as Buffer
    await db.transaction(async (tx) => {
      const [user] = await tx
        .update(members)
        .set({ resetDigest: null, resetExpires: null, passwordHash: `${salt}:${key.toString('hex')}` })
        .where(
          and(
            eq(members.email, email),
            eq(members.resetDigest, digest(code)),
            gt(members.resetExpires, new Date()),
          ),
        )
        .returning({ id: members.id })
      if (!user) throw new BadRequestException('Invalid or expired reset code.')
      await tx.delete(sessions).where(eq(sessions.memberId, user.id))
    })
    return { ok: true }
  }
  @Post('create')
  async create(@Body() body: unknown) {
    const input = credentials.extend({ name: z.string().trim().min(1).max(70) }).safeParse(body)
    if (!input.success)
      throw new BadRequestException('Enter a name, valid email and at least 8 password characters.')
    const { name, email, password } = input.data
    const salt = randomBytes(16).toString('hex')
    const key = (await derive(password, salt, 64)) as Buffer
    const [member] = await db
      .insert(members)
      .values({ name, email, passwordHash: `${salt}:${key.toString('hex')}` })
      .onConflictDoNothing()
      .returning({ id: members.id })
    if (!member) throw new ConflictException('That email is already registered.')
    return signIn(member.id)
  }
  @Post('login')
  async login(@Body() body: unknown) {
    const input = credentials.safeParse(body)
    const error = new UnauthorizedException('Incorrect email or password.')
    if (!input.success) throw error
    const [member] = await db.select().from(members).where(eq(members.email, input.data.email))
    const [salt, stored] = member?.passwordHash.split(':') ?? ['unused', '']
    const key = (await derive(input.data.password, salt, 64)) as Buffer
    if (!member || !timingSafeEqual(key, Buffer.from(stored, 'hex'))) throw error
    return signIn(member.id)
  }
  @Get()
  profile(@Headers('authorization') auth: string) {
    return current(auth)
  }
  @Patch()
  async preferences(@Headers('authorization') auth: string, @Body() body: unknown) {
    const { id } = await current(auth)
    const input = z
      .union([
        z.strictObject({ reviewTime: z.iso.time({ precision: -1 }).nullable() }),
        z.strictObject({ monthlyLimit: z.int().min(1).max(999999999) }),
        z.strictObject({
          settings: z.strictObject({
            language: z.enum(['en-IN', 'ta-IN', 'hi-IN']),
            ai: z.boolean(),
            voice: z.boolean(),
            documents: z.boolean(),
          }),
        }),
      ])
      .safeParse(body)
    if (!input.success) throw new BadRequestException('Check the time or amount.')
    const data = input.data
    const [profile] = await db
      .update(members)
      .set('reviewTime' in data ? { ...data, onboardedAt: new Date() } : data)
      .where(eq(members.id, id))
      .returning(fields)
    return profile
  }
  @Delete('session')
  async logout(@Headers('authorization') auth: string) {
    await db.delete(sessions).where(eq(sessions.digest, sessionKey(auth)))
    return { ok: true }
  }
  @Delete()
  async erase(@Headers('authorization') auth: string) {
    const { id } = await current(auth)
    await db.delete(members).where(eq(members.id, id))
    return { ok: true }
  }
}
