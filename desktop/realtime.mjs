import WebSocket from 'ws'
import { randomUUID } from 'node:crypto'
import { instructions, requestText } from './vision.mjs'
import { parseResult } from '../src/actions.mjs'

const frameBacklogLimit = 600000

// The public Realtime API accepts image messages and audio chunks on one socket.
// Frame rate and image retention here are local implementation choices.
export class Live {
  constructor(config, handlers, Socket = WebSocket) {
    this.handlers = handlers
    this.silenceMs = config.speed === 'fast' ? 320 : 350
    this.frames = []
    this.listening = false
    this.utterance = null
    this.voiceItems = new Map()
    this.lastStartMs = -1
    this.pendingClears = 0
    if (!config.realtimeKey) throw Error('实时连接需要单独配置 OpenAI 密钥')
    this.socket = new Socket(config.realtime, {
      headers: { Authorization: 'Bearer ' + config.realtimeKey },
      handshakeTimeout: 10000,
      maxPayload: 8 * 1024 * 1024,
      perMessageDeflate: false,
    })
    this.socket.on('message', (bytes) => {
      if (this.closed) return
      try {
        this.receive(JSON.parse(bytes.toString()))
      } catch {
        this.fail('实时服务返回了无效事件')
      }
    })
    this.socket.on('error', () => this.fail('实时服务连接失败，请检查密钥和模型权限'))
    this.socket.on('close', () => this.fail('实时连接已断开'))
    this.startTimer = setTimeout(() => this.fail('实时连接超时'), 15000)
  }

  send(event) {
    if (this.closed || this.socket.readyState !== 1) return false
    this.socket.send(JSON.stringify(event))
    return true
  }

  get speaking() {
    return !!this.utterance
  }

  rememberItem(id, state) {
    if (!id) return
    this.voiceItems.set(id, state)
    if (this.voiceItems.size > 128) this.voiceItems.delete(this.voiceItems.keys().next().value)
  }

  startSpeech({ item_id: id, audio_start_ms: at }) {
    // Realtime's timestamps are relative to the session's input audio stream.
    // IDs also cover retransmissions and servers that omit timestamps.
    if (id ? this.voiceItems.has(id) : this.speaking) return
    if (Number.isFinite(at) && at <= this.lastStartMs) return
    this.rememberItem(id, 'started')
    if (!this.ready || !this.listening || this.pendingClears) return
    if (Number.isFinite(at)) this.lastStartMs = at
    const utterance = { id }
    this.utterance = utterance
    // A synchronous takeover can itself stop the microphone.
    utterance.token = this.handlers.bargeIn()
    if (this.pending?.voice) this.pending.cancel()
  }

  commitSpeech({ item_id: id }) {
    const active = this.utterance
    if (!active || active.id !== id) {
      // A server-side commit can race a local stop. Remove that audio from
      // conversation context, but never delete a duplicate of an accepted item.
      const state = this.voiceItems.get(id)
      if (id && state !== 'committed' && state !== 'discarded') {
        this.rememberItem(id, 'discarded')
        this.send({ type: 'conversation.item.delete', item_id: id })
      }
      return
    }
    this.utterance = null
    this.rememberItem(id, 'committed')
    this.handlers.voice(active.token)
  }

  clearSpeech() {
    this.utterance = null
    this.lastFrame = null
    // Use the server acknowledgement as a boundary for starts already in flight.
    if (this.listening && this.send({ type: 'input_audio_buffer.clear' })) {
      this.pendingClears++
      if (this.pendingClears === 1)
        this.clearTimer = setTimeout(() => this.fail('实时语音重置超时，请重新连接'), 15000)
    }
  }

  cancelUtterance() {
    this.clearSpeech()
    if (this.pending?.voice) this.pending.cancel()
  }

