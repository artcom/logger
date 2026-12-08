import * as Winston from "winston"

import { LEVEL, MESSAGE } from "triple-beam"
import { configure } from "safe-stable-stringify"

const stringify = configure({ deterministic: false })

export { Winston }

const levels = { critical: 0, error: 1, warning: 2, info: 3, debug: 4 }

type Level = keyof typeof levels

// Stream and EventEmitter members that return `this`, which would resolve to Winston.Logger
type ChainableMember =
  | "addListener"
  | "off"
  | "on"
  | "once"
  | "prependListener"
  | "prependOnceListener"
  | "removeAllListeners"
  | "removeListener"
  | "setMaxListeners"
  | "destroy"
  | "end"
  | "pause"
  | "resume"
  | "setDefaultEncoding"
  | "setEncoding"
  | "unpipe"
  | "wrap"

type RemovedMember =
  | "warn"
  | "help"
  | "data"
  | "prompt"
  | "http"
  | "verbose"
  | "input"
  | "silly"
  | "emerg"
  | "alert"
  | "crit"
  | "notice"
  | "isWarnEnabled"
  | "isVerboseEnabled"
  | "isSillyEnabled"
  | "child"
  | "log"
  | "add"
  | "remove"
  | "clear"
  | "close"
  | "profile"
  | "startTimer"
  | "exceptions"
  | "rejections"
  | ChainableMember

// Winston's Profiler, except that `logger` is our Logger so chained calls stay typed
type Profiler = {
  logger: Logger
  start: number
  done(info?: any): boolean
}

// Winston's ExceptionHandler and RejectionHandler, except that `logger` is our Logger
type ExceptionHandler = Omit<Winston.ExceptionHandler, "logger"> & { logger: Logger }
type RejectionHandler = Omit<Winston.RejectionHandler, "logger"> & { logger: Logger }

type LeveledLogMethod = {
  (message: string, callback: Winston.LogCallback): Logger
  (message: string, meta: any, callback: Winston.LogCallback): Logger
  (message: string, ...meta: any[]): Logger
  (message: any): Logger
  (infoObject: object): Logger
}

type LogMethod = {
  (level: string, message: string, callback: Winston.LogCallback): Logger
  (level: string, message: string, meta: any, callback: Winston.LogCallback): Logger
  (level: string, message: string, ...meta: any[]): Logger
  (entry: Winston.LogEntry): Logger
  (level: string, message: any): Logger
}

export type Logger = Omit<Winston.Logger, RemovedMember | Level> &
  Record<Level, LeveledLogMethod> &
  Record<ChainableMember, (...args: any[]) => Logger> & {
    log: LogMethod
    exceptions: ExceptionHandler
    rejections: RejectionHandler
    add(transport: Winston.transport): Logger
    remove(transport: Winston.transport): Logger
    clear(): Logger
    close(): Logger
    profile(id: string | number, meta?: Winston.LogEntry): Logger
    startTimer(): Profiler
    child(options: object): Logger
  }

function splitStack(stack: any) {
  return typeof stack === "string" ? stack.split("\n") : stack
}

function resolveError(obj: any) {
  return {
    ...obj,
    level: obj.level,
    [LEVEL]: obj[LEVEL as any] || obj.level,
    message: obj.message,
    stack: splitStack(obj.stack),
  }
}

function resolveErrors(obj: any) {
  if (obj instanceof Error) {
    return resolveError(obj)
  }

  if (obj.message instanceof Error) {
    const { message, stack } = obj.message
    return {
      ...obj,
      ...obj.message,
      message,
      stack: splitStack(stack),
    }
  }

  if (obj.stack) {
    return {
      ...obj,
      stack: splitStack(obj.stack),
    }
  }

  return obj
}

const toJson = Winston.format((info: any, keyOrderObj) => {
  info = resolveErrors(info)
  const callerTimestamp = info.timestamp
  const now = new Date()

  for (const prop in info) {
    if (info[prop] instanceof Error) {
      info[prop] = resolveError(info[prop])
    }
  }

  if (callerTimestamp != null) {
    delete info.loggedAt
    info.loggedAt = now.toISOString()
  } else {
    info.timestamp = now.toLocaleString()
  }
  info[MESSAGE as any] = stringify(Object.assign({}, keyOrderObj, info))
  return info
})

export function createLogger({
  transports = [new Winston.transports.Console({ level: "debug" })],
  keyOrder = ["timestamp", "level", "message"],
} = {}): Logger {
  const keyOrderObj = keyOrder.reduce((acc: any, key: string) => ({ ...acc, [key]: null }), {})

  return Winston.createLogger({
    levels,
    format: toJson(keyOrderObj),
    transports,
  }) as unknown as Logger
}
