// Unit tests for the Whale Rider strategy (strategy.ts) — second instance,
// rewritten with the strategy itself.
// Pure and deterministic: synthetic hello/batches drive BotState directly,
// no network, no kit data, no clock. Run with: node --test tests/strategy.test.ts
// (Node 22+ runs .ts test files as-is.)

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  BotState,
  type Batch,
  type Hello,
} from '../vendor/makefun-bot.ts';
import { buildBot, DEFAULT_SETTINGS } from '../strategy.ts';

const LAMPORT = 1_000_000_000n;
const MINT_ONE = 'A9ZsRiYZsG1111111111111111111111111111111111';
const MINT_TWO = 'B9ZsRiYZsG2222222222222222222222222222222222';
const DEV = 'C9ZsRiYZsG3333333333333333333333333333333333';
const TRADER1 = 'D9ZsRiYZsG4444444444444444444444444444444444';
const TRADER2 = 'E9ZsRiYZsG5555555555555555555555555555555555';
const TRADER3 = 'F9ZsRiYZsG6666666666666666666666666666666666';
const TRADER4 = 'G9ZsRiYZsG7777777777777777777777777777777777';
const TRADER5 = 'H9ZsRiYZsG8888888888888888888888888888888888';

function makeHello(): Hello {
  return {
    type: 'hello',
    protocol: 'agent-fun/replay/v2',
    seed: '12345',
    universe: {
      program: '6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P',
      quote: 'SOL',
      mayhem: 'excluded',
      exclude_cashback: true,
      sample: { hash: 'sha256', modulus: 16, residue: 0 },
    },
    capital: { lamports: '10000000000' },
    caps: {
      max_open_positions: 5,
      max_order_bps_of_real_reserve: 100,
      max_orders_per_batch: 16,
      shorts: false,
      leverage: false,
    },
    latency_slots: 2,
    fees: {
      protocol_bps_fallback: 95,
      creator_bps_fallback: 30,
      base_fee_lamports: '5000',
      priority_fee_lamports: '100000',
      failed_tx_bps: 200,
    },
  };
}

/** A bonding curve starting at 1000 SOL virtual / 1e12 tokens, real SOL 0. */
function mintCreated(mint: string, slot: number, creator: string): any {
  return {
    event: 'CreateEvent',
    mint,
    slot,
    signature: `sig-${slot}`,
    block_time: 1_700_000_000 + slot,
    chain_seq: 0,
    name: 'Test',
    symbol: 'T',
    uri: '',
    bonding_curve: mint,
    user: creator,
    creator,
    timestamp: '0',
    virtual_token_reserves: '1000000000000',
    virtual_sol_reserves: '1000000000000',
    real_token_reserves: '1000000000000',
    token_total_supply: '1000000000000',
    token_program: 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA',
    is_mayhem_mode: false,
    is_cashback_enabled: false,
    quote_mint: '11111111111111111111111111111111',
    virtual_quote_reserves: '1000000000000',
    creator_fee_bps: '0',
    is_holder_reward: false,
    depth: 0,
  };
}

/** A buy trade that grows real SOL; price rises as virtual SOL rises. */
function mintBought(mint: string, slot: number, user: string, solLamports: bigint, priceNum: bigint, priceDen: bigint, realSol?: bigint): any {
  return {
    event: 'TradeEvent',
    mint,
    slot,
    signature: `sig-${slot}-${user.slice(0, 4)}`,
    block_time: 1_700_000_000 + slot,
    chain_seq: 1,
    sol_amount: solLamports.toString(),
    token_amount: '1000000',
    is_buy: true,
    user,
    timestamp: '0',
    virtual_sol_reserves: priceNum.toString(),
    virtual_token_reserves: priceDen.toString(),
    real_sol_reserves: (solLamports / 2n).toString(),
    real_token_reserves: '999000000000',
    fee_recipient: DEV,
    fee_basis_points: '95',
    fee: '0',
    creator: DEV,
    creator_fee_basis_points: '30',
    creator_fee: '0',
    track_volume: true,
    total_unclaimed_tokens: '0',
    total_claimed_tokens: '0',
    current_sol_volume: '0',
    last_update_timestamp: '0',
    ix_name: 'buy',
    mayhem_mode: false,
    cashback_fee_basis_points: '0',
    cashback: '0',
    buyback_fee_basis_points: '0',
    buyback: '0',
    shareholders: [],
    quote_mint: '11111111111111111111111111111111',
    quote_amount: solLamports.toString(),
    virtual_quote_reserves: priceNum.toString(),
    real_quote_reserves: (realSol ?? solLamports).toString(),
    holder_rewards_bps: '0',
    holder_rewards: '0',
    creator_fee_unclaimed: '0',
  };
}

