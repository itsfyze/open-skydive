import test from 'node:test'
import assert from 'node:assert/strict'
import { Session } from '../src/session.mjs'
import { action, parseResult, toPoint, needsReview, delay, ocrTarget } from '../src/actions.mjs'
import { planLocal } from '../src/local.mjs'

const click = { name: 'click', x: 30, y: 40 }
const done = { name: 'done', text: 'OK' }
function harness(extra = {}, config = {}) {
  const actions = [],
    states = []
  const session = new Session({ perform: (a) => actions.push(a), ...extra }, (s) => states.push(s))
  session.config = { ...session.config, ...config }
  return { session, actions, states }
}

test('MCP commands stay local, require review and cannot resume after takeover', async () => {
  let plans = 0
  const { session, actions } = harness(
    {
      plan: async () => {
        plans++
        return [done]
      },
    },
    { desktop: true, mode: 'vision', quick: false },
  )
  const pending = session.submitLocalCommand('type "hello"')
  assert.equal(session.state.phase, 'review')
  const id = session.state.id
  session.takeOver()
  session.resume()
  session.review(id, true)
  await pending
  assert.equal(session.state.phase, 'idle')
  assert.deepEqual(actions, [])
  assert.equal(plans, 0)
  assert.deepEqual(session.memory, [])
})

test('MCP checks the full command before dispatch and preserves local OCR approval', async () => {
  const { session, actions } = harness(
    { locate: async ({ gesture, label }) => ({ ...click, name: gesture, [ocrTarget]: label }) },
    { desktop: true, mode: 'vision', quick: false },
  )
  assert.throws(() => session.submitLocalCommand('scroll down then click "Save"'), /本地文字定位/)
  assert.throws(() => session.submitLocalCommand(Array(9).fill('scroll down').join(' then ')), /8/)
  session.config.localOcr = true
  session.config.guide = true
  assert.throws(() => session.submitLocalCommand('circle "Title" then click "Save"'), /仅标注/)
  assert.deepEqual(actions, [])
  await session.submitLocalCommand('circle "Title"')
  assert.equal(actions[0].name, 'mark')
  session.config.guide = false
  const pending = session.submitLocalCommand('click "Save"')
  await Promise.resolve()
  assert.equal(session.state.phase, 'review')
  assert.equal(actions.length, 1)
  session.review(session.state.id, true)
  await pending
  assert.equal(actions[1][ocrTarget], 'Save')
  assert.equal(session.state.phase, 'done')
})

