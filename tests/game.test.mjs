import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { build } from 'esbuild';

// Bundle the app's TypeScript game modules without changing the Vite config.
const compiled = await build({
  stdin: {
    contents: `
      export { CARDS, CARD_MAP, OPPONENTS, STARTER_DECK } from './src/game/cards.ts';
      export { SHORE_FINDS, canExplore } from './src/game/exploration.ts';
      export { normalizeSave, loadSave, persist, resetSave, claimFind, recordMatch, serializeBackup, parseBackup } from './src/game/store.ts';
      export { normalizeVolume, loadVolume, saveVolume } from './src/game/settings.ts';
      export { sound } from './src/game/sound.ts';
      export { placeCard, countOwned } from './src/game/logic.ts';
      export { chooseMove } from './src/game/ai.ts';
      export { MATCH_BACKGROUNDS, pickMatchBackground } from './src/game/backgrounds.ts';
    `,
    resolveDir: process.cwd(),
    loader: 'ts',
  },
  bundle: true,
  write: false,
  platform: 'node',
  format: 'esm',
});

const game = await import(`data:text/javascript;base64,${Buffer.from(compiled.outputFiles[0].text).toString('base64')}`);
const { CARDS, CARD_MAP, OPPONENTS, STARTER_DECK, SHORE_FINDS, canExplore,
  normalizeSave, loadSave, persist, resetSave, claimFind, recordMatch,
  placeCard, countOwned, chooseMove } = game;

test('match backgrounds are distinct, available, and all selectable', () => {
  const { MATCH_BACKGROUNDS, pickMatchBackground } = game;
  assert.equal(MATCH_BACKGROUNDS.length, 4);
  assert.equal(new Set(MATCH_BACKGROUNDS).size, 4);
  for (let i = 0; i < MATCH_BACKGROUNDS.length; i++) {
    assert.equal(pickMatchBackground(() => (i + 0.5) / MATCH_BACKGROUNDS.length), MATCH_BACKGROUNDS[i]);
    assert.ok(existsSync(`public/${MATCH_BACKGROUNDS[i]}`), MATCH_BACKGROUNDS[i]);
  }
  assert.ok(existsSync('public/img/bg-title.jpg'));
});

const makeCard = (id, ranks) => ({ id, name: id, art: 'c-fin', level: 1, ranks, flavor: '' });
const blankBoard = () => Array(9).fill(null);

test('all 82 unique cards have art and an obtainable source', () => {
  assert.equal(CARDS.length, 82);
  assert.equal(new Set(CARDS.map((card) => card.id)).size, CARDS.length);
  const sources = new Set([
    ...STARTER_DECK,
    ...OPPONENTS.flatMap((opp) => [...opp.deck, ...(opp.rematchDeck ?? [])]),
    ...SHORE_FINDS.map((find) => find.rewardId),
  ]);
  assert.deepEqual(CARDS.filter((card) => !sources.has(card.id)).map((card) => card.id), []);
  for (const card of CARDS) assert.ok(existsSync(`public/img/${card.art}.jpg`), card.id);
  for (const opp of OPPONENTS) {
    assert.ok(opp.deck.length >= 5);
    assert.ok((opp.rematchDeck ?? []).length >= 5);
    for (const id of [...opp.deck, ...(opp.rematchDeck ?? [])]) assert.ok(CARD_MAP[id], id);
  }
});

test('shore finds unlock in order, cannot be farmed, and can be recovered', () => {
  const [first, second] = SHORE_FINDS;
  const fresh = normalizeSave(null);
  assert.equal(canExplore(first, fresh.defeated), true);
  assert.equal(canExplore(second, fresh.defeated), false);
  assert.strictEqual(claimFind(fresh, second), fresh);
  const found = claimFind(fresh, first);
  assert.ok(found.collection.includes(first.rewardId));
  assert.ok(found.seen.includes(first.rewardId));
  assert.deepEqual(found.visited, [first.id]);
  assert.strictEqual(claimFind(found, first), found);

  const lost = recordMatch(found, 'lose', 'stake', 'nalu', undefined, first.rewardId);
  assert.equal(lost.collection.includes(first.rewardId), false);
  assert.ok(lost.seen.includes(first.rewardId));
  const recovered = claimFind(lost, first);
  assert.equal(recovered.collection.filter((id) => id === first.rewardId).length, 1);
  assert.deepEqual(recovered.visited, [first.id]);
  assert.strictEqual(claimFind(recovered, first), recovered);
});

