const assert = require('node:assert/strict')
const { test } = require('node:test')
const fs = require('node:fs')
const vm = require('node:vm')
const ts = require('typescript')

// Exercise hook effect scheduling without needing a DOM or a network connection.
function mountHook() {
  const refs = [],
    effects = [],
    sources = []
  let refIndex, effectIndex, scheduled
  class Source {
    static CONNECTING = 0
    readyState = 1
    listeners = new Map()
    closed = false
    constructor() {
      sources.push(this)
    }
    addEventListener(name, listener) {
      const list = this.listeners.get(name) ?? new Set()
      list.add(listener)
      this.listeners.set(name, list)
    }
    removeEventListener(name, listener) {
      this.listeners.get(name)?.delete(listener)
    }
    close() {
      this.closed = true
    }
    emit(name, data) {
      this.listeners.get(name)?.forEach((listener) => listener({ data: JSON.stringify(data) }))
    }
  }
  const exports = {}
  vm.runInNewContext(
    ts.transpileModule(fs.readFileSync('src/hooks/use-sse.tsx', 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
    }).outputText,
    {
      exports,
      EventSource: Source,
      require: () => ({
        useState: () => ['idle', () => {}],
        useRef: (value) => {
          const i = refIndex++
          return (refs[i] ??= { current: value })
        },
        useEffect: (callback, dependencies) => {
          const i = effectIndex++,
            previous = effects[i]
          if (!previous || dependencies.some((dependency, index) => dependency !== previous.dependencies[index]))
            scheduled.push(() => {
              previous?.cleanup?.()
              effects[i] = { dependencies, cleanup: callback() }
            })
        },
      }),
    }
  )
  return {
    sources,
    render: (options) => {
      refIndex = 0
      effectIndex = 0
      scheduled = []
      exports.useSSE(options)
      scheduled.forEach((run) => run())
    },
    unmount: () => effects.forEach((effect) => effect.cleanup?.()),
  }
}
test('quota invalidations share the notification connection and callback changes do not reconnect', () => {
  const hook = mountHook(),
    notifications = [],
    first = [],
    second = []
  const base = { url: '/stream', event: 'notification', onMessage: (data) => notifications.push(data) }
  hook.render({ ...base, additionalEvents: { 'creation-limits-invalidated': (data) => first.push(data) } })
  assert.equal(hook.sources.length, 1)
  const source = hook.sources[0]
  source.emit('creation-limits-invalidated', { businessId: 'a' })
  assert.equal(first.length, 1)
  assert.equal(notifications.length, 0)
  hook.render({ ...base, additionalEvents: { 'creation-limits-invalidated': (data) => second.push(data) } })
  assert.equal(hook.sources.length, 1)
  source.emit('creation-limits-invalidated', { businessId: 'a' })
  assert.equal(second.length, 1)
  assert.equal(first.length, 1)
  source.emit('notification', { id: 'message' })
  assert.equal(notifications.length, 1)
  hook.unmount()
  assert.equal(source.closed, true)
  assert.equal(source.listeners.get('creation-limits-invalidated').size, 0)
})
test('changing event subscriptions removes old handlers, and disabled streams do not connect', () => {
  const hook = mountHook(),
    base = { url: '/stream', event: 'notification', onMessage: () => {} }
  hook.render({ ...base, enabled: false })
  assert.equal(hook.sources.length, 0)
  hook.render({ ...base, additionalEvents: { quota: () => {} } })
  hook.render({ ...base, additionalEvents: { policy: () => {} } })
  assert.equal(hook.sources.length, 2)
  assert.equal(hook.sources[0].closed, true)
  assert.equal(hook.sources[0].listeners.get('quota').size, 0)
  assert.equal(hook.sources[1].listeners.get('policy').size, 1)
  hook.unmount()
})
