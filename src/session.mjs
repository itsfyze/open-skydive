import { action, delay, describe, needsReview, ocrTarget, visibleOnly } from './actions.mjs'
import { Activity } from './activity.mjs'
import { quickPlan } from './fast.mjs'
import { planLocal, withdrawn } from './local.mjs'

export const COUNTDOWN_MS = 2500

export function canCountdown(a, config) {
  return (
    config.desktop === true &&
    config.countdown !== false &&
    !(config.mode === 'live' && config.liveProvider === 'gemini') &&
    a.name === 'click' &&
    !a[ocrTarget] &&
    // Risky clicks keep explicit review unless auto-countdown was opted in.
    (config.countdownRisky === true || !a.review)
  )
}

// The review countdown is a deliberate auto-acceptance window. Keep it inside
// a sane band and fall back to the built-in duration for junk input.
export function countdownMs(config, fallback = COUNTDOWN_MS) {
  const ms = Number(config?.countdownMs)
  return Number.isFinite(ms) ? Math.min(10000, Math.max(500, Math.round(ms))) : fallback
}

export const defaults = Object.freeze({
  desktop: false,
  mode: 'local',
  speed: 'normal',
  instructions: '',
  guide: false,
  fastClicks: false,
  countdown: true,
  // No countdownMs here: an unset value defers to the Session constructor,
  // which keeps the built-in duration unless the UI supplies one.
  countdownRisky: false,
  verifyGoal: false,
  quick: true,
  localOcr: false,
  region: null,
})

const clicks = new Set(['click', 'doubleClick', 'rightClick'])
const isInput = (a) => !visibleOnly.has(a.name) && a.name !== 'move'

// Coordinates are in thousandths of the viewport. Ignore small aiming errors
// and intermediate moves/waits, including A-B-A and other short toggle loops.
// Distinct verified OCR labels can legitimately occupy the same location.
function repeatedInput(history, a) {
  if (a.name === 'type') {
    const last = history.findLast((b) => isInput(b) && b.key !== 'primary+a')
    return last?.name === 'type' && last.text === a.text
  }
  if (!clicks.has(a.name)) return false
  return history
    .filter((b) => clicks.has(b.name))
    .slice(-4)
    .some((b) => {
      if (a[ocrTarget] && b[ocrTarget] && a[ocrTarget].toLowerCase() !== b[ocrTarget].toLowerCase())
        return false
      return Math.abs(a.x - b.x) <= 8 && Math.abs(a.y - b.y) <= 8
    })
}

