import { useCallback, useEffect, useState } from 'react'
import { StatusBar, StyleSheet, ToastAndroid, useWindowDimensions, View } from 'react-native'
import { SafeAreaProvider, SafeAreaView, initialWindowMetrics } from 'react-native-safe-area-context'
import * as SecureStore from 'expo-secure-store'
import { Cctv, Moon, Sun } from 'lucide-react-native'
import tokens from '../../design-system/tokens.json'
import { cameraPreferences } from './preferences'
import { Settings } from './Settings'
import { Button, icon, Label, layout, Palette, sm, type Theme } from './theme'
import { Viewer } from './Viewer'

const preferences = cameraPreferences(SecureStore)

export default function App() {
  const [base, setBase] = useState<string | null>(null)
  const [theme, setTheme] = useState<Theme>(tokens.defaultTheme as Theme)
  const [loaded, setLoaded] = useState(false)
  const [loadError, setLoadError] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [savingTheme, setSavingTheme] = useState(false)
  const [editing, setEditing] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const { width } = useWindowDimensions()
  const palette = tokens.themes[theme]

  useEffect(() => {
    let current = true
    setLoadError(false)
    preferences.load().then(({ address, theme: savedTheme }) => {
      if (!current) return
      setBase(address)
      if (savedTheme) setTheme(savedTheme)
      setLoaded(true)
    }).catch(() => {
      if (current) setLoadError(true)
    })
    return () => { current = false }
  }, [attempt])

  async function saveAddress(address: string) {
    setBase(await preferences.saveAddress(address))
    setEditing(false)
  }

  async function toggleTheme() {
    if (savingTheme) return
    const next = theme === 'dark' ? 'light' : 'dark'
    setSavingTheme(true)
    try {
      await preferences.saveTheme(next)
      setTheme(next)
    } catch {
      ToastAndroid.show('Could not save the theme', ToastAndroid.SHORT)
    } finally {
      setSavingTheme(false)
    }
  }

  const cancelSettings = useCallback(() => setEditing(false), [])
  return <Palette.Provider value={palette}>
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <SafeAreaView style={[styles.page, { backgroundColor: palette.canvas }]}>
        <StatusBar barStyle={theme === 'dark' ? 'light-content' : 'dark-content'} />
        <View style={styles.container}>
          {!expanded && <View style={[styles.header, {
            borderColor: palette.divider,
            paddingHorizontal: width < layout.split ? layout.compactInset : layout.wideInset,
          }]}>
            <Cctv color={palette.text} size={icon.control} />
            <Label role="control" style={styles.title}>Security camera</Label>
            <Button iconOnly label={theme === 'dark' ? 'Use light theme' : 'Use dark theme'}
              disabled={!loaded || savingTheme} onPress={() => { void toggleTheme() }}
              glyph={color => theme === 'dark' ? <Sun color={color} size={icon.control} /> :
                <Moon color={color} size={icon.control} />} />
          </View>}
          {loadError ? <View style={styles.notice}>
            <Label>Could not load camera settings.</Label>
            <Button label="Try again" onPress={() => setAttempt(retry => retry + 1)} />
          </View> : !loaded ? <View style={styles.notice}>
            <Label>Loading camera settings…</Label>
          </View> : editing || !base ? <Settings saved={base} onSave={saveAddress} onCancel={cancelSettings} /> :
            <Viewer key={base} base={base} expanded={expanded} setExpanded={setExpanded}
              onSettings={() => setEditing(true)} />}
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  </Palette.Provider>
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  container: { flex: 1, width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center' },
  header: {
    flexDirection: 'row', alignItems: 'center', gap: sm, paddingVertical: sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  title: { flex: 1 },
  notice: { padding: layout.compactInset, gap: sm },
})
