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
- Transport `level` option values must be renamed too: `level: "warn"` becomes `"warning"`, and `"http"`, `"verbose"` and `"silly"` become `"debug"`. The old names are not rejected, but the transport then silently drops all messages.

The returned logger is no longer typed as `Winston.Logger`, because that type still offers `warn`, `http`, `verbose` and `silly`. Code that annotates a variable with `Winston.Logger` fails to compile. Use the exported `Logger` type or `ReturnType<typeof createLogger>` instead:

```typescript
import { createLogger, Logger } from "@artcom/logger";

const logger: Logger = createLogger();
```