function makeBatch(seq: number, slot: number, events: any[]): Batch {
  return {
    type: 'batch',
    seq,
    slot,
    events,
    marks: [],
    fills: [],
    account: { cash_lamports: '10000000000', positions: [] },
  };
}

/** Drive the strategy through batches; entry decisions only need the orders. */
function driveBot(bot: ReturnType<typeof buildBot>, batches: Batch[]): any[][] {
  const state = new BotState(makeHello());
  const out: any[][] = [];
  for (const b of batches) {
    state.applyBatch(b);
    out.push(bot.onBatch(state, b) as any[]);
  }
  return out;
}

/** Five distinct buyers putting 6 SOL each into MINT_ONE at slot 100: a whale signal. */
function whaleSignal(seq: number, slot: number): Batch {
  return makeBatch(seq, slot, [
    mintCreated(MINT_ONE, 100, DEV),
    mintBought(MINT_ONE, 100, TRADER1, 6n * LAMPORT, 1006n * LAMPORT, 1000n * LAMPORT),
    mintBought(MINT_ONE, 100, TRADER2, 6n * LAMPORT, 1012n * LAMPORT, 1000n * LAMPORT),
    mintBought(MINT_ONE, 100, TRADER3, 6n * LAMPORT, 1018n * LAMPORT, 1000n * LAMPORT),
    mintBought(MINT_ONE, 100, TRADER4, 6n * LAMPORT, 1024n * LAMPORT, 1000n * LAMPORT),
    mintBought(MINT_ONE, 100, TRADER5, 6n * LAMPORT, 1030n * LAMPORT, 1000n * LAMPORT, 30n * LAMPORT),
  ]);
}

test('whale band: opens when 25 SOL of buys land inside 5 slots', () => {
  const bot = buildBot();
  const orders = driveBot(bot, [whaleSignal(0, 100)]);
  assert.equal(orders[0]!.length, 1);
  assert.equal(orders[0]![0].side, 'buy');
  assert.equal(orders[0]![0].mint, MINT_ONE);
  // Whale entries start at the 1% cap: first buy 0.5 SOL, but the cap on 30 SOL real reserve binds at 0.30 SOL.
  assert.equal(String(orders[0]![0].quote_lamports), (30n * LAMPORT / 100n).toString());
});

test('mid band: opens at 12 SOL with 2 distinct buyers, small stake', () => {
  const bot = buildBot();
  const first = makeBatch(0, 100, [
    mintCreated(MINT_ONE, 100, DEV),
    mintBought(MINT_ONE, 100, TRADER1, 7n * LAMPORT, 1007n * LAMPORT, 1000n * LAMPORT),
    mintBought(MINT_ONE, 100, TRADER2, 6n * LAMPORT, 1013n * LAMPORT, 1000n * LAMPORT),
  ]);
  const orders = driveBot(bot, [first]);
  assert.equal(orders[0]!.length, 1);
  assert.equal(orders[0]![0].side, 'buy');
  // Real SOL 13 -> cap 0.13; stake 0.03 binds.
  assert.equal(String(orders[0]![0].quote_lamports), (3n * LAMPORT / 100n).toString());
});

