import { installStudio } from './studio.mjs'
import { downloadPoster } from './poster-file.mjs'
import { en, t, localize } from './language.mjs'
import { defaults, Session } from '../src/session.mjs'
import { showReport } from './activity.mjs'
import { icons } from './icons.mjs'
import { anchors, bounds, canvasControls, perform, setupLab, cancelLab } from './lab.mjs'
import { openMic, endMic, endCapture, getFrame, micDevices, setMicDevice } from './media.mjs'

const $ = (id) => document.getElementById(id)

// Surface startup failures instead of freezing silently: a rejection
// before the boot completes leaves every control unwired, which looks
// like "the app does nothing at all". The launcher's log captures
// console output, so also write there.
window.addEventListener('error', bootFailure)
window.addEventListener('unhandledrejection', (e) => bootFailure(e.reason))
function bootFailure(error) {
  console.error('[startup]', error?.stack ?? error)
  if (document.body.dataset.ready === 'yes') return
  let note = document.getElementById('bootError')
  if (!note) {
    note = document.createElement('p')
    note.id = 'bootError'
    document.body.append(note)
  }
  note.textContent =
    'Startup failed: ' + (error?.message ?? String(error)) + ' — details in %TEMP%\\open-skydive-launch.log'
  Object.assign(note.style, {
    position: 'fixed',
    left: '16px',
    right: '16px',
    bottom: '16px',
    margin: '0',
    padding: '10px 14px',
    borderRadius: '12px',
    background: '#ffe9e9',
    color: '#8a1f1f',
    font: '13px/1.4 system-ui, sans-serif',
    zIndex: 99,
  })
}

const field = $('prompt')
const native = window.sky
const practiceHint = $('hint').textContent
let caps = {},
  cfg = { ...defaults },
  phase = 'idle',
  reviewId,
  region = null,
  settingsOpen = false
let acting,
  micOn = false,
  liveReady = false,
  probeVersion = 0,
  voiceState = 'idle',
  hideTimer,
  countdownTimer
const local = native
  ? null
  : new Session(
      {
        anchors,
        perform,
        cancel: cancelLab,
        exit: () => {
          endListening()
          $('ink').replaceChildren()
          field.blur()
        },
      },
      render,
    )

async function call(op, data) {
  if (native) {
    const result = await native.call(op, data)
    if (result?.error) throw Error(result.error)
    return result
  }
  switch (op) {
    case 'submit':
      return local.submit(data)
    case 'pause':
      local.takeOver()
      break
    case 'resume':
      return local.resume()
    case 'reset':
      local.forget()
      break
    case 'stop':
      local.stop()
      $('ink').replaceChildren()
      break
    case 'escape':
      local.escape()
      break
    case 'configure':
      local.forget()
      local.config = { ...data, desktop: false, mode: 'local' }
      configure(local.config)
      break
  }
}

function refresh() {
  const active = ['running', 'thinking', 'paused', 'review'].includes(phase)
  const demo = cfg.mode === 'local' && !cfg.desktop && !cfg.guide
  studio.enable(demo && !active)
  studio.setMic(!!native, micOn)
  $('runDemo').hidden = !demo
  $('runDemo').disabled = active || micOn
  $('connectLabel').hidden = !native || cfg.mode !== 'local'
  $('setupVoice').hidden = !native || cfg.desktop || cfg.mode === 'live' || !!caps.voice
  $('hint').textContent = t(
    demo
      ? practiceHint
      : cfg.guide
        ? '只标注已开启。试试“圈出收藏按钮”。'
        : '在这里试用语音或文字指令，操作仅作用于这张海报。',
  )
  $('stop').hidden = !active
  $('submit').hidden = active && !field.value.trim()
  $('submit').disabled = !field.value.trim() || (cfg.mode === 'live' && !liveReady)
  $('mic').setAttribute('aria-pressed', String(micOn))
  $('mic').title = t(micOn ? '断开语音' : '开始说话')
  $('mic').querySelector('i').hidden = micOn
  $('mic').querySelector('.wave').hidden = !micOn
  field.placeholder = t(
    micOn
      ? '正在聆听…'
      : active
        ? '输入新的指令以调整…'
        : cfg.desktop && cfg.mode === 'local' && cfg.guide
          ? '试试“圈出 500,500 中心”'
          : native
            ? '说出或输入你想做的事…'
            : en
              ? 'Type a command…'
              : '输入你想做的事…',
  )
}

