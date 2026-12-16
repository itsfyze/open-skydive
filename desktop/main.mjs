import { createHash } from 'node:crypto'
import { DuplexPreview } from './duplex-preview.mjs'
import { FrameSampler, SpeechTurns } from './duplex.mjs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { join, dirname } from 'node:path'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { createSetup } from './setup.mjs'
import { probeConnection } from './probe.mjs'
import { SpeechPool } from './speech-pool.mjs'
import electron from 'electron'
import { viewport } from '../src/viewport.mjs'
import { Session, defaults } from '../src/session.mjs'
import { snapshot } from './capture.mjs'
import { Control } from './control.mjs'
import { loadConfig, modelMenu, selectModel } from './config.mjs'
import { createOcrReader, resolveLabel } from './ocr.mjs'
import { screenRows, textPlan } from './text-model.mjs'
import { infer } from './vision.mjs'
import { Live } from './realtime.mjs'
import { GeminiLive, groundedLivePlan } from './gemini-live.mjs'
import { planDeepSeek } from './deepseek-vision.mjs'
import { planValen } from './valen-decision.mjs'
import { createGoalVerifier, planWithGoalCheck } from './goal-check.mjs'
import { planAnthropic } from './anthropic.mjs'
import { isLoopbackUrl, planChatVision } from './chat-vision.mjs'
import { MAC_SETTINGS_URLS, runDoctor } from './doctor.mjs'
import { modelFiles } from './speech.mjs'
import { startBridge } from './bridge.mjs'

const { app, BrowserWindow, Menu, desktopCapturer, globalShortcut, ipcMain, screen, shell, systemPreferences } =
  electron
const root = dirname(dirname(fileURLToPath(import.meta.url)))
const base = loadConfig(join(root, '.env'), { T3_DISCOVER: process.env.T3_DISCOVER ?? '1' })
const goalVerifier = createGoalVerifier(base)
let config = base,
  setup,
  installing = false
const index = join(root, 'ui/index.html')
const winURL = pathToFileURL(index).href
const prefs = (file) => ({
  preload: join(root, 'desktop', file),
  sandbox: true,
  contextIsolation: true,
  nodeIntegration: false,
  webSecurity: true,
  backgroundThrottling: false,
  spellcheck: false,
})
let selecting = null
let win,
  overlay,
  control,
  live,
  bridge,
  geometry,
  shortcut = '',
  voiceShortcut = ''
const speech = new SpeechPool()
const ocr = createOcrReader()
let mic = false,
  opening,
  renewVoice = false,
  localHints,
  callId = 0,
  voiceRun = 0
const requests = new Map()
const send = (op, value) => {
  if (win && !win.isDestroyed()) win.webContents.send('event', op, value)
}
function restrict(w) {
  w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  w.webContents.on('will-navigate', (e) => e.preventDefault())
  w.webContents.on('will-attach-webview', (e) => e.preventDefault())
}

function request(op, value, signal) {
  signal?.throwIfAborted()
  return new Promise((resolve, reject) => {
    const id = ++callId
    const onAbort = () => finish(null, signal.reason)
    const timer = setTimeout(() => finish(null, Error('界面响应超时')), 12000)
    function finish(result, error) {
      clearTimeout(timer)
      requests.delete(id)
      signal?.removeEventListener('abort', onAbort)
      if (error) reject(error)
      else if (result?.error) reject(Error(result.error))
      else resolve(result)
    }
    requests.set(id, finish)
    signal?.addEventListener('abort', onAbort, { once: true })
    send('request', { op, value, id })
  })
}

async function image(signal, compact = false) {
  if (control) {
    control.assertDisplay()
    if (session.config.mode !== 'live')
      return snapshot(electron, control, win, session.config.region, signal, compact)
    const frame = await request(
      'frame',
      {
        display: control.display.bounds,
        region: session.config.region,
        panel: win.getBounds(),
      },
      signal,
    )
    if (typeof frame !== 'string' || !frame.startsWith('data:image/jpeg;base64,') || frame.length > 4000000) {
      throw Error('屏幕帧无效，已取消操作')
    }
    return frame
  }
  const box = await request('bounds', null, signal)
  const native = await win.webContents.capturePage(box)
  if (native.isEmpty()) throw Error('练习画布还未准备好')
  const photo = native.getSize().width > 900 ? native.resize({ width: 900 }) : native
  return 'data:image/jpeg;base64,' + photo.toJPEG(76).toString('base64')
}

