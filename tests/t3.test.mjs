import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir, devNull } from 'node:os'
import { join } from 'node:path'
import { loadConfig, modelMenu, pickT3Provider, readT3Config, t3File } from '../desktop/config.mjs'
import { draftConfig } from '../desktop/setup.mjs'
import { planChatVision, sseToCompletion } from '../desktop/chat-vision.mjs'
import { canCountdown, countdownMs, defaults } from '../src/session.mjs'
import { action } from '../src/actions.mjs'

function writeT3(directory, body) {
  const file = join(directory, 'opencode.json')
  writeFileSync(file, JSON.stringify(body))
  return file
}

function t3Fixture() {
  return {
    provider: {
      'kaggle-qwen4': {
        npm: '@ai-sdk/openai-compatible',
        name: 'Kaggle Qwen4',
        options: { baseURL: 'https://remote.example/v1', apiKey: 'remote-key' },
        models: { 'qwen4-35b': {} },
      },
    },
    providers: {
      deepai: {
        name: 'deepai bridge',
        options: { baseURL: 'http://127.0.0.1:8001/v1', apiKey: 'local-key' },
        models: { 'glm-5.3-flash': {}, 'deepseek-v4.1-flash': {} },
      },
      broken: { name: 'no base url', options: {}, models: { x: {} } },
    },
  }
}

test('readT3Config merges both maps, drops unusable entries and sorts local first', (t) => {
  const directory = mkdtempSync(join(tmpdir(), 'skydive-t3-'))
  t.after(() => rmSync(directory, { recursive: true, force: true }))
  const file = writeT3(directory, t3Fixture())

  const t3 = readT3Config(file)
  assert.equal(t3.error, null)
  assert.deepEqual(t3.providers.map((p) => p.id), ['deepai', 'kaggle-qwen4'])
  const local = t3.providers[0]
  assert.equal(local.local, true)
  assert.equal(local.baseURL, 'http://127.0.0.1:8001/v1')
  assert.deepEqual(local.models, ['glm-5.3-flash', 'deepseek-v4.1-flash'])
  assert.equal(pickT3Provider(t3).id, 'deepai')
  assert.equal(pickT3Provider(t3, 'kaggle-qwen4').id, 'kaggle-qwen4')
  assert.equal(pickT3Provider(t3, 'missing').id, 'deepai')
})

test('readT3Config reports missing, invalid and empty configs', (t) => {
  assert.equal(readT3Config(join(tmpdir(), 'skydive-t3-missing.json')).error, 'not-found')
  const directory = mkdtempSync(join(tmpdir(), 'skydive-t3-'))
  t.after(() => rmSync(directory, { recursive: true, force: true }))
  const invalid = join(directory, 'broken.json')
  writeFileSync(invalid, '{ nope')
  assert.equal(readT3Config(invalid).error, 'invalid')
  const empty = join(directory, 'empty.json')
  writeFileSync(empty, '{}')
  assert.equal(readT3Config(empty).error, 'empty')
})

test('t3File honors T3_CONFIG and falls back to the default opencode path', () => {
  assert.equal(t3File({ T3_CONFIG: 'D:/cfg/opencode.json' }), 'D:/cfg/opencode.json')
  assert.ok(t3File({}).endsWith(join('.config', 'opencode', 'opencode.json')))
})

test('a t3 connection resolves endpoint and key from the T3 config at load time', (t) => {
  const directory = mkdtempSync(join(tmpdir(), 'skydive-t3-'))
  t.after(() => rmSync(directory, { recursive: true, force: true }))
  const path = writeT3(directory, t3Fixture())
  const base = loadConfig(devNull, { T3_CONFIG: path })

  const config = draftConfig({ provider: 't3', model: 'glm-5.3-flash' }, base)
  assert.equal(config.chatUrl.href, 'http://127.0.0.1:8001/v1/chat/completions')
  assert.equal(config.chatModel, 'glm-5.3-flash')
  assert.equal(config.chatKey, 'local-key')
  assert.equal(config.chatTextOnly, false)

  const pinned = draftConfig(
    { provider: 't3', model: 'qwen4-35b', t3Provider: 'kaggle-qwen4', textOnly: true },
    base,
  )
  assert.equal(pinned.chatUrl.href, 'https://remote.example/v1/chat/completions')
  assert.equal(pinned.chatKey, 'remote-key')
  assert.equal(pinned.chatTextOnly, true)

  // A model id from any entry resolves to that entry.
  const other = draftConfig({ provider: 't3', model: 'qwen4-35b' }, base)
  assert.equal(other.chatKey, 'remote-key')
})