function render(state) {
  clearTimeout(hideTimer)
  clearInterval(countdownTimer)
  countdownTimer = null
  phase = state.phase
  showReport(state.report)
  const review = phase === 'review'
  $('feedback').dataset.phase = phase
  $('feedback').hidden = !state.text
  if (state.text) {
    const prefix =
      (en
        ? {
            done: state.report?.requests.length ? 'Model reply  ·  ' : '',
            thinking: 'Observing  ·  ',
            review: 'Review  ·  ',
            running: 'Acting  ·  ',
          }
        : {
            done: state.report?.requests.length ? '模型回复  ·  ' : '',
            thinking: '正在观察  ·  ',
            review: '请确认  ·  ',
            running: '执行中  ·  ',
          })[phase] || ''
    $('status').textContent = prefix + t(state.text)
    $('status').title = state.text
  }
  reviewId = state.id
  $('review').hidden = !review
  $('resume').hidden = phase !== 'paused'
  $('dismiss').hidden = review || ['paused', 'running', 'thinking'].includes(phase)
  if (review) {
    const ms = state.countdownMs > 0 ? state.countdownMs : 0
    $('allow').textContent = t(ms ? '立即执行' : '确认执行')
    if (ms) {
      const deadline = performance.now() + ms
      const tick = () => {
        const left = Math.max(0.1, (deadline - performance.now()) / 1000).toFixed(1)
        $('why').textContent = en
          ? `Auto-approving in ${left} s — move pointer or press Esc to cancel.`
          : `${left} 秒后自动执行 — 移动鼠标或按 Esc 取消。`
      }
      tick()
      countdownTimer = setInterval(tick, 100)
    } else {
      $('why').textContent = state.review || t('请检查执行目标和内容。')
    }
  }
  if (!state.report?.requests.length && ['done', 'idle'].includes(phase) && state.text?.length < 28)
    hideTimer = setTimeout(() => {
      if (!$('activity').open) $('feedback').hidden = true
    }, 5000)
  refresh()
}

function report(e) {
  render({ phase: 'error', text: e.message || String(e) })
}

function modeChoice(settings) {
  if (settings.mode === 'live' && settings.liveProvider === 'gemini') return 'gemini'
  if (settings.mode === 'vision' && ['alternate', 'deepseek', 'valen', 'anthropic', 'chat'].includes(settings.modelSlot))
    return settings.modelSlot
  return settings.mode
}

function visionProfile(choice) {
  if (choice === 'vision') return caps
  if (['alternate', 'deepseek', 'valen', 'anthropic', 'chat'].includes(choice)) return caps[choice]
}

function configure(settings) {
  cfg = settings
  document.body.classList.toggle('desktop', cfg.desktop)
  const choice = modeChoice(cfg)
  $('model').textContent =
    cfg.mode === 'vision'
      ? visionProfile(choice).model
      : choice === 'gemini'
        ? caps.gemini.model
        : choice === 'live'
          ? 'OpenAI Realtime'
          : t('本地模式')
  $('model').title = $('model').textContent
  $('scope').textContent =
    (cfg.region ? t('工作区') + ' ' + cfg.region.width + '×' + cfg.region.height : t('主屏幕')) +
    '  ·  ' +
    $('model').textContent +
    (cfg.guide ? (en ? '  ·  Guide only' : '  ·  仅标注') : '')
  $('prompt').value = ''
  $('ink').replaceChildren()
  // Configure intentionally closes the drawer; the save path reopens it
  // right after with showSettings. Keep that order if you touch this.
  closeSettings()
  render({ phase: 'idle' })
  if (cfg.mode === 'live') {
    liveReady = false
    render({ phase: 'idle', text: '正在连接实时模型…' })
  }
  field.focus({ preventScroll: true })
}

