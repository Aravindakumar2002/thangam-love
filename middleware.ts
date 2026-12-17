/**
 * Vercel Routing Middleware: runs before every request (and before Vercel's cache).
 * Only the secret door is public; everything else needs the session cookie a correct answer gives.
 * See server/gate.ts, and the README for the two environment variables to set on Vercel.
 */
import { next } from '@vercel/functions'
import { gate } from './server/gate'

export default async function middleware(request: Request) {
  const response = await gate(request, { secret: process.env.GATE_SECRET, answerMac: process.env.GATE_ANSWER_MAC })
  return response ?? next()
}
