import * as Winston from "winston"

import { LEVEL, MESSAGE } from "triple-beam"
import { configure } from "safe-stable-stringify"

const stringify = configure({ deterministic: false })

export { Winston }

const levels = { critical: 0, error: 1, warning: 2, info: 3, debug: 4 }

type Level = keyof typeof levels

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

export type Logger = Omit<Winston.Logger, RemovedMember | Level> &
  Record<Level, Winston.LeveledLogMethod> & { child(options: object): Logger }

function resolveError(obj: any) {
  return {
    ...obj,
    level: obj.level,
    [LEVEL]: obj[LEVEL as any] || obj.level,
    message: obj.message,
    stack: obj.stack.split("\n"),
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
      stack: stack.split("\n"),
    }
  }

  if (obj.stack) {
    return {
      ...obj,
      stack: obj.stack.split("\n"),
    }
  }

  return obj
}

const toJson = Winston.format((info: any, keyOrderObj) => {
  info = resolveErrors(info)

  for (const prop in info) {
    if (info[prop] instanceof Error) {
      info[prop] = resolveError(info[prop])
    }
  }

  info.timestamp = new Date().toLocaleString()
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
