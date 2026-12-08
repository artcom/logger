import assert from "node:assert"
import { test } from "node:test"
import { Writable } from "node:stream"

import { createLogger, Logger, Winston } from "../src/main"

function capture(options: Parameters<typeof createLogger>[0] = {}, level = "debug") {
  const lines: string[] = []
  const stream = new Writable({
    write(chunk, _encoding, callback) {
      lines.push(...chunk.toString().split("\n").filter(Boolean))
      callback()
    },
  })
  const transports = options.transports ?? [new Winston.transports.Stream({ stream, level })]
  // the transports option is typed as Console transports only, so cast
  const logger = createLogger({ ...options, transports: transports as never })
  return { logger, entries: () => lines.map((line) => JSON.parse(line)) }
}

test("entries have default key order and timestamp", () => {
  const { logger, entries } = capture()
  logger.info("hello", { extra: 1 })
  const [entry] = entries()
  assert.deepStrictEqual(Object.keys(entry), ["timestamp", "level", "message", "extra"])
  assert.strictEqual(entry.level, "info")
  assert.strictEqual(entry.message, "hello")
  assert.strictEqual(typeof entry.timestamp, "string")
})

test("error entries contain a stack array", () => {
  const { logger, entries } = capture()
  logger.error(new Error("boom"))
  const [entry] = entries()
  assert.strictEqual(entry.level, "error")
  assert.strictEqual(entry.message, "boom")
  assert.ok(Array.isArray(entry.stack))
})

test("debug entries are logged", () => {
  const { logger, entries } = capture()
  logger.debug("d")
  assert.strictEqual(entries()[0].level, "debug")
})

test("keyOrder option orders keys", () => {
  const { logger, entries } = capture({ keyOrder: ["message", "level", "timestamp"] })
  logger.info("hello")
  assert.deepStrictEqual(Object.keys(entries()[0]), ["message", "level", "timestamp"])
})

test("transports option is used", () => {
  const lines: string[] = []
  const stream = new Writable({
    write(chunk, _encoding, callback) {
      lines.push(chunk.toString())
      callback()
    },
  })
  const { logger } = capture({ transports: [new Winston.transports.Stream({ stream })] as never })
  logger.info("custom")
  assert.strictEqual(lines.length, 1)
  assert.strictEqual(JSON.parse(lines[0]).message, "custom")
})

test("Winston is re-exported", () => {
  assert.strictEqual(typeof Winston.createLogger, "function")
  assert.strictEqual(typeof Winston.transports.Console, "function")
})

for (const level of ["critical", "error", "warning", "info", "debug"] as const) {
  test(`${level} logs its own level name`, () => {
    const { logger, entries } = capture()
    logger[level]("x")
    assert.strictEqual(entries()[0].level, level)
    assert.strictEqual(entries()[0].message, "x")
  })
}

test("removed npm level methods are compile errors and undefined at runtime", () => {
  const { logger } = capture()
  // @ts-expect-error warn is no longer a level
  assert.strictEqual(logger.warn, undefined)
  // @ts-expect-error http is no longer a level
  assert.strictEqual(logger.http, undefined)
  // @ts-expect-error verbose is no longer a level
  assert.strictEqual(logger.verbose, undefined)
  // @ts-expect-error silly is no longer a level
  assert.strictEqual(logger.silly, undefined)
})

test("logger has exactly the five level methods", () => {
  const { logger } = capture()
  const unwanted = [
    "warn",
    "http",
    "verbose",
    "silly",
    "help",
    "data",
    "prompt",
    "input",
    "emerg",
    "alert",
    "crit",
    "notice",
  ]
  for (const name of unwanted) {
    assert.strictEqual((logger as unknown as Record<string, unknown>)[name], undefined, name)
  }
  for (const name of ["critical", "error", "warning", "info", "debug"]) {
    assert.strictEqual(typeof (logger as unknown as Record<string, unknown>)[name], "function")
  }
})

test("default transport passes all five levels", () => {
  const written: string[] = []
  const originalWrite = process.stdout.write
  process.stdout.write = ((chunk: string | Uint8Array) => {
    written.push(chunk.toString())
    return true
  }) as typeof process.stdout.write
  try {
    const logger = createLogger()
    logger.critical("a")
    logger.error("b")
    logger.warning("c")
    logger.info("d")
    logger.debug("e")
  } finally {
    process.stdout.write = originalWrite
  }
  const levels = written
    .join("")
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line).level)
  assert.deepStrictEqual(levels, ["critical", "error", "warning", "info", "debug"])
})

