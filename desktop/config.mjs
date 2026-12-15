import { parseEnv } from 'node:util'
import { readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { DEFAULT_VALEN_MODEL, DEFAULT_VALEN_URL } from './valen-decision.mjs'
import { DEFAULT_ANTHROPIC_MODEL } from './anthropic.mjs'
import { isLoopbackUrl } from './chat-vision.mjs'
import { isDeepSeekTextModel } from './text-model.mjs'

function endpoint(base, suffix) {
  const url = new URL(String(base).trim())
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash) {
    throw Error('模型地址必须为 HTTP(S) 基础地址')
  }
  url.pathname = url.pathname.replace(/\/+$/, '').replace(new RegExp(`/v1(?:/${suffix})?$`), '') + '/v1/' + suffix
  return url
}

// T3 Code (OpenCode-compatible) model config. The same file can declare custom
// providers under `provider` or `providers`; each entry needs options.baseURL.
export function t3File(opts = {}) {
  if (opts.t3Path) return opts.t3Path
  const custom = String(opts.T3_CONFIG || '').trim()
  if (custom) return custom
  return join(homedir(), '.config', 'opencode', 'opencode.json')
}

function t3Entry(id, entry) {
  const baseURL = String(entry?.options?.baseURL || '').trim()
  if (!baseURL) return null
  try {
    const url = new URL(baseURL)
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return null
    const models = Object.keys(entry.models ?? {})
    return {
      id,
      name: String(entry.name || id),
      baseURL,
      apiKey: String(entry.options.apiKey || '').trim(),
      models,
      local: isLoopbackUrl(url),
    }
  } catch {
    return null
  }
}

export function readT3Config(file) {
  let raw
  try {
    raw = readFileSync(file, 'utf8')
  } catch {
    return { providers: [], error: 'not-found' }
  }
  let parsed
  try {
    parsed = JSON.parse(raw)
  } catch {
    return { providers: [], error: 'invalid' }
  }
  const providers = []
  for (const map of [parsed?.provider, parsed?.providers]) {
    if (!map || typeof map !== 'object') continue
    for (const [id, entry] of Object.entries(map)) {
      if (typeof entry !== 'object' || !entry) continue
      const clean = t3Entry(String(id), entry)
      if (clean && !providers.some((p) => p.id === clean.id)) providers.push(clean)
    }
  }
  // Local proxies first, then by model count, then by id for a stable order.
  providers.sort(
    (a, b) =>
      Number(b.local) - Number(a.local) || b.models.length - a.models.length || (a.id < b.id ? -1 : 1),
  )
  return { providers, error: providers.length ? null : 'empty' }
}

// A connection may pin one T3 provider; otherwise prefer a local proxy.
export function pickT3Provider(t3, wanted) {
  if (!t3.providers.length) return null
  if (wanted) {
    const found = t3.providers.find((p) => p.id === wanted)
    if (found) return found
  }
  return t3.providers[0]
}

