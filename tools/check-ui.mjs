import { chromium } from 'playwright-core'
import { start } from './demo.mjs'
import { once } from 'node:events'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'

const standalone = process.env.SKYDIVE_TEST_URL || pathToFileURL(resolve('out/open-skydive.html')).href
const server = start(0)
await once(server, 'listening')
const origin = 'http://127.0.0.1:' + server.address().port
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH })
const failures = []
try {
  for (const path of ['/.env', '/desktop/config.mjs', '/.git/config', '/package.json', '/%2e%2e/.env']) {
    assert.equal((await fetch(origin + path)).status, 404)
  }
  for (const [url, width, height] of [
    [origin + '/ui/index.html', 1100, 800],
    [standalone, 1120, 820],
    [standalone, 390, 844],
  ]) {
    if (url.startsWith('file:') && !existsSync('out/open-skydive.html'))
      throw Error('Run npm run build:demo first')
    const page = await browser.newPage({ viewport: { width, height } })
    page.on('console', (m) => {
      if (m.type() === 'error') failures.push(m.text().slice(0, 150))
    })
    page.on('pageerror', (e) => failures.push(e.message))
    const $ = (selector) => page.locator(selector)
    const wait = async (phase) =>
      page.waitForFunction((p) => document.querySelector('#feedback').dataset.phase === p, phase, {
        timeout: 4000,
      })
    await page.goto(url)
    await page.waitForSelector('body[data-ready=yes]', { timeout: 5000 })
    assert.equal(await page.evaluate(() => document.documentElement.lang), 'en')
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
    if (process.env.SKYDIVE_SCREENSHOTS)
      await page.screenshot({ path: process.env.SKYDIVE_SCREENSHOTS + '/ui-' + width + '.png' })
    await $('#prompt').fill('draft')
    await $('#runDemo').click()
    await wait('done')
    assert.equal(await $('#title').inputValue(), 'Golden Hour')
    assert.equal(await $('#ink ellipse').count(), 1)
    assert.equal(await $('#prompt').inputValue(), 'draft')
    await $('#prompt').fill('')
    await $('#dismiss').click()
    await $('#reset').click()
    assert.equal(await $('#ink ellipse').count(), 0)
    await $('#ideas button').first().click()
    await wait('done')
    assert.equal(await $('.poster').getAttribute('data-theme'), 'dusk')
    await $('#runSummary').click()
    assert.equal(await $('#workflow').isVisible(), true)
    assert.equal(
      await $('#runSummary')
        .innerText()
        .then((t) => t.includes('tokens')),
      false,
    )
    await $('#dismiss').click()
    await $('#ideas button').nth(1).click()
    await wait('done')
    assert.equal(await $('#title').inputValue(), 'Cloud Nine')
    await $('#dismiss').click()
    await $('#ideas button').last().click()
    await $('#ink ellipse').waitFor({ timeout: 2000 })
    await $('#prompt').fill('draw green arrow 200,450 720,280')
    await $('#prompt').press('Enter')
    await $('#ink polyline').waitFor({ timeout: 2000 })
    await $('#scene').hover()
    assert.equal(await $('#ink .dismiss').count(), 2)
    await $('#ink .annotation .dismiss').first().click()
    assert.equal(await $('#ink ellipse').count(), 0)
    assert.equal(await $('#ink polyline').count(), 1)
    await $('#clear').click()
    assert.equal(await $('#ink .annotation').count(), 0)
    // Auto-clicks should never target an annotation's close button.
    await $('#prompt').fill('arrow 500,500 to 700,700 then click 500,500')
    await $('#prompt').press('Enter')
    await page.waitForFunction(() =>
      ['error', 'done'].includes(document.querySelector('#feedback').dataset.phase),
    )
    assert.equal(await $('#ink polyline').count(), 1)
    await $('#clear').click()
    if (url !== standalone) {
      assert.equal(
        await page.evaluate(async () => {
          const { ink } = await import('/ui/ink.mjs')
          const overlay = document.createElement('div')
          const action = { name: 'mark', shape: 'circle', width: 100, height: 100, x: 500, y: 500 }
          ink(overlay, action)
          overlay.setAttribute('data-dismissible', '')
          ink(overlay, { ...action, preview: true })
          return overlay.querySelectorAll('button').length
        }),
        0,
      )
    }
    await $('#openStudio').click()
    await $('#studioPrompt').press('Escape')
    await $('#moonStudio').waitFor({ state: 'hidden', timeout: 2000 })
    await $('#prompt').fill('draft text')
    await $('#prompt').press('Escape')
    assert.equal(await $('#prompt').inputValue(), '')
    await $('#prompt').fill('wait 1200; use forest')
    await $('#prompt').press('Enter')
    await wait('running')
    await page.mouse.move(width * 0.42, 250)
    await wait('paused')
    await $('#prompt').focus()
    await $('#prompt').press('Enter')
    await wait('done')
    assert.equal(await $('.poster').getAttribute('data-theme'), 'forest')
    await $('#prompt').fill('wait 1200; use sunset')
    await $('#prompt').press('Enter')
    await wait('running')
    await $('#stop').click()
    await wait('idle')
    assert.equal(await $('.poster').getAttribute('data-theme'), 'forest')
    await $('#config').click()
    await $('#guide').check()
    await $('#apply').click()
    await $('#prompt').fill('use sunset')
    await $('#prompt').press('Enter')
    await wait('error')
    assert.equal(await $('.poster').getAttribute('data-theme'), 'forest')
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
    console.log(url === standalone ? 'standalone' : 'dev server', width, 'OK')
    await page.close()
  }
  // Desktop-panel regression: at the panel's initial 144px height the
  // settings drawer must keep its floor height (flex: none) instead of
  // being squeezed by the clamped dock.
  {
    const page = await browser.newPage({ viewport: { width: 510, height: 144 } })
    const $ = (selector) => page.locator(selector)
    await page.goto(standalone)
    await page.waitForSelector('body[data-ready=yes]')
    await page.evaluate(() => document.body.classList.add('desktop'))
    // Desktop mode hides the header; the composer's settings button opens the drawer.
    await $('#config').click()
    const drawerHeight = await page.evaluate(() => document.getElementById('settings').offsetHeight)
    assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById('settings')).flex), '0 0 auto')
    assert.equal(
      await page.evaluate(() => {
        const drawer = document.getElementById('settings').getBoundingClientRect()
        const dock = document.getElementById('dock')
        return drawer.top >= 0 && drawer.height <= dock.scrollHeight && dock.contains(document.getElementById('apply'))
      }),
      true,
    )
    assert.equal(drawerHeight >= 250, true)
    console.log('desktop drawer at 144px window OK (drawer ' + drawerHeight + 'px)')
    await page.close()
  }
  assert.deepEqual(failures, [])
} finally {
  await browser.close()
  server.close()
}
