import { BadRequestException } from '@nestjs/common'
import { createHash } from 'node:crypto'
import { dirname, sep } from 'node:path'
import { z } from 'zod'

type Cell = { x: number; end: number; text: string }
type Column =
  'date' | 'value' | 'merchant' | 'reference' | 'debit' | 'credit' | 'balance' | 'amount' | 'direction'
type Layout = { key: Column; x: number; end: number }[]
type RecordLine = Partial<Record<Column, string>>
const months = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ')
const datePattern =
  /^(\d{4}[./-]\d{1,2}[./-]\d{1,2}|\d{1,2}[ ./-](?:\d{1,2}|[a-z]{3,9})[ ./-](?:\d{4}|\d{2}))\b/i
const error = (message: string): never => {
  throw new BadRequestException(message)
}
function parseDate(text: string) {
  const match = text.trim().match(datePattern)
  if (!match) return
  let [d, m, y] = match[1].split(/[ ./-]/)
  if (d.length === 4) [d, y] = [y, d]
  if (y.length === 2) y = (+y > 70 ? '19' : '20') + y
  if (/[a-z]/i.test(m)) m = String(months.indexOf(m.slice(0, 3).toLowerCase()) + 1)
  const iso = `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`
  if (!z.iso.date().safeParse(iso).success)
    error('Invalid transaction date in PDF. Check the statement date format.')
  return iso
}
function column(label: string): Column | undefined {
  const s = label.toLowerCase().replace(/[^a-z]/g, '')
  if (/value(date|dt)/.test(s)) return 'value'
  if (/date|^(txn|tran|post)dt$/.test(s)) return 'date'
  if (/balance|^bal$|closingbal|runningbal/.test(s)) return 'balance'
  if (/drcr|crdr|debitcredit|creditdebit|^type$/.test(s)) return 'direction'
  if (/withdraw|debit|^dr(amt|amount)?$/.test(s)) return 'debit'
  if (/deposit|credit|^cr(amt|amount)?$/.test(s)) return 'credit'
  if (/description|narration|particular|details|remarks|transactioninfo/.test(s)) return 'merchant'
  if (/ref|cheque|chq|instrument|utr|txnno|txnid/.test(s)) return 'reference'
  if (/amount|^amt$/.test(s)) return 'amount'
}
function header(cells: Cell[]): Layout | undefined {
  const found: Layout = []
  for (const c of cells) {
    const key = column(c.text)
    if (key && !found.some((h) => h.key === key)) found.push({ ...c, key })
  }
  const has = (k: Column) => found.some((h) => h.key === k)
  if (has('date') && has('merchant') && ((has('credit') && has('debit')) || has('amount'))) return found
}
function money(text: string | undefined) {
  const clean = (text ?? '').replace(/₹|rs\.?|inr|,|\s/gi, '')
  if (!clean || /^[-–—]+$/.test(clean)) return ''
  const m = clean.match(/^(\(?-?\d+(?:\.\d{1,2})?\)?)(?:\(?([cd]r)\.?\)?)?$/i)
  if (!m) error('A PDF amount could not be read. Use a text statement or review the file with Vision.')
  const value = m![1].replace(/[()]/g, '')
  return (m![2]?.toLowerCase() === 'dr' || clean.startsWith('(')) && !value.startsWith('-')
    ? '-' + value
    : value
}
function readCells(cells: Cell[], layout: Layout) {
  const row: RecordLine = {}
  for (const c of cells) {
    if (c.end < layout[0].x - 12) continue
    const mid = (c.x + c.end) / 2
    const nearest = layout.reduce((best, h) =>
      Math.abs((h.x + h.end) / 2 - mid) < Math.abs((best.x + best.end) / 2 - mid) ? h : best,
    )
    let k = nearest.key
    // Long narrations may reach into an empty reference or withdrawal column.
    const merchant = layout.find((h) => h.key === 'merchant')!
    if (Math.abs(c.x - merchant.x) < 10 && !parseDate(c.text)) k = 'merchant'
    row[k] = [row[k], c.text].filter(Boolean).join(' ')
  }
  return row
}
function finish(records: RecordLine[]) {
  const occurrences = new Map<string, number>()
  const rows = records.map((r, i) => {
    const date = parseDate(r.date ?? '')
    const description = r.merchant?.replace(/\s+/g, ' ').trim() || 'Bank payment'
    let dr = money(r.debit),
      cr = money(r.credit)
    if (r.amount) {
      const amount = money(r.amount)
      const indicator = `${r.direction ?? ''} ${r.amount}`
      if (/dr|debit/i.test(indicator) || amount.startsWith('-')) dr = amount.replace(/^-/, '')
      else if (/cr|credit/i.test(indicator)) cr = amount
      else error(`Missing debit or credit direction at PDF transaction ${i + 1}.`)
    }
    if (!date || !!Number(dr) === !!Number(cr))
      error(`Could not identify debit and credit at PDF transaction ${i + 1}. Try a bank CSV or Vision.`)
    const balance = money(r.balance)
    const rawRef = r.reference?.replace(/\s/g, '')
    const ref =
      rawRef && !/^[-–—0]+$/.test(rawRef)
        ? rawRef
        : description.match(/(?:UPI(?:\/P2[AMP])?|UTR|RRN|IMPS|REF)[\s:/-]*(\d{10,18})\b/i)?.[1]
    const key =
      ref ||
      'PDF-' +
        createHash('sha256')
          .update(JSON.stringify([date, description, dr, cr, balance]))
          .digest('hex')
          .slice(0, 24)
    const n = (occurrences.get(key) ?? 0) + 1
    occurrences.set(key, n)
    const fields = [date!, description.slice(0, 120), n === 1 ? key : key + '-' + n, dr, cr]
    if (balance) fields.push(balance)
    return fields
  })
  if (rows.some((r) => r.length !== rows[0].length))
    error('Some running balances are missing in the PDF. Check the original statement.')
  const reconciles = (list: string[][]) =>
    list.every(
      (r, i) =>
        !i ||
        r.length < 6 ||
        Math.round(Number(list[i - 1][5]) * 100) +
          Math.round(Number(r[4]) * 100) -
          Math.round(Number(r[3]) * 100) ===
          Math.round(Number(r[5]) * 100),
    )
  if (rows[0]?.[0] > rows.at(-1)?.[0]! || (!reconciles(rows) && reconciles([...rows].reverse())))
    rows.reverse()
  if (!reconciles(rows))
    error('The extracted amounts do not match the PDF running balances. Check the statement or try CSV.')
  return rows
}

