# Five log levels only

### Intent
- `createLogger` offers only the levels `critical`, `error`, `warning`, `info`, `debug` (most severe first), as levels and as convenience methods.
- Services that relay logs from other systems no longer map Winston's seven npm levels to the five common severities.
- Part of the 2.0.0 breaking release; source: artcom/logger#7.

### Done when
- `logger.warning("x")` → the JSON line has `"level":"warning"`.
- `logger.critical("x")` → the JSON line has `"level":"critical"`.
- `debug`, `info` and `error` → each logs its own level name.
- `logger.warn(...)`, `logger.http(...)`, `logger.verbose(...)`, `logger.silly(...)` in TypeScript → compile error; at runtime they are not functions.
- `createLogger()` without options → the console transport logs `debug` and above, i.e. all five levels.
- A transport with level `warning` → logs `warning`, `error`, `critical`; drops `info` and `debug`.
- README → has a migration note: `warn` becomes `warning`; `http`, `verbose`, `silly` have no replacement.
- Tests for all five levels exist; `npm run lint` and `npm run build` pass.

### Failed when
- Output of an entry other than the `level` value changes (key order, `timestamp` format, error and stack handling).
- `keyOrder`, `transports` options or the `Winston` re-export stop working.
- A message at any of the five levels is dropped by the default transport.
- The returned logger's type still offers `warn`, `http`, `verbose` or `silly`.

### Limits
- Only the level change of artcom/logger#7; the caller timestamp and `loggedAt` (artcom/logger#8) and the version bump and release (artcom/logger#9) are out of scope.
- No `package.json` version change; publishing and tagging are done by the owner.
- Public API otherwise unchanged: `createLogger` options and the `Winston` export stay.
- The repo has no tests yet: add a minimal test framework and an `npm test` script (QA step), without touching the published `lib/` output.
- GitHub is public: no internal project names or hosts in code, commits or docs.

### Touches
- [logger: src/main.ts](../../src/main.ts) – pass custom `levels` to Winston, return a logger type with exactly the five methods.
- [logger: README.md](../../README.md) – document the levels and the migration note.
- [logger: package.json](../../package.json) – test script and dev dependency for the new tests.

### Affects
- Consumers of `@artcom/logger` that call `logger.warn`, `http`, `verbose` or `silly` (outside this repo) → must change (`warn` → `warning`); this is the intended breaking change.
- Consumers that type the logger as `Winston.Logger` → keep compiling for assignments from the new return type only if it stays compatible; the plan must check this and name any break in the README.

### Load
- none