test('chat slot textOnly follows the flag and DeepSeek text model ids', (t) => {
  const directory = mkdtempSync(join(tmpdir(), 'skydive-t3-'))
  t.after(() => rmSync(directory, { recursive: true, force: true }))
  const path = writeT3(directory, t3Fixture())
  const vision = loadConfig(devNull, { T3_CONFIG: path, CHAT_BASE_URL: 'http://127.0.0.1:8001/v1', CHAT_MODEL: 'glm-5.3-flash' })
  assert.equal(vision.chatTextOnly, false)
  const text = loadConfig(devNull, {
    T3_CONFIG: path,
    CHAT_BASE_URL: 'http://127.0.0.1:8001/v1',
    CHAT_MODEL: 'deepseek-v4.1-flash',
  })
  assert.equal(text.chatTextOnly, false)
  const forced = loadConfig(devNull, {
    T3_CONFIG: path,
    CHAT_BASE_URL: 'http://127.0.0.1:8001/v1',
    CHAT_MODEL: 'glm-5.3-flash',
    CHAT_TEXT_ONLY: '1',
  })
  assert.equal(forced.chatTextOnly, true)
})

test('modelMenu exposes T3 model ids but never keys', (t) => {
  const directory = mkdtempSync(join(tmpdir(), 'skydive-t3-'))
  t.after(() => rmSync(directory, { recursive: true, force: true }))
  const path = writeT3(directory, t3Fixture())
  const config = loadConfig(devNull, { T3_CONFIG: path })
  const menu = modelMenu(config)
  assert.equal(menu.t3.models[0].id, 'deepai')
  assert.deepEqual(menu.t3.models[0].models, ['glm-5.3-flash', 'deepseek-v4.1-flash'])
  assert.equal(JSON.stringify(menu).includes('local-key'), false)
  assert.equal(JSON.stringify(menu).includes('remote-key'), false)
})

test('countdown duration is clamped and risky clicks only auto-countdown on opt-in', () => {
  const desktop = { ...defaults, desktop: true }
  const plain = action({ name: 'click', x: 500, y: 500 })
  const risky = action({ name: 'click', x: 500, y: 500, review: 'Sends a message' })
  assert.equal(canCountdown(plain, desktop), true)
  assert.equal(canCountdown(risky, desktop), false)
  assert.equal(canCountdown(risky, { ...desktop, countdownRisky: true }), true)
  assert.equal(canCountdown(plain, { ...desktop, countdown: false }), false)

  assert.equal(countdownMs({ countdownMs: 2500 }), 2500)
  assert.equal(countdownMs({ countdownMs: 10 }), 500)
  assert.equal(countdownMs({ countdownMs: 99999 }), 10000)
  assert.equal(countdownMs({ countdownMs: 'junk' }), 2500)
  assert.equal(countdownMs({}, 3000), 3000)
})

test('sseToCompletion joins streamed deltas, skips [DONE] and comments', () => {
  const sse = [
    ': keep-alive',
    'data: {"choices":[{"index":0,"delta":{"role":"assistant"},"finish_reason":null}]}',
    '',
    'data: {"choices":[{"index":0,"delta":{"content":"he"},"finish_reason":null}]}',
    'data: {"choices":[{"index":0,"delta":{"content":"llo"},"finish_reason":null}]}',
    'data: [DONE]',
    '',
  ].join('\r\n')
  const done = sseToCompletion(sse)
  assert.equal(done.choices[0].message.content, 'hello')
  assert.equal(done.choices[0].finish_reason, null)
})