function notice() {
  const desktop = $('target').value === 'desktop'
  const mode = $('mode').value
  const model = visionProfile(mode)
  const realtime = mode === 'live' || mode === 'gemini'
  const area = desktop ? (region ? (en ? 'the selection' : '所选区域') : t('整个主屏')) : t('练习画布')
  $('quickBox').hidden = !desktop || realtime
  $('voiceBox').hidden = !native || cfg.desktop || realtime
  $('micBox').hidden = $('voiceBox').hidden
  $('voiceNote').hidden = $('voiceBox').hidden || (caps.voice && voiceState !== 'ready')
  $('ocrBox').hidden = !desktop || (mode !== 'local' && mode !== 'gemini')
  $('regionBox').hidden = !desktop
  $('fullScreen').hidden = !region
  $('regionLabel').textContent = region ? region.width + ' × ' + region.height : t('整个主屏')
  $('preferences').hidden = mode === 'local'
  $('fastClicks').disabled = mode === 'gemini'
  $('fastBox').hidden = !desktop || $('guide').checked || $('fastClicks').disabled
  const countdownHidden = !desktop || mode === 'gemini'
  $('countdownBox').hidden = countdownHidden || $('guide').checked
  $('countdownMsBox').hidden = countdownHidden || $('guide').checked || !$('countdown').checked
  $('countdownRiskyBox').hidden = countdownHidden || $('guide').checked || !$('countdown').checked
  $('verifyGoalBox').hidden = !native || !model?.textOnly || !caps.goalVerifier || $('guide').checked
  const parts = []
  if (desktop && $('guide').checked) parts.push(t('只在屏幕上标注，不点击或输入。1 秒内双按 Esc 退出。'))
  else if (desktop)
    parts.push(
      en
        ? 'Move the mouse to take over. Press Esc twice in one second to exit desktop control.'
        : '将获得鼠标及键盘控制权。移动鼠标可接管，1 秒内双按 Esc 退出。',
    )
  if (model) {
    const endpoint = ['deepseek', 'valen', 'anthropic', 'chat'].includes(mode) ? model.endpoint : caps.endpoint
    const recipient =
      mode === 'deepseek'
        ? 'DeepSeek (' + endpoint + ')'
        : mode === 'anthropic'
          ? 'Anthropic (' + endpoint + ')'
          : mode === 'valen'
            ? 'Valen-Decision (' + endpoint + ')'
            : endpoint
    if (model.textOnly) {
      const data = desktop
        ? en
          ? 'text and positions from local OCR of ' + area + ' (requires Tesseract)'
          : '本机 Tesseract 从' + area + '提取的文字和位置'
        : en
          ? 'canvas controls and text'
          : '练习画布的控件与文字'
      parts.push(
        en
          ? 'Sends ' + data + ', instructions and recent actions to ' + endpoint + '. No images.'
          : '将' + data + '、指令和近期操作发给 ' + endpoint + '。不发送图片。',
      )
    } else {
      parts.push(
        en
          ? 'Each step sends a screenshot of ' +
              area +
              ', instructions and recent actions to ' +
              recipient +
              '. Speech is transcribed locally.'
          : '每轮会向 ' + recipient + ' 发送' + area + '的截图、指令和近期操作。语音在本机转写。',
      )
    }
    const verifier = !$('verifyGoalBox').hidden && $('verifyGoal').checked ? caps.goalVerifier : null
    if (verifier)
      parts.push(
        en
          ? 'After actions, ' + verifier.name + ' (' + verifier.endpoint + ') receives your goal and current ' +
            (desktop ? 'OCR text' : 'canvas state') + ' to check completion.'
          : '操作后会将任务目标和当前' + (desktop ? 'OCR 文字' : '画布状态') +
            '发给 ' + verifier.name + '（' + verifier.endpoint + '）核对是否完成。',
      )
    if (endpoint?.startsWith('http:') || verifier?.endpoint.startsWith('http:'))
      parts.push(
        en
          ? 'Unencrypted HTTP. Only test non-sensitive data on a trusted network.'
          : '当前使用明文 HTTP，仅在可信网络测试非敏感内容。',
      )
  } else if (mode === 'gemini') {
    parts.push(
      en
        ? 'Google Gemini Live receives instructions, recent actions and images of ' +
            area +
            ' during speech or tasks. With the mic on, local speech detection triggers audio sharing, including brief surrounding sounds.'
        : '讲话或执行任务时，会向 Google Gemini Live 发送指令、近期操作和' +
            area +
            '画面。开麦后，本机检测到讲话才发送音频，包含讲话前后的短暂环境声。',
    )
    if (desktop && !$('guide').checked) parts.push(t('语音控制仍在测试中，桌面单击需要确认。'))
  } else if (mode === 'live') {
    parts.push(
      en
        ? 'Streams ' +
            area +
            ' to OpenAI during speech or tasks. Microphone audio is streamed while enabled. API charges apply.'
        : '检测到讲话或执行任务时，会向 OpenAI 发送' +
            area +
            '画面，开启麦克风还会发送声音。将产生 API 费用。',
    )
  } else if (desktop) {
    parts.push(
      en
        ? 'Local mode works offline. Coordinates run from 0 to 1000. Try “mark 500,500 Center”.'
        : '本地模式不连接模型。坐标范围为 0 到 1000，例如“圈出 500,500 中心”。',
    )
  } else {
    parts.push(
      en
        ? 'Try “Use forest then change title to The Summit”. Local mode works offline.'
        : '可试试“换成松林，然后把标题改成 远山”。本地模式不连接模型。',
    )
  }
  if (mode === 'valen')
    parts.push(
      en
        ? 'No API key required on the default endpoint. High-risk clicks (send, delete, pay, credentials) always require approval.'
        : '默认免费接口无需 API 密钥。发送、删除、付款或凭据等高风险点击始终需要确认。',
    )
  if (mode === 'gemini' || mode === 'deepseek' || mode === 'anthropic' || (mode === 'chat' && !model?.local))
    parts.push(t('可能产生 API 费用。连接失败时不会切换到其他服务。'))
  if (mode === 'chat' && model?.local)
    parts.push(en ? 'Runs against your local server with no API key required.' : '连接本机本地模型服务，无需 API 密钥。')
  if (!$('fastBox').hidden && $('fastClicks').checked)
    parts.push(
      en
        ? 'Unreviewed clicks may submit or delete data. OCR clicks still require approval.'
        : '免确认点击可能意外提交或删除数据。按 OCR 文字点击仍需确认。',
    )
  if (desktop && mode === 'gemini' && $('localOcr').checked)
    parts.push(
      en
        ? 'Local OCR requires Tesseract. Clicks must match one visible label, checked again before execution.'
        : '需安装 Tesseract。点击只允许匹配唯一可见的文字，执行前再次核对。',
    )
  else if (!$('ocrBox').hidden && $('localOcr').checked)
    parts.push(
      en
        ? 'Tesseract reads a local screen capture to find one exact text match. Try “circle Save note”.'
        : '用 Tesseract 在本机截屏，按文字精确匹配唯一控件。例如“圈出 Save note”。',
    )
  if (model && desktop && $('quick').checked)
    parts.push(
      en
        ? 'Exact shortcuts such as “scroll down” run locally without a model call.'
        : '“向下滚动”等明确快捷指令由本机执行，不调用模型。',
    )
  if (desktop && region)
    parts.push(
      en
        ? 'Pointer targets stay in the selection. Keyboard input still goes to the focused window.'
        : '仅在选区内定位指针。键盘输入仍由焦点窗口接收。',
    )
  $('notice').textContent = parts.join(' ')
  $('apply').textContent =
    (model && !model.textOnly) || realtime
      ? desktop
        ? en
          ? 'Allow screenshots & control'
          : '允许截图并控制'
        : en
          ? 'Allow canvas screenshots'
          : '允许画布截图'
      : t(desktop ? '开启主屏控制' : mode === 'local' ? '应用' : '同意并启用')
  if (desktop && mode === 'local' && $('guide').checked) $('apply').textContent = t('启用桌面标注')
}

