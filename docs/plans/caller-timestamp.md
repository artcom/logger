# Plan: caller timestamp and loggedAt

### Context and goal
- Spec: `docs/plans/caller-timestamp.spec.md` (artcom/logger#8), source of truth.
- `toJson` (`src/main.ts:139`) overwrites `info.timestamp` always; keep a caller value instead.
- Add `loggedAt` (ISO 8601 UTC) only when a caller timestamp was passed.
- No CLAUDE.md or `.claude/rules/` exist in this worktree; no extra constraints.

### Acceptance criteria
1. `info("m", { timestamp: "2026-11-06T16:00:00.000000Z" })` gives that exact string and `loggedAt` as ISO UTC of call time.
2. Non-string timestamp (number) is written as given, not converted.
3. Holds for `error`, `critical`, `warning`, `debug`, an Error with own `timestamp`, and `{ message: err, timestamp }`.
4. Absent, `undefined` or `null` timestamp gives local-time `timestamp` as in 1.6.0 and no `loggedAt` key.
5. Caller `loggedAt` plus `timestamp` gives the logger's `loggedAt`; caller value dropped.
6. Default key order `timestamp`, `level`, `message`, then `loggedAt` last; `keyOrder` listing `loggedAt` places it there.
7. Non-string `stack` (object field, message-Error) does not throw and is logged as given.
8. Array `stack` output for Errors unchanged; no-timestamp output byte-identical to 1.6.0.
9. README documents option, `loggedAt`, dropped caller `loggedAt`, and the behaviour change; `npm test`, `npm run lint`, `npm run build` pass.

### Design
- Winston merges meta into info, so caller value arrives as `info.timestamp` after `resolveErrors`.
- In `toJson`, read `const callerTs = info.timestamp` after `resolveErrors`, before the Error loop and before assigning.
- Caller path (`callerTs != null`): keep `info.timestamp`; `delete info.loggedAt`; then set `info.loggedAt = now.toISOString()`.
- The delete matters: a pre-existing `loggedAt` key would keep its early insertion position.
- Otherwise: `info.timestamp = now.toLocaleString()`; leave any caller `loggedAt` untouched (1.6.0 output).
- Use one `const now = new Date()` per call; no parsing of the caller string, so microseconds survive.
- `Object.assign({}, keyOrderObj, info)` (`main.ts:149`) unchanged; `keyOrderObj` placeholders fix order, `loggedAt` follows by insertion.
- Error paths: `resolveError` spreads own enumerable props, so an Error `timestamp` survives; message-Error branch spreads `obj.message` over `obj`, so the Error's `timestamp` wins, which is acceptable.
- Add helper `splitStack(s)`: `typeof s === "string" ? s.split("\n") : s`; use at `main.ts:110`, `:125`, `:132`.
- Keep the `if (obj.stack)` truthiness check so behaviour for string stacks is unchanged.
- Trade-off: no new option or method (spec Limit); the caller timestamp is plain meta.

### Implementation steps
1. Tests in `test/logger.test.ts` (using `capture`): criteria 1-8, covering each level, Error, message-Error, null/undefined, caller `loggedAt`, `keyOrder` with `loggedAt`, non-string stacks; confirm they fail.
2. Add `splitStack` in `src/main.ts` and apply at the three `split` sites; stack tests pass.
3. Change `toJson` for caller timestamp and `loggedAt` as designed; remaining tests pass.
4. Update `README.md`: caller `timestamp` in meta, `loggedAt`, dropped caller `loggedAt`, note under migration (`## Migrating from 1.x`, line 49); no internal project names.
5. Run `npm test`, `npm run lint`, `npm run build`; no version bump.

### Risks and open questions
- Behaviour change for callers already passing `timestamp`; documented, fits 2.0.0.
- `timestamp` that is itself an Error is converted by the Error loop; edge case, ignored.
- A message-Error without a `stack` previously threw; now logs without `stack`; fits criterion 7.
- Open questions: none.
