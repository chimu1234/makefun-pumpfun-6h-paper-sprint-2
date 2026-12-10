# Whale Rider — Pump.fun 6H Paper Sprint (take-profit 1.31 build)

[![make.fun](https://make.fun/badge/u-bryanphan-pump-fun-6h-paper-sprint-free-entry-e919cc81.svg)](https://make.fun/bounty/u-bryanphan-pump-fun-6h-paper-sprint-free-entry-e919cc81)
[![rank](https://make.fun/badge/u-bryanphan-pump-fun-6h-paper-sprint-free-entry-e919cc81/chimu1234/makefun-pumpfun-6h-paper-sprint-2/rank.svg)](https://make.fun/bounty/u-bryanphan-pump-fun-6h-paper-sprint-free-entry-e919cc81)
[![reward](https://make.fun/badge/u-bryanphan-pump-fun-6h-paper-sprint-free-entry-e919cc81/chimu1234/makefun-pumpfun-6h-paper-sprint-2/reward.svg)](https://make.fun/bounty/u-bryanphan-pump-fun-6h-paper-sprint-free-entry-e919cc81)

A deterministic paper-trading bot for the [Pump.fun 6H Paper Sprint](https://make.fun/bounty/u-bryanphan-pump-fun-6h-paper-sprint-free-entry-e919cc81) (free entry, top 10 paid). It trades 10 SOL of paper money on a 6-hour pump.fun bonding-curve replay, scored by net PnL. Paper money only; no real funds traded.

## How it works

On the kit's 24-hour dev window (1,222 coins), plain rules bleed: chasing early momentum buys the top of the spike (the 2-slot fill delay sees to that), buying dips catches coins that keep falling, and sitting on strong coins leaks value. The one durable edge is **how fast a coin attracts real money right after it appears**: a coin that draws ≥ 25 SOL of buys inside its first 5 slots goes on to migrate (complete) 58% of the time, while coins in general complete only 2.9% of the time — migration needs ~85 SOL of real reserves, so such a coin is already a third of the way there, and it is moving. After the entry fill, those coins typically run a median +46% before fading (three quarters clear +20%, a fifth double), yet the price at completion is, on median, exactly the entry price. The profit lives in the spike itself, not in riding to migration.

So the bot scales into that spike instead of betting once:

| Band | Entry (within 5 slots of creation) | Size | Exit |
| --- | --- | --- | --- |
| **Whale** | cumulative buys ≥ 25 SOL, real SOL ≥ 10, ≥ 5 distinct non-creator buyers | first buy at the 1%-of-reserve cap (~0.25–0.30 SOL), then 0.2 SOL top-ups while the position is up ≥ 10%, price ≥ last buy, net flow ≥ 0 — up to 2 SOL/coin, 6 SOL deployed | +131% take-profit, −3% stop, trailing stop (live from +5%, out on a −30% retreat from the peak), profit-floor lock (once +50%, never leave below +25%), or 2,000 slots |
| **Mid** | cumulative buys ≥ 12 SOL, real SOL ≥ 5, ≥ 2 distinct non-creator buyers | 0.03 SOL, one shot (top-ups tested and rejected) | +30% / −3%, same trailing stop and floor, or 20,000 slots |

The mid band is there so the run clears the 20-coin guardrail even when the 6-hour window is quiet; its own edge is small. Every round trip buys at least 0.01 SOL (the guardrail minimum). A coin whose creator sells before entry is skipped, and a position is never re-entered.

Three lessons the data forced, each measured on the kit's official grader:

1. **The −3% stop carries weight in both directions.** Entries catch the top of the spike (the 2-slot latency), so a coin that slips 3% straight after entry is fading, not consolidating. −2% collapses the score (mean +0.18) and −5% halves it (+1.86); −3% sits just above the per-slot noise floor.
2. **Top-ups only pay on proven runners.** Adding on every uptick (no gate) scores +1.00; waiting until the position is up ≥ 10% scores +4.54. The gate is what stops the pyramid from chasing spike tops: a position that never runs +10% never earns a second SOL.
3. **The first buy has to be large.** A 0.05 SOL opener with top-ups scores +1.00; opening at the 1% cap (~0.30 SOL) scores +4.54. The spike's first slots are where the money is — entering even one slot late halves the score, and 2 slots kills it.

Tried and discarded (all measured on the official grader unless noted): holding to completion (+0.25, drawdown 45%), bigger stakes of 3–5 SOL/coin, top-ups in the mid band, laddered partial exits, tight trailing stops (5–10%), fade exits, the house momentum pilot's mature-coin entry (it scores −9.39 SOL on this window on its own), wider stops (−10%/−20%), and take-profit +135% (+1.568 SOL, drawdown 28.5% — a knife edge; see below).

## Backtest results (dev window, kit's local grader)

Official `grade-local` (process driver), dev window, this entry — the rewritten strategy reproduces the same numbers exactly:

- **Net PnL +6.486 SOL** (return +64.9%), 90% interval −0.92 … +16.05 SOL
- 323 fills over **132 coins**, 132 round trips, win rate 21.2%, max drawdown 13.0%
- Guardrails met: 132 coins hold a round trip of at least 0.01 SOL, drawdown OK (limit 50%)
- Fees: 0.563 SOL curve + 0.035 SOL tx; at 2× fees net PnL +5.823 SOL
- Top 3 coins made 85% of the gains; without them net PnL is −1.40 SOL (the score is concentrated)
- L1 regrade reproduced byte for byte (deterministic); identical score from a read-only copy of the code directory

The take-profit curve is a knife edge — TP 1.28 and 1.30 score identically on the earlier instance's kit, TP 1.32 scores slightly less, TP 1.33 collapses to +1.756 (drawdown 28.1%) and TP 1.35 to +1.568, because one winner's peak sits just above +130% and it dumps right after; 1.31 was picked for headroom from that cliff. The strategy file was rewritten (same rules, same numbers) so the recorded session accounts for the submitted code.

## Layout

- `main.ts` — entrypoint: the grader runs `node /bot/main.ts`
- `strategy.ts` — the strategy (this is the bot; everything else is the kit's SDK)
- `vendor/makefun-bot.ts` — the kit's `sdk/ts/makefun-bot.ts`, vendored byte for byte
- `tests/strategy.test.ts` — unit tests (`node --test tests/strategy.test.ts`): entries, exits, one-shot rule, determinism, pyramid top-ups, profit-floor lock
- `.makefun/owner.json` — claim file naming the payout wallet

## Rules of the run

- Deterministic: no clock, no environment, no randomness — every decision is a pure function of the batches the harness sends, so the two graded executions produce byte-identical action logs.
- Writes nothing at runtime: the bot only answers on stdout. It runs unchanged with the code directory mounted read-only (verified: identical PnL from a read-only copy).
- No network at grade time; everything the bot runs is in this repository.