function timing(stage, start) {
  if (process.env.SKYDIVE_TIMINGS === '1')
    console.info('timing', stage, Math.round(performance.now() - start))
}

// Only a digest crosses the observation boundary. Never cache a previous frame as new evidence.
const digest = (value) => createHash('sha256').update(value).digest('hex')
async function observeFrame(task, signal, compact) {
  return task.observeAfterInput(() => image(signal, compact), digest)
}

const focusToken = () => control && (win.isFocused() ? control.target : control.driver.foreground())
const sampler = new FrameSampler()
const host = {
  timing,
  focusToken,
  forget: () => ocr.clear(),
  anchors: () => (control ? null : geometry),
  async locate(command, signal) {
    const labels = await ocr.scan(await image(signal), signal, config.ocrLang)
    return resolveLabel(command, labels)
  },
  async plan(task, signal) {
    const started = performance.now()
    const provider = selectModel(config, task.config.modelSlot)
    if (task.config.mode === 'vision' && provider.textOnly) {
      const labels = control
        ? await ocr.scan(await observeFrame(task, signal, false), signal, config.ocrLang)
        : null
      signal.throwIfAborted()
      const controls = control
        ? undefined
        : await task.observeAfterInput(
            () => request('controls', null, signal),
            (value) => digest(JSON.stringify(value)),
          )
      timing(control ? 'screenAndOcr' : 'controls', started)
      const start = performance.now()
      const plan = (requestSignal) => textPlan(provider, { ...task, controls }, labels, requestSignal)
      let actions
      if (task.config.verifyGoal && goalVerifier) {
        const visibleState = controls
          ? { theme: controls.themeLabel, title: controls.currentTitle, favorite: controls.favorite }
          : labels?.length
            ? { ocrRows: screenRows(labels).map((row) => row.map(([, text]) => text)) }
            : null
        actions = await planWithGoalCheck({ verifier: goalVerifier, task, visibleState, plan, signal })
      } else actions = await plan(signal)
      timing('inference', start)
      return actions
    }
    const frame = await observeFrame(task, signal, task.config.speed === 'fast' && !task.config.localOcr)
    timing('capture', started)
    signal.throwIfAborted()
    if (task.config.mode === 'live') {
      if (!live?.ready) throw Error('实时连接还未就绪')
      const input = control ? task : { ...task, controls: geometry }
      if (task.config.liveProvider === 'gemini' && task.voice) {
        const current = session.task
        input.setSpokenGoal = (text) => {
          signal.throwIfAborted()
          if (current && session.task === current) current.goal = text
        }
      }
      if (task.config.liveProvider === 'gemini' && task.config.localOcr) {
        return groundedLivePlan(live, input, frame, signal, (still, s) => ocr.scan(still, s, config.ocrLang))
      }
      return live.next(input, frame, signal)
    }
    const inference = performance.now()
    const plan =
      task.config.modelSlot === 'valen'
        ? planValen
        : task.config.modelSlot === 'anthropic'
          ? planAnthropic
          : task.config.modelSlot === 'chat'
            ? planChatVision
            : task.config.modelSlot === 'deepseek'
              ? planDeepSeek
              : infer
    const actions = await plan(provider, { ...task, controls: control ? undefined : geometry }, frame, signal)
    timing('inference', inference)
    return actions
  },
  async perform(a, cfg, signal, assertFocus) {
    const started = performance.now()
    if (cfg.desktop) {
      if (!control) throw Error('桌面控制已退出')
      mark({ name: 'clearPreview' })
      await control.perform(a, cfg, signal, assertFocus)
      timing(a.name, started)
      return
    }
    await request('perform', { action: a, speed: cfg.speed }, signal)
    timing(a.name, started)
  },
  preview(a) {
    if (a.x != null)
      mark({
        name: 'mark',
        x: a.x,
        y: a.y,
        shape: 'circle',
        width: 42,
        height: 60,
        color: 'amber',
        label: '待确认',
        preview: true,
      })
  },
  cancel() {
    sampler.cancel()
    control?.release()
    mark({ name: 'clearPreview' })
    send('cancel')
  },
  exit: closeSession,
}