// An answer, a limitation or a guide annotation can be useful with zero
// inputs. Only reject affirmative claims about explicit manipulation requests.
function claimedAction(goal, answer) {
  if (/[?？]/.test(goal)) return false
  const request = goal.replace(/^(?:please |请帮我|请|帮我|麻烦你)\s*/i, '')
  const imperative =
    /^(click|press|type|drag|select|open|save|enter|change|choose|toggle|turn on|turn off)\b/i.test(
      request,
    ) ||
    /^(点击|点一下|双击|选择|选中|选(?=[一二两三四五六七八九十0-9])|输入|按下|打开|关闭|拖动|改成|换成|保存)/.test(
      request,
    )
  if (!imperative) return false
  const result = answer.trim().replace(/^(?:i(?:'ve| have)? |我)/i, '')
  return (
    /^(done|completed|success(?:ful(?:ly)?)?|clicked|pressed|typed|entered|dragged|selected|opened|saved|changed|turned|toggled)\b/i.test(
      result,
    ) ||
    /^(已(?:经)?(?:完成|点击|按下|输入|选|打开|关闭|保存|修改|更改|切换|拖动)|完成了|选好了)/.test(result)
  )
}

function checkModelStep(task, a, config) {
  if (a.name === 'done') {
    const acted = task.history.some(isInput)
    if (acted && (task.before == null || task.frame == null || task.before === task.frame))
      throw Error('未观察到界面变化，无法确认操作结果，请检查屏幕')
    if (config.desktop && !config.guide && !acted && claimedAction(task.goal, a.text))
      throw Error('尚未执行操作，无法确认结果，请检查屏幕')
    return
  }
  const last = task.history.slice(-2)
  const repeated =
    !clicks.has(a.name) && last.length === 2 && last.every((old) => describe(old) === describe(a))
  if (repeated || repeatedInput(task.history, a)) throw Error('检测到连续重复的动作，请接管或换个说法')
}

// Undefined means no desktop guard. A null token is a real observation
// (e.g. the panel is active and no other application has been selected).
function focusChanged(host, expected) {
  return expected !== undefined && host.focusToken?.() !== expected
}

function checkFocus(host, expected) {
  if (focusChanged(host, expected)) throw Error('无法确认目标窗口，已取消输入')
}

// A single screenshot can ground one interaction. Keep the field-edit shortcut
// and any explicit settling time, but replan other inputs on the new screen.
function oneInteraction(batch) {
  if (!batch.some(isInput)) return batch
  const first = batch.findIndex((a) => isInput(a) || a.name === 'wait')
  let end = first
  if (batch[end].name === 'click') end++
  if (batch[end]?.key === 'primary+a' && batch[end + 1]?.name === 'type') end++
  if (batch[end]?.name === 'type') end++
  if (end === first) end++
  while (batch[end]?.name === 'wait') end++
  return batch.slice(0, end)
}

// Planning is side-effect-free. The local model bridge can temporarily
// fail under concurrent load (its upstream transport saturates); pause
// and retry the round instead of ending the whole task.
async function planWithRetry(host, task, config, memory, signal, update) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await modelPlan(host, task, config, memory, signal)
    } catch (e) {
      signal.throwIfAborted()
      if (attempt >= 3) throw e
      update('thinking', '重试规划：' + e.message)
      await delay(3000 * attempt, signal)
    }
  }
}

// One local digest per observation. Neither the digest nor a previous frame
// is serialized into the provider request, activity report or chat history.
async function modelPlan(host, task, config, memory, signal) {  const { goal, history, rounds, activity, voice, before } = task
  let frame
  let adaptive = false
  let focus = config.desktop && !config.guide ? host.focusToken?.() : undefined
  const plan = await host.plan(
    {
      goal,
      history,
      rounds,
      activity,
      voice,
      config,
      memory: memory.slice(),
      unchanged: (hash) => before != null && hash === before,
      canVerifyGoal: () => before != null && frame != null && frame !== before,
      observe: ({ hash }) => {
        frame = hash
      },
      // Inspect immediately, retry locally only when a mutation has not yet
      // appeared. Only the final sample goes through OCR or model inference.
      async observeAfterInput(capture, digest) {
        adaptive = true
        const pauses = before != null && isInput(history.at(-1)) ? [0, 50, 150] : [0]
        let sample
        for (const pause of pauses) {
          if (pause) await delay(pause, signal)
          signal.throwIfAborted()
          // A click can open a new window. If the switch happened during
          // capture, discard the ambiguous sample and try the new target.
          if (focus !== undefined && pause) focus = host.focusToken?.()
          sample = await capture()
          signal.throwIfAborted()
          if (focusChanged(host, focus)) {
            if (pause !== pauses.at(-1)) continue
            throw Error('无法确认目标窗口，已取消输入')
          }
          frame = digest(sample)
          if (frame !== before) break
        }
        if (task.inputAt != null) host.timing?.('screenFeedback', task.inputAt)
        return sample
      },
    },
    signal,
  )
  signal.throwIfAborted()
  const batch = plan.map(action)
  if (batch.slice(0, -1).some((a) => a.name === 'done')) throw Error('结束动作必须排在最后')
  // A completion generated before the input was dispatched has no evidence
  // for the outcome. Let the next ordinary observation decide instead.
  if (batch.at(-1)?.name === 'done' && batch.some(isInput)) batch.pop()
  const next = adaptive && !config.guide ? oneInteraction(batch) : batch
  if (adaptive && before != null && (frame == null || frame === before) && next.some(isInput))
    throw Error('未观察到界面变化，无法确认操作结果，请检查屏幕')
  task.adaptive = adaptive
  task.focus = focus
  task.frame = frame
  task.inputAt = null
  return next
}

