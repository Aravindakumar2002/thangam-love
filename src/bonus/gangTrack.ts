/**
 * Optional recorded music for the bonus chapter. Put a properly licensed Tamil romantic
 * instrumental in public/audio/gang/ and describe it in public/audio/gang/track.json:
 *   { "src": "my-track.mp3", "title": "Track name · Artist" }
 * Without that file (the default) the site's own original score plays its Tamil love theme.
 */
export interface GangTrack { src: string; title?: string }

export async function loadGangTrack(): Promise<GangTrack | null> {
  try {
    const dir = new URL(`${import.meta.env.BASE_URL}audio/gang/`, location.href)
    const res = await fetch(new URL('track.json', dir), { cache: 'no-cache' })
    // a missing file can come back as the app's own HTML page: only accept real JSON
    if (!res.ok || !(res.headers.get('content-type') ?? '').includes('json')) return null
    const j = (await res.json()) as { src?: unknown; title?: unknown }
    if (typeof j.src !== 'string' || !j.src.trim()) return null
    const title = typeof j.title === 'string' && j.title.trim() ? j.title.trim() : undefined
    return { src: new URL(j.src, dir).href, title }
  } catch {
    return null
  }
}
