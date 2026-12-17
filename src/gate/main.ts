/**
 * OUR FIRST MEMORY 🔐: the secret door, the site's first screen.
 *
 * Deliberately tiny and separate from the birthday app (no React, nothing shared with it), so the
 * only public files are this page and /gate/*. The answer is checked on the server
 * (POST /api/unlock, see server/gate.ts); it is never in this code, and nothing is stored in the
 * browser except the server's HttpOnly session cookie. After a correct answer the birthday app is
 * loaded into this same page, without a reload.
 */
import css from './gate.css?inline'

const WRONG = "Oops! That's not our special memory. Try again, my girl. ❤️"
const HINT = 'Think about our first outing.'
const TOO_MANY = 'Too many tries for now. Take a little breath and try again in a few minutes. ❤️'
const OFFLINE = "The little universe couldn't be reached. Check the internet and try again. ❤️"
const NOT_READY = "The secret door isn't set up yet."
const YAY = 'You remembered our little beginning! ❤️'

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string) {
  const e = document.createElement(tag)
  if (cls) e.className = cls
  if (text) e.textContent = text
  return e
}

const HEART = `<svg viewBox="0 0 32 29" aria-hidden="true"><defs><linearGradient id="gh" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffd0ec"/><stop offset=".55" stop-color="#ff6fb8"/><stop offset="1" stop-color="#ffb070"/></linearGradient></defs><path fill="url(#gh)" d="M16 28.5C7.2 21.6 1.5 16.4 1.5 9.6 1.5 5 5 1.5 9.4 1.5c2.7 0 5.1 1.4 6.6 3.6 1.5-2.2 3.9-3.6 6.6-3.6 4.4 0 7.9 3.5 7.9 8.1 0 6.8-5.7 12-14.5 18.9z"/></svg>`
const BUTTERFLY = `<svg viewBox="0 0 40 30" aria-hidden="true"><g class="w"><path d="M20 15C14 4 4 2 3 8s6 9 17 7zM20 15C12 16 6 22 9 26s9-3 11-11z"/></g><g class="w" style="animation-direction:alternate-reverse"><path d="M20 15C26 4 36 2 37 8s-6 9-17 7zM20 15C28 16 34 22 31 26s-9-3-11-11z"/></g><rect x="19.4" y="8" width="1.2" height="15" fill="#4a2340"/></svg>`

