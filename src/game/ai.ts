import type { AIStyle, Board, CardDef, Rules } from './types';
import { emptyCells, placeCard, type ElementalBoard } from './logic';

export interface Move { handIndex: number; cell: number }

const score = (b: Board) => b.reduce((s, c) => s + (c ? (c.owner === 'enemy' ? 1 : -1) : 0), 0);

/** How many sides of a placed card are exposed to an empty cell (lower is safer). */
function exposure(b: Board, cell: number, card: CardDef) {
  const r = Math.floor(cell / 3), c = cell % 3;
  let weak = 0;
  const check = (n: number | null, side: number) => {
    if (n !== null && !b[n]) weak += 11 - card.ranks[side];
  };
  check(r > 0 ? cell - 3 : null, 0);
  check(c < 2 ? cell + 1 : null, 1);
  check(r < 2 ? cell + 3 : null, 2);
  check(c > 0 ? cell - 1 : null, 3);
  return weak;
}

export function chooseMove(
  style: AIStyle,
  board: Board,
  hand: CardDef[],
  playerHand: CardDef[],
  rules: Rules,
  elements?: ElementalBoard,
): Move {
  const cells = emptyCells(board);
  if (!cells.length || !hand.length) throw new Error('No legal moves: the board or hand is empty.');
  const moves: Move[] = [];
  hand.forEach((_, handIndex) => cells.forEach((cell) => moves.push({ handIndex, cell })));

  if (style === 'rookie') {
    if (Math.random() < 0.35) {
      return best(moves, (m) => placeCard(board, m.cell, hand[m.handIndex], 'enemy', rules, elements).flipped.length);
    }
    return moves[Math.floor(Math.random() * moves.length)];
  }

  if (style === 'greedy') {
    return best(moves, (m) => {
      const res = placeCard(board, m.cell, hand[m.handIndex], 'enemy', rules, elements);
      return res.flipped.length * 10 - hand[m.handIndex].level;
    });
  }

  if (style === 'defender') {
    return best(moves, (m) => {
      const card = hand[m.handIndex];
      const res = placeCard(board, m.cell, card, 'enemy', rules, elements);
      return res.flipped.length * 6 - exposure(res.board, m.cell, card);
    });
  }

  // Tactician: one-ply lookahead against the player's strongest reply.
  return best(moves, (m) => {
    const card = hand[m.handIndex];
    const res = placeCard(board, m.cell, card, 'enemy', rules, elements);
    const after = score(res.board);
    const replyCells = emptyCells(res.board);
    if (!replyCells.length) return after * 10;
    let worst = Infinity;
    playerHand.forEach((pc) => replyCells.forEach((rc) => {
      const r2 = placeCard(res.board, rc, pc, 'player', rules, elements);
      worst = Math.min(worst, score(r2.board));
    }));
    return worst * 10 + after * 2 - card.level;
  });
}

function best(moves: Move[], f: (m: Move) => number): Move {
  let bestM = moves[0], bestV = -Infinity;
  for (const m of moves) {
    const v = f(m) + Math.random() * 0.5;
    if (v > bestV) { bestV = v; bestM = m; }
  }
  return bestM;
}