export function loadConfig(file, env = process.env) {
  let dot = {}
  try {
    dot = parseEnv(readFileSync(file, 'utf8'))
  } catch (e) {
    if (e.code !== 'ENOENT') throw e
  }
  const opts = { ...dot, ...env }
  // Keep the two providers' credentials isolated, even if both are configured.
  const proxy = Boolean(opts.BASE_URL)
  const responses = endpoint(opts.BASE_URL || opts.OPENAI_BASE_URL || 'https://api.openai.com', 'responses')
  const token = proxy ? opts.AUTH_TOKEN : opts.OPENAI_API_KEY
  const model = opts.SKYDIVE_MODEL || (proxy ? 'deepseek-v4.1-flash' : 'gpt-5-mini')
  const alternate = opts.SKYDIVE_ALTERNATE_MODEL?.trim()
  const profile = (name) => ({
    model: name,
    textOnly: isDeepSeekTextModel(name),
    effort: opts.SKYDIVE_EFFORT ?? (name === 'gpt-6-luna' ? 'low' : undefined),
  })
  const realtime = endpoint('https://api.openai.com', 'realtime')
  realtime.protocol = 'wss:'
  realtime.searchParams.set('model', opts.SKYDIVE_REALTIME_MODEL || 'gpt-realtime-2.1')
  const valenEnabled = opts.VALEN_DISABLED !== '1'
  const valenUrl = valenEnabled ? endpoint(opts.VALEN_API_URL?.trim() || DEFAULT_VALEN_URL, 'decisions') : null
  const valenModel = opts.VALEN_MODEL?.trim() || DEFAULT_VALEN_MODEL
  const anthropicKey = opts.ANTHROPIC_API_KEY?.trim() || ''
  const anthropicModel = opts.ANTHROPIC_MODEL?.trim() || DEFAULT_ANTHROPIC_MODEL
  const customChat = Boolean(opts.CHAT_BASE_URL?.trim())
  const openrouterKey = opts.OPENROUTER_API_KEY?.trim() || ''
  const chatBase = customChat ? opts.CHAT_BASE_URL.trim() : openrouterKey ? 'https://openrouter.ai/api/v1' : ''
  const chatUrl = chatBase ? endpoint(chatBase, 'chat/completions') : null
  const chatKey = customChat ? opts.CHAT_API_KEY?.trim() || '' : openrouterKey
  const chatModel = customChat
    ? opts.CHAT_MODEL?.trim() || 'qwen2.5vl'
    : opts.OPENROUTER_MODEL?.trim() || 'anthropic/claude-sonnet-4.5'
  const chatTextOnly = customChat && (opts.CHAT_TEXT_ONLY?.trim() === '1' || opts.T3_TEXT_ONLY?.trim() === '1')
  // T3 discovery is opt-in so tests and plain proxy setups stay hermetic. The
  // desktop app passes T3_DISCOVER=1 at launch; T3_CONFIG also enables it.
  const t3Discover = Boolean(opts.T3_CONFIG?.trim()) || opts.T3_DISCOVER?.trim() === '1'
  const t3 = t3Discover ? readT3Config(t3File(opts)) : null
  return {    responses,
    ...profile(model),
    alternate: alternate && alternate !== model ? profile(alternate) : null,
    ocrLang: opts.SKYDIVE_OCR_LANG || 'eng',
    token,
    realtime,
    realtimeKey: opts.OPENAI_API_KEY,
    geminiKey: opts.GEMINI_API_KEY?.trim(),
    geminiLiveModel: 'gemini-4-live',
    deepseekKey: opts.DEEPSEEK_API_KEY?.trim(),
    anthropicKey,
    anthropicModel,
    chatUrl,
    chatKey,
    chatModel,
    chatTextOnly,
    ...(t3Discover && {
      t3,
      t3Provider: opts.T3_PROVIDER?.trim() || '',
      t3Path: t3File(opts),
    }),
    valenUrl,
    valenModel,
    valenKey: opts.VALEN_API_KEY?.trim() || '',
    goalDecider: opts.SKYDIVE_GOAL_DECIDER?.trim() || 'valen',
    typesafeKey: opts.TYPESAFE_API_KEY?.trim() || '',
    voicePath: opts.SKYDIVE_ASR_DIR,
  }
}

// Primary and alternate share one endpoint. Native profiles have their own
// isolated credential and never inherit a proxy token. Only a settings change
// can select another model. A failed text request must never trigger a screenshot.
export function selectModel(config, slot = 'primary') {
  if (slot === 'primary') return config
  if (slot === 'valen' && config.valenUrl)
    return {
      model: config.valenModel || DEFAULT_VALEN_MODEL,
      textOnly: false,
      valenUrl: config.valenUrl,
      valenKey: config.valenKey || '',
    }
  if (slot === 'anthropic' && config.anthropicKey)
    return {
      model: config.anthropicModel || DEFAULT_ANTHROPIC_MODEL,
      textOnly: false,
      anthropicKey: config.anthropicKey,
    }
  if (slot === 'chat' && config.chatUrl && (config.chatKey || isLoopbackUrl(config.chatUrl)))
    return {
      model: config.chatModel,
      textOnly: config.chatTextOnly === true || isDeepSeekTextModel(config.chatModel),
      chatUrl: config.chatUrl,
      chatKey: config.chatKey || '',
    }
  if (slot === 'deepseek' && config.deepseekKey)
    return {
      model: 'deepseek-flash',
      textOnly: false,
      deepseekKey: config.deepseekKey,
    }
  if (slot === 'alternate' && config.alternate) return { ...config, ...config.alternate }
  throw Error('所选模型未配置，请检查设置')
}

// Explicit allowlist for renderer IPC. Do not forward a config or URL object.
export function modelMenu(config) {
  const describe = ({ model, textOnly }) => ({ model, textOnly })
  return {
    ...describe(config),
    alternate: config.alternate ? describe(config.alternate) : null,
    vision: !!config.token,
    ...(config.valenUrl && {
      valen: { ...describe(selectModel(config, 'valen')), endpoint: config.valenUrl.origin },
    }),
    ...(config.anthropicKey && {
      anthropic: { ...describe(selectModel(config, 'anthropic')), endpoint: 'https://api.anthropic.com' },
    }),
    ...(config.chatUrl &&
      (config.chatKey || isLoopbackUrl(config.chatUrl)) && {
        chat: {
          ...describe(selectModel(config, 'chat')),
          endpoint: config.chatUrl.origin,
          local: isLoopbackUrl(config.chatUrl),
        },
      }),
    ...(config.deepseekKey && {
      deepseek: { ...describe(selectModel(config, 'deepseek')), endpoint: 'https://api.deepseek.com' },
    }),
    ...(config.t3?.providers?.length && {
      t3: {
        models: config.t3.providers.map((p) => ({
          id: p.id,
          name: p.name,
          local: p.local,
          models: p.models.slice(0, 64),
        })),
      },
    }),
    ...(config.geminiKey && { gemini: { model: config.geminiLiveModel } }),
    endpoint: config.responses.origin,
  }
}
