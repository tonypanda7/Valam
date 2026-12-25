export async function readToken() {
  return sessionStorage.getItem('valam.session')
}
export async function saveToken(value: string) {
  if (value) sessionStorage.setItem('valam.session', value)
  else sessionStorage.removeItem('valam.session')
}
export async function readCsv(uri: string) {
  try {
    return await (await fetch(uri)).text()
  } finally {
    URL.revokeObjectURL(uri)
  }
}
// The browser previews the saved preference. Reminders are scheduled on native devices.
export async function remind(_time: string | null) {}
export async function billAlerts(_items: unknown[]) {}
export async function readBinary(uri: string) {
  const blob = await (await fetch(uri)).blob()
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result).split(',')[1])
    reader.onerror = () => reject(Error('File unavailable.'))
    reader.readAsDataURL(blob)
  })
}
