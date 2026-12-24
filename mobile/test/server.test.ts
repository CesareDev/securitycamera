import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cameraOrigin, sessionUrl, CameraServer } from '../src/server.ts'

const base = 'https://camera.example.ts.net'
const path = '/api/v1/whep/12345678-1234-1234-1234-123456789abc'

test('accepts a pasted HTTPS origin and normalizes it for storage', () => {
  assert.equal(cameraOrigin('  https://CAMERA.example.ts.net/  '), base)
  assert.equal(cameraOrigin(base + ':8443'), base + ':8443')
})

test('rejects credentials, HTTP, paths, query strings and fragments', () => {
  for (const address of [
    '', 'camera.example.ts.net', 'https:camera.example.ts.net',
    'http://camera.example.ts.net', 'https://user:pass@camera.example.ts.net',
    base + '/live', base + '/a/..', base + '?', base + '#', base + '/\\',
  ]) {
    assert.equal(cameraOrigin(address), null, address)
  }
})

test('only accepts local WHEP session paths', () => {
  assert.equal(sessionUrl(base, path), base + path)
  for (const location of [null, base + path, '//other.example/' + path, path + '?x', path + '/']) {
    assert.throws(() => sessionUrl(base, location), /session/)
  }
})

test('uses fixed endpoints and disables redirects for every camera request', async () => {
  const requests: [string, RequestInit | undefined][] = []
  const replies = [
    Response.json({ ready: true, source: 'simulation' }),
    new Response('answer', { status: 201, headers: { Location: path } }),
    new Response(null, { status: 204 }),
  ]
  const server = new CameraServer(base, async (url, init) => {
    requests.push([url.toString(), init])
    return replies.shift()!
  })
  assert.deepEqual(await server.status(), { ready: true, simulation: true })
  assert.deepEqual(await server.answer('offer'), { sdp: 'answer', session: base + path })
  await server.disconnect(base + path)
  assert.deepEqual(requests.map(([url, init]) => [url, init?.method, init?.redirect]), [
    [base + '/api/v1/status', 'GET', 'error'],
    [base + '/api/v1/whep', 'POST', 'error'],
    [base + path, 'DELETE', 'error'],
  ])
})

test('reports an idle publisher separately from an unavailable server', async () => {
  const idle = new CameraServer(base, async () => Response.json({ ready: false }))
  assert.equal((await idle.status()).ready, false)
  const unavailable = new CameraServer(base, async () => new Response(null, { status: 503 }))
  await assert.rejects(() => unavailable.status(), /unavailable/)
})
