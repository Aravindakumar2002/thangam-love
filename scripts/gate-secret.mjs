/**
 * Makes the two secrets for the secret door, without the answer ever going into the code.
 *
 *   node scripts/gate-secret.mjs              asks for the date, prints the two lines
 *   node scripts/gate-secret.mjs --write      also writes them to .env.local (git-ignored)
 *
 * Put the same two values in Vercel: Project → Settings → Environment Variables
 * (GATE_SECRET and GATE_ANSWER_MAC). Running it again makes a new secret, which also signs
 * everyone out.
 */
import { createHmac, randomBytes } from 'node:crypto'
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { createInterface } from 'node:readline'

// must match normalizeDate in server/gate.ts
function normalizeDate(raw) {
  const s = raw.trim()
  let r, d, m, y
  if ((r = /^(\d{1,2})\s*[/\-. ]\s*(\d{1,2})\s*[/\-. ]\s*(\d{4})$/.exec(s))) [, d, m, y] = r
  else if ((r = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s))) [, y, m, d] = r
  else if ((r = /^(\d{2})(\d{2})(\d{4})$/.exec(s))) [, d, m, y] = r
  else return null
  if (+m < 1 || +m > 12 || +d < 1 || +d > 31) return null
  return `${String(+d).padStart(2, '0')}${String(+m).padStart(2, '0')}${y}`
}

const rl = createInterface({ input: process.stdin, output: process.stderr })
rl.question('The secret date (DD/MM/YYYY): ', (answer) => {
  rl.close()
  const normalized = normalizeDate(answer)
  if (!normalized) { console.error('That is not a date in DD/MM/YYYY form.'); process.exit(1) }
  const secret = randomBytes(32).toString('base64url')
  const mac = createHmac('sha256', secret).update(`answer:${normalized}`).digest('hex')
  const lines = `GATE_SECRET=${secret}\nGATE_ANSWER_MAC=${mac}\n`
  process.stdout.write(lines)
  if (process.argv.includes('--write')) {
    const file = '.env.local'
    const kept = existsSync(file) ? readFileSync(file, 'utf8').split(/\r?\n/).filter((l) => l && !/^GATE_(SECRET|ANSWER_MAC)=/.test(l)) : []
    writeFileSync(file, [...kept, lines.trim()].join('\n') + '\n')
    console.error(`Written to ${file} (git-ignored).`)
  }
})