// "Tran Date / Chq No / Particulars / Debit / Credit / Balance / Init. Br"
// uses right-aligned numbers and bottom-aligned dates. The first line of a
// wrapped narration precedes its date, even across page boundaries.
function branchTable() {
  let columns: Layout | undefined
  let branchX = 0,
    opening: number | undefined,
    closing: number | undefined
  let narration: string[] = []
  let totals: number[] | undefined
  const rows: RecordLine[] = []
  const cents = (s: string) => Math.round(Number(money(s)) * 100)
  function read(cells: Cell[], layout?: Layout) {
    const branch = cells.find((c) => /^init\.?(?:\s*br\.?)?$/i.test(c.text))
    if (
      branch &&
      layout &&
      ['reference', 'merchant', 'debit', 'credit', 'balance'].every((k) =>
        layout.some((h) => h.key === k),
      )
    ) {
      columns = layout
      branchX = branch.x
      return true
    }
    if (!columns) return false
    if (closing !== undefined) return true
    const col = (k: Column) => columns!.find((c) => c.key === k)!
    const start = col('reference').end + 2
    const end = col('debit').x - (col('credit').x - col('debit').x) * 0.32
    const text = cells
      .filter((c) => c.x >= start && c.x < end)
      .map((c) => c.text)
      .join(' ')
    const amounts = cells.filter((c) => c.x >= end && c.x < branchX - 4 && /^[\d,]+\.\d\d$/.test(c.text))
    if (/^opening balance/i.test(text) && amounts.length === 1) {
      opening = cents(amounts[0].text)
      return true
    }
    if (/^closing balance/i.test(text) && amounts.length === 1) {
      closing = cents(amounts[0].text)
      return true
    }
    if (/^(?:transaction\s+)?totals?/i.test(text) && amounts.length === 2) {
      totals = amounts.map((c) => cents(c.text))
      return true
    }
    const date = cells.find((c) => c.x < col('reference').x && datePattern.test(c.text))
    if (!date) {
      if (text && !amounts.length && cells[0].x >= start) narration.push(text)
      return true
    }
    if (amounts.length !== 2) error(`Missing amount or balance at PDF transaction ${rows.length + 1}.`)
    const [amount, balance] = amounts
    const debit = amount.end < col('credit').x
    const reference = cells.find((c) => c.x >= col('reference').x - 4 && c.x < start)?.text
    rows.push({
      date: date.text,
      merchant: [...narration, text].join(' ').trim(),
      reference,
      debit: debit ? amount.text : '',
      credit: debit ? '' : amount.text,
      balance: balance.text,
    })
    narration = []
    return true
  }
  function verify() {
    if (!columns) return
    if (!rows.length) error('No transaction rows found in the branch statement.')
    const first = rows[0]
    if (
      opening !== undefined &&
      opening + cents(first.credit!) - cents(first.debit!) !== cents(first.balance!)
    )
      error('The first payment does not reconcile with the opening balance.')
    if (closing !== undefined && closing !== cents(rows.at(-1)!.balance!))
      error('The last payment does not reconcile with the closing balance.')
    if (
      totals &&
      (['debit', 'credit'] as const).some(
        (key, i) => rows.reduce((sum, r) => sum + cents(r[key]!), 0) !== totals![i],
      )
    )
      error('Statement debit or credit totals do not reconcile.')
    return rows
  }
  return { read, verify }
}
export async function pdf(data: string, password?: string) {
  const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs')
  const task = getDocument({
    data: new Uint8Array(Buffer.from(data, 'base64')),
    password: password || undefined,
    useSystemFonts: false,
    standardFontDataUrl:
      dirname(require.resolve('pdfjs-dist/standard_fonts/LiberationSans-Regular.ttf')) + sep,
  })
  try {
    const doc = await task.promise
    if (doc.numPages > 100) error('Choose a statement of up to 100 pages.')
    const records: RecordLine[] = []
    const branch = branchTable()
    let layout: Layout | undefined,
      hasText = false,
      active: RecordLine | undefined
    for (let p = 1; p <= doc.numPages; p++) {
      const page = await doc.getPage(p)
      const content = await page.getTextContent()
      const lines = new Map<number, Cell[]>()
      for (const item of content.items)
        if ('str' in item && item.str.trim()) {
          hasText = true
          const x = item.transform[4],
            y = Math.round(item.transform[5])
          const key = [y, y - 1, y + 1, y - 2, y + 2].find((k) => lines.has(k)) ?? y
          if (!lines.has(key)) lines.set(key, [])
          lines.get(key)!.push({ x, end: x + item.width, text: item.str.trim() })
        }
      if (!lines.size) error(`Page ${p} has no selectable text. Use Vision for scanned statements.`)
      active = undefined
      for (const [, cells] of [...lines].sort(([a], [b]) => b - a)) {
        cells.sort((a, b) => a.x - b.x)
        const text = cells.map((c) => c.text).join(' ')
        const columns = header(cells)
        if (branch.read(cells, columns)) continue
        if (columns) {
          layout = columns
          active = undefined
          continue
        }
        if (
          /^(?:opening balance|closing balance|total(?:s| withdrawals)?\b|statement summary|page \d|end of statement|brought forward|carried forward)/i.test(
            text,
          )
        ) {
          active = undefined
          continue
        }
        if (layout && cells.length > 1) {
          const r = readCells(cells, layout)
          if (parseDate(r.date ?? '')) {
            if (/^(opening balance|closing balance|brought forward|balance b\/f)/i.test(r.merchant ?? ''))
              continue
            active = r
            records.push(r)
            continue
          }
          if (active && r.merchant && !r.date && !r.balance && !r.debit && !r.credit) {
            active.merchant = [active.merchant, r.merchant].filter(Boolean).join(' ')
            if (r.reference) active.reference = (active.reference ?? '') + r.reference
            continue
          }
          if (r.balance && (r.debit || r.credit || r.amount) && /\d/.test(r.balance))
            error(`Could not read a transaction date on PDF page ${p}.`)
        }
        if (!datePattern.test(text)) {
          if (
            active &&
            layout &&
            cells.length === 1 &&
            Math.abs(cells[0].x - layout.find((h) => h.key === 'merchant')!.x) < 10
          )
            active.merchant = `${active.merchant ?? ''} ${text}`
          continue
        }
        const m = text.match(/^(\S+) (.+) (\S+) ([\d,.-]+) ([\d,.-]+) ([\d,.-]+)$/)
        if (!m) error(`Unrecognized table layout on PDF page ${p}. Try the bank CSV or Vision.`)
        const [, date, merchant, reference, debit, credit, balance] = m!
        records.push({ date, merchant, reference, debit, credit, balance })
      }
      page.cleanup()
    }
    const extracted = branch.verify() ?? records
    if (!hasText || !extracted.length)
      error('No bank transaction table found. Try the bank CSV or use Vision for a scan.')
    return finish(extracted)
  } catch (e) {
    if (e instanceof BadRequestException) throw e
    if (e instanceof Error && e.name === 'PasswordException')
      error(
        password
          ? 'Incorrect PDF password. Try again.'
          : 'This file is encrypted. Enter the PDF password.',
      )
    return error('Could not open the PDF. Check that the file is complete and is a PDF.')
  } finally {
    await task.destroy()
  }
}
