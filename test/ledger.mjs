import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { isBankAlert } from '../apps/api/dist/sms/filter.js'
// Run the original sync service against the development database, replacing only
// the model transport so the regression suite never spends Sarvam credits.
const require = createRequire(import.meta.url)
const password = readFileSync(new URL('../apps/api/.local/key', import.meta.url), 'utf8')
process.env.DATABASE_URL = `postgres://ledger:${password}@127.0.0.1:55440/postgres`
const { db } = require('../apps/api/dist/accounts.js')
const { syncSmsForUser, isSMS } = require('../apps/api/dist/sms/smsSyncService.js')
const finance = require('../apps/api/dist/finance.js')
let calls = 0
finance.sarvam = async (path, request) => {
  assert.equal(path, 'v2/chat/completions')
  assert.equal(request.model, 'sarvam-105b')
  calls++
  const prompt = request.messages[0].content
  const result = prompt.includes('SMS messages:')
    ? {
        results: [
          {
            id: '1',
            type: 'EXPENSE',
            amount: 240000,
            accountNumber: '4821',
            bankName: null,
            description: 'Campus Cafe',
            dateTime: null,
            balance: null,
          },
        ],
      }
    : { category: 'FOOD', confidence: 0.99 }
  return { choices: [{ message: { content: JSON.stringify(result) } }] }
}
const tokens = []
async function call(path, body, token = tokens[0], method = body ? 'POST' : 'GET') {
  const r = await fetch('http://127.0.0.1:3200/' + path, {
    method,
    headers: {
      authorization: 'Bearer ' + token,
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: JSON.stringify(body),
  })
  const result = await r.json()
  if (!r.ok) throw Error(`${r.status} ${result.message}`)
  return result
}
try {
  for (let i = 0; i < 2; i++)
    tokens.push(
      (
        await call('account/create', {
          name: 'Synthetic',
          email: `${randomUUID()}@example.org`,
          password: randomUUID(),
        })
      ).token,
    )
  const today = new Date(Date.now() + 19800000).toISOString().slice(0, 10)
  const sample = (name) =>
    readFileSync(new URL('../examples/' + name, import.meta.url), 'utf8').replace(/2026-12-2[12]/g, today)
  const { id } = await call('account')
  const messages = ['AD-CANBNK-S', 'VM-JIOSMS', 'AX-HDFCBKFAKE', 'AD-ICICIB'].map((sender, i) => ({
    smsId: String(i + 1),
    sender,
    timeStamp: Date.now(),
    smsBody: 'Acct XX4821 Dr. INR 2400 to Campus Cafe' + (i === 3 ? ' OTP' : ''),
  }))
  for (const m of messages) assert.equal(isBankAlert(m.sender, m.smsBody), isSMS(m.sender, m.smsBody))
  const first = await syncSmsForUser(id, messages)
  assert.equal(first.success, 1)
  assert.equal(first.skipped, 3)
  assert.equal((await syncSmsForUser(id, messages)).skipped, 4)
  assert.equal(calls, 2)
  const statement = { account: '4821', confirm: true, kind: 'CSV', data: sample('reconciliation.csv') }
  await assert.rejects(
    call('imports', { ...statement, data: statement.data.replace('9400', '9401') }),
    /400/,
  )
  const uncertain = { ...statement, data: statement.data.replace('T001', 'X001') }
  assert.equal((await call('imports', { ...uncertain, confirm: false })).rows[0].candidates.length, 1)
  await assert.rejects(call('imports', uncertain), /400/)
  assert.equal((await call('ledger')).rows.length, 1)
  statement.choices = { T001: (await call('ledger')).rows[0].id }
  const results = await Promise.all([call('imports', statement), call('imports', statement)])
  assert.equal(results[0].added + results[1].added, 1)
  assert.equal((await call('imports', statement)).added, 0)
  const data = await call('ledger')
  assert.equal(data.spent, 240000)
  assert.equal(data.rows.filter((r) => r.verified).length, 2)
  const debit = data.rows.find((r) => r.paise < 0).id,
    credit = data.rows.find((r) => r.paise > 0).id
  const pair = { debit, credit, kind: 'Reimbursement' }
  await assert.rejects(
    call('ledger/correct', { id: debit, category: 'OTHER', apply: true }, tokens[1]),
    /400/,
  )
  await assert.rejects(call('ledger/link', pair, tokens[1]), /400/)
  await assert.rejects(call('ledger/link', { ...pair, kind: 'Transfer' }), /400/)
  await call('ledger/link', pair)
  await assert.rejects(call('ledger/link', pair), /400/)
  assert.equal((await call('ledger')).spent, 60000)
  assert.equal((await call('ledger')).received, 0)
  for (const question of ['Food spending this month', 'இந்த மாத செலவு', 'इस महीने का खर्च']) {
    const answer = await call('finance/query', { question })
    assert.equal(answer.total, 60000)
    assert.deepEqual(
      answer.rows.map((r) => r.id),
      [debit],
    )
  }
  assert.equal((await call('ledger', undefined, tokens[1])).rows.length, 0)
  await call('ledger/plan', {
    action: 'create',
    kind: 'Bill',
    name: 'Rent',
    amount: 100000,
    due: today,
    frequency: 'Monthly',
  })
  const forecast = await call('finance/forecast', { balance: 940000, purchase: 50000 })
  assert.equal(forecast.expected, 730000)
  await call('ledger/plan', { action: 'create', kind: 'Goal', name: 'Trip', amount: 500000 })
  const goal = (await call('ledger')).plans.find((g) => g.kind === 'Goal')
  await call('ledger/plan', { action: 'complete', id: goal.id, amount: 50000 })
  assert.equal((await call('ledger')).plans.find((g) => g.id === goal.id).saved, 50000)
  await call('ledger/link', { ...pair, kind: 'Unlink' })
  assert.equal((await call('ledger')).spent, 240000)
  const history = (await call('ledger')).history
  for (const batch of history.filter((b) => b.kind === 'CSV'))
    await call('imports/remove', { id: batch.id })
  const retained = await call('ledger')
  assert.equal(retained.rows.length, 1)
  assert.equal(retained.rows[0].verified, false)
  assert.equal(retained.accounts[0].balance, null)
  await call('ledger/plan', {
    action: 'create',
    kind: 'Bill',
    name: 'Weekly',
    amount: 35000,
    due: '2026-12-29',
    frequency: 'Weekly',
  })
  const weekly = (await call('ledger')).plans.find((p) => p.name === 'Weekly')
  await call('ledger/plan', { action: 'complete', id: weekly.id })
  assert.equal((await call('ledger')).plans.find((p) => p.id === weekly.id).due, '2027-01-05')
  await call('ledger/plan', { action: 'complete', id: goal.id, amount: 10000, note: 'Deposit' })
  assert.equal(
    (await call('ledger')).plans.find((p) => p.id === goal.id).contributions[0].note,
    'Deposit',
  )
  await assert.rejects(
    call('imports', { kind: 'PDF', account: '4821', data: Buffer.from('not a PDF').toString('base64') }),
    (e) => /400/.test(e.message) && !/password/i.test(e.message),
  )
  const branch = new URL('../examples/branch-layout.pdf', import.meta.url)
  for (const file of [
    new URL('../examples/statement.pdf', import.meta.url),
    branch,
    process.env.TEST_PDF,
  ].filter(Boolean)) {
    const preview = await call(
      'imports',
      { account: '4821', kind: 'PDF', data: readFileSync(file).toString('base64') },
      tokens[1],
    )
    assert.deepEqual(
      preview.rows.map((r) => r.paise),
      [-240000, 180000],
    )
    if (file === branch) {
      assert.match(preview.rows[0].merchant, /DEMO CAFE.*Food/)
      assert.equal(preview.rows[1].reference, '100000000002')
      assert.equal(preview.rows[1].balance, 940000)
      await call('imports', {
        kind: 'PDF',
        account: '7890',
        data: readFileSync(file).toString('base64'),
        confirm: true,
      })
      const imported = (await call('ledger')).rows.filter((r) => r.account === '7890')
      assert.deepEqual(
        imported.map((r) => r.merchant),
        ['DEMO FRIEND', 'DEMO CAFE'],
      )
      await call('ledger/correct', { id: imported[1].id, category: 'FOOD', apply: false })
      assert.equal(
        (await call('ledger')).rows.find((r) => r.id === imported[1].id).classification.needsReview,
        false,
      )
    }
  }
  // Reproduce the original truncated batch and first failed single retry.
  // Only that alert may fail; all other batches must still be processed.
  const alerts = Array.from({ length: 134 }, (_, i) => ({
    smsId: String(i + 1),
    sender: 'AD-CANBNK-S',
    timeStamp: Date.now(),
    smsBody: `INR ${i + 1} debited`,
  }))
  const transaction = (id) => ({
    id,
    type: 'EXPENSE',
    description: String(id),
    amount: Number(id) * 100,
    accountNumber: '4821',
  })
  finance.sarvam = async (_path, req) => {
    const prompt = req.messages[0].content
    const ids = [...prompt.matchAll(/\(id: (\d+), sender:/g)].map((m) => m[1])
    if (ids.includes('1') || prompt.includes('SMS: INR 1 debited'))
      return { choices: [{ finish_reason: 'length', message: { content: null } }] }
    const result = ids.length ? { results: ids.map(transaction) } : transaction('2')
    return { choices: [{ message: { content: JSON.stringify(result) } }] }
  }
  const second = (await call('account', undefined, tokens[1])).id
  const partial = await syncSmsForUser(second, alerts)
  assert.deepEqual([partial.success, partial.failed, partial.skipped], [133, 1, 0])
  assert.equal((await call('ledger', undefined, tokens[1])).rows.length, 133)
  finance.sarvam = async () => ({
    choices: [{ message: { content: JSON.stringify({ results: [transaction('1')] }) } }],
  })
  const retry = await syncSmsForUser(second, alerts)
  assert.deepEqual([retry.success, retry.failed, retry.skipped], [1, 0, 133])
  console.log('PASS reconciliation, isolation, linked spending, multilingual totals, plans and forecast')
} finally {
  for (const token of tokens) await call('account', undefined, token, 'DELETE')
  await db.$client.end()
}
