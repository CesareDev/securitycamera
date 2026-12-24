import { useEffect, useRef, useState } from 'react'
import { Camera, Maximize, Wifi, WifiOff } from 'lucide-react'
import styles from './App.module.css'

export function LiveViewer() {
  const video = useRef<HTMLVideoElement>(null)
  const [attempt, retry] = useState(0)
  const [state, setState] = useState<'Connecting' | 'Online' | 'Offline'>('Connecting')
  const [simulation, setSimulation] = useState(false)
  const [lastSeen, setLastSeen] = useState<Date>()

  useEffect(() => {
    const player = video.current!
    const abort = new AbortController()
    const { signal } = abort
    const peer = new RTCPeerConnection()
    let session: string | null = null
    let lastFrame: Date | undefined
    let frameId = 0

    // A connected peer can still freeze. Only arriving frames prove liveness.
    const started = Date.now()
    const watchdog = window.setInterval(() => {
      if (Date.now() - (lastFrame?.getTime() ?? started) > (lastFrame ? 6000 : 15000)) fail()
    }, 1000)

    function stop() {
      abort.abort()
      clearInterval(watchdog)
      player.cancelVideoFrameCallback(frameId)
      peer.close()
      player.srcObject = null
      if (session) void fetch(session, {method: 'DELETE', keepalive: true}).catch(() => {})
    }

    function fail() {
      if (signal.aborted) return
      stop()
      setLastSeen(lastFrame)
      setState('Offline')
    }

    function frame() {
      if (signal.aborted) return
      if (!lastFrame) setState('Online')
      lastFrame = new Date()
      frameId = player.requestVideoFrameCallback(frame)
    }

    async function connect() {
      const status = await fetch('/api/v1/status', {signal})
      if (!status.ok) throw Error('Status unavailable')
      const camera = await status.json()
      if (!camera.ready) throw Error('No publisher')
      setSimulation(camera.source === 'simulation')
      peer.ontrack = ({track}) => {
        player.srcObject = new MediaStream([track])
        frameId = player.requestVideoFrameCallback(frame)
        track.onended = fail
      }
      peer.onconnectionstatechange = () => {
        if (peer.connectionState === 'failed') fail()
      }
      // Gather all network candidates before sending a single WHEP offer.
      peer.addTransceiver('video', {direction: 'recvonly'})
      await peer.setLocalDescription(await peer.createOffer())
      if (peer.iceGatheringState !== 'complete') {
        await new Promise<void>((resolve, reject) => {
          signal.addEventListener('abort', () => reject(signal.reason), {once: true})
          peer.onicegatheringstatechange = () => {
            if (peer.iceGatheringState === 'complete') resolve()
          }
        })
      }
      const answer = await fetch('/api/v1/whep', {
        method: 'POST', headers: {'Content-Type': 'application/sdp'},
        body: peer.localDescription!.sdp, signal,
      })
      if (!answer.ok) throw Error('No WebRTC session')
      session = answer.headers.get('Location')
      await peer.setRemoteDescription({type: 'answer', sdp: await answer.text()})
    }

    connect().catch(fail)
    return () => { if (!signal.aborted) stop() }
  }, [attempt])

  function snapshot() {
    const player = video.current!
    const canvas = document.createElement('canvas')
    canvas.width = player.videoWidth
    canvas.height = player.videoHeight
    canvas.getContext('2d')!.drawImage(player, 0, 0)
    const link = document.createElement('a')
    link.download = 'camera-' + Date.now() + '.jpg'
    link.href = canvas.toDataURL('image/jpeg')
    link.click()
  }

  const online = state === 'Online'
  return <main>
    <div className={styles.title}>
      <div><small>LIVE VIEW / CAM 01</small><h1>Front entrance</h1></div>
      <strong role="status" className={online ? styles.online : styles.offline}>
        {online ? <Wifi/> : state === 'Offline' && <WifiOff/>}{state}
      </strong>
    </div>
    <section className={styles.viewer} aria-label="Camera feed">
      <video hidden={state === 'Offline'} ref={video} muted autoPlay playsInline aria-label="Live camera video"/>
      {online ? <>
        {simulation && <small className={styles.tag}>SIMULATION</small>}
        {document.fullscreenEnabled && <button aria-label="Expand viewer"
          onClick={() => video.current?.requestFullscreen()}><Maximize/></button>}
      </> : <div className={styles.lost}>
        {state === 'Connecting' ? 'Waiting for video…' : <>
          <strong>Video unavailable</strong>
          {lastSeen && <small>Last seen {lastSeen.toLocaleTimeString()}</small>}
          <button onClick={() => { setState('Connecting'); retry(attempt + 1) }}>Reconnect</button>
        </>}
      </div>}
    </section>
    {online && <div className={styles.toolbar}>
      <span>Not recording</span><button onClick={snapshot}><Camera/>Save snapshot</button>
    </div>}
  </main>
}
