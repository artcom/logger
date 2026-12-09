# Logger

A [Winston](https://github.com/winstonjs/winston) logger which logs to JSON with ordered keys and error stack support.

# Usage

Install this library via npm:

```bash
npm install @artcom/logger
```

Use as follows:

```javascript
const { createLogger } = require("@artcom/logger");
const logger = createLogger();

logger.info("Hello world!");
```

Additional options are supported:

- `transports`: is the array of transports managed by [Winston](https://github.com/winstonjs/winston)
- `keyOrder` is the array specifying the order of message keys (e.g. ["timestamp", "level", "message"]), additional keys are placed after these keys by insertion order

## Timestamps

By default each entry gets a `timestamp` in local time. To log a timestamp of your own, pass it as `timestamp` in the meta object:

```javascript
logger.info("Sensor reading", { timestamp: "2026-11-06T16:00:00.000000Z" });
```

The entry then contains the caller's `timestamp` and, as the last key, `loggedAt`:

```json
{"timestamp":"2026-11-06T16:00:00.000000Z","level":"info","message":"Sensor reading","loggedAt":"2026-12-09T19:07:45.465Z"}
```

Without a caller `timestamp` the entry has the local-time `timestamp` only:

```json
{"timestamp":"12/9/2026, 8:07:45 PM","level":"info","message":"Hello world!"}
```

The caller's value is logged exactly as given, without parsing or conversion, so it may be any type and keeps any precision. In that case the logger adds `loggedAt`, the time of the log call as an ISO 8601 UTC string, as the last key (or where `keyOrder` places it). A `loggedAt` passed by the caller is dropped and replaced by the logger's value. Without a caller `timestamp` (absent, `undefined` or `null`) there is no `loggedAt` key.

## Log levels

The logger has exactly five levels, from most to least severe:

1. `critical`
2. `error`
3. `warning`
4. `info`
5. `debug`

Each level has a method of the same name:

```javascript
logger.critical("Out of memory");
logger.error(new Error("Something failed"));
logger.warning("Disk almost full");
logger.info("Hello world!");
logger.debug("Details");
```

A transport logs its own level and everything more severe. The default console transport uses `debug` and logs all five levels.

## Migrating from 1.x

- `warn` becomes `warning`.
- `http`, `verbose` and `silly` are removed and have no replacement.
- `critical` is new.
- A `timestamp` passed in the meta object is no longer overwritten. It is logged as given and the logging time is added as `loggedAt`.
- Transport `level` option values must be renamed too: `level: "warn"` becomes `"warning"`, and `"http"`, `"verbose"` and `"silly"` become `"debug"`. The old names are not rejected, but the transport then silently drops all messages.

The returned logger is no longer typed as `Winston.Logger`, because that type still offers `warn`, `http`, `verbose` and `silly`. Code that annotates a variable with `Winston.Logger` fails to compile. Use the exported `Logger` type or `ReturnType<typeof createLogger>` instead:

```typescript
import { createLogger, Logger } from "@artcom/logger";

const logger: Logger = createLogger();
```
