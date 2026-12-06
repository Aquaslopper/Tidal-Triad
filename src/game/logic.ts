import type { Board, BoardCard, CardDef, ElementType, Owner, Rules } from './types';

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

const SIDES: [number, number][] = [[-1, 0], [0, 1], [1, 0], [0, -1]];
export type ElementalBoard = Partial<Record<number, ElementType>>;

/** Deterministic elemental layout used by elemental-rule matches. */
export const DEFAULT_ELEMENTAL_BOARD: ElementalBoard = {
  0: 'fire', 2: 'water', 4: 'thunder', 6: 'ice', 8: 'earth',
};

export interface PlaceResult {
  board: Board;
  flipped: number[];
  /** Cards captured purely by a Combo chain reaction (not by placement or seeds). */
  chained: number;
  special: 'same' | 'plus' | 'same + plus' | null;
}

/** Apply the FF8 elemental modifier to a card side on a board tile. */
export function effectiveRank(card: CardDef, side: number, cell: number, elements: ElementalBoard = {}): number {
  const tile = elements[cell];
  if (!tile) return card.ranks[side];
  return card.ranks[side] + (card.element === tile ? 1 : -1);
}

/** Place and resolve basic, Same, Plus, Combo, Elemental, and Same Wall captures. */
export function placeCard(
  board: Board,
  idx: number,
  card: CardDef,
  owner: Owner,
  rules: Rules,
  elements?: ElementalBoard,
): PlaceResult {
  if (board.length !== 9 || !Number.isInteger(idx) || idx < 0 || idx > 8 || board[idx]) {
    throw new Error('Cards must be placed in an empty board cell.');
  }
  const activeElements = elements ?? (rules.elemental ? DEFAULT_ELEMENTAL_BOARD : {});
  // Elemental modifiers apply only to basic captures and combos. Per FF8 rules,
  // Same, Plus and Same Wall always compare the original printed ranks.
  const rank = (target: CardDef, side: number, cell: number) =>
    rules.elemental ? effectiveRank(target, side, cell, activeElements) : target.ranks[side];
  const printed = (target: CardDef, side: number) => target.ranks[side];
  const b: Board = board.map((c) => (c ? { ...c, justFlipped: false } : null));
  b[idx] = { card, owner };
  const flipped = new Set<number>();
  const comboSeeds: number[] = [];
  let didSame = false;
  let didPlus = false;

  if (rules.same) {
    const matching: number[] = [];
    DIRS[idx].forEach(([n, mine, theirs]) => {
      if (b[n] && printed(card, mine) === printed(b[n]!.card, theirs)) matching.push(n);
    });
    if (rules.sameWall) {
      SIDES.forEach(([dr, dc], side) => {
        const row = Math.floor(idx / 3) + dr;
        const col = idx % 3 + dc;
        if ((row < 0 || row > 2 || col < 0 || col > 2) && printed(card, side) === 10) matching.push(-1 - side);
      });
    }
    if (matching.length >= 2) {
      matching.filter((n) => n >= 0 && b[n]!.owner !== owner).forEach((n) => {
        comboSeeds.push(n);
        didSame = true;
      });
    }
  }

  if (rules.plus) {
    const sums = new Map<number, number[]>();
    DIRS[idx].forEach(([n, mine, theirs]) => {
      if (!b[n]) return;
      const sum = printed(card, mine) + printed(b[n]!.card, theirs);
      sums.set(sum, [...(sums.get(sum) ?? []), n]);
    });
    sums.forEach((neighbors) => {
      if (neighbors.length >= 2) neighbors.filter((n) => b[n]!.owner !== owner).forEach((n) => {
        comboSeeds.push(n);
        didPlus = true;
      });
    });
  }

  // Basic capture is strict >; ties never flip.
  const basicFlips = new Set<number>();
  DIRS[idx].forEach(([n, mine, theirs]) => {
    if (b[n] && b[n]!.owner !== owner && rank(card, mine, idx) > rank(b[n]!.card, theirs, n)) basicFlips.add(n);
  });
  basicFlips.forEach((n) => flipped.add(n));
  // Same/Plus captures always flip their matches.
  const seeds = [...new Set(comboSeeds)];
  seeds.forEach((n) => flipped.add(n));
  // Chain sources: FF8's Combo chains Same/Plus captures; the FF15-style Chain
  // Attack rule additionally chains basic captures. Every chained card attacks
  // its neighbors with its own value, so the sweep can keep rolling.
  const chainSources = new Set<number>();
  if (rules.combo) seeds.forEach((n) => chainSources.add(n));
  if (rules.chainAttack) basicFlips.forEach((n) => chainSources.add(n));
  const chainFlips = new Set<number>();
  if (chainSources.size) {
    const queue = [...chainSources];
    while (queue.length) {
      const current = queue.shift()!;
      const source = b[current]!.card;
      DIRS[current].forEach(([n, mine, theirs]) => {
        if (b[n] && b[n]!.owner !== owner && !flipped.has(n) && rank(source, mine, current) > rank(b[n]!.card, theirs, n)) {
          flipped.add(n);
          chainFlips.add(n);
          queue.push(n);
        }
      });
    }
  }

  flipped.forEach((n) => { b[n] = { ...b[n]!, owner, justFlipped: true } as BoardCard; });
  return {
    board: b,
    flipped: [...flipped],
    chained: chainFlips.size,
    special: didSame && didPlus ? 'same + plus' : didSame ? 'same' : didPlus ? 'plus' : null,
  };
}

export function countOwned(board: Board, owner: Owner, handSize: number) {
  return board.filter((c) => c?.owner === owner).length + handSize;
}

/**
 * Enforces the FF8 rule dependencies so a ruleset is always self-consistent:
 * Combo only chains Same/Plus captures, and Same Wall only extends Same.
 */
export function normalizeRules(rules: Rules): Rules {
  const same = Boolean(rules.same);
  const plus = Boolean(rules.plus);
  return {
    ...rules,
    same,
    plus,
    combo: Boolean(rules.combo) && (same || plus),
    sameWall: Boolean(rules.sameWall) && same,
  };
}

/** Human-readable rule summary, e.g. "Basic + SAME + COMBO". */
export function describeRules(rules: Rules, separator = ' + '): string {
  const parts = ['Basic'];
  if (rules.same) parts.push('SAME');
  if (rules.plus) parts.push('PLUS');
  if (rules.combo && (rules.same || rules.plus)) parts.push('COMBO');
  if (rules.chainAttack) parts.push('CHAIN ATTACK');
  if (rules.elemental) parts.push('ELEMENTAL');
  if (rules.sameWall && rules.same) parts.push('SAME WALL');
  return parts.join(separator);
}

export function emptyCells(board: Board) {
  return board.map((c, i) => (c ? -1 : i)).filter((i) => i >= 0);
}

/** Printed rank label; elemental-boosted A (11) reads as A+ so it never breaks card layout. */
export const rankLabel = (n: number) => (n === 10 ? 'A' : n === 11 ? 'A+' : String(n));
