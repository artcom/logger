# Caller timestamp and loggedAt

### Intent
- A log call can pass its own `timestamp` (the time the event happened); it becomes the entry's `timestamp` instead of being overwritten.
- The logger's own time is written as `loggedAt` (ISO 8601 UTC) when a caller timestamp was passed, so relaying services keep both times.
- Part of the 2.0.0 work (`artcom/logger#8`, with `artcom/logger#7`).

### Done when
- `logger.info("m", { timestamp: "2026-11-06T16:00:00.000000Z" })` → entry `timestamp` is exactly that string (microseconds kept) and `loggedAt` is the call time as ISO 8601 UTC.
- A caller timestamp of another type (e.g. number) → written as given, not converted.
- Same for `error`, `critical`, `warning`, `debug`, and for an Error with a `timestamp` property or `{ message: err, timestamp }`.
- No caller timestamp (absent, `undefined` or `null`) → entry has the logger's local-time `timestamp` as in 1.6.0 and no `loggedAt`.
- Caller passes `loggedAt` together with `timestamp` → `loggedAt` is the logger's time, the caller value is dropped.
- Default key order stays `timestamp`, `level`, `message`; `loggedAt` follows unless `keyOrder` lists it.
- `stack` that is not a string (object field or `message` Error with odd `stack`) → no throw; the value is logged as given.
- README documents the option and `loggedAt`; tests, lint and build pass.

### Failed when
- Output without a caller timestamp differs from 1.6.0 (extra key, changed format or order).
- A caller `loggedAt` reaches the output with a caller timestamp.
- A caller timestamp with microseconds loses precision (parsed into a `Date` and re-serialised).
- A non-string `stack` makes the log call throw.
- Existing array `stack` output for Errors changes.

### Limits
- No new `createLogger` option and no new method; the caller passes `timestamp` in the log call's meta object, as any other field.
- No format validation of the caller timestamp (type is open, string suggested).
- The logger's own `timestamp` format (local time) stays as in 1.6.0; no version bump, no publish (`artcom/logger#9`).
- Public text carries no internal project names.

### Touches
- [logger: src/main.ts](../../src/main.ts) – `toJson` keeps a caller `timestamp`, adds `loggedAt`, guards `stack.split`.
- [logger: test/logger.test.ts](../../test/logger.test.ts) – new tests for the cases above.
- [logger: README.md](../../README.md) – document caller timestamp, `loggedAt`, behaviour on a caller-supplied `loggedAt`.

### Affects
- [logger: src/main.ts](../../src/main.ts) `keyOrder` handling – unchanged; `loggedAt` is an additional key placed by insertion order → keeps working unchanged.
- Callers that already pass a `timestamp` field today – it was silently overwritten, now it is kept → behaviour changes, noted in the README (fits the 2.0.0 major).
- Callers that pass their own `loggedAt` field (with a timestamp) – dropped → documented.

### Load
- Per log call: one extra `Date` allocation and ISO string, only when a caller timestamp is passed – constant per call – no growth.