const session = new Session(host, (state) => {
  send('state', state)
  if (state.phase === 'review' || (!['thinking', 'running'].includes(state.phase) && !live?.speaking))
    send('endCapture')
})

function mark(a) {
  if (overlay && !overlay.isDestroyed()) overlay.webContents.send('mark', a)
}

// Only opt-in OCR can use a speculative frame. Neither the partial text
// nor its coordinates are sent to a planner or an input driver.
const preview = new DuplexPreview({
  focus: () => (mic && session.config.localOcr && session.state.phase !== 'review' ? focusToken() : null),
  scan: async (signal) => ocr.scan(await image(signal), signal, config.ocrLang),
  mark,
  clear: () => mark({ name: 'clearPreview' }),
})
const turns = new SpeechTurns({
  preview,
  timing,
  takeover: () => {
    sampler.cancel()
    session.takeOver('正在听你的新指令')
  },
  transcript: (text, final) => send('transcript', { text, final }),
  submit: (text) => session.submit(text, { voice: true }),
  stop: () => session.stop(),
})

function stopMic() {
  if (mic && live instanceof GeminiLive) renewVoice = true
  turns.reset()
  sampler.cancel()
  mic = false
  localHints = null
  ++voiceRun
  live?.setMic(false)
  speech.stop()
  send('endMic')
  if (!session.controller) send('endCapture')
}

function closeRealtime() {
  opening?.resolve(false)
  opening = null
  live?.close()
  live = null
  renewVoice = false
  send('liveReady', false)
}

// Physical takeover or a typed command must not be followed by a stale
// speech commit. Stop a local decoder with queued PCM, even before partial #1.
function supersedeSpeech() {
  turns.reset()
  sampler.cancel()
  if (!live) {
    if (mic) stopMic()
    return
  }
  if (mic) live.cancelUtterance()
  if (!session.controller) send('endCapture')
}

function dispose() {
  stopMic()
  speech.close()
  closeRealtime()
  session.forget()
  control?.close()
  control = null
  if (overlay && !overlay.isDestroyed()) overlay.destroy()
  overlay = null
  send('endCapture')
}

function closeSession() {
  if (control) {
    configure({ ...defaults }).catch((e) => send('error', e.message))
  } else {
    dispose()
    session.config = { ...defaults }
    send('configured', session.config)
    win.hide()
  }
}

function fault(reason) {
  stopMic()
  session.stop(reason)
  send('error', reason)
}

async function chooseRegion() {
  if (selecting) return
  stopMic()
  session.takeOver()
  const display = screen.getPrimaryDisplay()
  const picker = (selecting = new BrowserWindow({
    ...display.bounds,
    frame: false,
    transparent: true,
    hasShadow: false,
    show: false,
    resizable: false,
    skipTaskbar: true,
    enableLargerThanScreen: true,
    webPreferences: prefs('picker.cjs'),
  }))
  restrict(picker)
  picker.setAlwaysOnTop(true, 'screen-saver')
  const result = Promise.withResolvers()
  function onSelect(event, region) {
    if (event.sender !== picker.webContents || event.senderFrame !== picker.webContents.mainFrame) return
    if (region && screen.getPrimaryDisplay().id === display.id) {
      try {
        viewport(display.bounds, region)
        result.resolve({
          ...region,
          displayId: display.id,
          scale: display.scaleFactor,
          screenWidth: display.bounds.width,
          screenHeight: display.bounds.height,
        })
      } catch {
        result.resolve(null)
      }
    }
    picker.destroy()
  }
  ipcMain.on('selection', onSelect)
  picker.once('closed', () => {
    ipcMain.off('selection', onSelect)
    selecting = null
    result.resolve(null)
    if (!win.isDestroyed()) win.show()
  })
  picker.webContents.on('render-process-gone', () => picker.destroy())
  try {
    await picker.loadFile(join(root, 'ui/select.html'))
    if (!picker.isDestroyed()) {
      win.hide()
      picker.show()
      picker.focus()
    }
    return await result.promise
  } finally {
    if (!picker.isDestroyed()) picker.destroy()
  }
}

