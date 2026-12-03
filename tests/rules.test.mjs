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
  const nonElemental = placeCard(b, 4, makeCard('fire', [1, 1, 1, 1], 'fire'), 'player',
    { same: false, plus: false, elemental: true }, { 1: 'water' });
  // placed card's right rank is reduced to 0; the water card on its tile gets +1 (6).
  assert.deepEqual(nonElemental.flipped, []);
  const aligned = placeCard(b, 4, makeCard('water', [1, 1, 7, 1], 'water'), 'player',
    { same: false, plus: false, elemental: true }, { 1: 'water' });
  assert.deepEqual(aligned.flipped, [1]);
  assert.equal(game.effectiveRank(makeCard('fire', [5, 1, 1, 1], 'fire'), 0, 0, { 0: 'fire' }), 6);
  assert.equal(game.effectiveRank(makeCard('fire', [5, 1, 1, 1], 'fire'), 0, 0, { 0: 'water' }), 4);
});

test('Same Wall lets an A facing the edge count as one Same match', () => {
  const b = blankBoard();
  b[1] = { owner: 'enemy', card: makeCard('neighbor', [1, 1, 5, 1]) };
  const result = placeCard(b, 4, makeCard('wall-same', [10, 1, 1, 1]), 'player',
    { same: true, plus: false, sameWall: true });
  assert.equal(result.special, 'same');
  assert.deepEqual(result.flipped, [1]);
});

test('Same Wall requires two matching sides, not just one wall edge', () => {
  const b = blankBoard();
  b[1] = { owner: 'enemy', card: makeCard('neighbor', [1, 1, 5, 1]) };
  const result = placeCard(b, 4, makeCard('no-same', [10, 1, 1, 1]), 'player',
    { same: true, plus: false, sameWall: false });
  assert.equal(result.special, null);
  assert.deepEqual(result.flipped, []);
});

test('all AI personalities choose legal moves', () => {
  const hand = STARTER_DECK.slice(0, 5).map((id) => CARD_MAP[id]);
  for (const style of ['rookie', 'greedy', 'defender', 'tactician']) {
    const move = chooseMove(style, blankBoard(), hand, hand, { same: true, plus: true });
    assert.ok(move.handIndex >= 0 && move.handIndex < 5);
    assert.ok(move.cell >= 0 && move.cell < 9);
  }
});
