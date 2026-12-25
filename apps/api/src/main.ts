import 'reflect-metadata'
import { Module, Catch, ArgumentsHost } from '@nestjs/common'
import { ZodError } from 'zod'
import { Imports } from './imports'
import { Finance } from './finance'
import { NestFactory } from '@nestjs/core'
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify'
import rateLimit from '@fastify/rate-limit'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import { Accounts, db } from './accounts'
import { Ledger } from './ledger'
import { Sms } from './sms/controller'

@Catch(ZodError)
class Validation {
  catch(_: ZodError, host: ArgumentsHost) {
    host
      .switchToHttp()
      .getResponse()
      .status(400)
      .send({ message: 'Check the required fields, dates and amounts.' })
  }
}
@Module({ controllers: [Accounts, Ledger, Imports, Finance, Sms] })
class Valam {}

async function listen() {
  if (!process.env.DATABASE_URL)
    throw Error('Set DATABASE_URL or run npm run dev from the repository root.')
  await migrate(db, { migrationsFolder: './migrations' })
  const api = await NestFactory.create<NestFastifyApplication>(
    Valam,
    new FastifyAdapter({ bodyLimit: 8000000 }),
    {
      logger: ['error', 'warn'],
    },
  )
  api.enableCors({ origin: ['http://localhost:8082', 'http://127.0.0.1:8082'] })
  api.useGlobalFilters(new Validation())
  await api.register(rateLimit, { max: 100, timeWindow: 60000 })
  await api.listen(3200, process.env.HOST || '127.0.0.1')
  console.log('Valam API ready on port 3200')
}
void listen()