test('sseToCompletion accepts array content parts and a finish reason', () => {
  const sse =
    'data: {"choices":[{"delta":{"content":[{"type":"text","text":"a"},{"type":"other"}]}}]}\n' +
    'data: {"choices":[{"delta":{},"finish_reason":"stop"}]}'
  const done = sseToCompletion(sse)
  assert.equal(done.choices[0].message.content, 'a')
  assert.equal(done.choices[0].finish_reason, 'stop')
})

test('planChatVision parses an SSE answer from a proxy that streams anyway', async () => {
  const sse =
    'data: {"choices":[{"delta":{"content":"{\\"actions\\":[{\\"name\\":\\"wait\\",\\"ms\\":50}]}"},"finish_reason":null}]}\n' +
    'data: {"choices":[{"delta":{},"finish_reason":"stop"}]}'
  let sent
  const send = async (url, init) => {
    sent = { url, init }
    return {
      ok: true,
      headers: { get: (k) => (k.toLowerCase() === 'content-type' ? 'text/event-stream' : null) },
      text: async () => sse,
    }
  }
  const result = await planChatVision(
    { chatUrl: 'http://127.0.0.1:8001/v1/chat/completions', chatKey: '', model: 'test' },
    { goal: 'find then type test', config: { guide: true, instructions: '' }, memory: [], history: [], rounds: 1, controls: null },
    'data:image/png;base64,iVBORw0KGgo=',
    undefined,
    send,
  )
  assert.equal(JSON.parse(sent.init.body).stream, false)
  assert.deepEqual(result, [{ name: 'wait', ms: 50 }])
})

test('planChatVision retries a transient gateway failure and succeeds', async () => {
  const ok = {
    ok: true,
    headers: { get: () => 'application/json' },
    text: async () => JSON.stringify({ choices: [{ finish_reason: 'stop', message: { content: '{"actions":[{"name":"wait","ms":50}]}' } }] }),
  }
  const queue = [{ ok: false, status: 502, body: { cancel: async () => {} } }, { ok: false, status: 502, body: { cancel: async () => {} } }, ok]
  let calls = 0
  const result = await planChatVision(
    { chatUrl: 'http://127.0.0.1:8001/v1/chat/completions', chatKey: '', model: 'test' },
    { goal: 'x', config: { guide: true, instructions: '' }, memory: [], history: [], rounds: 1, controls: null },
    'data:image/png;base64,iVBORw0KGgo=',
    undefined,
    async () => queue[calls++],
  )
  assert.equal(calls, 3)
  assert.deepEqual(result, [{ name: 'wait', ms: 50 }])
})

test('planChatVision stops after three attempts and reports the last HTTP status', async () => {
  let calls = 0
  await assert.rejects(
    planChatVision(
      { chatUrl: 'http://127.0.0.1:8001/v1/chat/completions', chatKey: '', model: 'test' },
      { goal: 'x', config: { guide: true, instructions: '' }, memory: [], history: [], rounds: 1, controls: null },
      'data:image/png;base64,iVBORw0KGgo=',
      undefined,
      async () => {
        calls++
        return { ok: false, status: 502, body: { cancel: async () => {} } }
      },
    ),
    /模型请求失败，请检查模型名称、权限和额度/,
  )
  assert.equal(calls, 3)
})

test('planChatVision reports a malformed 200 as an incompatible response, without retrying', async () => {
  let calls = 0
  await assert.rejects(
    planChatVision(
      { chatUrl: 'http://127.0.0.1:8001/v1/chat/completions', chatKey: '', model: 'test' },
      { goal: 'x', config: { guide: true, instructions: '' }, memory: [], history: [], rounds: 1, controls: null },
      'data:image/png;base64,iVBORw0KGgo=',
      undefined,
      async () => {
        calls++
        // Real undici res.text() succeeds but the body is HTML junk.
        return { ok: true, headers: { get: () => 'application/json' }, text: async () => '<html>gateway error</html>' }
      },
    ),
    /无法解析的响应/,
  )
  assert.equal(calls, 1)
})

