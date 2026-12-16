import { frameLayout } from '../src/viewport.mjs'
const video = document.createElement('video')
video.muted = true
const canvas = document.createElement('canvas')
let capture,
  active,
  microphone,
  audioContext,
  deviceRun = 0
const stopTracks = (s) => s?.getTracks().forEach((t) => t.stop())

export function endCapture() {
  active = null
  capture = null
  stopTracks(video.srcObject)
  video.srcObject = null
  canvas.width = canvas.height = 0
}

async function openVideo(id) {
  const stream = await navigator.mediaDevices.getDisplayMedia({
    video: { cursor: 'never', frameRate: { ideal: 8, max: 12 } },
    audio: false,
  })
  if (active !== id) {
    stopTracks(stream)
    throw Error('已取消共享')
  }
  video.srcObject = stream
  stream.getVideoTracks()[0].onended = () => {
    if (active === id) {
      endCapture()
      window.sky.call('fault', '已停止共享屏幕')
    }
  }
  await video.play()
}

export async function getFrame(layout) {
  if (!capture) {
    const id = (active = {})
    capture = openVideo(id).catch((e) => {
      if (active === id) endCapture()
      throw Error('Could not read the screen. Restart the app and try again (' + e.name + ')')
    })
  }
  const pending = capture
  await pending
  if (pending !== capture || !video.videoWidth) throw Error('屏幕共享已结束')
  // The panel may expand while capture starts. Cover both the previous and
  // the latest panel rectangles, including feedback added in the same turn.
  const current = await window.sky.call('panelBounds')
  if (pending !== capture || !current?.width) throw Error('屏幕共享已结束')
  current.height = Math.max(current.height, document.getElementById('dock').offsetHeight)
  const { source, width, height, mask } = frameLayout(layout, video.videoWidth, video.videoHeight)
  const nextMask = frameLayout({ ...layout, panel: current }, video.videoWidth, video.videoHeight).mask
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d', { alpha: false })
  ctx.drawImage(video, ...source, 0, 0, width, height)
  ctx.fillStyle = '#e4e9ef'
  ctx.fillRect(...mask)
  ctx.fillRect(...nextMask)
  return canvas.toDataURL('image/jpeg', 0.78)
}

export function endMic() {
  deviceRun++
  stopTracks(microphone)
  microphone = null
  if (audioContext) audioContext.close().catch(() => {})
  audioContext = null
}

// Preferred input device. An empty value means the system default.
const micPreference = () => localStorage.getItem('micDeviceId') || ''
export function setMicDevice(id) {
  if (id) localStorage.setItem('micDeviceId', id)
  else localStorage.removeItem('micDeviceId')
}
export async function micDevices() {
  const list = await navigator.mediaDevices.enumerateDevices()
  return list
    .filter((d) => d.kind === 'audioinput')
    .map((d, index) => ({ id: d.deviceId, label: d.label || '', index }))
}

export async function openMic(rate) {
  const run = ++deviceRun
  const want = micPreference()
  const base = {
    channelCount: 1,
    echoCancellation: true,
    noiseSuppression: true,
    autoGainControl: true,
  }
  let stream
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: want ? { ...base, deviceId: { exact: want } } : base,
      video: false,
    })
  } catch (e) {
    // A saved device can disappear. Fall back to the default instead of failing.
    if (!want || !['OverconstrainedError', 'NotFoundError'].includes(e?.name)) throw e
    localStorage.removeItem('micDeviceId')
    stream = await navigator.mediaDevices.getUserMedia({ audio: base, video: false })
  }
  if (run !== deviceRun) {
    stopTracks(stream)
    return
  }
  microphone = stream
  const context = (audioContext = new AudioContext({ sampleRate: rate }))
  await context.audioWorklet.addModule(new URL('./audio-worklet.js', import.meta.url))
  if (run !== deviceRun) return
  const source = context.createMediaStreamSource(stream)
  const processor = new AudioWorkletNode(context, 'microphone', { numberOfOutputs: 1, channelCount: 1 })
  const silent = context.createGain()
  silent.gain.value = 0
  processor.port.onmessage = ({ data }) => {
    if (run === deviceRun) window.sky.audio(data)
  }
  stream.getAudioTracks()[0].onended = () => window.sky.call('mic', false)
  source.connect(processor).connect(silent).connect(context.destination)
  await context.resume()
  return true
}
