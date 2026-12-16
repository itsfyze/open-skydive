import { parseResult } from '../src/actions.mjs'
import { instructions, requestText } from './vision.mjs'

export function isLoopbackUrl(value) {
  try {
    const u = value instanceof URL ? value : new URL(String(value))
    if (!['http:', 'https:'].includes(u.protocol)) return false
    return ['localhost', '[::1]'].includes(u.hostname) || /^127(?:\.\d{1,3}){3}$/.test(u.hostname)
  } catch {
    return false
  }
}

// Generic OpenAI-compatible Chat Completions vision planner (Ollama, LM Studio,
// OpenRouter, Qwen-VL, etc.). Empty API keys are permitted on loopback hosts only.
// Some proxies stream an SSE answer even when stream is false, so both
// transports parse here.
export function sseToCompletion(text) {
  let content = ''
  let reason = null
  for (const line of text.split(/\r?\n/)) {
    if (!line.startsWith('data:')) continue
    const payload = line.slice(5).trim()
    if (!payload || payload === '[DONE]') continue
    let event
    try {
      event = JSON.parse(payload)
    } catch {
      continue
    }
    const choice = event?.choices?.[0]
    const delta = choice?.delta?.content ?? choice?.message?.content
    if (typeof delta === 'string') content += delta
    else if (Array.isArray(delta))
      content += delta
        .filter((c) => c?.type === 'text' && typeof c.text === 'string')
        .map((c) => c.text)
        .join('')
    if (choice?.finish_reason) reason = choice.finish_reason
  }
  return { choices: [{ finish_reason: reason, message: { role: 'assistant', content } }] }
}

async function readCompletion(res) {
  const type = res.headers.get('content-type') || ''
  let raw
  try {
    raw = await res.text()
  } catch (e) {
    // A stalled body read is a transport outcome, not a parse failure.
    if (e?.name === 'TimeoutError' || e?.name === 'AbortError') throw e
    throw Error('模型返回了无法解析的响应，请检查接口兼容性')
  }
  if (!type.includes('text/event-stream')) {
    try {
      return JSON.parse(raw)
    } catch {
      // Some proxies stream SSE while labeling it application/json.
      if (raw.includes('data:')) return sseToCompletion(raw)
      throw Error('模型返回了无法解析的响应，请检查接口兼容性')
    }
  }
  return sseToCompletion(raw)
}

export async function planChatVision(provider, task, image, signal, send = fetch) {
  signal?.throwIfAborted()
  if (!provider?.chatUrl) throw Error('未配置兼容视觉模型地址')
  const url = provider.chatUrl instanceof URL ? provider.chatUrl : new URL(String(provider.chatUrl))
  if (!['http:', 'https:'].includes(url.protocol)) throw Error('未配置兼容视觉模型地址')
  const key = provider.chatKey?.trim() || ''
  if (!key && !isLoopbackUrl(url)) throw Error('远程视觉模型需要 API 密钥')
  if (typeof image !== 'string' || !/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(image)) {
    throw Error('视觉模型截图无效')
  }
  const headers = { 'Content-Type': 'application/json' }
  if (key) headers.Authorization = 'Bearer ' + key
  const body = {
    model: provider.model,
    temperature: 0,
    // Room for a reasoning model to think and still emit the action JSON.
    max_tokens: 2400,
    // Proxies that default to SSE must be told not to stream.
    stream: false,
    messages: [
      { role: 'system', content: instructions },
      {
        role: 'user',
        content: [
          { type: 'text', text: requestText(task) },
          { type: 'image_url', image_url: { url: image } },
        ],
      },
    ],
  }
  const record = task?.activity?.request?.()
  const timeout = AbortSignal.timeout(45000)
  const combined = signal ? AbortSignal.any([signal, timeout]) : timeout
  // Planning has no side effects, so a gateway blip (502/503) or a rate
  // limit is worth retrying instead of failing the whole task. Slow
  // failures are not retried: the shared 45 s budget is already spent.
  let res, data
  for (let attempt = 1; ; attempt++) {
    let transport
    try {
      res = await send(url.toString(), {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
        redirect: 'error',
        signal: combined,
      })
    } catch (e) {
      signal?.throwIfAborted()
      if (e.name === 'TimeoutError' || attempt >= 3) {
        if (e.name !== 'TimeoutError') console.error('[planner] request to', url.origin, 'failed:', e?.message)
        throw Error(
          e.name === 'TimeoutError'
            ? '模型 45 秒内没有响应'
            : '模型连接失败，请检查网络和服务地址',
        )
      }
      transport = e
    }
    if (!transport) {
      if (!res.ok) {
        if (attempt >= 3 || ![429, 500, 502, 503, 504].includes(res.status)) break
        await res.body?.cancel()
      } else {
        try {
          data = await readCompletion(res)
        } catch (e) {
          signal?.throwIfAborted()
          // A stalled body read is a transport outcome, not a parse failure.
          if (e?.name === 'TimeoutError') throw Error('模型 45 秒内没有响应')
          if (e?.name === 'AbortError') throw e
          throw Error('模型返回了无法解析的响应，请检查接口兼容性')
        }
        break
      }
    }
    signal?.throwIfAborted()
    await new Promise((resolve) => {
      const timer = setTimeout(resolve, 1200 * attempt)
      signal?.addEventListener('abort', () => {
        clearTimeout(timer)
        resolve()
      }, { once: true })
    })
  }
  signal?.throwIfAborted()
  if (!res.ok) {
    await res.body?.cancel()
    console.error('[planner] HTTP', res.status, 'from', url.origin)
    throw Error(
      [401, 403].includes(res.status)
        ? '模型请求失败，请检查密钥和模型访问权限'
        : [400, 404, 415, 422].includes(res.status)
          ? '模型拒绝了请求，若模型不支持截图，请改用纯文本模型（本地 OCR 规划）'
          : '模型请求失败，请检查模型名称、权限和额度',
    )
  }
  record?.(data?.usage)
  const choice = data?.choices?.[0]
  const content = choice?.message?.content
  const text = Array.isArray(content)
    ? content
        .filter((c) => c?.type === 'text' && typeof c.text === 'string')
        .map((c) => c.text)
        .join('')
    : content
  if (typeof text !== 'string' || !text.trim()) throw Error('模型没有完成响应')
  // A reasoning model can legitimately hit the token ceiling after thinking;
  // the action parse below decides whether the truncated answer is usable.
  if (choice?.finish_reason && !['stop', 'end_turn', 'length'].includes(choice.finish_reason)) {
    throw Error('模型没有完成响应')
  }
  return parseResult(text)
}