/** As she types digits, the slashes appear by themselves: 18122024 → 18/12/2024. */
function formatTyping(value: string) {
  const digits = value.replace(/\D/g, '').slice(0, 8)
  if (digits.length <= 2) return digits
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`
}

async function ask(answer?: string): Promise<{ status: number; ok: boolean; error?: string }> {
  const res = await fetch('/api/unlock', {
    method: answer === undefined ? 'GET' : 'POST',
    headers: answer === undefined ? undefined : { 'content-type': 'application/json' },
    body: answer === undefined ? undefined : JSON.stringify({ answer }),
    credentials: 'same-origin',
    cache: 'no-store',
  })
  // a host without the door's server part answers with the page itself: treat it as not ready
  if (!(res.headers.get('content-type') ?? '').includes('json')) return { status: 503, ok: false, error: 'not-configured' }
  const body = (await res.json()) as { ok?: boolean; error?: string }
  return { status: res.status, ok: !!body.ok, error: body.error }
}

/** Load the birthday app (allowed now that the session cookie is set) and start it. */
const loadApp = () => import('../main')

async function openUniverse(gate: HTMLElement | null) {
  const app = loadApp()
  if (gate) {
    // let the heart and the words be enjoyed while the app downloads
    await Promise.all([app, new Promise((r) => setTimeout(r, calm ? 900 : 3000))])
  }
  ;(await app).mount()
  if (!gate) return
  gate.classList.add('is-leaving')
  setTimeout(() => gate.remove(), 1200)
}

function celebrate(gate: HTMLElement) {
  gate.classList.add('is-open')
  const success = el('div', 'gate__success')
  success.setAttribute('role', 'status')
  const heart = el('div', 'gate__heart')
  heart.innerHTML = HEART
  success.append(heart, el('p', 'gate__yay', YAY))
  gate.append(success)
  if (calm) return
  const colors = ['#c38bff', '#ff8fc8', '#ffc76e', '#9ee6d0', '#e0b3ff']
  for (let i = 0; i < 7; i++) {
    const f = el('div', 'gate__fly')
    f.innerHTML = BUTTERFLY
    const y = 12 + Math.random() * 70
    f.style.cssText = `top:0;--c:${colors[i % colors.length]};--y0:${y}vh;--y1:${y - 10 + Math.random() * 20}vh;--y2:${y - 20 + Math.random() * 30}vh;animation-delay:${i * 0.22}s;animation-duration:${3.4 + Math.random() * 1.4}s`
    gate.append(f)
  }
}

function buildGate() {
  const style = document.createElement('style')
  style.textContent = css
  document.head.append(style)

  const gate = el('main', 'gate')
  gate.setAttribute('aria-label', 'A little secret')
  const stars = el('div', 'gate__stars')
  for (let i = 0; i < 28; i++) {
    const s = el('i')
    s.style.cssText = `left:${Math.random() * 100}%;top:${Math.random() * 100}%;animation-delay:${Math.random() * 3}s`
    stars.append(s)
  }

  const card = el('section', 'gate__card')
  const lock = el('div', 'gate__lock', '🔐')
  lock.setAttribute('aria-hidden', 'true')
  const title = el('h1', 'gate__title', 'A Little Secret ❤️')
  const lead = el('p', 'gate__lead', 'This little universe is only for someone special.')

  const form = el('form', 'gate__form')
  form.noValidate = true
  const label = el('label', 'gate__label', 'When did our first outing happen?')
  label.htmlFor = 'gate-answer'
  const input = el('input', 'gate__input')
  Object.assign(input, { id: 'gate-answer', name: 'gate-answer', type: 'text', inputMode: 'numeric', placeholder: 'DD/MM/YYYY', maxLength: 10, autocomplete: 'off', spellcheck: false })
  input.setAttribute('autocapitalize', 'off')
  input.setAttribute('autocorrect', 'off')
  input.setAttribute('enterkeyhint', 'go')
  input.setAttribute('aria-describedby', 'gate-msg')
  const button = el('button', 'gate__btn', 'Open our universe ✨')
  button.type = 'submit'
  const msg = el('p', 'gate__msg')
  msg.id = 'gate-msg'
  msg.setAttribute('role', 'alert')
  const hintBtn = el('button', 'gate__hint-btn', 'Need a little hint?')
  hintBtn.type = 'button'
  const hint = el('p', 'gate__hint', HINT)
  hint.hidden = true
  hintBtn.addEventListener('click', () => { hint.hidden = false; hintBtn.hidden = true })

  form.append(label, input, button, msg, hintBtn, hint)
  card.append(lock, title, lead, form)
  gate.append(stars, card)
  document.body.append(gate)

  input.addEventListener('input', () => {
    // typing digits gets slashes automatically; a pasted date keeps its own dashes or dots
    const pasted = /[-.]/.test(input.value)
    if (!pasted) input.value = formatTyping(input.value)
    input.classList.remove('is-wrong')
  })

  let busy = false
  form.addEventListener('submit', async (e) => {
    e.preventDefault()
    if (busy) return
    const answer = input.value.trim()
    if (!answer) { input.focus(); return }
    busy = true
    button.disabled = true
    msg.textContent = ''
    try {
      const r = await ask(answer)
      if (r.ok) {
        input.blur()
        celebrate(gate)
        void openUniverse(gate)
        return
      }
      input.classList.remove('is-wrong')
      void input.offsetWidth // restart the shake
      input.classList.add('is-wrong')
      if (r.status === 429) msg.textContent = TOO_MANY
      else if (r.error === 'not-configured') msg.textContent = NOT_READY
      else { msg.textContent = WRONG; hint.hidden = false; hintBtn.hidden = true }
    } catch {
      msg.textContent = OFFLINE
    } finally {
      busy = false
      button.disabled = false
    }
  })
  // only focus on larger screens: on a phone the keyboard waits for her tap
  if (matchMedia('(pointer: fine)').matches) input.focus()
}

// Already let in (a reload within the session)? Go straight in; otherwise show the door.
ask()
  .then((r) => (r.ok ? openUniverse(null) : buildGate()))
  .catch(buildGate)
