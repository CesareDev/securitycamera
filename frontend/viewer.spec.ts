import { expect, test } from '@playwright/test'

test('keyboard, snapshot and simulated outage', async ({ page }) => {
  await page.goto('/?demo')
  const button = (name: string) => page.getByRole('button', { name })
  await expect(page.getByRole('status')).toHaveText('Online')
  await page.keyboard.press('Tab')
  await expect(button('Switch to light theme')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(button('Switch to dark theme')).toBeVisible()
  await button('Expand viewer').click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(button('Expand viewer')).toBeFocused()
  const download = page.waitForEvent('download')
  await page.getByText('Save snapshot').click()
  expect((await download).suggestedFilename()).toBe('front-entrance-demo.jpg')
  await page.getByText('Demo settings').click()
  await page.getByRole('checkbox').check()
  await expect(page.getByRole('status')).toHaveText('Offline')
  await expect(page.getByRole('img')).toHaveCount(0)
  await expect(page.getByText('Save snapshot')).toHaveCount(0)
  await page.getByText('Demo settings').click()
  await button('Reconnect').click()
  await expect(page.getByText('Demo settings')).toBeFocused()
  await page.getByText('Demo settings').click()
  await expect(page.getByRole('status')).toHaveText('Online')
  await expect(page.getByRole('checkbox')).not.toBeChecked()
})

test('layout stays within the viewport', async ({ page }) => {
  await page.goto('/?demo')
  await expect(page.getByRole('img')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  await page.getByText("Demo settings").click()
  for (const width of [320, 390, 768, 1088]) {
    await page.setViewportSize({ width, height: 800 })
    for (const scale of [100, 200]) {
      await page.evaluate(s => document.documentElement.style.fontSize = s + '%', scale)
      for (let theme = 0; theme < 2; theme++) {
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
        await page.getByRole("button", { name: /Switch to/ }).click()
      }
    }
  }
})

test('decodes moving WebRTC video from the running services', async ({ page }) => {
  test.skip(!process.env.CAMERA_TEST, 'Requires the local Pi services')
  // A missing publisher must not silently show a photo or offer a stale snapshot.
  await page.route('**/api/v1/status', route => route.fulfill({ json: { ready: false } }), {times: 1})
  await page.goto('http://127.0.0.1:8080/')
  await expect(page.getByRole('status')).toHaveText('Offline')
  await expect(page.getByText('Save snapshot')).toHaveCount(0)
  await page.getByRole('button', {name: 'Reconnect'}).click()
  await expect(page.getByRole('status')).toHaveText('Online', { timeout: 15000 })
  const video = page.locator('video')
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) =>
    v.getVideoPlaybackQuality().totalVideoFrames)).toBeGreaterThan(10)
  await expect(page.getByText('SIMULATION')).toBeVisible()
  await page.getByRole('button', {name: 'Switch to light theme'}).click()
  await page.setViewportSize({width: 320, height: 640})
  const download = page.waitForEvent('download')
  await page.getByRole('button', {name: 'Save snapshot'}).click()
  expect((await download).suggestedFilename()).toMatch(/^camera-.*[.]jpg$/)
  // Stop delivery to the video element to exercise the stale-frame watchdog.
  await video.evaluate((v: HTMLVideoElement) => v.pause())
  await expect(page.getByRole('status')).toHaveText('Offline', {timeout: 10000})
  await expect(video).toBeHidden()
  await expect(page.getByText('Save snapshot')).toHaveCount(0)
})