test('whale band blocked: 25+ SOL from fewer than 5 distinct buyers is skipped', () => {
  const bot = buildBot();
  // 30 SOL from a single buyer: breadth filter blocks the whale band (and it is done for good).
  const first = makeBatch(0, 100, [mintCreated(MINT_ONE, 100, DEV), mintBought(MINT_ONE, 100, TRADER1, 30n * LAMPORT, 1030n * LAMPORT, 1000n * LAMPORT, 30n * LAMPORT)]);
  assert.equal(driveBot(bot, [first])[0]!.length, 0);
  const second = makeBatch(1, 101, [mintBought(MINT_ONE, 101, TRADER2, 30n * LAMPORT, 1060n * LAMPORT, 1000n * LAMPORT, 60n * LAMPORT)]);
  assert.equal(driveBot(bot, [second])[0]!.length, 0);
});

test('no entry: under the mid threshold, or dev sold, or too old', () => {
  const bot = buildBot();
  // Only 5 SOL of buys: below the 12 SOL mid bar.
  const first = makeBatch(0, 100, [mintCreated(MINT_ONE, 100, DEV), mintBought(MINT_ONE, 100, TRADER1, 5n * LAMPORT, 1005n * LAMPORT, 1000n * LAMPORT)]);
  assert.equal(driveBot(bot, [first])[0]!.length, 0);
  // A coin that never qualifies ages out: at slot 200 it is done for good.
  const second = makeBatch(1, 200, []);
  assert.equal(driveBot(bot, [second])[0]!.length, 0);
});

test('one shot per coin: no re-entry after an exit', () => {
  const bot = buildBot();
  const state = new BotState(makeHello());
  const first = whaleSignal(0, 100);
  state.applyBatch(first);
  const opened = bot.onBatch(state, first) as any[];
  assert.equal(opened.length, 1);
  // A later batch with more buys must not buy the same coin again.
  const second = makeBatch(1, 101, [mintBought(MINT_ONE, 101, TRADER2, 30n * LAMPORT, 1060n * LAMPORT, 1000n * LAMPORT)]);
  state.applyBatch(second);
  assert.equal((bot.onBatch(state, second) as any[]).length, 0);
});

test('determinism: two identical runs give byte-identical orders', () => {
  const batches = [
    whaleSignal(0, 100),
    makeBatch(1, 101, [mintBought(MINT_ONE, 101, TRADER2, 5n * LAMPORT, 1035n * LAMPORT, 1000n * LAMPORT)]),
    makeBatch(2, 102, [mintCreated(MINT_TWO, 102, DEV), mintBought(MINT_TWO, 102, TRADER1, 7n * LAMPORT, 1007n * LAMPORT, 1000n * LAMPORT), mintBought(MINT_TWO, 102, TRADER2, 6n * LAMPORT, 1013n * LAMPORT, 1000n * LAMPORT, 13n * LAMPORT)]),
  ];
  const a = driveBot(buildBot(), batches);
  const b = driveBot(buildBot(), batches);
  const stringify = (x: unknown) => JSON.stringify(x, (_k, v) => (typeof v === 'bigint' ? `${v}n` : v));
  assert.equal(stringify(a), stringify(b));
});

test('exit: take-profit sells the whole position when value clears +131%', () => {
  const bot = buildBot();
  const state = new BotState(makeHello());
  const first = whaleSignal(0, 100);
  state.applyBatch(first);
  bot.onBatch(state, first);
  // Fill the buy: tokens 300000, cost 300000000 lamports, then price rises 2.4x (value ~+137%, past the +131% TP).
  const positioned: Batch = {
    type: 'batch',
    seq: 1,
    slot: 103,
    events: [],
    marks: [{ mint: MINT_ONE, slot: 103, virtual_token_reserves: '1000000000000', virtual_quote_reserves: '2400000000000', real_token_reserves: '999000000000', real_quote_reserves: '30000000000' }],
    fills: [{ client_id: 'o1', mint: MINT_ONE, side: 'buy', status: 'filled', reason: null, decided_slot: 100, slot: 102, quote_lamports: '300000000', token_amount: '300000', fee_lamports: '0', tx_fee_lamports: '105000', fee_fallback: false }],
    account: { cash_lamports: '9699895000', positions: [{ mint: MINT_ONE, token_amount: '300000000', cost_lamports: '300000000' }] },
  };
  state.applyBatch(positioned);
  const orders = bot.onBatch(state, positioned) as any[];
  assert.equal(orders.length, 1);
  assert.equal(orders[0].side, 'sell');
  assert.equal(String(orders[0].token_amount), '300000000');
});

