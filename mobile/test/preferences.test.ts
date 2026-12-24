import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cameraPreferences } from '../src/preferences.ts'

test('restores a saved address on the next launch and supports replacing it', async () => {
  const values = new Map<string, string>()
  const storage = {
    getItemAsync: async (key: string) => values.get(key) ?? null,
    setItemAsync: async (key: string, value: string) => { values.set(key, value) },
  }
  assert.deepEqual(await cameraPreferences(storage).load(), { address: null, theme: null })
  await cameraPreferences(storage).saveAddress(' https://pi.example.ts.net/ ')
  await cameraPreferences(storage).saveTheme('light')
  assert.deepEqual(await cameraPreferences(storage).load(), {
    address: 'https://pi.example.ts.net', theme: 'light',
  })
  await cameraPreferences(storage).saveAddress('https://new-pi.example.ts.net')
  await assert.rejects(() => cameraPreferences(storage).saveAddress('http://new-pi.example.ts.net'))
  assert.deepEqual(await cameraPreferences(storage).load(), {
    address: 'https://new-pi.example.ts.net', theme: 'light',
  })
})