function makePanel() {
  const { bounds, workArea } = screen.getPrimaryDisplay()
  const width = Math.min(510, workArea.width)
  win.setMinimumSize(300, 60)
  win.setResizable(false)
  win.setAlwaysOnTop(true, 'floating')
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })
  win.setBounds({
    x: workArea.x + Math.round((workArea.width - width) / 2),
    y: workArea.y + 14,
    width,
    height: 144,
  })
  overlay = new BrowserWindow({
    ...control.area,
    frame: false,
    transparent: true,
    focusable: false,
    hasShadow: false,
    skipTaskbar: true,
    show: false,
    enableLargerThanScreen: true,
    webPreferences: prefs('overlay.cjs'),
  })
  restrict(overlay)
  overlay.setIgnoreMouseEvents(true, { forward: true })
  overlay.setAlwaysOnTop(true, 'pop-up-menu')
  overlay.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })
  overlay.loadFile(join(root, 'ui/overlay.html')).then(() => overlay?.showInactive())
}

function makeStudio() {
  const area = screen.getPrimaryDisplay().workArea
  const width = Math.min(1120, area.width)
  const height = Math.min(820, area.height)
  win.setAlwaysOnTop(false)
  win.setVisibleOnAllWorkspaces(false)
  win.setResizable(true)
  win.setMinimumSize(Math.min(680, width), Math.min(620, height))
  win.setBounds({
    x: area.x + Math.round((area.width - width) / 2),
    y: area.y + Math.round((area.height - height) / 2),
    width,
    height,
  })
}

function connectRealtime(provider, speed = session.config.speed) {
  const started = performance.now()
  const Backend = provider === 'gemini' ? GeminiLive : Live
  const connection = Promise.withResolvers()
  const instance = new Backend(
    { ...config, speed },
    {
      ready: () => {
        if (live !== instance) return
        timing('liveReady', started)
        connection.resolve(true)
        send('liveReady', true)
      },
      bargeIn: () => {
        if (live !== instance || !mic) return
        const turn = turns.begin(localHints)
        queueMicrotask(() => {
          if (live === instance && mic && turn === turns.current) void sendLiveFrame()
        })
        return turn
      },
      partial: (text, turn) => {
        if (live === instance && mic) turns.partial(text, turn)
      },
      voice: (turn) => {
        if (live === instance && mic) turns.finish(turn, 'Act on the most recent spoken request.')
      },
      cancel: (turn) => {
        if (live !== instance || turn !== turns.current) return
        sampler.cancel()
        turns.cancel(turn)
        if (!session.controller) send('endCapture')
      },
      error: (message) => {
        if (instance !== live) return
        closeRealtime()
        fault(message)
      },
    },
  )
  opening = connection
  live = instance
}