// One owner of the actuator at a time. Every await that can outlive its request
// is followed by an abort check, even for providers that ignore cancellation.
export class Session {
  constructor(host, publish, { countdownMs = COUNTDOWN_MS } = {}) {
    this.host = host
    this.publish = publish
    this.countdownMs = countdownMs
    this.config = { ...defaults }
    this.state = { phase: 'idle', text: '', step: 0 }
    this.memory = []
    this.seq = 0
    this.escAt = -Infinity
  }

  update(phase, text, extra = {}) {
    this.task?.activity.change(phase, extra.kind)
    if (this.task && ['done', 'error', 'idle'].includes(phase)) extra.report = this.task.activity.report()
    this.state = { phase, text, step: this.task?.history.length ?? 0, ...extra }
    this.publish(this.state)
  }

  interrupt() {
    this.approval?.clear?.()
    this.approval = null
    this.controller?.abort()
    this.controller = null
    this.host.cancel?.()
  }

  stop(message = '已停止') {
    this.scroll = null
    this.interrupt()
    this.update('idle', message)
    this.task = null
  }

  forget() {
    this.stop('已重置记忆')
    this.memory.length = 0
    this.host.forget?.()
  }

  escape(now = performance.now()) {
    if (now - this.escAt <= 1000 && now >= this.escAt) {
      this.escAt = -Infinity
      this.stop()
      this.host.exit?.()
      return
    }
    this.escAt = now
    this.stop('再按一次 Esc 退出')
  }

  takeOver(reason = '已由你接管') {
    if (!this.controller || !this.task) return
    this.interrupt()
    this.update('paused', reason)
  }

  resume() {
    if (this.state.phase !== 'paused' || !this.task) return
    if (this.task.external) return this.stop('外部操作已中断，请重新下令')
    // The user may have changed the world. Re-observe instead of continuing a
    // model's stale coordinates. Offline commands retain their pending steps.
    // We cannot know whether an interrupted input landed or changed focus.
    // Never replay it or continue typing into an uncertain target.
    if (this.task.inputInFlight) {
      if (clicks.has(this.task.inputInFlight)) return this.stop('点击已中断，请重新下令')
      return this.stop('操作已中断，请重新下令')
    }
    if (!this.task.local) this.task.pending = []
    return this.advance()
  }

  review(id, accept) {
    if (!this.approval || this.approval.id !== id) return
    if (!accept) return this.stop('已取消操作')
    const { resolve } = this.approval
    this.approval = null
    resolve()
  }

  ask(a, signal) {
    return new Promise((resolve, reject) => {
      const id = ++this.seq
      const countdown = canCountdown(a, this.config) ? countdownMs(this.config, this.countdownMs) : 0
      let timer = null
      const clear = () => {
        if (timer) {
          clearTimeout(timer)
          timer = null
        }
      }
      const cancel = () => {
        clear()
        reject(signal.reason)
      }
      signal.addEventListener('abort', cancel, { once: true })
      this.approval = {
        id,
        clear,
        resolve() {
          clear()
          signal.removeEventListener('abort', cancel)
          resolve()
        },
      }
      if (countdown > 0) {
        timer = setTimeout(() => this.review(id, true), countdown)
      }
      this.update('review', describe(a), { id, review: a.review || '', countdownMs: countdown })
    })
  }

