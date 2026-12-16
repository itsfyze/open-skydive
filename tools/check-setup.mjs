// Exercise the installed UI with a disposable profile, no real key, mic, desktop capture or model request.
import { _electron } from 'playwright-core'
import { join } from 'node:path'
import { mkdtemp, rm, readdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
const profile = await mkdtemp(join(tmpdir(), 'open-skydive-connect-'))
const exe = process.env.SKYDIVE_TEST_EXECUTABLE
const flags = [
  '--user-data-dir=' + profile,
  '--disable-gpu',
  '--disable-dev-shm-usage',
  '--use-fake-device-for-media-stream',
]
// Tests never need access to a real macOS Keychain.
if (process.platform === 'darwin') flags.push('--use-mock-keychain')
if (process.env.SKYDIVE_TEST_NO_SANDBOX === '1') flags.push('--no-sandbox')
let app
try {
  app = await _electron.launch({
    executablePath: exe || createRequire(import.meta.url)('electron'),
    args: exe ? flags : [...flags, '.'],
    timeout: 30000,
  })
  const p = await app.firstWindow()
  p.setDefaultTimeout(6500)
  const $ = (s) => p.locator('#' + s)
  const boot = () => p.evaluate(() => window.sky.call('boot'))
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  await p.waitForSelector('body[data-ready=yes]')
  // Keep the real pointer stationary. A simulated mouse can snap back to
  // the OS pointer and correctly trigger takeover mid-command on macOS.
  await p.bringToFront()
  const before = await boot()
  await $('runDemo').press('Enter')
  await p.waitForFunction(() => document.querySelector('#feedback').dataset.phase === 'done')
  assert.equal(await $('title').inputValue(), 'Golden Hour')
  assert.equal(await $('ink').locator('ellipse').count(), 1)
  // The Annotate desktop shortcut was removed; drive the settings form directly.
  await $('expand').click()
  await p.locator('#target').selectOption('desktop')
  await p.locator('#mode').selectOption('local')
  await $('guide').check()
  assert.equal(await $('mode').inputValue(), 'local')
  assert.equal(await $('guide').isChecked(), true)
  assert.equal(await $('target').inputValue(), 'desktop')
  assert.equal((await boot()).settings.desktop, false)
  await $('closeSettings').click()
  if (!before.voice) {
    assert(await $('setupVoice').isVisible())
    await $('setupVoice').click()
    assert(await $('voiceBox').isVisible())
    if (before.canInstallVoice) {
      assert(await $('downloadVoice').isEnabled())
      assert.match(await $('voiceNote').innerText(), /134 MB/)
    }
    await $('closeSettings').click()
  }
  // The connection status moved into the settings drawer during the rebrand.
  await $('expand').click()
  await $('connection').click()
  assert.equal(await $('modelHelp').evaluate((node) => node.open), true)
  await $('closeSettings').click()
  assert.equal(before.connection.source, 'default')
  await $('config').click()
  await $('modelHelp').locator('summary').click()
  await $('provider').selectOption('proxy')
  const demo = 'local-test-value-000'
  await $('baseUrl').fill('http://not-local.invalid')
  await $('apiKey').fill(demo)
  await $('testConnection').click()
  await $('connectionError').waitFor()
  assert.equal((await boot()).connection.source, 'default')
  assert.equal(await $('apiKey').inputValue(), demo)
  await $('saveConnection').click()
  await $('connectionError').waitFor()
  assert.equal((await boot()).connection.source, 'default')
  assert.equal(await $('apiKey').inputValue(), '')
  // Stub the main-process transport. Never contact an external service.
  await app.evaluate(() => {
    globalThis.testOriginalFetch = globalThis.fetch
    globalThis.fetch = async () => Response.json({
      choices: [{ finish_reason: 'stop', message: { content: 'OK' } }],
    })
  })
  try {
    await $('baseUrl').fill('http://127.0.0.1:1/v1')
    await $('apiKey').fill(demo)
    await $('testConnection').click()
    await p.waitForFunction(() => !document.querySelector('#testConnection').disabled)
    assert(await $('testResult').isVisible())
    assert.match(await $('testResult').innerText(), /主模型已回复|primary model replied/)
    assert.equal(await $('apiKey').inputValue(), demo)
    assert.equal((await boot()).connection.source, 'default')
    assert.equal((await boot()).mode, 'local')
    await $('baseUrl').fill('https://example.invalid/v1')
    assert.equal(await $('apiKey').inputValue(), '')
    assert(await $('testResult').isHidden())
  } finally {
    await app.evaluate(() => {
      globalThis.fetch = globalThis.testOriginalFetch
      delete globalThis.testOriginalFetch
    })
  }
  await $('secondModel').fill('example-vision')
  if (process.env.SKYDIVE_SCREENSHOTS) {
    await $('settings').screenshot({ path: join(process.env.SKYDIVE_SCREENSHOTS, 'setup.png') })
  }
  await $('apiKey').fill(demo)
  await $('saveConnection').click()
  await p.waitForFunction(() => document.getElementById('mode').value === 'vision')
  const after = await boot()
  assert.equal(after.connection.source, 'session')
  assert.equal(after.mode, 'local')
  assert(!JSON.stringify(after).includes(demo))
  assert.equal(after.alternate.model, 'example-vision')
  assert.equal(after.live, false)
  assert.equal(await $('apiKey').inputValue(), '')
  assert(!(await readdir(profile)).includes('connection.json'))
  await $('mode').selectOption('alternate')
  assert((await $('notice').innerText()).includes('example.invalid'))
  await $('apply').click()
  await p.waitForFunction(() => document.querySelector('#model').innerText === 'example-vision')
  await $('config').click()
  await $('modelHelp').locator('summary').click()
  await $('clearConnection').click()
  await p.waitForFunction(() => document.querySelector('#mode').value === 'local')
  const afterClear = await boot()
  assert.equal(afterClear.connection.source, 'default')
  assert.equal(afterClear.mode, 'local')
  assert.equal(before.model, afterClear.model)
  assert.equal(before.vision, afterClear.vision)
  for (const [provider, model] of [
    ['gemini', 'gemini-4-live'],
    ['deepseek', 'deepseek-flash'],
  ]) {
    await $('modelHelp').locator('summary').click()
    await $('provider').selectOption(provider)
    assert.equal(await $('modelId').inputValue(), model)
    assert.equal(await $('modelId').isEditable(), false)
    assert.equal(await $('baseUrl').isVisible(), false)
    await $('apiKey').fill(demo)
    await $('saveConnection').click()
    await p.waitForFunction((k) => document.getElementById('mode').value === k, provider)
    const state = await boot()
    assert.equal(state.mode, 'local')
    assert.equal(state[provider].model, model)
    assert(!JSON.stringify(state).includes(demo))
    assert.equal(await $('apiKey').inputValue(), '')
    assert((await $('notice').innerText()).includes(provider === 'gemini' ? 'Google' : 'api.deepseek.com'))
    if (provider === 'gemini') {
      assert(await $('fastClicks').isDisabled())
    } else {
      await $('apply').click()
      await p.waitForFunction(() => document.getElementById('model').textContent === 'deepseek-flash')
      assert.equal((await boot()).settings.modelSlot, 'deepseek')
      await $('config').click()
    }
    await $('modelHelp').locator('summary').click()
    await $('clearConnection').click()
    await p.waitForFunction(() => document.querySelector('#mode').value === 'local')
  }
  assert.deepEqual(errors, [])
  console.log('Session-only setup, URL validation, model consent, secret isolation and restore passed')
} finally {
  await app?.close()
  await rm(profile, { force: true, recursive: true })
}
