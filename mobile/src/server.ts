export function cameraOrigin(input: string): string | null {
  const value = input.trim()
  if (!/^https:\/\/[^/@?#\\\s]+\/?$/i.test(value)) return null
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && url.hostname ? url.origin : null
  } catch {
    return null
  }
}

const sessionPath = /^\/api\/v1\/whep\/[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/

export function sessionUrl(base: string, location: string | null) {
  if (!location || !sessionPath.test(location)) throw new Error('Invalid video session')
  return base + location
}

type CameraResponse = Pick<Response, 'status' | 'ok' | 'json' | 'text'> & {
  headers: Pick<Headers, 'get'>
}

export type CameraFetch = (url: string, init?: RequestInit) => Promise<CameraResponse>

export class CameraServer {
  private readonly base: string
  private readonly fetch: CameraFetch

  constructor(base: string, fetch: CameraFetch) {
    this.base = base
    this.fetch = fetch
  }

  private async request<T>(
    url: string,
    init: RequestInit,
    read: (response: CameraResponse) => Promise<T>,
    signal?: AbortSignal,
  ): Promise<T> {
    const controller = new AbortController()
    const abort = () => controller.abort()
    const timer = setTimeout(abort, 10000)
    signal?.addEventListener('abort', abort)
    if (signal?.aborted) abort()
    try {
      const response = await this.fetch(url, { ...init, redirect: 'error', signal: controller.signal })
      return await read(response)
    } finally {
      clearTimeout(timer)
      signal?.removeEventListener('abort', abort)
    }
  }

  status(signal?: AbortSignal) {
    return this.request(this.base + '/api/v1/status', { method: 'GET' }, async response => {
      if (!response.ok) throw new Error('Camera server unavailable')
      const status = await response.json() as { ready?: unknown; source?: unknown }
      if (typeof status.ready !== 'boolean') throw new Error('Camera status unavailable')
      return { ready: status.ready, simulation: status.source === 'simulation' }
    }, signal)
  }

  answer(offer: string) {
    return this.request(this.base + '/api/v1/whep', {
      method: 'POST',
      headers: { 'Content-Type': 'application/sdp' },
      body: offer,
    }, async response => {
      if (response.status !== 201) throw new Error('Video unavailable')
      const location = response.headers.get('Location')
      const session = sessionUrl(this.base, location)
      try {
        const sdp = await response.text()
        if (!sdp) throw new Error('Empty video answer')
        return { sdp, session }
      } catch (error) {
        void this.disconnect(session)
        throw error
      }
    })
  }

  async disconnect(session: string) {
    try {
      if (!session.startsWith(this.base)) return
      const url = sessionUrl(this.base, session.slice(this.base.length))
      await this.request(url, { method: 'DELETE' }, async () => {})
    } catch {
      // The server may have closed the peer already.
    }
  }
}
