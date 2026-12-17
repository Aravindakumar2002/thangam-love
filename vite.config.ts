import { defineConfig, loadEnv, type Plugin, type Connect } from 'vite'
import react from '@vitejs/plugin-react'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { gate, handleUnlock, type GateEnv } from './server/gate'

/** Turn a Node request into a web Request, so the same gate code runs here and on Vercel. */
async function toRequest(req: IncomingMessage): Promise<Request> {
  const url = `http://${req.headers.host ?? 'localhost'}${req.url ?? '/'}`
  const headers = new Headers()
  for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string') headers.set(k, v)
  let body: string | undefined
  if (req.method === 'POST') {
    const chunks: Buffer[] = []
    for await (const c of req) chunks.push(c as Buffer)
    body = Buffer.concat(chunks).toString('utf8')
  }
  return new Request(url, { method: req.method, headers, body })
}

async function send(res: ServerResponse, r: Response) {
  res.statusCode = r.status
  r.headers.forEach((v, k) => { if (k !== 'set-cookie') res.setHeader(k, v) })
  const cookies = r.headers.getSetCookie()
  if (cookies.length) res.setHeader('set-cookie', cookies)
  res.end(Buffer.from(await r.arrayBuffer()))
}

/**
 * The secret door on the local servers. `npm run dev` answers /api/unlock and locks the photos;
 * `npm run preview` (the production build) locks everything except the door, exactly like the
 * Vercel middleware. Secrets come from .env.local (see scripts/gate-secret.mjs).
 */
function secretDoor(env: GateEnv): Plugin {
  const devLocked = (path: string) => path.startsWith('/memories/') || path.startsWith('/gang/')
  const wrap = (all: boolean): Connect.NextHandleFunction => (req, res, next) => {
    const path = (req.url ?? '/').split('?')[0]
    if (!all && path !== '/api/unlock' && !devLocked(path)) return next()
    void toRequest(req)
      .then((request) => (path === '/api/unlock' ? handleUnlock(request, env) : gate(request, env)))
      .then((r) => (r ? send(res, r) : next()))
      .catch(next)
  }
  return {
    name: 'secret-door',
    configureServer(server) { server.middlewares.use(wrap(false)) },
    configurePreviewServer(server) { server.middlewares.use(wrap(true)) },
  }
}

// The door's own files go to /gate/ (public); the birthday app's go to /assets/ (locked).
const DOOR_CHUNKS = /preload-helper|modulepreload-polyfill/

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'GATE_')
  return {
    plugins: [react(), secretDoor({ secret: env.GATE_SECRET, answerMac: env.GATE_ANSWER_MAC })],
    server: { host: true },
    build: {
      target: 'es2020',
      chunkSizeWarningLimit: 1500,
      rollupOptions: {
        output: {
          entryFileNames: 'gate/[name]-[hash].js',
          chunkFileNames: (chunk) => (DOOR_CHUNKS.test(chunk.name) ? 'gate/[name]-[hash].js' : 'assets/[name]-[hash].js'),
        },
      },
    },
  }
})
