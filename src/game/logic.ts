import type { Board, BoardCard, CardDef, Owner, Rules } from './types';

// neighbor index, my side index, their side index
const DIRS: [number, number, number][][] = Array.from({ length: 9 }, (_, i) => {
  const r = Math.floor(i / 3), c = i % 3;
  const out: [number, number, number][] = [];
  if (r > 0) out.push([i - 3, 0, 2]);
  if (c < 2) out.push([i + 1, 1, 3]);
  if (r < 2) out.push([i + 3, 2, 0]);
  if (c > 0) out.push([i - 1, 3, 1]);
  return out;
});

export interface PlaceResult {
  board: Board;
  flipped: number[];
  special: 'same' | 'plus' | 'same + plus' | null;
}

/** Place a card and resolve flips. Returns new board (immutable). */
export function placeCard(board: Board, idx: number, card: CardDef, owner: Owner, rules: Rules): PlaceResult {
  if (board.length !== 9 || !Number.isInteger(idx) || idx < 0 || idx > 8 || board[idx]) {
    throw new Error('Cards must be placed in an empty board cell.');
  }
  const b: Board = board.map((c) => (c ? { ...c, justFlipped: false } : null));
  b[idx] = { card, owner };
  const flipped = new Set<number>();

  // Same / Plus
  const enemies = DIRS[idx].filter(([n]) => b[n] && b[n]!.owner !== owner);
  const comboSeeds: number[] = [];
  let didSame = false;
  let didPlus = false;
  if (rules.same) {
    const sameN = DIRS[idx].filter(([n, m, t]) => b[n] && card.ranks[m] === b[n]!.card.ranks[t]);
    if (sameN.length >= 2) {
      sameN.forEach(([n]) => {
        if (b[n]!.owner !== owner) { comboSeeds.push(n); didSame = true; }
      });
    }
  }
  if (rules.plus) {
    const sums = new Map<number, number[]>();
    DIRS[idx].forEach(([n, m, t]) => {
      if (!b[n]) return;
      const s = card.ranks[m] + b[n]!.card.ranks[t];
      sums.set(s, [...(sums.get(s) ?? []), n]);
    });
    sums.forEach((ns) => {
      if (ns.length >= 2) ns.forEach((n) => {
        if (b[n]!.owner !== owner) { comboSeeds.push(n); didPlus = true; }
      });
    });
  }

  // Basic flips
  enemies.forEach(([n, m, t]) => {
    if (card.ranks[m] > b[n]!.card.ranks[t]) flipped.add(n);
  });

  // Combo: seeds flip, then chain basic from each seed
  const queue = [...new Set(comboSeeds)];
  queue.forEach((n) => flipped.add(n));
  while (queue.length) {
    const cur = queue.shift()!;
    const cc = b[cur]!.card;
    DIRS[cur].forEach(([n, m, t]) => {
      if (b[n] && b[n]!.owner !== owner && !flipped.has(n) && cc.ranks[m] > b[n]!.card.ranks[t]) {
        flipped.add(n);
        queue.push(n);
      }
    });
  }

  flipped.forEach((n) => { b[n] = { ...b[n]!, owner, justFlipped: true } as BoardCard; });
  return {
    board: b,
    flipped: [...flipped],
    special: didSame && didPlus ? 'same + plus' : didSame ? 'same' : didPlus ? 'plus' : null,
  };
}

export function countOwned(board: Board, owner: Owner, handSize: number) {
  return board.filter((c) => c?.owner === owner).length + handSize;
}

export function emptyCells(board: Board) {
  return board.map((c, i) => (c ? -1 : i)).filter((i) => i >= 0);
}

export const rankLabel = (n: number) => (n >= 10 ? 'A' : String(n));