  submit(text, { voice = false } = {}) {
    text = text.trim()
    if (!text || text.length > 2500) return this.stop('请输入 1 到 2500 个字符')
    if (
      /^(停止|停下|取消|stop|cancel)[。.!！]?$/i.test(text) ||
      (this.config.mode === 'local' && withdrawn(text))
    )
      return this.stop()
    if (/^(继续|resume)[。.!！]?$/i.test(text) && this.state.phase === 'paused') return this.resume()
    const prev = this.task
    this.interrupt()
    if (prev) this.remember(prev, '已被新指令打断')
    const previous = this.scroll
    this.scroll = null
    this.task = {
      activity: new Activity(),
      goal: text,
      voice,
      history: [],
      pending: [],
      rounds: 0,
      local: this.config.mode === 'local',
    }
    // A local follow-up can only use the immediately preceding scroll. Never
    // include its direction or timestamp in the task given to a model planner.
    return this.advance(previous)
  }

  // Only our local parser can create deferred OCR steps. Never send an external
  // command to the desktop's selected cloud planner or resume it after takeover.
  submitLocalCommand(text) {
    if (typeof text !== 'string' || !text.trim() || text.length > 2500) {
      throw Error('请输入 1 到 2500 个字符')
    }
    const plan = planLocal(text.trim())
    // The last step is the local parser's completion marker.
    if (plan.length - 1 > 8) throw Error('每次必须提供 1 到 8 个动作')
    return this.#startExternal(plan, text)
  }

  submitActions(list, goal = 'MCP action') {
    if (!Array.isArray(list) || !list.length || list.length > 8) {
      throw Error('每次必须提供 1 到 8 个动作')
    }
    const validated = list.map(action)
    if (validated.slice(0, -1).some((a) => a.name === 'done')) {
      throw Error('结束动作必须排在最后')
    }
    if (validated.at(-1).name !== 'done') validated.push({ name: 'done', text: '已完成' })
    return this.#startExternal(validated, goal)
  }