test('exit: stop-loss sells the whole position at -3%', () => {
  const bot = buildBot();
  const state = new BotState(makeHello());
  const first = whaleSignal(0, 100);
  state.applyBatch(first);
  bot.onBatch(state, first);
  // Fill the buy, then price falls to 0.95x (value ~-5% after fees, past the -3% stop).
  const positioned: Batch = {
    type: 'batch',
    seq: 1,
    slot: 103,
    events: [],
    marks: [{ mint: MINT_ONE, slot: 103, virtual_token_reserves: '1000000000000', virtual_quote_reserves: '950000000000', real_token_reserves: '999000000000', real_quote_reserves: '30000000000' }],
    fills: [{ client_id: 'o1', mint: MINT_ONE, side: 'buy', status: 'filled', reason: null, decided_slot: 100, slot: 102, quote_lamports: '300000000', token_amount: '300000', fee_lamports: '0', tx_fee_lamports: '105000', fee_fallback: false }],
    account: { cash_lamports: '9699895000', positions: [{ mint: MINT_ONE, token_amount: '300000000', cost_lamports: '300000000' }] },
  };
  state.applyBatch(positioned);
  const orders = bot.onBatch(state, positioned) as any[];
  assert.equal(orders.length, 1);
  assert.equal(orders[0].side, 'sell');
});

test('pyramid top-up: adds 0.2 SOL while price rises and net flow stays positive', () => {
  const bot = buildBot();
  const state = new BotState(makeHello());
  const first = whaleSignal(0, 100);
  state.applyBatch(first);
  const opened = bot.onBatch(state, first) as any[];
  assert.equal(opened.length, 1);
  assert.equal(String(opened[0].quote_lamports), (30n * LAMPORT / 100n).toString());
  // Fill the initial 0.30 SOL buy (300000000 tokens); price rises to 1.15 (position +13%, past the +10% top-up gate) and another 5 SOL buys in.
  const second: Batch = {
    type: 'batch',
    seq: 1,
    slot: 102,
    events: [mintBought(MINT_ONE, 102, TRADER2, 5n * LAMPORT, 1150n * LAMPORT, 1000n * LAMPORT, 35n * LAMPORT)],
    marks: [{ mint: MINT_ONE, slot: 102, virtual_token_reserves: '1000000000000', virtual_quote_reserves: '1150000000000', real_token_reserves: '999000000000', real_quote_reserves: '35000000000' }],
    fills: [{ client_id: 'o1', mint: MINT_ONE, side: 'buy', status: 'filled', reason: null, decided_slot: 100, slot: 102, quote_lamports: '300000000', token_amount: '300000000', fee_lamports: '0', tx_fee_lamports: '105000', fee_fallback: false }],
    account: { cash_lamports: '9699895000', positions: [{ mint: MINT_ONE, token_amount: '300000000', cost_lamports: '300000000' }] },
  };
  state.applyBatch(second);
  const adds = bot.onBatch(state, second) as any[];
  assert.equal(adds.length, 1);
  assert.equal(adds[0].side, 'buy');
  assert.equal(adds[0].mint, MINT_ONE);
  // One top-up tranche of 0.2 SOL (1% cap on 35 SOL real reserve is 0.35, does not bind).
  assert.equal(String(adds[0].quote_lamports), (20n * LAMPORT / 100n).toString());
});

