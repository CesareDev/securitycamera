import { NativeModules } from 'react-native'
import type { CameraFetch } from './server'

type NativeResponse = { status: number; location: string | null; body: string }

export const cameraDevice = NativeModules.CameraDevice as {
  getItemAsync(key: string): Promise<string | null>
  setItemAsync(key: string, value: string): Promise<void>
  request(id: number, url: string, method: string, body: string | null): Promise<NativeResponse>
  cancel(id: number): void
}

export const snapshotSaver = NativeModules.SnapshotSaver as { save(viewTag: number): Promise<void> }

let nextRequestId = 0

export const fetchCamera: CameraFetch = async (url, init) => {
  const signal = init?.signal
  if (signal?.aborted) throw new Error('Camera request cancelled')

  const id = ++nextRequestId
  const cancel = () => cameraDevice.cancel(id)
  signal?.addEventListener('abort', cancel)
  try {
    const reply = await cameraDevice.request(
      id, url, init?.method ?? 'GET', typeof init?.body === 'string' ? init.body : null,
    )
    return {
      status: reply.status,
      ok: reply.status >= 200 && reply.status < 300,
      headers: { get: name => name.toLowerCase() === 'location' ? reply.location : null },
      json: async () => JSON.parse(reply.body),
      text: async () => reply.body,
    }
  } finally {
    signal?.removeEventListener('abort', cancel)
  }
}