test('planChatVision reports a stalled response body as a timeout, without retrying', async () => {
  let calls = 0
  await assert.rejects(
    planChatVision(
      { chatUrl: 'http://127.0.0.1:8001/v1/chat/completions', chatKey: '', model: 'test' },
      { goal: 'x', config: { guide: true, instructions: '' }, memory: [], history: [], rounds: 1, controls: null },
      'data:image/png;base64,iVBORw0KGgo=',
      undefined,
      async () => {
        calls++
        const stalled = new Error('The operation was aborted due to timeout')
        stalled.name = 'TimeoutError'
        throw stalled
      },
    ),
    /模型 45 秒内没有响应/,
  )
  assert.equal(calls, 1)
})

test('planChatVision recovers an out-of-range plan on one corrective round', async () => {
  const bodies = []
  const replies = [
    // First answer uses raw screen pixels: x=1500 is outside 0..1000.
    '{"actions":[{"name":"click","x":1500,"y":900}]}',
    '{"actions":[{"name":"click","x":500,"y":320}]}',
  ]
  let calls = 0
  const result = await planChatVision(
    { chatUrl: 'http://127.0.0.1:8001/v1/chat/completions', chatKey: '', model: 'test' },
    { goal: 'x', config: { guide: true, instructions: '' }, memory: [], history: [], rounds: 1, controls: null },
    'data:image/png;base64,iVBORw0KGgo=',
    undefined,
    async (_url, options) => {
      bodies.push(JSON.parse(options.body))
      return {
        ok: true,
        headers: { get: () => 'application/json' },
        text: async () =>
          JSON.stringify({
            choices: [{ finish_reason: 'stop', message: { content: replies[calls++] } }],
          }),
      }
    },
  )
  assert.equal(calls, 2)
  assert.deepEqual(result, [{ name: 'click', x: 500, y: 320 }])
  // The corrective round echoes the rejected reply and appends the note.
  assert.equal(bodies[1].messages.length, 4)
  assert.equal(bodies[1].messages[2].content, replies[0])
  assert.match(bodies[1].messages[3].content, /rejected: coordinates or values were out of range/)
})

test('planChatVision recovers an empty reply on one corrective round', async () => {
  const bodies = []
  const replies = ['', '{"actions":[{"name":"wait","ms":50}]}']
  let calls = 0
  const result = await planChatVision(
    { chatUrl: 'http://127.0.0.1:8001/v1/chat/completions', chatKey: '', model: 'test' },
    { goal: 'x', config: { guide: true, instructions: '' }, memory: [], history: [], rounds: 1, controls: null },
    'data:image/png;base64,iVBORw0KGgo=',
    undefined,
    async (_url, options) => {
      bodies.push(JSON.parse(options.body))
      return {
        ok: true,
        headers: { get: () => 'application/json' },
        text: async () =>
          JSON.stringify({
            choices: [{ finish_reason: 'stop', message: { content: replies[calls++] } }],
          }),
      }
    },
  )
  assert.equal(calls, 2)
  assert.deepEqual(result, [{ name: 'wait', ms: 50 }])
  assert.match(bodies[1].messages[3].content, /rejected: the reply was empty or cut off/)
})

test('planChatVision recovers invalid JSON on one corrective round', async () => {
  const bodies = []
  const replies = ['I clicked the thing for you.', '{"actions":[{"name":"wait","ms":50}]}']
  let calls = 0
  const result = await planChatVision(
    { chatUrl: 'http://127.0.0.1:8001/v1/chat/completions', chatKey: '', model: 'test' },
    { goal: 'x', config: { guide: true, instructions: '' }, memory: [], history: [], rounds: 1, controls: null },
    'data:image/png;base64,iVBORw0KGgo=',
    undefined,
    async (_url, options) => {
      bodies.push(JSON.parse(options.body))
      return {
        ok: true,
        headers: { get: () => 'application/json' },
        text: async () =>
          JSON.stringify({
            choices: [{ finish_reason: 'stop', message: { content: replies[calls++] } }],
          }),
      }
    },
  )
  assert.equal(calls, 2)
  assert.deepEqual(result, [{ name: 'wait', ms: 50 }])
  assert.match(bodies[1].messages[3].content, /rejected: the reply was not valid JSON/)
})

