# Plan: five log levels only

## Context and goal
- Source: artcom/logger#7, spec `docs/plans/five-log-levels.spec.md`.
- `createLogger` currently returns `Winston.Logger` with npm levels (`src/main.ts:62`).
- Goal: levels and methods exactly `critical`, `error`, `warning`, `info`, `debug`.
- Out of scope: version bump, timestamp changes (#8, #9), publishing.
- No `CLAUDE.md` and no `.claude/rules/` in the repo.

## Acceptance criteria
- 1. `logger.warning("x")` and `logger.critical("x")` emit JSON with `"level":"warning"` / `"critical"`.
- 2. `debug`, `info`, `error` each emit their own level name.
- 3. `warn`, `http`, `verbose`, `silly` are compile errors (`@ts-expect-error` in tests) and `undefined` at runtime.
- 4. `createLogger()` default console transport passes all five levels.
- 5. Transport at level `warning` passes `warning`, `error`, `critical`; drops `info`, `debug`.
- 6. Entry output is unchanged except `level`: key order, `timestamp` format, error and stack handling (error test asserts `stack` is an array).
- 7. `keyOrder`, `transports` options and the `Winston` re-export still work (tests cover each).
- 8. The returned type has exactly five log methods; no `warn`, `http`, `verbose`, `silly`, `help`, `data`, `prompt`, `input`, `emerg`, `alert`, `crit`, `notice`.
- 9. README has the levels list and migration note (`warn` becomes `warning`; others have no replacement), plus the `Winston.Logger` typing note.
- 10. `npm run lint`, `npm run build`, `npm test` pass; `lib/` contains no test files.

## Design
- Levels: const `levels = { critical: 0, error: 1, warning: 2, info: 3, debug: 4 }` in `src/main.ts`, passed as `levels` to `Winston.createLogger`.
- Winston adds one method per key in `levels`; npm methods vanish at runtime.
- Winston's logger-level default `"info"` stays valid with the new levels; no `level` option added, so behaviour for transports without a level is unchanged.
- Type facts (winston 3.8 `index.d.ts`): `Logger` is a class; it declares `error, warn, help, data, info, debug, prompt, http, verbose, input, silly, emerg, alert, crit, warning, notice` as `LeveledLogMethod`.
- It also declares `isErrorEnabled`, `isWarnEnabled`, `isInfoEnabled`, `isVerboseEnabled`, `isDebugEnabled`, `isSillyEnabled`.
- `warning` is declared but `critical` is not, so the type needs both an omission and an addition.
- New exported type `Logger = Omit<Winston.Logger, <every non-five method above, plus the isXEnabled list, plus "child">> & Record<Level, Winston.LeveledLogMethod> & { child(options: object): Logger }`, where `Level` is `keyof typeof levels`.
- Add `isCriticalEnabled`/`isWarningEnabled`-style helpers only if cheap; otherwise leave them out (spec asks for methods only).
- Omit also drops overloaded `log`? No, `log` is not in the omit list and stays; `log("warn", ...)` still compiles but is not typed to levels (accepted, noted in risks).
- `createLogger` return: `Winston.createLogger({ levels, format, transports }) as unknown as Logger` (cast needed since `critical` is absent from `Winston.Logger`).
- Compatibility: the new `Logger` is NOT assignable to `Winston.Logger` (required `warn`, `http`, ... missing). Consumers typing the variable as `Winston.Logger` get a compile error.
- Mitigation: consumers use `ReturnType<typeof createLogger>` or the new exported `Logger` type; README names this break.
- Rejected: keeping `Winston.Logger` as return type (violates spec, `warn` still typed); returning an intersection that keeps `Winston.Logger` (same).
- Default `Console({ level: "debug" })` stays (`src/main.ts:60`); `toJson` untouched.

## Test setup
- Runner: built-in `node:test` + `node:assert`; no new runtime dependency, Node 18 compatible.
- Tests in `test/logger.test.ts` (outside `src/`, so `tsconfig.json` `include: ["src/**/*"]` never emits them to `lib/`).
- New `tsconfig.test.json`: extends `tsconfig.json`, `include: ["src/**/*", "test/**/*"]`, `outDir: "build-test"`, `rootDir: "."`, no declaration.
- Compiling the tests is what verifies the `@ts-expect-error` compile-error cases.
- Script `test`: `tsc -p tsconfig.test.json && node --test build-test/test/*.test.js` (shell glob; directory args break on newer Node).
- Add `build-test` to `.gitignore`.
- Capture output with `Winston.transports.Stream` over a `Writable` collecting lines; parse each as JSON.
- Add `test` to `prepublishOnly`.
- `package.json` `files` is `lib/` only, so `build-test` is never published.

## Implementation steps
- 1. Test tooling: add `tsconfig.test.json`, `npm test` script, `.gitignore` entry, `test/` in `format` and `lint` scripts; one smoke test proving the runner works.
- 2. Baseline tests: add output-shape tests (key order, error stack array, `keyOrder`, `transports`, `Winston` export) against current code, using `info`/`error`/`debug`.
- 3. Level change: in `src/main.ts` add `levels`, `Level`, exported `Logger` type; pass `levels` and cast in `createLogger`.
- 4. Level tests: one test per level; removed-method compile errors plus runtime `undefined`; default transport passes all five; `warning` transport filter.
- 5. README: list the five levels (most severe first) with usage example using `warning`; migration note; `Winston.Logger` typing note and workaround.
- 6. Verify: `npm run lint`, `npm run build`, `npm test`; check `lib/` has only `main.*` files.

## Risks and open questions
- Risk: `node:test` typing needs a recent `@types/node` 18.x; fall back to bumping the dev dependency within `^18`.
- Risk: `Omit` on a class type loses nothing at runtime, but a future winston upgrade adding methods needs the omit list updated; a test on `Object.keys` of the instance guards runtime shape.
- Risk: `log(level, ...)` and `Winston.Logger` APIs like `levels` are still reachable and untyped to the five levels.
- Question: may the package export the new `Logger` type (small API addition beyond "public API otherwise unchanged")? Plan assumes yes; otherwise README recommends `ReturnType<typeof createLogger>` only.
- Question: should a transport without an explicit level still default to `info` (current behaviour, kept) or `debug`? Plan keeps `info`.
- Note: the issue could not be read with `gh` in this session; its summary was taken from the public issue page and matches the spec.

## Answers to open questions
- Export the new `Logger` type: yes. It is additive and needed so consumers can type the logger (recorded under "Differs from the plan" in the summary, as the spec says the API is otherwise unchanged).
- Transports without an explicit level keep today's `info` default: yes.