async function configure(options, notify = true) {
  if (!['local', 'vision', 'live'].includes(options.mode)) throw Error('未知的后端')
  const modelSlot = options.mode === 'vision' ? (options.modelSlot ?? 'primary') : 'primary'
  if (
    options.mode === 'vision' &&
    !['deepseek', 'valen', 'anthropic', 'chat'].includes(modelSlot) &&
    !selectModel(config, modelSlot).token
  )
    throw Error('所选模型未配置，请检查设置')
  if (modelSlot === 'deepseek' && !config.deepseekKey) throw Error('未配置 DeepSeek 视觉模型密钥')
  if (modelSlot === 'anthropic' && !config.anthropicKey) throw Error('未配置 Anthropic API 密钥')
  if (modelSlot === 'chat' && (!config.chatUrl || (!config.chatKey && !isLoopbackUrl(config.chatUrl))))
    throw Error('所选模型未配置，请检查设置')
  if (modelSlot === 'valen' && !config.valenUrl) throw Error('未配置 Valen-Decision 接口地址')
  const liveProvider = options.mode === 'live' ? (options.liveProvider ?? 'openai') : 'openai'
  if (options.mode === 'live') {
    if (!['gemini', 'openai'].includes(liveProvider)) throw Error('未知的后端')
    if (liveProvider === 'gemini' && !config.geminiKey) throw Error('Gemini Live 需要 GEMINI_API_KEY')
    if (liveProvider === 'openai' && !config.realtimeKey) throw Error('实时模式需要 OpenAI 密钥')
  }
  const region = options.desktop === true ? (options.region ?? null) : null
  if (region) {
    const d = screen.getPrimaryDisplay()
    if (
      d.id !== region.displayId ||
      d.scaleFactor !== region.scale ||
      d.bounds.width !== region.screenWidth ||
      d.bounds.height !== region.screenHeight
    )
      throw Error('请重新框选屏幕区域')
    viewport(d.bounds, region)
  }
  const wasDesktop = !!control
  dispose()
  const textOnly = options.mode === 'vision' && selectModel(config, modelSlot).textOnly
  const settings = {
    region,
    quick: options.quick !== false,
    localOcr:
      options.desktop === true &&
      (((options.mode === 'local' || liveProvider === 'gemini') && options.localOcr === true) || textOnly),
    verifyGoal: options.verifyGoal === true && !!goalVerifier && textOnly && !options.guide,
    mode: options.mode,
    modelSlot,
    liveProvider,
    desktop: options.desktop === true,
    speed: ['slow', 'normal', 'fast'].includes(options.speed) ? options.speed : 'normal',
    instructions: String(options.instructions ?? '').slice(0, 1200),
    guide: !!options.guide,
    fastClicks: liveProvider !== 'gemini' && options.fastClicks === true && options.desktop === true,
    countdown: liveProvider !== 'gemini' && options.countdown !== false,
    countdownMs: options.countdownMs,
    countdownRisky: liveProvider !== 'gemini' && options.countdownRisky === true && options.desktop === true,
  }
  try {
    if (settings.desktop) {
      control = new Control(electron, win, {
        region,
        overlay: mark,
        locate: host.locate,
        escape: () => {
          if (!selecting) {
            stopMic()
            session.escape()
          }
        },
        user: ({ onPanel, changedFocus }) => {
          if (
            session.state.phase !== 'review' ||
            changedFocus ||
            (session.state.countdownMs > 0 && !onPanel)
          ) {
            if (!onPanel && (changedFocus || (turns.current && !turns.current.committed))) supersedeSpeech()
            session.takeOver()
          }
        },
        fault: (reason) => {
          closeSession()
          send('error', reason)
        },
      })
      makePanel()
    } else if (wasDesktop) makeStudio()
    if (settings.mode === 'live') connectRealtime(settings.liveProvider, settings.speed)
    session.config = settings
  } catch (e) {
    dispose()
    makeStudio()
    session.config = { ...defaults }
    send('configured', session.config)
    throw e
  }
  if (notify) send('configured', settings)
  session.update('idle', '')
}

