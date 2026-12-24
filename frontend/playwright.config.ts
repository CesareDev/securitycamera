import { defineConfig } from '@playwright/test'

const baseURL = 'http://127.0.0.1:5182'
export default defineConfig({
  webServer: { command: 'npm run dev -- --host 127.0.0.1 --port 5182 --strictPort', url: baseURL },
  use: { baseURL, channel: process.env.CHROME_CHANNEL },
})