test('coordinates, control characters and tool names form a closed protocol', () => {
  assert.deepEqual(action({ ...click, eval: 'bad' }), click)
  for (const bad of [
    { ...click, x: -1 },
    { ...click, y: Infinity },
    { ...click, x: '123' },
    { name: 'key', key: 'primary+q' },
    { name: 'type', text: 'hello\n' },
    { name: 'exec' },
    { name: 'wait', ms: 99999 },
    {
      name: 'draw',
      points: [
        [0, 0],
        [9, 1001],
      ],
    },
  ]) {
    assert.throws(() => action(bad))
  }
  assert.throws(() => parseResult(JSON.stringify({ actions: [done, click] })))
  assert.throws(() => parseResult(JSON.stringify({ actions: Array(9).fill(click) })))
  assert.deepEqual(parseResult('```json\n{"actions":[{"name":"done","text":"OK"}]}\n```'), [done])
  assert.deepEqual(toPoint({ x: 1000, y: 1000 }, { x: -1500, y: 40, width: 1500, height: 920 }), {
    x: -1,
    y: 959,
  })
})
test('local commands work in English and Chinese', () => {
  assert.deepEqual(planLocal('点击 30,40')[0], click)
  assert.deepEqual(planLocal('click 30,40 then 输入 Sky')[1], { name: 'type', text: 'Sky' })
  assert.deepEqual(planLocal('画绿色箭头 200,450 720,280')[0], {
    name: 'arrow',
    x: 200,
    y: 450,
    x2: 720,
    y2: 280,
    color: 'green',
  })
  assert.deepEqual(planLocal('圈出 500,500 白色 标题')[0].color, 'white')
  assert.deepEqual(planLocal('圈出 500,500 黑色 标题')[0].color, 'black')
  const anchors = {
    forest: { x: 240, y: 880, width: 60, height: 32 },
    title: { x: 300, y: 350 },
  }
  assert.deepEqual(planLocal('把配色换成松林', anchors)[0], {
    name: 'click',
    x: 240,
    y: 880,
  })
  assert.deepEqual(
    planLocal('把标题改成 12,34', anchors).map((a) => a.name),
    ['click', 'key', 'type', 'done'],
  )
  assert.equal(planLocal('把标题改成 12,34', anchors)[2].text, '12,34')
  assert.throws(() => planLocal('未知动作 绿色 200,450', anchors))
  assert.throws(() => planLocal('press', {}))
})
test('colored arrows keep both endpoints, quoted titles and the whole-command guard', () => {
  const anchors = { forest: { x: 200, y: 800 }, title: { x: 300, y: 200 } }
  for (const [text, color] of [
    ['用绿色画箭头 从10，20到30，40', 'green'],
    ['draw a white arrow from 10,20 to 30,40', 'white'],
    ['black arrow 10,20 30,40', 'black'],
  ]) {
    assert.deepEqual(planLocal(text, anchors)[0], { name: 'arrow', x: 10, y: 20, x2: 30, y2: 40, color })
  }
  assert.equal(planLocal('把标题改成“箭头 10,20 30,40”', anchors)[2].text, '箭头 10,20 30,40')
  assert.equal(planLocal('mark 500,500 Whiteboard')[0].color, 'blue')
  assert.equal(planLocal('圈出 500,500 空白处')[0].color, 'blue')
  for (const text of [
    '不要画箭头 10,20 30,40，然后点击 500,500',
    'narrow 10,20 30,40 then click 500,500',
    'draw a green arrow 10,20 30,40 50,60',
    '画绿色箭头 10,20 30,40 还有别的',
    '画绿色箭头 10,20 30,40 如果可以',
    'draw red arrow 10,20 1010,40',
  ]) {
    assert.throws(() => planLocal(text))
    assert.throws(() => planLocal(text, anchors))
  }
})

test('a transient planner failure retries the round instead of ending the task', async () => {
  let plans = 0
  const { session, states } = harness(
    {
      plan: async () => {
        plans++
        if (plans === 1) throw Error('模型桥接暂时连不上上游传输（服务过忙或未登录），稍等片刻再试')
        return [done]
      },
    },
    { mode: 'vision', quick: false },
  )
  await session.submit('open the start menu')
  assert.equal(plans, 2)
  assert.equal(session.state.phase, 'done')
  assert.equal(session.state.text, 'OK')
  // The retry status reached the panel so the pause is visible.
  assert.equal(states.some((s) => s.phase === 'thinking' && /^重试规划：/.test(s.text ?? '')), true)
})

