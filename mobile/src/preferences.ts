import { cameraOrigin } from './server.ts'

type Storage = {
  getItemAsync(key: string): Promise<string | null>
  setItemAsync(key: string, value: string): Promise<void>
}

const addressKey = 'camera_address'
const themeKey = 'camera_theme'
type Theme = 'dark' | 'light'

export function cameraPreferences(storage: Storage) {
  return {
    async load(): Promise<{ address: string | null; theme: Theme | null }> {
      const [address, theme] = await Promise.all([
        storage.getItemAsync(addressKey), storage.getItemAsync(themeKey),
      ])
      return {
        address: address ? cameraOrigin(address) : null,
        theme: theme === 'dark' || theme === 'light' ? theme : null,
      }
    },
    async saveAddress(input: string) {
      const address = cameraOrigin(input)
      if (!address) throw new Error('Invalid camera address')
      await storage.setItemAsync(addressKey, address)
      return address
    },
    saveTheme(theme: Theme) {
      return storage.setItemAsync(themeKey, theme)
    },
  }
}