// Device labels are only revealed after the first mic grant; before that
// enumerate returns anonymous entries, so fall back to a positional name.
async function fillMicPicker() {
  const pick = $('micDevice')
  const want = localStorage.getItem('micDeviceId') || ''
  let list = []
  try {
    list = await micDevices()
  } catch {
    list = []
  }
  const def = document.createElement('option')
  def.value = ''
  def.textContent = t('系统默认')
  pick.replaceChildren(def)
  let have = false
  for (const d of list) {
    if (d.id === want) have = true
    const opt = document.createElement('option')
    opt.value = d.id
    opt.textContent = d.label || t('麦克风') + ' ' + (d.index + 1)
    pick.append(opt)
  }
  if (want && !have) {
    const kept = document.createElement('option')
    kept.value = want
    kept.textContent = t('已保存的麦克风')
    pick.append(kept)
  }
  pick.value = have || want ? want : ''
}

function showSettings(desktop = cfg.desktop) {
  if (settingsOpen) return closeSettings()
  call('pause')
  if (micOn || $('mic').disabled) call('mic', false)
  settingsOpen = true
  $('settings').hidden = false
  $('target').value = desktop ? 'desktop' : 'lab'
  region = cfg.region ?? null
  $('mode').value = modeChoice(cfg)
  $('speed').value = cfg.speed
  $('instructions').value = cfg.instructions
  $('guide').checked = cfg.guide
  $('localOcr').checked = !!cfg.localOcr
  $('quick').checked = cfg.quick !== false
  $('modelHelp').hidden = !native || cfg.desktop
  $('settings').scrollTop = 0
  $('dock').scrollTop = 0
  $('fastClicks').checked = cfg.fastClicks
  $('verifyGoal').checked = cfg.verifyGoal === true
  fillMicPicker()
  notice()
}
function closeSettings() {
  settingsOpen = false
  resetProbe()
  $('modelHelp').open = false
  $('apiKey').value = ''
  $('connectionError').hidden = true
  $('settings').hidden = true
}
function submit(value) {
  if (!value.trim()) return
  field.value = ''
  closeSettings()
  refresh()
  call('submit', value).catch(report)
}
function endListening() {
  endMic()
  micOn = false
  $('mic').disabled = false
  refresh()
}

function openSpeechSetup() {
  if (!settingsOpen) showSettings()
  $('voiceBox').scrollIntoView({ block: 'center' })
  if (!$('downloadVoice').hidden) $('downloadVoice').focus()
}

async function listen() {
  if (settingsOpen || $('mic').disabled) return
  if (!native) return report('The browser practice page accepts text only. The desktop app adds voice input.')
  if (micOn) return call('mic', false)
  if (!caps.voice && cfg.mode !== 'live') {
    if (cfg.desktop) return report('请退出桌面控制，在“设置”中下载语音包后重试。')
    if (studio.active) studio.close()
    return openSpeechSetup()
  }
  $('mic').disabled = true
  try {
    const inStudio = studio.active
    const rate = await call('mic', inStudio ? 'studio' : true)
    if (settingsOpen || studio.active !== inStudio) return call('mic', false)
    if (rate && (await openMic(rate))) {
      if (settingsOpen || studio.active !== inStudio) {
        endMic()
        return call('mic', false)
      }
      micOn = true
      refresh()
    }
  } catch (e) {
    await call('mic', false)
    const message = e.name === 'NotAllowedError' ? '请允许使用麦克风并重试' : e.message
    if (studio.active) studio.status(t(message))
    else report(message)
  } finally {
    $('mic').disabled = false
  }
}

async function reply({ id, op, value }) {
  try {
    let result
    if (op === 'frame') result = await getFrame(value)
    else if (op === 'bounds') result = bounds()
    else if (op === 'controls') result = canvasControls()
    else if (op === 'perform') {
      acting = new AbortController()
      await perform(value.action, value, acting.signal)
    }
    native.reply(id, result)
  } catch (e) {
    native.reply(id, { error: e.message })
  }
}

function event(op, data) {
  switch (op) {
    case 'state':
      render(data)
      break
    case 'configured':
      configure(data)
      break
    case 'liveReady':
      liveReady = data
      if (data && cfg.mode === 'live' && phase === 'idle') render({ phase: 'idle', text: '实时模型已连接' })
      else refresh()
      break
    case 'error':
      if (studio.active) studio.status(t(data))
      else report(data)
      break
    case 'request':
      reply(data)
      break
    case 'cancel':
      acting?.abort()
      cancelLab()
      break
    case 'endCapture':
      endCapture()
      break
    case 'endMic':
      endListening()
      break
    case 'studioTranscript':
      if (studio.active && micOn) {
        if (data.final) studio.submit(data.text)
        else studio.status(data.text)
      }
      break
    case 'transcript':
      if (micOn) field.placeholder = data.final ? t('正在聆听…') : data.text
      break
    case 'voiceToggle':
      if (native && !$('mic').disabled) {
        if (settingsOpen) closeSettings()
        listen()
      }
      break
  }
}