test('match stakes, free games, and tutorial prizes are distinct', () => {
  const fresh = normalizeSave(null);
  const win = recordMatch(fresh, 'win', 'stake', 'nalu', 'bird2');
  assert.ok(win.collection.includes('bird2'));
  assert.ok(win.seen.includes('bird2'));
  assert.deepEqual(win.defeated, ['nalu']);
  assert.equal(win.wins, 1);

  const free = recordMatch(fresh, 'win', 'free', 'nalu', 'bird2');
  assert.deepEqual(free.collection, fresh.collection);
  assert.deepEqual(free.defeated, []);
  assert.equal(free.wins, 1);

  const tutorial = recordMatch(fresh, 'win', 'tutorial', 'tutor', 'bird2');
  assert.ok(tutorial.collection.includes('bird2'));
  assert.deepEqual(tutorial.defeated, []);

  const draw = recordMatch(fresh, 'draw', 'stake', 'nalu', 'bird2');
  assert.deepEqual(draw, fresh);
});

test('a loss removes a card but never leaves fewer than five playable cards', () => {
  const small = normalizeSave({
    collection: ['crab1', 'bird1', 'hound1', 'sprite1', 'fin2'],
    defeated: ['nalu'], wins: 0, losses: 0,
  });
  const after = recordMatch(small, 'lose', 'stake', 'nalu', undefined, 'fin2');
  assert.equal(after.collection.length, 5);
  assert.equal(after.collection.includes('fin2'), false);
  assert.ok(after.collection.includes('fin1'));
  assert.ok(after.seen.includes('fin2'));
  assert.equal(after.losses, 1);

  const practice = recordMatch(small, 'lose', 'free', 'free', undefined, 'fin2');
  assert.deepEqual(practice.collection, small.collection);
});

test('older and damaged saves migrate without losing valid cards', () => {
  const old = normalizeSave({
    collection: ['fin1', 'crab1', 'not-a-card', 'bird1'],
    defeated: ['nalu', 'nalu', 'removed'],
    visited: ['saltglass', 'unknown-place'],
    seen: ['fin3', 'not-a-card'],
    wins: -4, losses: 2.9,
  });
  assert.ok(old.collection.length >= 5);
  assert.equal(old.collection.includes('not-a-card'), false);
  assert.deepEqual(old.defeated, ['nalu']);
  assert.deepEqual(old.visited, ['saltglass']);
  assert.ok(old.seen.includes('fin3'));
  assert.ok(old.seen.includes('glass_fry'));
  assert.equal(old.wins, 0);
  assert.equal(old.losses, 2);
});

test('save, reload and reset keep the new exploration fields', () => {
  const data = new Map();
  globalThis.localStorage = {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
    removeItem: (key) => data.delete(key),
  };
  const save = claimFind(normalizeSave(null), SHORE_FINDS[0]);
  persist(save);
  assert.deepEqual(loadSave(), save);
  const reset = resetSave();
  assert.deepEqual(reset.visited, []);
  assert.equal(reset.collection.length, STARTER_DECK.length);
  delete globalThis.localStorage;
});

test('backup export and import round-trip, and reject unrelated or damaged files', () => {
  const original = recordMatch(claimFind(normalizeSave(null), SHORE_FINDS[0]), 'win', 'stake', 'nalu', 'bird2');
  assert.deepEqual(game.parseBackup(game.serializeBackup(original)), original);
  assert.throws(() => game.parseBackup('not JSON'));
  assert.throws(() => game.parseBackup('{}'));
  assert.throws(() => game.parseBackup(JSON.stringify({ format: 'tidal-triad-save', version: 2, save: original })));
  assert.throws(() => game.parseBackup(JSON.stringify({ format: 'tidal-triad-save', version: 1, save: { ...original, collection: ['unknown'] } })));
  assert.throws(() => game.parseBackup(JSON.stringify({ format: 'tidal-triad-save', version: 1, save: { ...original, defeated: ['unknown'] } })));
  globalThis.localStorage = { setItem: () => { throw new Error('disk full'); } };
  assert.equal(persist(original), false);
  delete globalThis.localStorage;
});

