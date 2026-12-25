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