async function startMic(inStudio = false) {
  if (inStudio && (session.config.mode !== 'local' || control || session.config.guide || session.controller))
    throw Error('请先回到本地练习画布')
  const run = ++voiceRun
  if (process.platform === 'darwin' && !(await systemPreferences.askForMediaAccess('microphone'))) {
    throw Error('麦克风权限未开启')
  }
  if (run !== voiceRun) return
  if (session.config.mode === 'live') {
    // Gemini transcripts do not always have a turn ID. Never reuse a muted
    // stream for new audio. Keep the prewarmed connection on first unmute.
    if (!live || renewVoice) {
      session.takeOver()
      closeRealtime()
      connectRealtime(session.config.liveProvider)
    }
    if (!live.ready && !(await opening.promise)) return
    if (run !== voiceRun || !live?.ready) return
    if (live instanceof GeminiLive && session.config.localOcr && modelFiles(config.voicePath)) {
      // Start loading while the renderer opens the microphone. The
      // optional decoder must never delay connection or the Gemini stream.
      speech.start({ path: config.voicePath, speed: session.config.speed, onText() {} })
      speech.stop()
      localHints = {
        start: (onText) => speech.start({ path: config.voicePath, speed: session.config.speed, onText }),
        stop: () => speech.stop(),
      }
    }
    live.setMic(true)
  } else {
    if (!modelFiles(config.voicePath)) throw Error('运行 npm run voice:install 安装中英语音包')
    const started = performance.now()
    let turn
    speech.start({
      path: config.voicePath,
      speed: session.config.speed,
      onError() {
        if (run === voiceRun) fault('语音模型启动失败，请检查模型文件')
      },
      onReady() {
        if (run !== voiceRun || !mic) return
        timing('speechReady', started)
        send('voiceReady')
      },
      onText(text, final) {
        if (run !== voiceRun || !mic) return
        if (inStudio) {
          send('studioTranscript', { text, final })
          return
        }
        if (!final) {
          turn ??= turns.begin()
          turns.partial(text, turn)
        } else {
          turns.finish(turn, text)
          turn = null
        }
      },
    })
  }
  if (run !== voiceRun) return
  mic = true
  return live?.sampleRate ?? (live ? 24000 : 16000)
}

function needsFrame() {
  return (
    session.config.mode === 'live' &&
    !!live?.ready &&
    session.state.phase !== 'review' &&
    (!!session.controller || (mic && live.speaking))
  )
}
function permissionHandlers() {
  const profile = win.webContents.session
  profile.setPermissionCheckHandler(
    (wc, permission) =>
      wc === win.webContents &&
      ((permission === 'media' && mic) || (permission === 'display-capture' && !!control)),
  )
  profile.setPermissionRequestHandler((wc, permission, callback, details) => {
    const audio = permission === 'media' && mic && details.mediaTypes?.every((t) => t === 'audio')
    const video =
      permission === 'display-capture' &&
      control &&
      needsFrame() &&
      details.mediaTypes?.every((t) => t === 'video')
    callback(wc === win.webContents && !!(audio || video))
  })
  profile.setDisplayMediaRequestHandler(async (req, cb) => {
    const active = control
    if (!active || req.frame !== win.webContents.mainFrame || !needsFrame()) return cb({})
    try {
      const list = await desktopCapturer.getSources({
        types: ['screen'],
        thumbnailSize: { width: 0, height: 0 },
      })
      const source =
        list.find((s) => s.display_id === String(active.display.id)) ||
        (list.length === 1 && screen.getAllDisplays().length === 1 ? list[0] : null)
      cb(source && active === control && needsFrame() ? { video: source } : {})
    } catch {
      cb({})
    }
  })
}

function capabilities() {
  return {
    connection: setup.status(),
    canInstallVoice: !config.voicePath,
    mode: session.config.mode,
    settings: session.config,
    ...modelMenu(config),
    goalVerifier: goalVerifier ? { name: goalVerifier.name, endpoint: goalVerifier.endpoint } : null,
    live: !!config.realtimeKey,
    voice: !!modelFiles(config.voicePath),
    hotkey: shortcut,
    voiceHotkey: voiceShortcut,
    platform: process.platform,
  }
}

