import { spawn, execFileSync } from 'node:child_process'
import { existsSync, readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
import { fileURLToPath } from 'node:url'

const url = 'http://localhost:8082'
if (
  (await fetch(url + '/status')
    .then((r) => r.text())
    .catch(() => null)) === 'packager-status:running'
) {
  console.log('Preview already running:', url)
  process.exit(0)
}
const api = fileURLToPath(new URL('.', import.meta.url))
const mobile = fileURLToPath(new URL('../mobile/', import.meta.url))
process.chdir(api)
process.env.LC_ALL = 'C'
mkdirSync('.local', { recursive: true, mode: 0o700 })
if (!existsSync('.local/key'))
  writeFileSync('.local/key', randomBytes(24).toString('hex'), { mode: 0o600 })
const password = readFileSync('.local/key', 'utf8')
const { default: Postgres } = await import('embedded-postgres')
const pg = new Postgres({
  databaseDir: api + '.local/data',
  port: 55440,
  user: 'ledger',
  password,
  persistent: true,
  autoRehydrateSymlinks: true,
  authMethod: 'scram-sha-256',
  initdbFlags: ['--locale=C', '--encoding=UTF8'],
  postgresFlags: ['-h', '127.0.0.1'],
  onLog: (line) => {
    if (/FATAL|ERROR/.test(line)) console.error(line)
  },
})
const workers = []
let stopped = false
async function close(code = 0) {
  if (stopped) return
  stopped = true
  workers.forEach((w) => w.kill())
  await pg.stop()
  process.exitCode = code
}
function launch(cwd, args, options = {}) {
  const child = spawn(process.execPath, args, {
    cwd,
    stdio: 'inherit',
    env: { ...process.env, ...options },
  })
  workers.push(child)
  child.on('exit', (code) => close(code ?? 0))
}
execFileSync(process.execPath, ['node_modules/typescript/bin/tsc'], { stdio: 'inherit' })
if (!existsSync('.local/data/PG_VERSION')) await pg.initialise()
await pg.start().catch(() => {
  throw Error('Could not start preview database on port 55440')
})
process.once('SIGTERM', () => close())
process.once('SIGINT', () => close())
launch(api, ['node_modules/typescript/bin/tsc', '--watch', '--preserveWatchOutput'])
launch(api, ['--env-file-if-exists=.env', '--watch', 'dist/main.js'], {
  DATABASE_URL: `postgres://ledger:${password}@127.0.0.1:55440/postgres`,
})
launch(mobile, [
  'node_modules/expo/bin/cli',
  'start',
  '--web',
  '--localhost',
  '--port',
  '8082',
  '--max-workers',
  '2',
])
console.log('Valam Ledger:', url)