localize()
icons()
const studio = installStudio({
  onChange() {
    if (micOn || $('mic').disabled) {
      endListening()
      if (native) call('mic', false).catch(report)
    }
  },
})
$('studioMic').onclick = listen
$('studioExport').onclick = () => {
  if (studio.active) downloadPoster(studio.poster)
}
if (native) {
  document.body.classList.add('native')
  document.querySelector('.traffic').hidden = false
  native.listen(event)
  caps = await call('boot')
  const formatKey = (key) =>
    caps.platform === 'darwin'
      ? key.replaceAll('Alt+', '⌥ + ').replaceAll('Control+', '⌃ + ')
      : key.replaceAll('+', ' + ')
  const hints = []
  if (caps.hotkey) hints.push(formatKey(caps.hotkey) + (en ? ' to toggle' : ' 唤出/收起'))
  if (caps.voiceHotkey) {
    hints.push(formatKey(caps.voiceHotkey) + (en ? ' to speak' : ' 一键语音'))
    $('mic').title = t('开始说话') + ' (' + formatKey(caps.voiceHotkey) + ')'
  }
  hints.push(en ? 'Double Esc to exit' : '双按 Esc 退出')
  $('help').textContent = hints.join('   ·   ')
  // Watch the dock and each child: opening settings or growing feedback
  // changes a child even while the dock's own box is clamped by the
  // window, and only a size change re-reports the needed height.
  const dock = $('dock')
  const reportLayout = () => {
    // scrollHeight reports the full content height even while the dock
    // is clamped by the panel window, so the window can grow to the
    // work-area limit instead of being stuck at its initial size.
    if (cfg.desktop) call('layout', Math.max(dock.offsetHeight, dock.scrollHeight))
  }
  const layoutObserver = new ResizeObserver(reportLayout)
  layoutObserver.observe(dock)
  for (const child of dock.children) layoutObserver.observe(child)
} else {
  $('computer').hidden = true
  $('mic').hidden = true
  $('target').disabled = true
}
document.addEventListener('keydown', (e) => {
  // Let the Moon Beat dialog handle its own Escape, Return and mic controls.
  if (e.defaultPrevented || e.repeat || e.isComposing || studio.active) return
  const inPrompt = document.activeElement === field || document.activeElement === document.body
  const primary = caps.platform === 'darwin' ? e.metaKey && !e.ctrlKey : e.ctrlKey && !e.metaKey
  if (native && primary && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'd') {
    if (settingsOpen || (!inPrompt && document.activeElement !== $('mic')) || $('mic').disabled) return
    e.preventDefault()
    const wasMic = micOn
    listen()
    if (wasMic) field.focus({ preventScroll: true })
    return
  }
  if (e.key === 'Escape') {
    if (settingsOpen) {
      e.preventDefault()
      closeSettings()
      return
    }
    // The desktop driver owns the emergency stop, even while the panel has focus.
    if (cfg.desktop) return
    e.preventDefault()
    if (document.activeElement === field && field.value.length) {
      field.value = ''
      refresh()
    } else call('escape').catch(report)
    return
  }
  if (
    e.key === 'Enter' &&
    !e.shiftKey &&
    !e.ctrlKey &&
    !e.metaKey &&
    !e.altKey &&
    !settingsOpen &&
    phase === 'paused' &&
    !field.value.trim() &&
    inPrompt
  ) {
    e.preventDefault()
    call('resume').catch(report)
  }
})

function resetProbe() {
  probeVersion++
  $('testResult').hidden = true
  $('testResult').textContent = ''
}

function refreshVoice() {
  const busy = voiceState === 'loading'
  $('voiceLabel').textContent = caps.voice
    ? en
      ? 'Offline speech · Ready'
      : '离线语音 · 已就绪'
    : t('离线语音')
  $('downloadVoice').hidden = caps.voice || !caps.canInstallVoice
  $('downloadVoice').disabled = busy
  $('downloadVoice').textContent = t(voiceState === 'failed' ? '重新下载' : '下载语音包')
  const note = $('voiceNote')
  note.dataset.error = voiceState === 'failed' ? 'yes' : 'no'
  note.hidden = $('voiceBox').hidden || (caps.voice && voiceState !== 'ready')
  if (caps.voice) note.textContent = t('关闭设置，点击麦克风开始说话。再次点击波形可停止收音。')
  else if (busy) note.textContent = t('正在下载并校验语音包…')
  else if (voiceState === 'failed') note.textContent = t('下载失败，请检查网络、curl 和 tar 后重试')
  else if (!caps.canInstallVoice) note.textContent = t('请检查语音包路径')
  else
    note.textContent = en
      ? 'Download 134 MB from GitHub to recognize Mandarin and English locally. Typing works without it.'
      : '从 GitHub 下载 134 MB，在本机识别中文和英语。只打字可跳过。'
}

