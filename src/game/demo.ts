import { CARD_MAP } from './cards';
import type { Board, CardDef, Owner, Rules } from './types';

/** Rules for the built-in combo demo: SAME captures that chain via COMBO. */
export const COMBO_DEMO_RULES: Rules = { same: true, plus: false, combo: true };

export interface ComboDemoScenario {
  /** Pre-placed enemy cards; every other cell starts empty. */
  board: Board;
  /** The single demo card in the player's hand. */
  card: CardDef;
  /** The highlighted empty cell where the demo card must be played. */
  targetCell: number;
}

/**
 * A staged board that guarantees a dramatic Combo lesson (verified by tests):
 * Gale Plume (top 6 / right 2) matches Moonlight Naiad (bottom 6) and
 * Sand Nipper (left 2), so SAME captures both. The chain then sweeps
 * Dune Pup (7 > 3), Reef Darter (4 > 2), and Shore Sentinel (4 > 2) —
 * five flips from a single placement, three of them purely by combo.
 */
export function comboDemoScenario(): ComboDemoScenario {
  const enemy = (id: string): NonNullable<Board[number]> => ({ card: CARD_MAP[id], owner: 'enemy' as Owner });
  const board: Board = Array(9).fill(null);
  board[0] = enemy('hound1');
  board[1] = enemy('sprite3');
  board[3] = enemy('golem1');
  board[5] = enemy('crab1');
  board[8] = enemy('fin1');
  return { board, card: CARD_MAP['bird2'], targetCell: 4 };
}