test('old inference cannot act after steering even if it ignores abort', async () => {  const slow = Promise.withResolvers()
  const { session, actions } = harness(
    { plan: ({ goal }) => (goal === 'slow' ? slow.promise : [done]) },
    { mode: 'vision' },
  )
  const old = session.submit('slow')
  await session.submit('fast')
  slow.resolve([click, done])
  await old
  assert.equal(session.state.text, 'OK')
  assert.deepEqual(actions, [])
  assert.equal(session.memory[0].goal, 'slow')
})
test('approval belongs to one action and one request', async () => {
  const { session, actions } = harness({}, { desktop: true })
  const old = session.submit('click 30,40')
  const stale = session.state.id
  assert.equal(session.state.phase, 'review')
  const current = session.submit('type safe')
  session.review(stale, true)
  await old
  assert.equal(session.state.phase, 'review')
  assert.deepEqual(actions, [])
  session.review(session.state.id, true)
  await current
  assert.deepEqual(actions, [{ name: 'type', text: 'safe' }])
  assert.equal(needsReview({ ...click, review: '确认' }, { desktop: true, fastClicks: true }), true)
  assert.equal(needsReview({ name: 'key', key: 'enter' }, { desktop: true, fastClicks: true }), true)
})
test('takeover aborts execution and forces replanning from a fresh frame', async () => {
  let rounds = 0
  const { session, actions } = harness(
    {
      plan: () => (++rounds === 1 ? [{ name: 'wait', ms: 2000 }, click] : [done]),
    },
    { mode: 'vision' },
  )
  const pending = session.submit('new goal')
  await new Promise((resolve) => setImmediate(resolve))
  assert.equal(session.state.phase, 'running')
  session.takeOver()
  await pending
  assert.equal(session.state.phase, 'paused')
  await session.resume()
  assert.deepEqual(actions, [])
  assert.equal(rounds, 2)
  assert.equal(session.state.phase, 'done')
})
test('reject complete plan when any action violates guide mode', async () => {
  const { session, actions } = harness(
    { plan: () => [{ name: 'mark', x: 20, y: 20 }, click, done] },
    { mode: 'vision', guide: true },
  )
  await session.submit('mark')
  assert.equal(session.state.phase, 'error')
  assert.deepEqual(actions, [])
})
test('escape twice in a second exits, one press stops and invalidates a review', async () => {
  let exits = 0
  const { session, actions } = harness({ exit: () => exits++ }, { desktop: true })
  const pending = session.submit('click 30,40')
  const id = session.state.id
  session.escape(0)
  session.review(id, true)
  await pending
  session.escape(1001)
  assert.equal(exits, 0)
  session.escape(1600)
  assert.equal(exits, 1)
  assert.deepEqual(actions, [])
})
test('memory is limited, resettable and does not contain screens', async () => {
  const { session } = harness()
  for (let i = 0; i < 7; i++) await session.submit('click 30,' + i)
  assert.equal(session.memory.length, 4)
  session.forget()
  assert.deepEqual(session.memory, [])
})
test('interruption rejects a pending wait without dispatching the next click', async () => {
  const { session, actions } = harness()
  const p = session.submit('wait 1000; click 30,40')
  session.stop()
  await p
  assert.deepEqual(actions, [])
  const c = new AbortController()
  c.abort()
  assert.throws(() => delay(10, c.signal))
})

test('multi-action model loops stop before replaying a field edit', async () => {
  const { session, actions } = harness(
    { plan: () => [click, { name: 'type', text: 'sample' }] },
    { mode: 'vision' },
  )
  await session.submit('fill a field')
  assert.equal(session.state.phase, 'error')
  assert.match(session.state.text, /重复/)
  assert.deepEqual(actions, [click, { name: 'type', text: 'sample' }])
})

test('offline fallback rejects withdrawn, conditional and malformed commands before dispatch or review', async () => {
  for (const quick of [true, false])
    for (const fastClicks of [true, false]) {
      const { session, actions, states } = harness({}, { desktop: true, localOcr: true, quick, fastClicks })
      for (const text of [
        '向下滚动，等等，先别动',
        '向下滚动，如果菜单已经打开',
        'scroll down if the menu is open',
        '点击 500,500，算了，先别点',
        'click 500,500 if the menu is open',
        'click 500,500 or 300,300',
        '向下滚动；点击 500,500，只在菜单打开时',
        '拖动 10,10 到 50,50，还是不要了',
        'scroll down; click 200,400 now',
        'click 500,500 then cancel',
        'click -4,10',
      ]) {
        await session.submit(text)
        assert.ok(['idle', 'error'].includes(session.state.phase), text)
        assert.deepEqual(actions, [], text)
        assert.equal(
          states.some((s) => s.phase === 'review'),
          false,
          text,
        )
      }
    }
})

