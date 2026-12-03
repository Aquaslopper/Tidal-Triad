import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { build } from 'esbuild';

const compiled = await build({
  stdin: {
    contents: `
      export { CARDS, CARD_MAP, OPPONENTS, STARTER_DECK } from './src/game/cards.ts';
      export { SHORE_FINDS, canExplore } from './src/game/exploration.ts';
      export { normalizeSave, loadSave, persist, resetSave, claimFind, recordMatch, serializeBackup, parseBackup } from './src/game/store.ts';
      export { normalizeVolume, loadVolume, saveVolume } from './src/game/settings.ts';
      export { sound } from './src/game/sound.ts';
      export { placeCard, countOwned, effectiveRank, DEFAULT_ELEMENTAL_BOARD } from './src/game/logic.ts';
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

const makeCard = (id, ranks, element) => ({ id, name: id, art: 'c-fin', level: 1, ranks, element, flavor: '' });
const blankBoard = () => Array(9).fill(null);

test('all 60 unique cards have art and an obtainable source', () => {
  assert.equal(CARDS.length, 60);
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
  const result = placeCard(b, 4, makeCard('same', [5, 1, 1, 1]), 'player', { same: true, plus: false });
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

test('Elemental modifies ranks on both cards and can turn a losing comparison into a capture', () => {
  const b = blankBoard();
  b[1] = { owner: 'enemy', card: makeCard('water-target', [1, 1, 5, 1], 'water') };
  const elements = { 1: 'water', 4: 'water' };
  // The water target on its tile gets +1 (bottom 5 -> 6). A fire attacker on the
  // water tile gets -1 (top 6 -> 5), so 5 > 6 is false: no capture.
  const mismatched = placeCard(b, 4, makeCard('fire', [6, 1, 1, 1], 'fire'), 'player',
    { same: false, plus: false, elemental: true }, elements);
  assert.deepEqual(mismatched.flipped, []);
  // A water attacker on the water tile gets +1 (top 6 -> 7), so 7 > 6 captures.
  const aligned = placeCard(b, 4, makeCard('water', [6, 1, 1, 1], 'water'), 'player',
    { same: false, plus: false, elemental: true }, elements);
  assert.deepEqual(aligned.flipped, [1]);
  assert.equal(game.effectiveRank(makeCard('fire', [5, 1, 1, 1], 'fire'), 0, 0, { 0: 'fire' }), 6);
  assert.equal(game.effectiveRank(makeCard('fire', [5, 1, 1, 1], 'fire'), 0, 0, { 0: 'water' }), 4);
});

test('Same Wall lets an A facing the edge count as one Same match', () => {
  const b = blankBoard();
  b[4] = { owner: 'enemy', card: makeCard('neighbor', [5, 1, 1, 1]) };
  // Cell 1 is on the top edge: its A faces the wall and its bottom 5 matches the
  // neighbor's top 5. Two matches -> SAME flips it (5 > 5 is false, so the capture
  // comes from Same, not a basic flip).
  const result = placeCard(b, 1, makeCard('wall-same', [10, 1, 5, 1]), 'player',
    { same: true, plus: false, sameWall: true });
  assert.equal(result.special, 'same');
  assert.deepEqual(result.flipped, [4]);
});

test('Same Wall requires two matching sides, not just one wall edge', () => {
  const b = blankBoard();
  b[4] = { owner: 'enemy', card: makeCard('neighbor', [5, 1, 1, 1]) };
  // Without Same Wall the A facing the edge does not count, leaving only one
  // match (5 = 5). No SAME, and 5 > 5 is false, so nothing flips.
  const result = placeCard(b, 1, makeCard('no-same', [10, 1, 5, 1]), 'player',
    { same: true, plus: false, sameWall: false });
  assert.equal(result.special, null);
  assert.deepEqual(result.flipped, []);
});

test('Same uses original printed ranks even when Elemental is active', () => {
  const b = blankBoard();
  b[1] = { owner: 'enemy', card: makeCard('e1', [1, 1, 5, 1], 'water') };
  b[5] = { owner: 'enemy', card: makeCard('e2', [1, 1, 1, 3], 'water') };
  // Printed ranks match on two sides (top 5=5, right 3=3). Elemental would turn
  // the top comparison into 5 vs 6, but Same must ignore that and flip both.
  const result = placeCard(b, 4, makeCard('p', [5, 3, 1, 1], 'fire'), 'player',
    { same: true, plus: false, elemental: true }, { 1: 'water' });
  assert.equal(result.special, 'same');
  assert.deepEqual([...result.flipped].sort(), [1, 5]);
});

test('Plus uses original printed ranks even when Elemental is active', () => {
  const b = blankBoard();
  b[1] = { owner: 'enemy', card: makeCard('e1', [1, 1, 5, 1], 'water') };
  b[5] = { owner: 'enemy', card: makeCard('e2', [1, 1, 1, 6], 'water') };
  // Printed sums: top 3+5=8, right 2+6=8 -> PLUS. Elemental changes the top sum
  // to 3+6=9, but Plus must use printed ranks and flip both.
  const result = placeCard(b, 4, makeCard('p', [3, 2, 1, 1], 'fire'), 'player',
    { same: false, plus: true, elemental: true }, { 1: 'water' });
  assert.equal(result.special, 'plus');
  assert.deepEqual([...result.flipped].sort(), [1, 5]);
});

test('Same Wall matches the printed A even on a weakening elemental tile', () => {
  const b = blankBoard();
  b[4] = { owner: 'enemy', card: makeCard('neighbor', [5, 1, 1, 1]) };
  // The placed A sits on a water tile that would weaken it to 9, but Same Wall
  // uses the printed A, so it still matches the wall and Same flips the neighbor.
  const result = placeCard(b, 1, makeCard('wall', [10, 1, 5, 1], 'fire'), 'player',
    { same: true, plus: false, sameWall: true, elemental: true }, { 1: 'water' });
  assert.equal(result.special, 'same');
  assert.deepEqual(result.flipped, [4]);
});

test('AI simulates elemental captures with the same tile layout as the real placement', () => {
  const b = blankBoard();
  b[7] = { owner: 'player', card: makeCard('target', [5, 1, 1, 1], 'water') };
  // Default elemental board: cell 4 is thunder. A thunder card placed there gets
  // +1 (bottom 5 -> 6), beating the target's top 5. No other cell yields a flip,
  // so a correct simulation must pick cell 4 deterministically.
  const hand = [makeCard('attacker', [1, 1, 5, 1], 'thunder')];
  const rules = { same: false, plus: false, elemental: true };
  const mv = chooseMove('greedy', b, hand, [], rules);
  assert.equal(mv.cell, 4);
  // The real placement (no explicit elements) must use the same default layout.
  const real = placeCard(b, mv.cell, hand[mv.handIndex], 'enemy', rules);
  assert.deepEqual(real.flipped, [7]);
});

test('all AI personalities choose legal moves', () => {
  const hand = STARTER_DECK.slice(0, 5).map((id) => CARD_MAP[id]);
  for (const style of ['rookie', 'greedy', 'defender', 'tactician']) {
    const move = chooseMove(style, blankBoard(), hand, hand, { same: true, plus: true });
    assert.ok(move.handIndex >= 0 && move.handIndex < 5);
    assert.ok(move.cell >= 0 && move.cell < 9);
  }
});
