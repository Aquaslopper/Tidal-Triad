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
      export { placeCard, countOwned, effectiveRank, normalizeRules, describeRules, DEFAULT_ELEMENTAL_BOARD, rankLabel } from './src/game/logic.ts';
      export { typewriterDelay, TYPEWRITER_BASE_MS, TYPEWRITER_COMMA_MS, TYPEWRITER_SENTENCE_MS, TYPEWRITER_ELLIPSIS_MS } from './src/utils/typewriter.ts';
      export { comboDemoScenario, COMBO_DEMO_RULES } from './src/game/demo.ts';
      export { applyDifficulty, DIFFICULTIES, difficultyLabel } from './src/game/difficulty.ts';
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
  placeCard, countOwned, chooseMove, normalizeRules, describeRules } = game;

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

test('all 94 unique cards have art and an obtainable source', () => {
  assert.equal(CARDS.length, 94);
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

const comboBoard = () => {
  const b = blankBoard();
  b[1] = { owner: 'enemy', card: makeCard('top', [1, 1, 5, 7]) };
  b[5] = { owner: 'enemy', card: makeCard('right', [1, 1, 4, 1]) };
  b[0] = { owner: 'enemy', card: makeCard('chain', [1, 2, 1, 1]) };
  b[8] = { owner: 'enemy', card: makeCard('chain2', [3, 1, 1, 1]) };
  return b;
};

test('Same flips matching neighbors and chains a Combo into weaker enemies', () => {
  const b = comboBoard();
  const result = placeCard(b, 4, makeCard('same', [5, 1, 1, 1]), 'player', { same: true, plus: false, combo: true });
  assert.equal(result.special, 'same');
  // Seeds 1 and 5 flip via SAME; the chain then rolls into 0 (7 > 2) and 8 (4 > 3).
  assert.deepEqual([...result.flipped].sort(), [0, 1, 5, 8]);
  assert.equal(result.chained, 2);
  assert.equal(result.board[0].owner, 'player');
  assert.equal(result.board[8].owner, 'player');
});

test('Same without the Combo rule flips matches but never chains', () => {
  const b = comboBoard();
  const result = placeCard(b, 4, makeCard('same', [5, 1, 1, 1]), 'player', { same: true, plus: false });
  assert.equal(result.special, 'same');
  assert.deepEqual([...result.flipped].sort(), [1, 5]);
  assert.equal(result.chained, 0);
  assert.equal(result.board[0].owner, 'enemy');
  assert.equal(result.board[8].owner, 'enemy');
});

test('Combo never chains from a basic capture, even when enabled', () => {
  const b = comboBoard();
  // Place a card that basic-captures the top enemy (6 > 5) with Same/Plus off.
  const result = placeCard(b, 4, makeCard('big', [6, 1, 1, 1]), 'player', { same: false, plus: false, combo: true });
  assert.equal(result.special, null);
  assert.deepEqual(result.flipped, [1]);
  assert.equal(result.chained, 0);
  assert.equal(result.board[0].owner, 'enemy');
});

test('Chain Attack chains basic captures without any Same/Plus', () => {
  const b = blankBoard();
  b[1] = { owner: 'enemy', card: makeCard('mid', [1, 1, 5, 7]) };
  b[0] = { owner: 'enemy', card: makeCard('behind', [1, 2, 1, 1]) };
  // Placed top 6 > 5 captures mid; mid's left 7 then captures behind's right 2.
  const chained = placeCard(b, 4, makeCard('placed', [6, 1, 1, 1]), 'player', { same: false, plus: false, chainAttack: true });
  assert.equal(chained.special, null);
  assert.deepEqual([...chained.flipped].sort(), [0, 1]);
  assert.equal(chained.chained, 1);
  // Classic FF8 rules: without the flag, the card behind simply stays.
  const plain = placeCard(b, 4, makeCard('placed', [6, 1, 1, 1]), 'player', { same: false, plus: false });
  assert.deepEqual(plain.flipped, [1]);
  assert.equal(plain.chained, 0);
  assert.equal(plain.board[0].owner, 'enemy');
});

test('Chain Attack keeps rolling through multiple cards in one sweep', () => {
  const b = blankBoard();
  b[1] = { owner: 'enemy', card: makeCard('mid', [1, 1, 5, 7]) };
  b[0] = { owner: 'enemy', card: makeCard('link', [1, 2, 6, 1]) };
  b[3] = { owner: 'enemy', card: makeCard('end', [5, 1, 1, 1]) };
  // 6 > 5 captures mid; mid's 7 captures link's 2; link's bottom 6 captures end's 5.
  const res = placeCard(b, 4, makeCard('placed', [6, 1, 1, 1]), 'player', { same: false, plus: false, chainAttack: true });
  assert.deepEqual([...res.flipped].sort(), [0, 1, 3]);
  assert.equal(res.chained, 2);
});

test('chained counts only cards captured purely by the chain reaction', () => {
  const b = blankBoard();
  // Plus seeds: top sum 5+4=9, right sum 5+4=9. Cells 1 and 5 are also basic
  // captures (5 > 4), so only cell 0 — taken solely by the chain (3 > 2) — counts.
  b[1] = { owner: 'enemy', card: makeCard('top', [1, 1, 4, 3]) };
  b[5] = { owner: 'enemy', card: makeCard('right', [1, 1, 1, 4]) };
  b[0] = { owner: 'enemy', card: makeCard('chain', [1, 2, 1, 1]) };
  const result = placeCard(b, 4, makeCard('p', [5, 5, 1, 1]), 'player', { same: false, plus: true, combo: true });
  assert.equal(result.special, 'plus');
  assert.deepEqual([...result.flipped].sort(), [0, 1, 5]);
  assert.equal(result.chained, 1);
});

test('the combo demo scenario guarantees a SAME capture with a three-card chain', () => {
  const { comboDemoScenario, COMBO_DEMO_RULES } = game;
  const demo = comboDemoScenario();
  const result = placeCard(demo.board, demo.targetCell, demo.card, 'player', COMBO_DEMO_RULES);
  assert.equal(result.special, 'same');
  // Seeds 1 and 5 (SAME), then the chain sweeps 0 (7>3), 8 (4>2) and 3 (4>2).
  assert.deepEqual([...result.flipped].sort(), [0, 1, 3, 5, 8]);
  assert.equal(result.chained, 3);
});

test('applyDifficulty shapes easy, normal and hard rival matches', () => {
  const { applyDifficulty, DIFFICULTIES, difficultyLabel } = game;
  assert.deepEqual(DIFFICULTIES.map((tier) => tier.key), ['easy', 'normal', 'hard']);
  assert.equal(difficultyLabel('hard'), 'Hard');

  // Easy strips every special rule and softens the rival one rung.
  const easy = applyDifficulty(
    { same: true, plus: true, combo: true, chainAttack: true, elemental: true },
    'defender',
    'easy',
  );
  assert.deepEqual(easy.rules, { same: false, plus: false });
  assert.equal(easy.style, 'greedy');

  // Normal is the identity: the rival plays exactly their own game.
  const rules = { same: true, plus: false };
  assert.deepEqual(applyDifficulty(rules, 'tactician', 'normal').rules, rules);
  assert.equal(applyDifficulty(rules, 'tactician', 'normal').style, 'tactician');

  // Hard always enables Combo and Chain Attack and sharpens the rival.
  const hard = applyDifficulty({ same: false, plus: false }, 'rookie', 'hard');
  assert.equal(hard.rules.chainAttack, true);
  assert.equal(hard.rules.combo, true);
  assert.equal(hard.style, 'greedy');

  // The style ladder clamps at both ends.
  assert.equal(applyDifficulty({ same: false, plus: false }, 'tactician', 'hard').style, 'tactician');
  assert.equal(applyDifficulty({ same: true, plus: false }, 'rookie', 'easy').style, 'rookie');

  // A hard Nalu-style match really chains basic captures through the engine.
  const b = Array(9).fill(null);
  b[1] = { owner: 'enemy', card: makeCard('mid', [1, 1, 5, 7]) };
  b[0] = { owner: 'enemy', card: makeCard('behind', [1, 2, 1, 1]) };
  const scaled = applyDifficulty({ same: false, plus: false }, 'rookie', 'hard');
  const result = placeCard(b, 4, makeCard('placed', [6, 1, 1, 1]), 'player', scaled.rules);
  assert.deepEqual([...result.flipped].sort(), [0, 1]);
});

test('normalizeRules enforces the FF8 rule dependencies', () => {
  // Combo and Same Wall fall back to off when their prerequisite is missing.
  assert.deepEqual(normalizeRules({ same: false, plus: false, combo: true, sameWall: true, elemental: true }),
    { same: false, plus: false, combo: false, sameWall: false, elemental: true });
  // Combo survives with Plus alone; Same Wall survives with Same.
  assert.equal(normalizeRules({ same: false, plus: true, combo: true }).combo, true);
  assert.equal(normalizeRules({ same: true, plus: false, sameWall: true }).sameWall, true);
  // Turning Same off drops Same Wall and, with Plus off too, Combo.
  assert.deepEqual(normalizeRules({ same: false, plus: false, combo: true, sameWall: true }),
    { same: false, plus: false, combo: false, sameWall: false });
  // A valid ruleset passes through unchanged.
  const full = { same: true, plus: true, combo: true, elemental: false, sameWall: true };
  assert.deepEqual(normalizeRules(full), full);
});

test('describeRules lists only the active rules', () => {
  assert.equal(describeRules({ same: false, plus: false }), 'Basic');
  assert.equal(describeRules({ same: false, plus: false, chainAttack: true }), 'Basic + CHAIN ATTACK');
  assert.equal(describeRules({ same: true, plus: false, combo: true, sameWall: true }), 'Basic + SAME + COMBO + SAME WALL');
  assert.equal(describeRules({ same: true, plus: true, combo: true, elemental: true }, ' · '), 'Basic · SAME · PLUS · COMBO · ELEMENTAL');
  // A stray combo flag without Same/Plus must not be advertised.
  assert.equal(describeRules({ same: false, plus: false, combo: true }), 'Basic');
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

test('rankLabel renders elemental-boosted A as A+ without breaking layout', () => {
  const { rankLabel } = game;
  assert.equal(rankLabel(10), 'A');
  assert.equal(rankLabel(11), 'A+');
  assert.equal(rankLabel(0), '0');
  assert.equal(rankLabel(7), '7');
});

test('AI throws a clear error on a full board instead of crashing obscurely', () => {
  const full = Array(9).fill({ owner: 'enemy', card: makeCard('x', [1, 1, 1, 1]) });
  assert.throws(() => chooseMove('tactician', full, [makeCard('y', [1, 1, 1, 1])], [], { same: false, plus: false }), /No legal moves/);
});

test('tactician handles an empty player hand without Infinity scores', () => {
  const b = blankBoard();
  b[0] = { owner: 'enemy', card: makeCard('e', [5, 5, 5, 5]) };
  const mv = chooseMove('tactician', b, [makeCard('p', [6, 6, 6, 6])], [], { same: false, plus: false });
  assert.ok(Number.isInteger(mv.cell) && mv.cell >= 0 && mv.cell <= 8 && !b[mv.cell]);
});

test('final boss Seymour plays with every rule enabled', () => {
  const seymour = OPPONENTS.find((o) => o.id === 'seymour');
  assert.ok(seymour);
  assert.deepEqual(seymour.rules, { same: true, plus: true, combo: true, chainAttack: true, elemental: true, sameWall: true });
  assert.ok(CARD_MAP['sin']);
  assert.ok(seymour.deck.includes('sin'));
});

test('typewriter rhythm: fast base tick, speech pauses after punctuation', () => {
  const { typewriterDelay, TYPEWRITER_BASE_MS, TYPEWRITER_COMMA_MS, TYPEWRITER_SENTENCE_MS, TYPEWRITER_ELLIPSIS_MS } = game;
  assert.equal(typewriterDelay('abc', 0), TYPEWRITER_BASE_MS);
  assert.equal(typewriterDelay('a,b', 1), TYPEWRITER_COMMA_MS);
  assert.equal(typewriterDelay('a:b', 1), TYPEWRITER_COMMA_MS);
  assert.equal(typewriterDelay('a.b', 1), TYPEWRITER_SENTENCE_MS);
  assert.equal(typewriterDelay('a!b', 1), TYPEWRITER_SENTENCE_MS);
  assert.equal(typewriterDelay('a?b', 1), TYPEWRITER_SENTENCE_MS);
  // Every dot of an ellipsis hesitates; a lone dot ends a sentence.
  assert.equal(typewriterDelay('a...b', 1), TYPEWRITER_ELLIPSIS_MS);
  assert.equal(typewriterDelay('a...b', 2), TYPEWRITER_ELLIPSIS_MS);
  assert.equal(typewriterDelay('a...b', 3), TYPEWRITER_ELLIPSIS_MS);
  // Rhythm ordering: base < comma < sentence.
  assert.ok(TYPEWRITER_BASE_MS < TYPEWRITER_COMMA_MS && TYPEWRITER_COMMA_MS < TYPEWRITER_SENTENCE_MS);
});