test("transport at level warning drops info and debug", () => {
  const { logger, entries } = capture({}, "warning")
  logger.critical("a")
  logger.error("b")
  logger.warning("c")
  logger.info("d")
  logger.debug("e")
  assert.deepStrictEqual(
    entries().map((e) => e.level),
    ["critical", "error", "warning"]
  )
})

test("other npm and syslog method names are compile errors", () => {
  const { logger } = capture()
  // @ts-expect-error help is not a level
  void logger.help
  // @ts-expect-error data is not a level
  void logger.data
  // @ts-expect-error prompt is not a level
  void logger.prompt
  // @ts-expect-error input is not a level
  void logger.input
  // @ts-expect-error emerg is not a level
  void logger.emerg
  // @ts-expect-error alert is not a level
  void logger.alert
  // @ts-expect-error crit is not a level
  void logger.crit
  // @ts-expect-error notice is not a level
  void logger.notice
  // @ts-expect-error isWarnEnabled belongs to a removed level
  void logger.isWarnEnabled
})

test("child logger has the five levels and no removed methods", () => {
  const { logger, entries } = capture()
  const child: Logger = logger.child({ service: "s" })
  child.critical("c")
  child.warning("w")
  // @ts-expect-error warn is no longer a level
  assert.strictEqual(child.warn, undefined)
  assert.deepStrictEqual(
    entries().map((e) => [e.level, e.service]),
    [
      ["critical", "s"],
      ["warning", "s"],
    ]
  )
})

test("removed methods are not reachable by chaining", () => {
  const { logger } = capture()
  // @ts-expect-error info returns Logger, which has no warn
  void logger.info("x").warn
  // @ts-expect-error log returns Logger, which has no warn
  void logger.log("info", "x").warn
  // @ts-expect-error add returns Logger, which has no warn
  void logger.add(new Winston.transports.Console()).warn
  // @ts-expect-error on returns Logger, which has no warn
  void logger.on("error", console.error).warn
  // @ts-expect-error end returns Logger, which has no warn
  void logger.end().warn
  // @ts-expect-error setMaxListeners returns Logger, which has no warn
  void logger.setMaxListeners(10).warn
  // @ts-expect-error startTimer().logger is our Logger, which has no warn
  void logger.startTimer().logger.warn
  // @ts-expect-error exceptions.logger is our Logger, which has no warn
  void logger.exceptions.logger.warn
  // @ts-expect-error rejections.logger is our Logger, which has no warn
  void logger.rejections.logger.warn
})

const callerTimestamp = "2026-11-06T16:00:00.000000Z"
const levels = ["critical", "error", "warning", "info", "debug"] as const

function assertLoggedAt(value: unknown, before: number, after: number) {
  assert.strictEqual(typeof value, "string")
  const text = value as string
  assert.match(text, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/)
  assert.strictEqual(new Date(text).toISOString(), text)
  const time = new Date(text).getTime()
  assert.ok(time >= before && time <= after, `${text} outside call window`)
}

test("caller timestamp is kept exactly and loggedAt is the call time in ISO UTC", () => {
  const { logger, entries } = capture()
  const before = Date.now()
  logger.info("m", { timestamp: callerTimestamp })
  const after = Date.now()
  const [entry] = entries()
  assert.strictEqual(entry.timestamp, callerTimestamp)
  assertLoggedAt(entry.loggedAt, before, after)
})

test("non-string caller timestamp is written as given", () => {
  const { logger, entries } = capture()
  logger.info("m", { timestamp: 1762444800123 })
  const [entry] = entries()
  assert.strictEqual(entry.timestamp, 1762444800123)
  assert.strictEqual(typeof entry.loggedAt, "string")
})

for (const level of levels) {
  test(`${level} keeps a caller timestamp and adds loggedAt`, () => {
    const { logger, entries } = capture()
    const before = Date.now()
    logger[level]("m", { timestamp: callerTimestamp })
    const after = Date.now()
    const [entry] = entries()
    assert.strictEqual(entry.level, level)
    assert.strictEqual(entry.timestamp, callerTimestamp)
    assertLoggedAt(entry.loggedAt, before, after)
  })
}