  #startExternal(pending, goal) {
    if (this.config.guide && pending.some((a) => !visibleOnly.has(a.name === 'locate' ? a.gesture : a.name))) {
      throw Error('仅标注模式下不能操作界面，请改用“圈出”或“指出”')
    }
    if (!this.config.localOcr && pending.some((a) => a.name === 'locate')) {
      throw Error('请在设置中启用本地文字定位')
    }
    const prev = this.task
    this.interrupt()
    if (prev) this.remember(prev, '已被新指令打断')
    this.scroll = null
    this.task = {
      activity: new Activity(),
      goal: String(goal || 'MCP action').slice(0, 200),
      voice: false,
      history: [],
      pending,
      rounds: 1,
      local: true,
      external: true,
    }
    return this.advance()
  }

  remember(task, result) {
    if (task.external || (task.local && this.config.mode !== 'local')) return
    this.memory.push({ goal: task.goal, actions: task.history.slice(-5).map(describe), result })
    if (this.memory.length > 4) this.memory.shift()
  }

  async advance(previous) {
    const cfg = { ...this.config }
    const task = this.task
    const controller = (this.controller = new AbortController())
    const { signal } = controller
    try {
      while (true) {
        signal.throwIfAborted()
        let signature
        if (!task.pending.length) {
          if (++task.rounds > 12) throw Error('达到 12 轮上限，请确认进度后再继续')
          this.update('thinking', task.goal)
          signal.throwIfAborted()
          task.activity.route = 'local'
          const quick = task.rounds === 1 ? quickPlan(task.goal, cfg, previous) : null
          task.local = cfg.mode === 'local' || !!quick
          if (!task.local) task.activity.route = cfg.mode
          const next =
            quick ??
            (task.local
              ? planLocal(task.goal, this.host.anchors?.())
              : await planWithRetry(this.host, task, cfg, this.memory, signal, (phase, text) => this.update(phase, text)))
          signal.throwIfAborted()
          task.pending = next
          if (!task.pending.length) throw Error('没有可执行的动作')
          if (!task.local) {
            // Guard multi-step loops too (click, select all, type, repeat).
            const batch = task.pending.map((a) => [describe(a), a[ocrTarget]])
            signature = JSON.stringify(batch)
            if (
              task.previousBatch === signature &&
              (task.repeatedBatch || task.pending.some((a) => a.name === 'type'))
            )
              throw Error('检测到连续重复的动作，请接管或换个说法')
          }
          if (
            cfg.guide &&
            task.pending.some((a) => !visibleOnly.has(a.name === 'locate' ? a.gesture : a.name))
          ) {
            throw Error('仅标注模式下不能操作界面，请改用“圈出”或“指出”')
          }
        }
        let a = task.pending[0]
        if (a.name === 'locate') {
          if (!cfg.desktop || !cfg.localOcr) throw Error('请在设置中启用本地文字定位')
          this.update('thinking', a.label)
          signal.throwIfAborted()
          a = action(await this.host.locate(a, signal))
          signal.throwIfAborted()
          if (a.name !== task.pending[0].gesture) throw Error('文字定位结果无效')
        }
        if (!task.local) checkModelStep(task, a, cfg)
        if (a.name === 'done') {
          if (task.local && !task.external && task.history.length === 1 && task.history[0].name === 'scroll')
            this.scroll = { direction: Math.sign(task.history[0].dy), time: performance.now() }
          this.remember(task, a.text)
          this.update('done', a.text)
          signal.throwIfAborted()
          this.controller = this.task = null
          return
        }
        if (task.history.length >= 36) throw Error('已达到 36 步上限')
        const focus =
          cfg.desktop && !visibleOnly.has(a.name)
            ? task.local ? this.host.focusToken?.() : task.focus
            : undefined
        const assertFocus = () => checkFocus(this.host, focus)
        if (needsReview(a, cfg)) {
          assertFocus()
          this.host.preview?.(a)
          signal.throwIfAborted()
          const start = performance.now()
          await this.ask(a, signal)
          signal.throwIfAborted()
          this.host.timing?.('approval', start)
        }
        this.update('running', describe(a), { kind: a.name })
        signal.throwIfAborted()
        assertFocus()
        // A takeover can discard an unapproved plan. Count the batch only at its first dispatch.
        if (signature !== undefined) {
          task.repeatedBatch = task.previousBatch === signature
          task.previousBatch = signature
        }
        // Dequeue before dispatch so a partially delivered key or drag isn't replayed.
        task.inputInFlight = isInput(a) ? a.name : null
        task.pending.shift()
        if (a.name === 'wait') await delay(a.ms, signal)
        else await this.host.perform(a, cfg, signal, assertFocus)
        signal.throwIfAborted()
        if (!task.local && task.inputInFlight) {
          task.before = task.frame
          task.inputAt = performance.now()
          // Clicking into an inactive window can legitimately change focus.
          // Confirm its contents before proposing any follow-up keystrokes.
          if (a.name === 'click' && task.pending.some(isInput) && focusChanged(this.host, focus))
            task.pending = []
        }
        task.inputInFlight = null
        task.history.push(a)
        // An explicit wait already settled the screen for the next observation.
        if (
          a.name !== 'wait' &&
          ((!task.local && !task.pending.length && !(task.adaptive && isInput(a))) ||
            task.pending[0]?.name === 'locate')
        ) {
          const simple = ['move', 'type', 'mark', 'clear'].includes(a.name)
          const fastClick = !task.local && a.name === 'click' && task.frame != null
          const settleMs = simple ? 72 : fastClick ? 80 : 160
          await delay(cfg.speed === 'fast' ? settleMs : 160, signal)
        }
      }
    } catch (error) {
      if (signal.aborted) return
      this.interrupt()
      this.update('error', error.message || '操作中断')
      this.task = null
    }
  }
}