test('withdrawal cancels older reviews and never treats quoted literals as commands', async () => {
  const { session, actions } = harness({}, { desktop: true })
  const pending = session.submit('click 100,100')
  const stale = session.state.id
  await session.submit('点击 500,500，算了，先别点')
  session.review(stale, true)
  await pending
  assert.equal(session.state.phase, 'idle')
  assert.deepEqual(actions, [])
  for (const [prompt, literal] of [
    ['输入“不要点击”', '不要点击'],
    ['type "wait; then cancel if needed"', 'wait; then cancel if needed'],
  ]) {
    const task = session.submit(prompt)
    assert.equal(session.state.phase, 'review')
    session.review(session.state.id, true)
    await task
    assert.deepEqual(actions.pop(), { name: 'type', text: literal })
  }
})

test('offline grammar keeps practice suggestions and complete multi-step commands', () => {
  const anchors = { forest: { x: 10, y: 20 }, title: { x: 40, y: 50 } }
  assert.deepEqual(planLocal('把配色换成松林', anchors)[0], { name: 'click', ...anchors.forest })
  assert.equal(planLocal('换成松林，然后把标题改成 远山', anchors)[3].text, '远山')
  assert.deepEqual(planLocal('move 10,20; wait 200; drag 10,20 to 30,40').slice(0, -1), [
    { name: 'move', x: 10, y: 20 },
    { name: 'wait', ms: 200 },
    { name: 'drag', x: 10, y: 20, x2: 30, y2: 40 },
  ])
})

test('an explicit model wait is not followed by another fixed observation delay', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  let rounds = 0
  const { session } = harness(
    { plan: () => (++rounds === 1 ? [{ name: 'wait', ms: 100 }] : [done]) },
    { mode: 'vision' },
  )
  const pending = session.submit('observe again')
  await new Promise((resolve) => setImmediate(resolve))
  t.mock.timers.tick(99)
  await new Promise((resolve) => setImmediate(resolve))
  assert.equal(rounds, 1)
  t.mock.timers.tick(1)
  await new Promise((resolve) => setImmediate(resolve))
  assert.equal(rounds, 2)
  await pending
  assert.equal(session.state.phase, 'done')
})

const tick = () => new Promise((resolve) => setImmediate(resolve))
test('resume can review the same field edit if takeover preceded its first dispatch', async () => {
  const type = { name: 'type', text: 'sample' }
  const { session, actions } = harness(
    {
      plan({ observe, rounds, history }) {
        observe({ hash: String(rounds) })
        return history.length ? [done] : [click, type]
      },
    },
    { mode: 'vision', desktop: true, countdown: false },
  )
  const first = session.submit('fill a field')
  await tick()
  assert.equal(session.state.phase, 'review')
  const stale = session.state.id
  session.takeOver()
  await first
  const resumed = session.resume()
  await tick()
  assert.equal(session.state.phase, 'review')
  assert.notEqual(session.state.id, stale)
  assert.equal(session.task.frame, '2')
  session.review(stale, true)
  await tick()
  assert.deepEqual(actions, [])
  session.review(session.state.id, true)
  await tick()
  assert.deepEqual(actions, [click])
  assert.equal(session.state.phase, 'review')
  session.review(session.state.id, true)
  await resumed
  assert.equal(session.state.phase, 'done')
  assert.deepEqual(actions, [click, type])
})

test('takeover between approvals still blocks replay of a partially dispatched edit', async () => {
  const select = { name: 'key', key: 'primary+a' }
  const { session, actions } = harness(
    { plan: () => [select, { name: 'type', text: 'sample' }] },
    { mode: 'vision', desktop: true },
  )
  const first = session.submit('replace the field')
  await tick()
  session.review(session.state.id, true)
  await tick()
  assert.equal(session.state.phase, 'review')
  session.takeOver()
  await first
  const resumed = session.resume()
  await tick()
  assert.equal(session.state.phase, 'error')
  assert.match(session.state.text, /重复/)
  await resumed
  assert.deepEqual(actions, [select])
})