function register() {
  let probing = false
  const valid = (e) =>
    !win.isDestroyed() &&
    e.sender === win.webContents &&
    e.senderFrame === win.webContents.mainFrame &&
    e.senderFrame.url === winURL
  ipcMain.on('reply', (e, id, value) => {
    if (valid(e)) requests.get(id)?.(value)
  })
  ipcMain.on('pcm', (e, chunk) => {
    if (!valid(e) || !mic || !(chunk instanceof Float32Array) || chunk.length > 2400) return
    if (live) {
      live.audio(chunk)
      if (turns.current?.hints) speech.push(chunk)
    } else speech.push(chunk)
  })
  ipcMain.handle('control', async (e, op, data) => {
    if (!valid(e)) return
    try {
      switch (op) {
        case 'boot':
          return capabilities()
        case 'doctor':
          return await runDoctor({ systemPreferences, config })
        case 'openSettings':
          if (process.platform === 'darwin' && typeof data === 'string' && Object.values(MAC_SETTINGS_URLS).includes(data)) {
            await shell.openExternal(data)
          }
          break
        case 'reloadLanguage':
          if (control || selecting) return
          dispose()
          session.config = { ...defaults }
          // The renderer cannot navigate. Reload only the existing packaged window.
          win.webContents.reload()
          break
        case 'testConnection':
          if (control || selecting) throw Error('请先退出桌面控制')
          if (probing) return 'busy'
          probing = true
          try {
            return await probeConnection(data)
          } finally {
            probing = false
          }
        case 'saveConnection':
        case 'unlockConnection':
        case 'clearConnection':
          if (control || selecting) throw Error('请先退出桌面控制')
          if (op === 'saveConnection') setup.save(data)
          else if (op === 'unlockConnection') setup.unlock()
          else setup.clear()
          config = setup.config
          await configure({ ...defaults }, false)
          return capabilities()
        case 'installVoice':
          if (control || selecting || installing || config.voicePath) throw Error('请检查语音包路径')
          if (!modelFiles()) {
            installing = true
            try {
              await promisify(execFile)(process.execPath, [join(root, 'tools', 'voice-install.mjs')], {
                env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' },
                windowsHide: true,
                timeout: 900000,
                maxBuffer: 4 * 1024 * 1024,
              })
              if (!modelFiles()) throw Error()
            } catch {
              throw Error('下载失败，请检查网络、curl 和 tar 后重试')
            } finally {
              installing = false
            }
          }
          return capabilities()
        case 'panelBounds':
          return control && needsFrame() ? win.getBounds() : null
        case 'selectRegion':
          return await chooseRegion(data)
        case 'layout':
          if (control && Number.isFinite(data)) {
            const area = screen.getPrimaryDisplay().workArea
            const bounds = win.getBounds()
            const height = Math.min(area.height, Math.max(82, Math.ceil(data)))
            if (height !== bounds.height)
              win.setBounds({
                ...bounds,
                height,
                y: Math.min(bounds.y, area.y + area.height - height),
              })
          }
          break
        case 'anchors':
          geometry = data
          break
        case 'configure':
          await configure(data)
          break
        case 'submit':
          if (typeof data === 'string') {
            supersedeSpeech()
            session.submit(data)
          }
          break
        case 'erase':
          mark({ name: 'clear' })
          break
        case 'stop':
          stopMic()
          session.stop()
          mark({ name: 'clear' })
          break
        case 'escape':
          // Desktop Escape is handled independently by the hardware poll.
          if (!control) {
            stopMic()
            session.escape()
          }
          break
        case 'exit':
          closeSession()
          break
        case 'mic':
          if (data === true || data === 'studio') return await startMic(data === 'studio')
          stopMic()
          break
        case 'review':
          session.review(data.id, data.accept === true)
          break
        case 'pause':
          supersedeSpeech()
          session.takeOver()
          break
        case 'resume':
          supersedeSpeech()
          session.resume()
          break
        case 'fault':
          fault(String(data).slice(0, 180))
          break
        case 'reset':
          stopMic()
          session.forget()
          if (live) {
            closeRealtime()
            connectRealtime(session.config.liveProvider)
          }
          break
        case 'quit':
          app.quit()
          break
        case 'minimize':
          if (!control) win.minimize()
          break
        case 'maximize':
          if (!control) win.isMaximized() ? win.unmaximize() : win.maximize()
          break
      }
    } catch (e) {
      return { error: e.message }
    }
  })
}

