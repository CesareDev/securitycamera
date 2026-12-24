import { useContext, useEffect, useRef, useState } from 'react'
import { AppState, BackHandler, findNodeHandle, ScrollView, StyleSheet, ToastAndroid, View } from 'react-native'
import { Camera, Maximize, Minimize, Wifi, WifiOff } from 'lucide-react-native'
import { RTCView } from 'react-native-webrtc'
import { snapshotSaver } from '../modules/snapshot-saver'
import { watchCamera, type PlaybackState } from './playback'
import { Button, icon, inset, Label, md, Palette, radius, sm } from './theme'

export function Viewer({ base, onSettings, expanded, setExpanded }: {
  base: string
  onSettings: () => void
  expanded: boolean
  setExpanded: (expanded: boolean) => void
}) {
  const palette = useContext(Palette)
  const frame = useRef<View>(null)
  const [active, setActive] = useState(AppState.currentState === 'active')
  const [attempt, setAttempt] = useState(0)
  const [playback, setPlayback] = useState<PlaybackState>({ kind: 'connecting' })
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => setActive(state === 'active'))
    setActive(AppState.currentState === 'active')
    return () => subscription.remove()
  }, [])

  useEffect(() => {
    setPlayback({ kind: 'connecting' })
    if (!active) return
    return watchCamera(base, state => {
      if (state.kind === 'offline') setExpanded(false)
      setPlayback(state)
    })
  }, [active, attempt, base, setExpanded])

  useEffect(() => {
    if (!expanded) return
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      setExpanded(false)
      return true
    })
    return () => subscription.remove()
  }, [expanded, setExpanded])

  async function snapshot() {
    if (!frame.current || !active || playback.kind !== 'online' || saving) return
    setSaving(true)
    try {
      const viewTag = findNodeHandle(frame.current)
      if (viewTag === null) throw new Error('Video frame unavailable')
      await snapshotSaver.save(viewTag)
      ToastAndroid.show('Saved to Pictures/SecurityCamera', ToastAndroid.SHORT)
    } catch {
      ToastAndroid.show('Snapshot unavailable', ToastAndroid.SHORT)
    } finally {
      setSaving(false)
    }
  }

  const online = active && playback.kind === 'online'
  const offline = active && playback.kind === 'offline'
  const stream = active && playback.kind !== 'offline' ? playback.stream : undefined
  return <ScrollView
    scrollEnabled={!expanded}
    contentContainerStyle={[styles.content, expanded && styles.expanded]}
  >
    {!expanded && <View style={styles.status}>
      <Label role="title">Front entrance</Label>
      <View style={styles.row} accessibilityLiveRegion="polite">
        {online && <Wifi color={palette.online} size={icon.inline} />}
        {offline && <WifiOff color={palette.offline} size={icon.inline} />}
        <Label style={{ color: online ? palette.online : palette.muted }}>
          {online ? playback.simulation ? 'Online · Simulation' : 'Online' :
            offline ? 'Offline' : 'Connecting…'}
        </Label>
      </View>
    </View>}
    <View
      ref={frame} collapsable={false}
      style={[styles.frame, expanded ? styles.fullFrame : styles.inlineFrame, { backgroundColor: '#000' }]}
    >
      {stream && <RTCView
        streamURL={stream.toURL()}
        objectFit="contain"
        mirror={false}
        style={StyleSheet.absoluteFill}
      />}
    </View>
    {offline && <>
      {playback.lastSeen && <Label role="meta" style={{ color: palette.muted }}>
        Last seen {playback.lastSeen.toLocaleTimeString()}
      </Label>}
      <Label>Video unavailable. Check Tailscale and the camera server.</Label>
      <Button primary label="Reconnect" onPress={() => setAttempt(retry => retry + 1)} />
    </>}
    {online && <View style={styles.row}>
      <Button
        style={styles.snapshot} primary label={saving ? 'Saving…' : 'Save snapshot'} disabled={saving}
        onPress={() => { void snapshot() }} glyph={color => <Camera color={color} size={icon.control} />}
      />
      <Button
        iconOnly label={expanded ? 'Restore viewer' : 'Expand viewer'} onPress={() => setExpanded(!expanded)}
        glyph={color => expanded ? <Minimize color={color} size={icon.control} /> :
          <Maximize color={color} size={icon.control} />}
      />
    </View>}
    {!expanded && <Button label="Settings" onPress={onSettings} />}
  </ScrollView>
}

const styles = StyleSheet.create({
  content: { padding: inset, gap: md },
  expanded: { flexGrow: 1 },
  status: { gap: sm },
  frame: { width: '100%', overflow: 'hidden', borderRadius: radius.media },
  inlineFrame: { aspectRatio: 16 / 9 },
  fullFrame: { flex: 1 },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: sm },
  snapshot: { flexGrow: 1, flexShrink: 1 },
})