function refreshModels() {
  const primary = $('mode').querySelector('[value=vision]')
  $('mode').querySelector('[value=alternate]')?.remove()
  primary.disabled = !caps.vision
  $('mode').querySelector('[value=live]').disabled = !caps.live
  if (!native) return
  const label = (profile) => (profile.textOnly ? 'OCR · ' : en ? 'Vision · ' : '视觉 · ') + profile.model
  primary.textContent = caps.vision ? label(caps) : t('视觉模型')
  if (caps.vision && caps.alternate) primary.after(new Option(label(caps.alternate), 'alternate'))
  for (const provider of ['valen', 'anthropic', 'chat', 'deepseek', 'gemini']) {
    const option = $('mode').querySelector('[value=' + provider + ']')
    option.hidden = option.disabled = !caps[provider]
    if (caps[provider])
      option.textContent =
        provider === 'valen'
          ? 'Valen · ' +
            caps.valen.model +
            (caps.valen.endpoint === 'https://api.valen-team.workers.dev' ? (en ? ' (Free)' : '（免费）') : '')
          : provider === 'anthropic'
            ? 'Claude · ' + caps.anthropic.model
            : provider === 'chat'
              ? (caps.chat.local ? (en ? 'Local · ' : '本地 · ') : 'Chat · ') + caps.chat.model
              : provider === 'deepseek'
                ? label(caps.deepseek)
                : 'Live · ' + caps.gemini.model
  }
  const { source, canPersist, unreadable } = caps.connection
  $('unlockConnection').hidden = source !== 'locked'
  $('modelStatus').textContent =
    source === 'locked'
      ? en
        ? 'Locked'
        : '已锁定'
      : unreadable
        ? en
          ? 'Key unavailable'
          : '密钥不可用'
        : source === 'saved'
          ? en
            ? 'Encrypted'
            : '已加密'
          : source === 'session'
            ? en
              ? 'This session'
              : '仅本次'
            : caps.vision || caps.live || caps.deepseek || caps.gemini || caps.anthropic || caps.chat
              ? en
                ? 'From environment'
                : '来自环境配置'
              : en
                ? 'Optional'
                : '可选'
  $('persist').checked = false
  $('persist').disabled = !canPersist
  $('clearConnection').hidden = source === 'default' && !unreadable
  $('modelSetup').textContent = canPersist
    ? en
      ? 'Unless remembered, the key lasts until you quit. Applying replaces any saved connection.'
      : '默认仅本次运行有效。应用新连接会替换原有保存记录。'
    : en
      ? 'No secure storage available. Keys last until you quit. Applying replaces any saved connection.'
      : '系统加密存储不可用，密钥仅本次有效。应用新连接会替换原有保存记录。'
  if (caps.platform === 'darwin')
    $('modelSetup').textContent += en
      ? ' Saving or unlocking may ask for Keychain access.'
      : '保存或解锁时，系统可能会请求访问钥匙串。'
  refreshVoice()
}
refreshModels()
if (native) {
  if (caps.settings.mode !== 'local' || caps.settings.desktop) configure(caps.settings)
  $('provider').onchange = () => {
    const provider = $('provider').value
    resetProbe()
    const localChat = provider === 'ollama' || provider === 'lmstudio' || provider === 't3'
    const needsBase = provider === 'proxy' || (localChat && provider !== 't3')
    const fixedModel = { deepseek: 'deepseek-flash', gemini: 'gemini-4-live' }[provider]
    const defaultModels = {
      openai: 'gpt-5-mini',
      anthropic: 'claude-sonnet-4-5',
      openrouter: 'anthropic/claude-sonnet-4.5',
      ollama: 'qwen2.5vl',
      lmstudio: 'qwen2.5-vl-7b-instruct',
      proxy: 'deepseek-v4.1-flash',
    }
    const defaultUrls = {
      ollama: 'http://127.0.0.1:11434/v1',
      lmstudio: 'http://127.0.0.1:1234/v1',
    }
    const t3Entry = provider === 't3' ? (caps.t3?.models?.[0] ?? null) : null
    const t3List = $('t3Models')
    t3List.replaceChildren()
    for (const entry of caps.t3?.models ?? [])
      for (const model of entry.models) {
        const option = document.createElement('option')
        option.value = model
        option.label = entry.models.length > 1 ? entry.name + ' · ' + model : entry.name
        t3List.append(option)
      }
    $('baseLabel').hidden = $('baseUrl').hidden = $('baseUrl').disabled = !needsBase
    $('baseUrl').required = needsBase
    $('baseUrl').value = defaultUrls[provider] || ''
    $('modelId').value = fixedModel || defaultModels[provider] || t3Entry?.models?.[0] || 'gpt-5-mini'
    $('modelId').readOnly = !!fixedModel
    $('textOnlyBox').hidden = !['t3', 'ollama', 'lmstudio'].includes(provider)
    $('textOnly').checked = false
    $('secondLabel').hidden = $('secondModel').hidden = $('secondModel').disabled =
      !['openai', 'proxy'].includes(provider)
    $('secondModel').value = $('apiKey').value = ''
    $('apiKey').required = !localChat
    $('apiKey').placeholder = localChat ? t('密钥来自 T3 配置，无需填写') : t('输入新密钥')
    if (provider === 't3' && !t3Entry) {
      $('connectionError').hidden = false
      $('connectionError').textContent = t('未找到 T3 Code 配置，请确认 ~/.config/opencode/opencode.json')
    }
    $('testNote').textContent = localChat
      ? provider === 't3'
        ? t('模型服务来自 T3 Code 配置，密钥留在该配置内，不进入本应用。')
        : t('仅向本机模型服务发送固定短文本，无需密钥。')
      : t(
          provider === 'gemini'
            ? '仅测试实时连接，不发送画面或声音。可能产生费用。'
            : '测试会给主模型发送固定短文本，不含画面或声音。可能产生费用。',
        ) + (provider === 'proxy' ? ' ' + t('请先核对服务地址，测试会将密钥发给该服务。') : '')
  }
  $('provider').onchange()
  $('providerForm').oninput = () => {
    resetProbe()
    $('connectionError').hidden = true
  }
  $('baseUrl').oninput = () => {
    $('apiKey').value = ''
  }
  $('modelHelp').ontoggle = () => {
    if (!$('modelHelp').open) {
      $('apiKey').value = ''
      resetProbe()
    }
  }
  function draft() {
    const provider = $('provider').value
    const model = $('modelId').value
    const entry = provider === 't3' ? (caps.t3?.models ?? []).find((p) => p.models.includes(model)) : null
    return {
      provider,
      baseUrl: $('baseUrl').value,
      token: $('apiKey').value,
      model,
      alternate: $('secondModel').value,
      ...(provider === 't3' && {
        t3Provider: entry?.id ?? '',
        textOnly: !$('textOnlyBox').hidden && $('textOnly').checked,
      }),
    }
  }
  function lockConnection(disabled) {
    for (const id of ['unlockConnection', 'saveConnection', 'clearConnection', 'testConnection'])
      $(id).disabled = disabled
  }
  async function updateConnection(op) {
    const messages = {
      'Choose a provider.': '请选择服务商',
      'Enter a valid API key.': '请输入有效的 API 密钥',
      'Enter a valid model ID.': '请检查模型名称',
      'Use an HTTPS base URL or local HTTP.': '请使用 HTTPS 服务地址。HTTP 仅限本机。',
      'Secure storage is unavailable.': '系统加密存储不可用',
      'Could not update the saved connection.': '无法更新已保存的连接',
    }
    lockConnection(true)
    const version = ++probeVersion
    $('connectionError').hidden = true
    const desktop = $('target').value === 'desktop'
    const selection = region
    try {
      if (op === 'testConnection') {
        const result = $('testResult')
        result.dataset.error = 'no'
        result.hidden = false
        result.textContent = t('正在测试连接…')
        result.scrollIntoView({ block: 'nearest' })
        const code = await call(op, draft())
        if (version !== probeVersion) return
        const status = {
          text: '主模型已回复。点“应用连接”继续。',
          live: '实时连接测试成功。点“应用连接”继续。',
          access: '请核对密钥和模型访问权限。',
          quota: '请检查余额、配额和请求频率，稍后重试。',
          service: '服务暂不可用，请稍后重试。',
          model: '请求未通过，请核对主模型和接口地址。',
          invalid: '服务未返回有效回复，请核对接口兼容性和模型。',
          timeout: '连接超时，请检查网络后重试。',
          liveError: 'Gemini Live 连接失败，请检查网络、密钥和模型权限',
          network: '无法连接，请检查网络和服务地址。',
          busy: '请等待上一次测试完成。',
        }
        result.dataset.error = ['live', 'text'].includes(code) ? 'no' : 'yes'
        result.textContent = t(status[code] ?? status.network)
        result.scrollIntoView({ block: 'nearest' })
        return
      }
      caps =
        op !== 'saveConnection'
          ? await call(op)
          : await call('saveConnection', { ...draft(), persist: $('persist').checked })
      $('providerForm').reset()
      $('provider').onchange()
      refreshModels()
      // Connection swaps return their new state in the same reply. A separate
      // configured event may race the reply and close this model picker.
      configure(caps.settings)
      showSettings(desktop)
      region = selection
      // A saved connection exposes one provider only. Keep the session local until explicit consent.
      $('mode').value =
        op === 'clearConnection'
          ? 'local'
          : caps.gemini
            ? 'gemini'
            : caps.deepseek
              ? 'deepseek'
              : caps.anthropic
                ? 'anthropic'
                : caps.chat
                  ? 'chat'
                  : 'vision'
      notice()
      $('mode').focus()
    } catch (e) {
      if (version !== probeVersion) return
      resetProbe()
      $('connectionError').hidden = false
      $('connectionError').textContent = en ? e.message : (messages[e.message] ?? e.message)
      $('connectionError').scrollIntoView({ block: 'nearest' })
    } finally {
      if (op !== 'testConnection') $('apiKey').value = ''
      lockConnection(false)
    }
  }
  $('providerForm').onsubmit = (e) => {
    e.preventDefault()
    if (!$('saveConnection').disabled) updateConnection('saveConnection')
  }
  $('testConnection').onclick = () => {
    if ($('providerForm').reportValidity()) updateConnection('testConnection')
  }
  $('clearConnection').onclick = () => updateConnection('clearConnection')
  $('unlockConnection').onclick = () => updateConnection('unlockConnection')
  $('doctorBox').hidden = false
  async function loadDoctor() {
    const list = $('doctorList')
    list.textContent = t('正在检查环境…')
    try {
      const data = await call('doctor')
      list.replaceChildren()
      for (const item of data.checks) {
        const row = document.createElement('div')
        row.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:8px;padding:4px 0;font-size:12px'
        const left = document.createElement('span')
        const dot = item.status === 'ok' ? '● ' : item.status === 'warn' ? '◐ ' : '○ '
        left.textContent = dot + item.label + ': ' + item.detail
        row.append(left)
        if (item.status !== 'ok' && item.settingsUrl) {
          const btn = document.createElement('button')
          btn.type = 'button'
          btn.className = 'outline'
          btn.textContent = t('打开系统设置')
          btn.onclick = () => call('openSettings', item.settingsUrl).catch(report)
          row.append(btn)
        }
        list.append(row)
      }
    } catch (e) {
      list.textContent = e.message || String(e)
    }
  }
  $('doctorBox').ontoggle = () => {
    if ($('doctorBox').open) loadDoctor()
  }
  $('refreshDoctor').onclick = loadDoctor
  $('setupVoice').onclick = openSpeechSetup
  $('downloadVoice').onclick = async () => {
    voiceState = 'loading'
    refreshVoice()
    $('voiceNote').scrollIntoView({ block: 'nearest' })
    try {
      const info = await call('installVoice')
      caps.voice = info.voice
      voiceState = info.voice ? 'ready' : 'failed'
    } catch {
      voiceState = 'failed'
    } finally {
      refreshVoice()
      refresh()
      if (settingsOpen && !$('voiceNote').hidden) $('voiceNote').scrollIntoView({ block: 'nearest' })
    }
  }
}
setupLab(
  () => {
    if (['running', 'thinking'].includes(phase)) call('pause')
  },
  (a) => {
    if (native && a) call('anchors', a)
  },
)
$('compose').onsubmit = (e) => {
  e.preventDefault()
  submit(field.value)
}
field.oninput = refresh
$('apply').onclick = async () => {
  $('apply').disabled = true
  try {
    const choice = $('mode').value
    await call('configure', {
      region,
      localOcr: $('localOcr').checked,
      quick: $('quick').checked,
      desktop: $('target').value === 'desktop',
      mode: visionProfile(choice) ? 'vision' : choice === 'gemini' ? 'live' : choice,
      modelSlot: ['alternate', 'deepseek', 'valen', 'anthropic', 'chat'].includes(choice) ? choice : 'primary',
      liveProvider: choice === 'gemini' ? 'gemini' : 'openai',
      speed: $('speed').value,
      instructions: $('instructions').value,
      guide: $('guide').checked,
      fastClicks: choice !== 'gemini' && $('fastClicks').checked,
      countdown: !$('countdownBox').hidden && $('countdown').checked,
      countdownMs: !$('countdownMsBox').hidden ? Number($('countdownMs').value) : undefined,
      countdownRisky: !$('countdownRiskyBox').hidden && $('countdownRisky').checked,
      verifyGoal: !$('verifyGoalBox').hidden && $('verifyGoal').checked,
    })
    if ($('target').value === 'desktop' && choice === 'local') {
      report(
        t('未连接模型：桌面控制目前只会执行内置快捷指令。先在上方连接模型并点“使用连接”，再在模式中选择它。'),
      )
    }
  } catch (e) {
    closeSettings()
    report(e)
  } finally {
    $('apply').disabled = false
  }
}
for (const id of ['mode', 'target', 'guide', 'fastClicks', 'verifyGoal', 'localOcr', 'quick', 'countdown', 'countdownMs', 'countdownRisky']) $(id).onchange = notice
for (const id of ['config', 'more']) $(id).onclick = () => showSettings()
$('connection').onclick = () => {
  if (!native || cfg.desktop) return showSettings()
  if (!settingsOpen) showSettings()
  $('modelHelp').open = true
  const control = $('unlockConnection').hidden ? $('provider') : $('unlockConnection')
  control.focus()
  $('modelHelp').scrollIntoView({ block: 'nearest' })
}
$('expand').onclick = () => showSettings()
$('micDevice').onchange = () => {
  setMicDevice($('micDevice').value)
  // The next listen() reopens capture with the new device.
  if (micOn) {
    micOn = false
    endMic()
    call('mic', false)
    refresh()
  }
}
$('runDemo').onclick = () => {
  if ($('runDemo').hidden || $('runDemo').disabled || cfg.desktop || cfg.mode !== 'local') return
  closeSettings()
  const sunset = document.querySelector('.poster').dataset.theme !== 'dusk'
  const theme = t(sunset ? '把配色换成日落' : '把配色换成森林')
  const title = t(sunset ? '把标题改成 Golden Hour' : '把标题改成 Pine Trails')
  const prompt = [theme, title, t('圈出收藏按钮')].join(en ? ' then ' : '，然后')
  // Use the ordinary local planner and practice cursor. Leave any draft in the input intact.
  call('submit', prompt).catch(report)
}
$('computer').onclick = () => showSettings(true)
$('crop').onclick = async () => {
  $('crop').disabled = true
  try {
    const selected = await call('selectRegion')
    if (selected) region = selected
    notice()
  } catch (e) {
    report(e)
  } finally {
    $('crop').disabled = false
  }
}
$('fullScreen').onclick = () => {
  region = null
  notice()
}
$('closeSettings').onclick = closeSettings
$('forget').onclick = () => {
  closeSettings()
  call('reset')
}
$('dismiss').onclick = () => {
  $('feedback').hidden = true
}
$('allow').onclick = () => call('review', { id: reviewId, accept: true })
$('deny').onclick = () => call('review', { id: reviewId, accept: false })
$('stop').onclick = () => call('stop')
$('erase').onclick = () => call('erase')
$('resume').onclick = () => call('resume')
$('mic').onclick = listen
$('leave').onclick = () => call('exit')
for (const id of ['quit', 'minimize', 'maximize']) $(id).onclick = () => call(id)
for (const b of $('ideas').children) b.onclick = () => submit(b.dataset.prompt)
document.addEventListener('pointerdown', (e) => {
  if (settingsOpen && !e.target.closest('#settings,#config,#connection,#computer,#more')) closeSettings()
})
refresh()
document.body.dataset.ready = 'yes'