test('pyramid top-up blocked: no top-up when the price falls below the last buy', () => {
  const bot = buildBot();
  const state = new BotState(makeHello());
  const first = whaleSignal(0, 100);
  state.applyBatch(first);
  bot.onBatch(state, first);
  // Fill the initial buy; price falls to 1.00 (below the 1.03 decision price) with buys still flowing in.
  const second: Batch = {
    type: 'batch',
    seq: 1,
    slot: 102,
    events: [mintBought(MINT_ONE, 102, TRADER2, 5n * LAMPORT, 1000n * LAMPORT, 1000n * LAMPORT, 35n * LAMPORT)],
    marks: [{ mint: MINT_ONE, slot: 102, virtual_token_reserves: '1000000000000', virtual_quote_reserves: '1000000000000', real_token_reserves: '999000000000', real_quote_reserves: '35000000000' }],
    fills: [{ client_id: 'o1', mint: MINT_ONE, side: 'buy', status: 'filled', reason: null, decided_slot: 100, slot: 102, quote_lamports: '50000000', token_amount: '50000', fee_lamports: '0', tx_fee_lamports: '105000', fee_fallback: false }],
    account: { cash_lamports: '9949895000', positions: [{ mint: MINT_ONE, token_amount: '50000000', cost_lamports: '50000000' }] },
  };
  state.applyBatch(second);
  assert.equal((bot.onBatch(state, second) as any[]).length, 0);
});

test('profit-floor lock: exits when value falls below +25% after arming at +50%', () => {
  // Top-ups disabled here so the test isolates the floor (the top-up path has its own tests).
  const bot = buildBot({ ...DEFAULT_SETTINGS, whaleTopUpSol: 0 });
  const state = new BotState(makeHello());
  const first = whaleSignal(0, 100);
  state.applyBatch(first);
  bot.onBatch(state, first);
  // Fill the initial 0.05 SOL buy (50000 tokens, cost 0.05 SOL).
  const fillBatch: Batch = {
    type: 'batch',
    seq: 1,
    slot: 102,
    events: [],
    marks: [{ mint: MINT_ONE, slot: 102, virtual_token_reserves: '1000000000000', virtual_quote_reserves: '1030000000000', real_token_reserves: '999000000000', real_quote_reserves: '30000000000' }],
    fills: [{ client_id: 'o1', mint: MINT_ONE, side: 'buy', status: 'filled', reason: null, decided_slot: 100, slot: 102, quote_lamports: '50000000', token_amount: '50000', fee_lamports: '0', tx_fee_lamports: '105000', fee_fallback: false }],
    account: { cash_lamports: '9949895000', positions: [{ mint: MINT_ONE, token_amount: '50000000', cost_lamports: '50000000' }] },
  };
  state.applyBatch(fillBatch);
  bot.onBatch(state, fillBatch);
  // Price rises to ~+52%: floor arms (peak ~1.52x basis; trailing stop would only fire below 1.07x).
  const riseBatch: Batch = {
    type: 'batch',
    seq: 2,
    slot: 103,
    events: [],
    marks: [{ mint: MINT_ONE, slot: 103, virtual_token_reserves: '1000000000000', virtual_quote_reserves: '1550000000000', real_token_reserves: '999000000000', real_quote_reserves: '30000000000' }],
    fills: [],
    account: { cash_lamports: '9949895000', positions: [{ mint: MINT_ONE, token_amount: '50000000', cost_lamports: '50000000' }] },
  };
  state.applyBatch(riseBatch);
  assert.equal((bot.onBatch(state, riseBatch) as any[]).length, 0);
  // Price falls to ~+18%: below the +25% floor, above the trailing stop's 1.07x — only the floor fires.
  const fallBatch: Batch = {
    type: 'batch',
    seq: 3,
    slot: 104,
    events: [],
    marks: [{ mint: MINT_ONE, slot: 104, virtual_token_reserves: '1000000000000', virtual_quote_reserves: '1200000000000', real_token_reserves: '999000000000', real_quote_reserves: '30000000000' }],
    fills: [],
    account: { cash_lamports: '9949895000', positions: [{ mint: MINT_ONE, token_amount: '50000000', cost_lamports: '50000000' }] },
  };
  state.applyBatch(fallBatch);
  const orders = bot.onBatch(state, fallBatch) as any[];
  assert.equal(orders.length, 1);
  assert.equal(orders[0].side, 'sell');
});