test('the second nearby model click is stopped before review, within or across batches', async () => {
  const near = { ...click, x: 34, y: 35 }
  const other = { ...click, x: 80 }
  for (const [batches, expected] of [
    [[[click, click]], [click]],
    [[[click], [near, other]], [click]],
    [
      [[click, other], [near]],
      [click, other],
    ],
    [
      [[click, other, { ...click, x: 130 }, { name: 'wait', ms: 50 }, near]],
      [click, other, { ...click, x: 130 }],
    ],
  ]) {
    const { session, actions, states } = harness(
      { plan: ({ rounds }) => batches[rounds - 1] ?? [done] },
      { mode: 'vision', desktop: true, fastClicks: true },
    )
    await session.submit('Choose nearby seats')
    assert.equal(session.state.phase, 'error')
    assert.match(session.state.text, /重复/)
    assert.deepEqual(actions, expected)
    assert.equal(
      states.some((s) => s.phase === 'review'),
      false,
    )
  }
})

test('reviewed model OCR clicks retain distinct label identity at one location', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const first = { ...click, review: 'OCR · Start', [ocrTarget]: 'Start' }
  const next = { ...click, review: 'OCR · Finish', [ocrTarget]: 'Finish' }
  const { session, actions, states } = harness(
    { plan: ({ rounds }) => [[first], [next], [first]][rounds - 1] },
    { mode: 'vision', desktop: true, fastClicks: true },
  )
  const pending = session.submit('Start then finish')
  await tick()
  assert.equal(session.state.review, first.review)
  session.review(session.state.id, true)
  await tick()
  t.mock.timers.tick(160)
  await tick()
  assert.equal(session.state.review, next.review)
  session.review(session.state.id, true)
  await tick()
  t.mock.timers.tick(160)
  await pending
  assert.equal(session.state.phase, 'error')
  assert.deepEqual(actions, [first, next])
  assert.equal(states.filter((s) => s.phase === 'review').length, 2)
})

test('explicit local repetitions and a fresh model instruction can click the same target', async () => {
  const { session, actions } = harness({
    plan({ rounds, observe }) {
      observe({ hash: String(rounds) })
      return rounds === 1 ? [click] : [done]
    },
  })
  await session.submit('click 30,40 then click 30,40')
  assert.equal(session.state.phase, 'done')
  session.config.mode = 'vision'
  for (const instruction of ['Turn the light on', 'Turn the light off']) {
    await session.submit(instruction)
    assert.equal(session.state.phase, 'done')
  }
  assert.deepEqual(actions, [click, click, click, click])
})

test('a mutation and done together require a new observation and fast clicks settle in 80 ms', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const observed = []
  const { session, actions } = harness(
    {
      plan(task) {
        const hash = 'frame/' + task.rounds
        observed.push([task.unchanged('frame/1'), task.unchanged(hash)])
        task.observe({ hash })
        return task.rounds === 1 ? [click, { name: 'done', text: 'not yet' }] : [done]
      },
    },
    { mode: 'vision', speed: 'fast' },
  )
  const pending = session.submit('apply change')
  await tick()
  t.mock.timers.tick(79)
  await tick()
  assert.equal(session.state.phase, 'running')
  assert.deepEqual(actions, [click])
  t.mock.timers.tick(1)
  await pending
  assert.deepEqual(observed, [
    [false, false],
    [true, false],
  ])
  assert.equal(session.state.text, done.text)
  assert.equal(session.memory[0].result, done.text)
  assert.doesNotMatch(JSON.stringify([session.memory, session.state]), /frame\//)
})

