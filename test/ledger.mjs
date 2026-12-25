import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { inboxLines } from '../apps/api/dist/sms/filter.js'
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
  const sms = { kind: 'SMS', data: sample('alerts.txt').trim(), account: '4821', confirm: true }
  const body = 'A/c XX4821 deposited INR 700 Ref D001'
  const timestamp = Date.parse('2026-12-20T19:30:00Z')
  const messages = ['AD-CANBNK-S', 'VM-JIOSMS', 'AX-HDFCBKFAKE', '', '9876543210'].map((sender) => ({
    sender,
    body,
    timestamp,
  }))
  const valid = inboxLines(messages)
  assert.deepEqual(valid, [`[AD-CANBNK-S] ${body} on 2026-12-21`])
  const mixed = [
    ...valid,
    `[VM-AIRTEL] ${sms.data}`,
    `[AD-FAKE] ${sms.data}`,
    `[VM-SBIINB-T] Cashback ${sms.data}`,
    `[AD-ICICIB] ${sms.data} OTP`,
    '[AD-HDFCBK] Avl bal INR 700',
  ]
  const preview = await call('imports', { ...sms, confirm: false, data: mixed.join('\n') })
  assert.deepEqual(
    preview.rows.map((r) => [r.reference, r.paise]),
    [['D001', 70000]],
  )
  const statement = { ...sms, kind: 'CSV', data: sample('reconciliation.csv') }
  assert.equal((await call('imports', sms)).added, 1)
  await assert.rejects(
    call('imports', { ...statement, data: statement.data.replace('9400', '9401') }),
    /400/,
  )
  const uncertain = { ...statement, data: statement.data.replace('T001', 'X001') }
  assert.equal((await call('imports', { ...uncertain, confirm: false })).rows[0].candidates.length, 1)
  await assert.rejects(call('imports', uncertain), /400/)
  assert.equal((await call('ledger')).rows.length, 1)
  const results = await Promise.all([call('imports', statement), call('imports', statement)])
  assert.equal(results[0].added + results[1].added, 1)
  assert.equal((await call('imports', statement)).added, 0)
  const data = await call('ledger')
  assert.equal(data.spent, 240000)
  assert.equal(data.rows.filter((r) => r.verified).length, 2)
  const debit = data.rows.find((r) => r.paise < 0).id,
    credit = data.rows.find((r) => r.paise > 0).id
  const pair = { debit, credit, kind: 'Reimbursement' }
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
  if (process.env.TEST_PDF) {
    const preview = await call(
      'imports',
      { account: '4821', kind: 'PDF', data: readFileSync(process.env.TEST_PDF).toString('base64') },
      tokens[1],
    )
    assert.deepEqual(
      preview.rows.map((r) => r.paise),
      [-240000, 180000],
    )
  }
  console.log('PASS reconciliation, isolation, linked spending, multilingual totals, plans and forecast')
} finally {
  for (const token of tokens) await call('account', undefined, token, 'DELETE')
}
