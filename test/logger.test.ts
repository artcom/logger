import assert from "node:assert"
import { test } from "node:test"
import { Writable } from "node:stream"

import { createLogger, Winston } from "../src/main"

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