test("Error with its own timestamp keeps it and adds loggedAt", () => {
  const { logger, entries } = capture()
  const err = Object.assign(new Error("boom"), { timestamp: callerTimestamp })
  const before = Date.now()
  logger.error(err)
  const after = Date.now()
  const [entry] = entries()
  assert.strictEqual(entry.message, "boom")
  assert.strictEqual(entry.timestamp, callerTimestamp)
  assert.ok(Array.isArray(entry.stack))
  assertLoggedAt(entry.loggedAt, before, after)
})

test("{ message: err, timestamp } keeps the timestamp and adds loggedAt", () => {
  const { logger, entries } = capture()
  const before = Date.now()
  logger.error({ message: new Error("boom"), timestamp: callerTimestamp } as never)
  const after = Date.now()
  const [entry] = entries()
  assert.strictEqual(entry.message, "boom")
  assert.strictEqual(entry.timestamp, callerTimestamp)
  assert.ok(Array.isArray(entry.stack))
  assertLoggedAt(entry.loggedAt, before, after)
})

for (const [name, meta] of [
  ["absent", undefined],
  ["undefined", { timestamp: undefined }],
  ["null", { timestamp: null }],
] as const) {
  test(`${name} timestamp gives local-time timestamp and no loggedAt`, () => {
    const { logger, entries } = capture()
    const before = new Date().toLocaleString()
    logger.info("m", meta as never)
    const after = new Date().toLocaleString()
    const [entry] = entries()
    assert.ok(
      entry.timestamp === before || entry.timestamp === after,
      `${entry.timestamp} is not local time (${before})`
    )
    assert.ok(!("loggedAt" in entry))
    assert.deepStrictEqual(Object.keys(entry), ["timestamp", "level", "message"])
  })
}

test("caller loggedAt without timestamp is untouched (1.6.0 output)", () => {
  const { logger, entries } = capture()
  logger.info("m", { loggedAt: "mine" })
  const [entry] = entries()
  assert.strictEqual(entry.loggedAt, "mine")
  assert.deepStrictEqual(Object.keys(entry), ["timestamp", "level", "message", "loggedAt"])
})

test("caller loggedAt with timestamp is replaced and ends up last", () => {
  const { logger, entries } = capture()
  const before = Date.now()
  logger.info("m", { loggedAt: "mine", extra: 1, timestamp: callerTimestamp })
  const after = Date.now()
  const [entry] = entries()
  assert.notStrictEqual(entry.loggedAt, "mine")
  assertLoggedAt(entry.loggedAt, before, after)
  assert.deepStrictEqual(Object.keys(entry), ["timestamp", "level", "message", "extra", "loggedAt"])
})

test("key order with a caller timestamp is timestamp, level, message, loggedAt", () => {
  const { logger, entries } = capture()
  logger.info("m", { timestamp: callerTimestamp })
  assert.deepStrictEqual(Object.keys(entries()[0]), ["timestamp", "level", "message", "loggedAt"])
})

test("keyOrder can place loggedAt", () => {
  const { logger, entries } = capture({ keyOrder: ["loggedAt", "message", "level", "timestamp"] })
  logger.info("m", { timestamp: callerTimestamp })
  assert.deepStrictEqual(Object.keys(entries()[0]), ["loggedAt", "message", "level", "timestamp"])
})

test("non-string stack field does not throw and is logged as given", () => {
  const { logger, entries } = capture()
  assert.doesNotThrow(() => logger.info("m", { stack: { frames: 1 } }))
  assert.deepStrictEqual(entries()[0].stack, { frames: 1 })
})

test("message Error with a non-string stack does not throw", () => {
  const { logger, entries } = capture()
  const err = new Error("boom")
  Object.defineProperty(err, "stack", { value: { odd: true }, enumerable: false })
  assert.doesNotThrow(() => logger.error({ message: err } as never))
  assert.strictEqual(entries()[0].message, "boom")
  assert.deepStrictEqual(entries()[0].stack, { odd: true })
})

test("Error stack is still an array of lines", () => {
  const { logger, entries } = capture()
  const err = new Error("boom")
  logger.error(err)
  assert.deepStrictEqual(entries()[0].stack, (err.stack as string).split("\n"))
  const second = capture()
  second.logger.error({ message: err } as never)
  assert.deepStrictEqual(second.entries()[0].stack, (err.stack as string).split("\n"))
})
