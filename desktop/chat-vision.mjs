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
  const record = task?.activity?.request?.()
  // One model completion with the transport retry loop. Planning has no
  // side effects, so a gateway blip (502/503) or a rate limit is worth
  // retrying instead of failing the whole task. Slow failures are not
  // retried: the shared 45 s budget is already spent.
  const complete = async (messages) => {
    // Each round gets its own 45 s budget: a slow first answer must not
    // leave the corrective round with a sliver of the deadline.
    const timeout = AbortSignal.timeout(45000)
    const combined = signal ? AbortSignal.any([signal, timeout]) : timeout
    const body = {
      model: provider.model,
      temperature: 0,
      // Room for a reasoning model to think and still emit the action JSON.
      max_tokens: 2400,
      // Proxies that default to SSE must be told not to stream.
      stream: false,
      messages,
    }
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
      // The bridge returns a small JSON error body naming the real cause
      // (e.g. bridge_upstream_unreachable). Read it for the log, cancel
      // the rest, and map status classes to honest advice.
      const detail = typeof res.text === 'function' ? await res.text().catch(() => '') : ''
      await res.body?.cancel().catch(() => {})
      console.error('[planner] HTTP', res.status, 'from', url.origin, '-', detail.replace(/\s+/g, ' ').slice(0, 300))
      if ([502, 503, 504].includes(res.status)) {
        throw Error('模型桥接暂时连不上上游传输（服务过忙或未登录），稍等片刻再试')
      }
      if (res.status === 429) {
        throw Error('模型请求被限流，请稍等片刻再试')
      }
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
    // Empty and unfinished replies go back to the caller, which runs the
    // corrective round instead of failing the task outright.
    return { text: typeof text === 'string' ? text : '', finishReason: choice?.finish_reason ?? null }
  }
  const baseMessages = [
    { role: 'system', content: instructions },
    {
      role: 'user',
      content: [
        { type: 'text', text: requestText(task) },
        { type: 'image_url', image_url: { url: image } },
      ],
    },
  ]
  // A rejected plan is not fatal: models answer in pixels or malformed
  // JSON. One corrective round with the rejection as feedback usually
  // recovers the task without user intervention. Validation messages are
  // Chinese engine strings; the note to the model stays English.
  const planErrors = {
    '动作格式无效': 'an action had an invalid format',
    '动作坐标或数值超出范围': 'coordinates or values were out of range: x and y are 0..1000 relative to the image (scroll dy −1200..1200, wait ms 50..3000)',
    '未知的动作类型': 'an unknown action type was used',
    '滚动距离不能为零': 'a scroll action had a zero distance',
    '线条需要 2 到 100 个点': 'a draw action had fewer than 2 or more than 100 points',
    '每次必须返回 1 到 8 个动作': 'the actions array had fewer than 1 or more than 8 items',
    '结束动作必须排在最后': 'the done action was not last',
    '模型没有完成响应': 'the reply was empty or cut off before any JSON',
    '模型没有返回有效的 JSON 动作，已停止': 'the reply was not valid JSON in the required format',
    '文字为空、过长或含有控制字符': 'the text to type was empty, too long or contained control characters',
    '不支持这个按键组合': 'the key combination is not supported',
  }
  let rejection
  for (let round = 0; ; round++) {
    const messages = rejection
      ? [
          ...baseMessages,
          // An empty assistant turn is legal here but some gateways 400 on
          // it; a placeholder keeps the exchange well-formed everywhere.
          { role: 'assistant', content: rejection.text.trim() || '(empty reply)' },
          { role: 'user', content: rejection.note },
        ]
      : baseMessages
    const { text, finishReason } = await complete(messages)
    try {
      if (!text.trim()) throw Error('模型没有完成响应')
      // A reasoning model can legitimately hit the token ceiling after
      // thinking; the parse below decides whether the truncated answer
      // is usable.
      if (finishReason && !['stop', 'end_turn', 'length'].includes(finishReason)) {
        throw Error('模型没有完成响应')
      }
      return parseResult(text)
    } catch (e) {
      signal?.throwIfAborted()
      // A round-1 timeout already threw out of complete(); a caller abort
      // was rethrown above. Any remaining round-1 failure is model
      // behavior, so run the corrective round.
      if (rejection) throw e
      rejection = {
        text,
        note:
          'Your previous reply was rejected: ' +
          (planErrors[e.message] || e.message) +
          '. Reply again with ONLY valid minified JSON {"actions":[...]}. Coordinates are integers 0..1000 relative to the image, never pixel coordinates of the screen; scroll dy stays within ±1200 and is never zero; wait ms stays 50..3000.',
      }
    }
  }
}
