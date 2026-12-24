import { fetch } from 'expo/fetch'
import { MediaStream, RTCPeerConnection } from 'react-native-webrtc'
import { CameraServer } from './server'

export type PlaybackState =
  | { kind: 'connecting'; stream?: MediaStream }
  | { kind: 'online'; stream: MediaStream; simulation: boolean }
  | { kind: 'offline'; lastSeen?: Date }

export function cameraServer(base: string) {
  return new CameraServer(base, (url, init) => fetch(url, init))
}

function gatherCandidates(peer: RTCPeerConnection, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    function cleanup() {
      signal.removeEventListener('abort', abort)
      peer.removeEventListener('icegatheringstatechange', check)
    }
    function abort() {
      cleanup()
      reject(new Error('Video connection cancelled'))
    }
    function check() {
      if (peer.iceGatheringState === 'complete') {
        cleanup()
        resolve()
      }
    }
    signal.addEventListener('abort', abort)
    peer.addEventListener('icegatheringstatechange', check)
    if (signal.aborted) abort()
    else check()
  })
}

export function watchCamera(base: string, update: (state: PlaybackState) => void) {
  const server = cameraServer(base)
  const controller = new AbortController()
  const { signal } = controller
  let peer: RTCPeerConnection | undefined
  let stream: MediaStream | undefined
  let localStream: MediaStream | undefined
  let session: string | undefined
  let lastSeen: Date | undefined
  let frameCount = 0
  let frameTimer: ReturnType<typeof setTimeout> | undefined
  const startupTimer = setTimeout(fail, 20000)
  let stallTimer: ReturnType<typeof setTimeout> | undefined

  function stop() {
    if (signal.aborted) return
    controller.abort()
    clearTimeout(startupTimer)
    clearTimeout(frameTimer)
    clearTimeout(stallTimer)
    peer?.close()
    localStream?.release(false)
    if (session) void server.disconnect(session)
  }

  function fail() {
    if (signal.aborted) return
    stop()
    update({ kind: 'offline', lastSeen })
  }

  async function checkFrames(connection: RTCPeerConnection, simulation: boolean) {
    if (signal.aborted) return
    try {
      const stats = await connection.getStats()
      if (signal.aborted) return
      let decoded = 0
      stats.forEach((report: { type?: string; kind?: string; framesDecoded?: number }) => {
        if (report.type === 'inbound-rtp' && report.kind === 'video') {
          decoded += report.framesDecoded ?? 0
        }
      })
      // A peer can remain connected after frames stop arriving.
      if (stream && decoded > frameCount) {
        const firstFrame = !lastSeen
        lastSeen = new Date()
        frameCount = decoded
        clearTimeout(startupTimer)
        clearTimeout(stallTimer)
        stallTimer = setTimeout(fail, 6000)
        if (firstFrame) update({ kind: 'online', stream, simulation })
      }
      frameTimer = setTimeout(() => { void checkFrames(connection, simulation) }, 1000)
    } catch {
      fail()
    }
  }

  async function connect() {
    const status = await server.status(signal)
    if (signal.aborted) return
    if (!status.ready) throw new Error('No video source')
    const connection = new RTCPeerConnection({ iceServers: [] })
    peer = connection
    connection.addEventListener('track', event => {
      const track = event.track
      if (signal.aborted || stream || track?.kind !== 'video') return
      if (!event.streams.length) localStream = new MediaStream([track])
      stream = event.streams[0] ?? localStream
      track.addEventListener('ended', fail)
      update({ kind: 'connecting', stream })
    })
    connection.addEventListener('connectionstatechange', () => {
      if (connection.connectionState === 'failed') fail()
    })
    connection.addTransceiver('video', { direction: 'recvonly' })
    await connection.setLocalDescription(await connection.createOffer())
    await gatherCandidates(connection, signal)
    if (signal.aborted) return
    const offer = connection.localDescription?.sdp
    if (!offer) throw new Error('Video offer unavailable')
    // Let an in-flight POST return its session ID so backgrounding can still close it.
    const answer = await server.answer(offer)
    if (signal.aborted) {
      void server.disconnect(answer.session)
      return
    }
    session = answer.session
    await connection.setRemoteDescription({ type: 'answer', sdp: answer.sdp })
    void checkFrames(connection, status.simulation)
  }

  void connect().catch(fail)
  return stop
}
