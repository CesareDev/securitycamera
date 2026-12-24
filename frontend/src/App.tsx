import { LiveViewer } from "./LiveViewer"
import { useRef, useState, type CSSProperties } from 'react'
import { createRoot } from 'react-dom/client'
import { Camera, Cctv, Maximize, Minimize, Moon, Sun, Wifi, WifiOff } from 'lucide-react'
import tokens from '../../design-system/tokens.json'
import photo from '../../design-system/live-view/sample.jpg'
import licenses from '../../design-system/live-view/licenses.txt?url'
import styles from './App.module.css'

function Viewer() {
  const full = useRef<HTMLDialogElement>(null)
  // A timestamp means the simulated signal dropped. Remove the frame and
  // download link together so a stale image never appears to be current.
  const [lastSeen, setLastSeen] = useState<Date | null>(null)
  const settings = useRef<HTMLElement>(null)
  const image = <img src={photo} alt="Sample view of a house and pool" />

  return <main>
    <div className={styles.title}>
      <div><small>LIVE VIEW / CAM 01</small><h1>Front entrance</h1></div>
      <strong role="status" className={lastSeen ? styles.offline : styles.online}>
        {lastSeen ? <><WifiOff size={16}/>Offline</> : <><Wifi size={16}/>Online</>}
      </strong>
    </div>

    <section className={styles.viewer} aria-label="Simulated camera">
      {lastSeen ? <div className={styles.lost}>
        <strong>Camera offline</strong>
        <small>Last seen {lastSeen.toLocaleTimeString()}</small>
        <button onClick={() => {
          setLastSeen(null)
          settings.current?.focus()
        }}>Reconnect</button>
      </div> : <>
        {image}
        <small className={styles.tag}>DEMO · PHOTO</small>
        <button aria-label="Expand viewer" onClick={() => full.current?.showModal()}>
          <Maximize/>
        </button>
        {/* Native dialogs handle Escape, focus containment and focus return. */}
        <dialog ref={full} aria-label="Expanded sample photo">
          {image}
          <small className={styles.tag}>DEMO · PHOTO</small>
          <button aria-label="Restore viewer" onClick={() => full.current?.close()}>
            <Minimize/>
          </button>
        </dialog>
      </>}
    </section>

    <div className={styles.toolbar}>
      <span>{lastSeen ? 'Feed unavailable' : 'Not recording'}</span>
      {!lastSeen && <a href={photo} download="front-entrance-demo.jpg"><Camera/>Save snapshot</a>}
    </div>
    <details>
      <summary ref={settings}>Demo settings</summary>
      <label><input type="checkbox" checked={!!lastSeen}
        onChange={event => setLastSeen(event.target.checked ? new Date() : null)}/>
        Simulate connection loss
      </label>
      <p>This demo uses a local photo. No camera is connected.</p>
      <a href={licenses}>Asset credits</a>
    </details>
  </main>
}

function App() {
  const [light, setLight] = useState(false)
  const theme = light ? 'light' : 'dark'
  // Convert the shared palette to CSS variables without maintaining a second copy.
  const palette = Object.entries(tokens.themes[theme]).map(([role, value]) => ['--' + role, value])
  const style: CSSProperties = { ...Object.fromEntries(palette), colorScheme: theme }
  return <div className={styles.page} style={style}>
    <header>
      <strong><Cctv/>Security camera</strong>
      <button aria-label={light ? 'Switch to dark theme' : 'Switch to light theme'}
        onClick={() => setLight(!light)}>
        {light ? <Moon/> : <Sun/>}
      </button>
    </header>
    {new URLSearchParams(location.search).has("demo") ? <Viewer/> : <LiveViewer/>}
  </div>
}

createRoot(document.getElementById('root')!).render(<App/>)
