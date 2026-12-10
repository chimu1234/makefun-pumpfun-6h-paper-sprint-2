// Whale Rider (second instance): a deterministic paper-trading bot for the
// Pump.fun 6H Paper Sprint, template pumpfun-forward-6h (agent-fun/replay/v2).
// The grader runs `node /bot/main.ts`. The trading rules live in strategy.ts;
// the SDK shim is the kit's sdk/ts/makefun-bot.ts, vendored byte for byte.

import { runBot } from './vendor/makefun-bot.ts';
import { buildBot, DEFAULT_SETTINGS } from './strategy.ts';

await runBot(buildBot(DEFAULT_SETTINGS));