test('missing or unchanged evidence cannot verify success, even after an explicit wait', async () => {
  for (const followup of [undefined, 'same']) {
    const { session, actions } = harness(
      {
        plan({ rounds, observe }) {
          if (rounds === 1 || followup) observe({ hash: 'same' })
          if (rounds === 1) return [click, { name: 'wait', ms: 50 }, done]
          return rounds === 2 ? [{ name: 'wait', ms: 50 }] : [done]
        },
      },
      { mode: 'vision' },
    )
    await session.submit('apply change')
    assert.equal(session.state.phase, 'error')
    assert.match(session.state.text, /无法确认/)
    assert.deepEqual(actions, [click])
    assert.deepEqual(session.memory, [])
  }
})

test('unsubstantiated desktop success differs from questions, explanations, and annotations', async () => {
  const mark = { name: 'mark', x: 10, y: 30 }
  for (const [goal, batch, expected] of [
    ['Please open settings', [{ name: 'done', text: 'Opened settings.' }], 'error'],
    ['请帮我点击确认', [{ name: 'done', text: '已完成' }], 'error'],
    ['点一下按钮', [{ name: 'done', text: '未找到按钮' }], 'done'],
    ['Open settings?', [{ name: 'done', text: 'Done' }], 'done'],
    ['圈出设置按钮', [mark, { name: 'done', text: '已完成' }], 'done'],
  ]) {
    const { session } = harness({ plan: () => batch }, { mode: 'vision', desktop: true })
    await session.submit(goal)
    assert.equal(session.state.phase, expected, goal)
  }
})

test('takeover during dispatch prevents an accidental replay on resume', async () => {
  const hold = Promise.withResolvers()
  let calls = 0
  const { session } = harness(
    {
      plan: () => [click, done],
      perform: () => {
        calls++
        return hold.promise
      },
    },
    { mode: 'vision' },
  )
  const pending = session.submit('select')
  await tick()
  session.takeOver()
  hold.resolve()
  await pending
  await session.resume()
  assert.equal(session.state.phase, 'idle')
  assert.equal(calls, 1)
  assert.match(session.state.text, /已中断/)
})

test('takeover while re-observing cannot turn a stale confirmation into a second click', async () => {
  const hold = Promise.withResolvers(),
    started = Promise.withResolvers()
  const { session, actions } = harness(
    {
      async plan({ rounds, observe }) {
        if (rounds === 2) {
          started.resolve()
          await hold.promise
        }
        observe({ hash: String(rounds) })
        return rounds === 2 ? [done] : [click]
      },
    },
    { mode: 'vision' },
  )
  const pending = session.submit('select')
  await started.promise
  session.takeOver()
  const resumed = session.resume()
  hold.resolve()
  await Promise.all([pending, resumed])
  assert.equal(session.state.phase, 'error')
  assert.match(session.state.text, /重复/)
  assert.deepEqual(actions, [click])
})

test('a planner that never supplied a before frame cannot assert a mutation succeeded', async () => {
  const { session, actions } = harness(
    { plan: ({ rounds }) => (rounds === 1 ? [click, done] : [done]) },
    { mode: 'vision' },
  )
  await session.submit('pick a seat')
  assert.equal(session.state.phase, 'error')
  assert.match(session.state.text, /无法确认/)
  assert.deepEqual(actions, [click])
})
test('replayed typed text is blocked even after a wait or select-all', async () => {
  const type = { name: 'type', text: 'Test field' }
  const key = { name: 'key', key: 'primary+a' }
  for (const [batch, expected] of [
    [[type, { name: 'wait', ms: 50 }, type], [type]],
    [
      [key, type],
      [key, type],
    ],
  ]) {
    const { session, actions } = harness({ plan: () => batch }, { mode: 'vision' })
    await session.submit('replace field')
    assert.equal(session.state.phase, 'error')
    assert.match(session.state.text, /重复/)
    assert.deepEqual(actions, expected)
  }
})
