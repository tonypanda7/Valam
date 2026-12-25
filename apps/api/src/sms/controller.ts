import { Body, Controller, Get, Headers, Post } from '@nestjs/common'
import { z } from 'zod'
import { current } from '../accounts'
import { jobs } from './events'
import { syncSmsForUser } from './smsSyncService'
import { fail } from '../imports'

const input = z.object({
  messages: z
    .array(
      z.object({
        smsId: z.string().min(1).max(100),
        smsBody: z.string().min(1).max(16000),
        sender: z.string().min(1).max(100),
        timeStamp: z.int().positive().max(8640000000000000),
      }),
    )
    .min(1)
    .max(2000),
})

@Controller('sms')
export class Sms {
  @Get('status')
  async status(@Headers('authorization') auth: string) {
    const { id } = await current(auth)
    return {
      ...(jobs.get(id) ?? { running: false, success: 0, skipped: 0, failed: 0 }),
    }
  }
  @Post('sync')
  async sync(@Headers('authorization') auth: string, @Body() body: unknown) {
    const { id } = await current(auth)
    const { messages } = input.parse(body)
    if (!process.env.SARVAM_API_KEY) fail('Configure SARVAM_API_KEY on the Valam server.')
    const existing = jobs.get(id)
    if (existing?.running) return existing
    const status = { running: true, success: 0, skipped: 0, failed: 0 }
    jobs.set(id, status)
    void syncSmsForUser(id, messages)
      .then(({ success, skipped, failed }) => {
        Object.assign(status, { success, skipped, failed })
      })
      .catch(() => {
        status.failed = messages.length - status.success
      })
      .finally(() => {
        status.running = false
        setTimeout(() => {
          if (jobs.get(id) === status) jobs.delete(id)
        }, 3600000).unref()
      })
    return status
  }
}
