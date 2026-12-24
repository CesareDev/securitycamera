import { useContext, useEffect, useRef, useState } from 'react'
import { BackHandler, ScrollView, TextInput, View } from 'react-native'
import { cameraServer } from './playback'
import { cameraOrigin } from './server'
import { Button, font, inset, Label, md, noLigatures, Palette, radius, sm, target } from './theme'

export function Settings({ saved, onSave, onCancel }: {
  saved: string | null
  onSave: (base: string) => Promise<void>
  onCancel: () => void
}) {
  const palette = useContext(Palette)
  const [address, setAddress] = useState(saved ?? '')
  const [feedback, setFeedback] = useState('')
  const [busy, setBusy] = useState<'test' | 'save' | null>(null)
  const [focused, setFocused] = useState(false)
  const request = useRef<AbortController | null>(null)
  const base = cameraOrigin(address)

  useEffect(() => () => request.current?.abort(), [])
  useEffect(() => {
    if (!saved) return
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!busy) onCancel()
      return true
    })
    return () => subscription.remove()
  }, [busy, onCancel, saved])

  async function testConnection() {
    if (!base || busy) return
    const controller = new AbortController()
    request.current = controller
    setFeedback('')
    setBusy('test')
    try {
      const status = await cameraServer(base).status(controller.signal)
      if (!controller.signal.aborted) {
        setFeedback(status.ready ?
          status.simulation ? 'Test stream available.' : 'Camera stream available.' :
          'Server reachable. No video source.')
      }
    } catch {
      if (!controller.signal.aborted) setFeedback('Server unavailable. Check Tailscale and the address.')
    } finally {
      if (!controller.signal.aborted) setBusy(null)
    }
  }

  async function save() {
    if (!base || busy) return
    setBusy('save')
    try {
      await onSave(base)
    } catch {
      setFeedback('Could not save the address. Try again.')
      setBusy(null)
    }
  }

  return <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: inset, gap: md }}>
    <Label role="title">Camera server</Label>
    <Label>Connect Tailscale, then paste the HTTPS address shown by Tailscale Serve.</Label>
    <View style={{ gap: sm }}>
      <Label role="control">Server address</Label>
      <TextInput
        accessibilityLabel="Server address"
        value={address}
        onChangeText={value => { setAddress(value); setFeedback('') }}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        editable={!busy}
        placeholder="https://pi.example.ts.net"
        placeholderTextColor={palette.muted}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        selectTextOnFocus
        style={{
          minHeight: target, padding: sm, borderRadius: radius.control,
          borderWidth: 2, borderColor: focused ? palette.focus : palette.outline,
          backgroundColor: palette.surface, color: palette.text, fontFamily: 'Cascadia',
          fontSize: font.styles.body.size, fontVariant: noLigatures,
        }}
      />
      {!!address && !base && <Label role="meta" style={{ color: palette.warning }}>
        Use an HTTPS address without a path or credentials.
      </Label>}
    </View>
    <Button label={busy === 'test' ? 'Checking…' : 'Test connection'}
      disabled={!base || !!busy} onPress={() => { void testConnection() }} />
    <View accessibilityLiveRegion="polite">
      {!!feedback && <Label>{feedback}</Label>}
    </View>
    <Button primary label={busy === 'save' ? 'Saving…' : 'Save and connect'}
      disabled={!base || !!busy} onPress={() => { void save() }} />
    {saved && <Button label="Cancel" disabled={!!busy} onPress={onCancel} />}
  </ScrollView>
}