test('planChatVision retries a 429 inside the corrective round', async () => {
  const replies = ['{"actions":[{"name":"click","x":1500,"y":900}]}', null, '{"actions":[{"name":"wait","ms":50}]}']
  let calls = 0
  const result = await planChatVision(
    { chatUrl: 'http://127.0.0.1:8001/v1/chat/completions', chatKey: '', model: 'test' },
    { goal: 'x', config: { guide: true, instructions: '' }, memory: [], history: [], rounds: 1, controls: null },
    'data:image/png;base64,iVBORw0KGgo=',
    undefined,
    async () => {
      const reply = replies[calls++]
      if (reply === null) return { ok: false, status: 429, body: { cancel: async () => {} } }
      return {
        ok: true,
        headers: { get: () => 'application/json' },
        text: async () => JSON.stringify({ choices: [{ finish_reason: 'stop', message: { content: reply } }] }),
      }
    },
  )
  assert.equal(calls, 3)
  assert.deepEqual(result, [{ name: 'wait', ms: 50 }])
})

test('planChatVision surfaces a caller abort during the corrective round, without a third call', async () => {
  const controller = new AbortController()
  const replies = ['{"actions":[{"name":"click","x":1500,"y":900}]}']
  let calls = 0
  await assert.rejects(
    planChatVision(
      { chatUrl: 'http://127.0.0.1:8001/v1/chat/completions', chatKey: '', model: 'test' },
      { goal: 'x', config: { guide: true, instructions: '' }, memory: [], history: [], rounds: 1, controls: null },
      'data:image/png;base64,iVBORw0KGgo=',
      controller.signal,
      async () => {
        calls++
        if (calls === 2) {
          controller.abort()
          const abort = new Error('The operation was aborted')
          abort.name = 'AbortError'
          throw abort
        }
        return {
          ok: true,
          headers: { get: () => 'application/json' },
          text: async () =>
            JSON.stringify({ choices: [{ finish_reason: 'stop', message: { content: replies[0] } }] }),
        }
      },
    ),
    (e) => e.name === 'AbortError',
  )
  assert.equal(calls, 2)
})

test('planChatVision gives each round a fresh 45 s budget', async () => {
  const originalTimeout = AbortSignal.timeout
  const budgets = []
  AbortSignal.timeout = (ms) => {
    budgets.push(ms)
    return originalTimeout(ms)
  }
  try {
    const replies = ['{"actions":[{"name":"click","x":1500,"y":900}]}', '{"actions":[{"name":"wait","ms":50}]}']
    let calls = 0
    const result = await planChatVision(
      { chatUrl: 'http://127.0.0.1:8001/v1/chat/completions', chatKey: '', model: 'test' },
      { goal: 'x', config: { guide: true, instructions: '' }, memory: [], history: [], rounds: 1, controls: null },
      'data:image/png;base64,iVBORw0KGgo=',
      undefined,
      async () => ({
        ok: true,
        headers: { get: () => 'application/json' },
        text: async () =>
          JSON.stringify({ choices: [{ finish_reason: 'stop', message: { content: replies[calls++] } }] }),
      }),
    )
    assert.deepEqual(result, [{ name: 'wait', ms: 50 }])
    // One fresh budget per round: a shared pre-created budget would record only one.
    assert.deepEqual(budgets, [45000, 45000])
  } finally {
    AbortSignal.timeout = originalTimeout
  }
})

test('planChatVision gives up after one corrective round still fails', async () => {
  let calls = 0
  await assert.rejects(
    planChatVision(
      { chatUrl: 'http://127.0.0.1:8001/v1/chat/completions', chatKey: '', model: 'test' },
      { goal: 'x', config: { guide: true, instructions: '' }, memory: [], history: [], rounds: 1, controls: null },
      'data:image/png;base64,iVBORw0KGgo=',
      undefined,
      async () => {
        calls++
        return {
          ok: true,
          headers: { get: () => 'application/json' },
          text: async () =>
            JSON.stringify({
              choices: [{ finish_reason: 'stop', message: { content: '{"actions":[{"name":"click","x":1500,"y":900}]}' } }],
            }),
        }
      },
    ),
    /超出范围/,
  )
  assert.equal(calls, 2)
})