// Only capture during active speech or an active task. Drop late frames on pause or review.
const frames = setInterval(sendLiveFrame, 850)
function sendLiveFrame() {
  const receiver = live
  return sampler.sample({
    focus: focusToken,
    wants: () => live === receiver && !preview.current?.shown && needsFrame() && receiver.wantsFrame(),
    capture: image,
    deliver: (frame) => receiver.frame(frame),
    fault: () => fault('实时画面不可用'),
  })
}

app.whenReady().then(async () => {
  setup = createSetup({
    safeStorage: electron.safeStorage,
    directory: app.getPath('userData'),
    base,
  })
  config = setup.config
  Menu.setApplicationMenu(
    process.platform === 'darwin'
      ? Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }, { role: 'windowMenu' }])
      : null,
  )
  win = new BrowserWindow({
    icon: join(root, 'assets/icon.png'),
    width: 1120,
    height: 820,
    frame: false,
    transparent: true,
    show: false,
    hasShadow: false,
    webPreferences: prefs('preload.cjs'),
  })
  restrict(win)
  makeStudio()
  permissionHandlers()
  register()
  for (const key of ['Control+Space', 'Control+Shift+Space']) {
    if (
      globalShortcut.register(key, () => {
        if (win.isVisible()) {
          closeSession()
          win.hide()
        } else {
          win.show()
          win.focus()
        }
      })
    ) {
      shortcut = key
      break
    }
  }
  for (const key of ['Alt+Space', 'Alt+Shift+Space']) {
    if (
      globalShortcut.register(key, () => {
        if (!win || win.isDestroyed() || selecting) return
        if (!win.isVisible()) win.show()
        win.focus()
        send('voiceToggle')
      })
    ) {
      voiceShortcut = key
      break
    }
  }
  win.webContents.on('before-input-event', (_event, input) => {
    if (input.type === 'keyDown' && (input.meta || input.control) && input.key.toLowerCase() === 'q')
      app.quit()
  })
  win.webContents.on('render-process-gone', () => app.quit())
  // The launcher captures console output, so failed page loads must be
  // visible there instead of leaving a blank window.
  win.webContents.on('did-fail-load', (_event, code, description, url) => {
    console.error('[load-failed]', code, description, url)
  })
  win.on('close', () => {
    selecting?.destroy()
    dispose()
  })
  app.on('activate', () => win.show())
  for (const event of ['display-added', 'display-removed', 'display-metrics-changed']) {
    screen.on(event, () => {
      selecting?.destroy()
      if (control) closeSession()
    })
  }
  electron.powerMonitor.on('suspend', () => {
    if (control) closeSession()
    else {
      session.stop()
      stopMic()
    }
  })
  await win.loadFile(index)
  win.show()
  if (process.env.SKYDIVE_MCP_PORT && process.env.SKYDIVE_MCP_TOKEN?.trim()) {
    try {
      bridge = await startBridge({
        port: Number(process.env.SKYDIVE_MCP_PORT),
        token: process.env.SKYDIVE_MCP_TOKEN,
        status: () => ({ desktop: !!control, guide: session.config.guide, phase: session.state.phase }),
        observe: (signal) => {
          if (!control) throw Error('请先开启桌面控制或桌面标注')
          return snapshot(electron, control, win, session.config.region, signal)
        },
        annotate: (a) => {
          if (!control || !overlay || overlay.isDestroyed()) throw Error('请先开启桌面控制或桌面标注')
          mark(a)
        },
        act: (actions, goal) => {
          if (!control) throw Error('请先开启桌面控制或桌面标注')
          supersedeSpeech()
          session.submitActions(actions, goal)
          return session.state
        },
        submit: (command) => {
          if (!control) throw Error('请先开启桌面控制或桌面标注')
          supersedeSpeech()
          session.submitLocalCommand(command)
          return session.state
        },
        stop: ({ clear }) => {
          stopMic()
          session.stop()
          if (clear) mark({ name: 'clear' })
        },
      })
    } catch (e) {
      console.error('[open-skydive] MCP bridge failed to start:', e?.message || e)
    }
  }
})
app.on('window-all-closed', () => app.quit())
app.on('will-quit', () => {
  clearInterval(frames)
  bridge?.close()
  globalShortcut.unregisterAll()
})