  receive(e) {
    if (this.closed) return
    if (e.type === 'session.created') {
      this.send({
        type: 'session.update',
        session: {
          type: 'realtime',
          output_modalities: ['text'],
          instructions,
          audio: {
            input: {
              format: { type: 'audio/pcm', rate: 24000 },
              turn_detection: {
                type: 'server_vad',
                threshold: 0.5,
                silence_duration_ms: this.silenceMs,
                prefix_padding_ms: 250,
                create_response: false,
                interrupt_response: false,
              },
            },
          },
        },
      })
    } else if (e.type === 'session.updated') {
      clearTimeout(this.startTimer)
      this.ready = true
      this.handlers.ready()
    } else if (e.type === 'error') {
      if (!['response_cancel_not_active', 'item_not_found'].includes(e.error?.code)) {
        this.fail('实时服务未接受请求，请检查模型和额度')
      }
    } else if (e.type === 'input_audio_buffer.cleared') {
      if (this.pendingClears && --this.pendingClears === 0) clearTimeout(this.clearTimer)
    } else if (e.type === 'input_audio_buffer.speech_started') {
      this.startSpeech(e)
    } else if (e.type === 'input_audio_buffer.committed') {
      this.commitSpeech(e)
    } else if (e.type === 'response.done' && this.pending && e.response?.metadata?.turn === this.pending.id) {
      const pending = this.pending
      this.pending = null
      pending.clean()
      pending.record?.(e.response.usage)
      try {
        if (e.response.status !== 'completed') throw Error('实时响应中断')
        const text = e.response.output
          .flatMap((o) => o.content || [])
          .find((c) => c.type === 'output_text')?.text
        pending.resolve(parseResult(text))
      } catch (e) {
        pending.reject(e)
      }
    }
  }

  wantsFrame() {
    return !!(
      this.ready &&
      !this.closed &&
      (this.pending || this.speaking) &&
      this.socket.bufferedAmount <= frameBacklogLimit
    )
  }

  frame(url) {
    if (!this.wantsFrame()) return
    if (this.lastFrame === url) return
    const id = 'frame_' + randomUUID().replaceAll('-', '').slice(0, 20)
    if (this.frames.length === 3)
      this.send({
        type: 'conversation.item.delete',
        item_id: this.frames.shift(),
      })
    this.frames.push(id)
    this.lastFrame = url
    this.send({
      type: 'conversation.item.create',
      item: {
        id,
        type: 'message',
        role: 'user',
        content: [{ type: 'input_image', image_url: url }],
      },
    })
  }

  audio(float32) {
    if (!this.ready || !this.listening) return
    if (this.socket.bufferedAmount > 1500000) return this.fail('实时连接拥塞，已停止收音')
    const bytes = Buffer.alloc(float32.length * 2)
    for (let i = 0; i < float32.length; i++) {
      bytes.writeInt16LE(Math.round(Math.max(-1, Math.min(1, float32[i])) * 32767), i * 2)
    }
    this.send({
      type: 'input_audio_buffer.append',
      audio: bytes.toString('base64'),
    })
  }

  setMic(value) {
    if (!value) this.clearSpeech()
    this.listening = !!value && !this.closed
  }

  next(task, image, signal) {
    signal.throwIfAborted()
    if (!this.ready || this.closed || this.pending || this.speaking || this.socket.readyState !== 1)
      throw Error('实时连接还未就绪')
    // Background samples may be dropped. The still used to plan an action may not.
    if (this.socket.bufferedAmount > frameBacklogLimit) throw Error('实时画面发送拥塞，请重试')
    return new Promise((resolve, reject) => {
      const id = randomUUID()
      const timer = setTimeout(() => this.fail('实时响应超时'), 30000)
      const clean = () => {
        clearTimeout(timer)
        signal.removeEventListener('abort', cancel)
      }
      const cancel = () => {
        if (this.pending?.id !== id) return
        clean()
        this.pending = null
        this.send({ type: 'response.cancel' })
        reject(signal.reason ?? new DOMException('已中断语音请求', 'AbortError'))
      }
      signal.addEventListener('abort', cancel, { once: true })
      this.pending = {
        id,
        resolve,
        reject,
        clean,
        cancel,
        voice: !!task.voice,
        record: task.activity?.request(),
      }
      this.frame(image)
      this.send({
        type: 'conversation.item.create',
        item: {
          type: 'message',
          role: 'user',
          content: [{ type: 'input_text', text: requestText(task) }],
        },
      })
      this.send({
        type: 'response.create',
        response: { output_modalities: ['text'], metadata: { turn: id } },
      })
    })
  }

  fail(reason) {
    if (this.closed) return
    this.close(reason)
    this.handlers.error(reason)
  }

  close(reason = '实时连接已关闭') {
    if (this.closed) return
    this.closed = true
    this.listening = false
    this.utterance = null
    this.voiceItems.clear()
    clearTimeout(this.startTimer)
    clearTimeout(this.clearTimer)
    this.pending?.clean()
    this.pending?.reject(Error(reason))
    this.pending = null
    this.lastFrame = null
    this.frames = []
    this.socket.close()
  }
}
