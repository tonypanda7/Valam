// Keep the bank's narration in storage; present the counterparty on existing and new entries.
export function counterparty(raw: string) {
  const clean = raw
    .trim()
    .replace(/^(?:UPI|IMPS|NEFT|RTGS|POS)(?:[ /:-]+(?:P2[AMP]|DR|CR|TRF|TXN|IN|OUT))*[ /:-]+/i, '')
  const name = clean
    .split(/[\/|]/)
    .map((v) => v.trim())
    .find(
      (v) =>
        /\p{L}/u.test(v) && !/^(?:[a-z]{4}0\w{6}|[a-z]{0,5}\d{8,}|P2[AMP]|DR|CR|UPI|IMPS|NEFT)$/i.test(v),
    )
  return (
    name
      ?.replace(/^\d{9,}[\s:-]+/, '')
      .replace(/\s+\d{10,}$/, '')
      .trim() || raw
  )
}