test('volume settings clamp values and survive reload', () => {
  const data = new Map();
  globalThis.localStorage = {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
  };
  assert.equal(game.loadVolume(), 1);
  game.saveVolume(0.35);
  assert.equal(game.loadVolume(), 0.35);
  game.saveVolume(2);
  assert.equal(game.loadVolume(), 1);
  game.saveVolume(-1);
  assert.equal(game.loadVolume(), 0);
  assert.equal(game.normalizeVolume(NaN), 1);
  delete globalThis.localStorage;
  assert.equal(game.loadVolume(), 1);
});

test('master volume adjusts the live audio gain without changing mute', () => {
  const gains = [];
  class Parameter {
    value = 0;
    setValueAtTime(value) { this.value = value; }
    exponentialRampToValueAtTime(value) { this.value = value; }
  }
  class AudioNode {
    gain = new Parameter();
    frequency = new Parameter();
    connect() {}
    start() {}
    stop() {}
  }
  class FakeAudioContext {
    state = 'running';
    currentTime = 0;
    destination = {};
    createGain() { const node = new AudioNode(); gains.push(node); return node; }
    createOscillator() { return new AudioNode(); }
  }
  globalThis.window = { AudioContext: FakeAudioContext };
  game.sound.setVolume(0.5);
  game.sound.cursor();
  assert.equal(gains.length, 2); // effect gain and shared master gain
  assert.equal(gains[1].gain.value, 0.21);
  game.sound.setVolume(0.25);
  assert.equal(gains[1].gain.value, 0.105);
  assert.equal(game.sound.muted, false);
  delete globalThis.window;
});

test('basic flips require a strictly higher adjacent number', () => {
  const b = blankBoard();
  b[1] = { owner: 'enemy', card: makeCard('target', [1, 1, 2, 1]) };
  const placed = placeCard(b, 4, makeCard('placed', [3, 1, 1, 1]), 'player', { same: false, plus: false });
  assert.deepEqual(placed.flipped, [1]);
  assert.equal(placed.special, null);
  assert.equal(placed.board[1].owner, 'player');
  assert.equal(b[1].owner, 'enemy');
  assert.equal(countOwned(placed.board, 'player', 4), 6);
  assert.deepEqual(placeCard(b, 4, makeCard('tie', [2, 1, 1, 1]), 'player', { same: false, plus: false }).flipped, []);
  assert.throws(() => placeCard(placed.board, 4, makeCard('invalid', [1, 1, 1, 1]), 'player', { same: false, plus: false }));
});

test('Same flips matching neighbors and chains a Combo into another enemy', () => {
  const b = blankBoard();
  b[1] = { owner: 'enemy', card: makeCard('top', [1, 1, 5, 7]) };
  b[5] = { owner: 'enemy', card: makeCard('right', [1, 1, 1, 1]) };
  b[0] = { owner: 'enemy', card: makeCard('chain', [1, 2, 1, 1]) };
  const result = placeCard(b, 4, makeCard('same', [5, 1, 1, 1]), 'player', { same: true, plus: false, combo: true });
  assert.equal(result.special, 'same');
  assert.deepEqual([...result.flipped].sort(), [0, 1, 5]);
  assert.equal(result.board[0].owner, 'player');
});

test('Plus flips on equal sums without requiring a higher face', () => {
  const b = blankBoard();
  b[1] = { owner: 'enemy', card: makeCard('top', [1, 1, 5, 1]) };
  b[5] = { owner: 'enemy', card: makeCard('right', [1, 1, 1, 6]) };
  const result = placeCard(b, 4, makeCard('plus', [3, 2, 1, 1]), 'player', { same: false, plus: true });
  assert.equal(result.special, 'plus');
  assert.deepEqual([...result.flipped].sort(), [1, 5]);
});

test('all AI personalities choose legal moves', () => {
  const hand = STARTER_DECK.slice(0, 5).map((id) => CARD_MAP[id]);
  for (const style of ['rookie', 'greedy', 'defender', 'tactician']) {
    const move = chooseMove(style, blankBoard(), hand, hand, { same: true, plus: true });
    assert.ok(move.handIndex >= 0 && move.handIndex < 5);
    assert.ok(move.cell >= 0 && move.cell < 9);
  }
});