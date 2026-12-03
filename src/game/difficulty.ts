import type { AIStyle, Rules } from './types';

export type Difficulty = 'easy' | 'normal' | 'hard';

export interface DifficultyTier {
  key: Difficulty;
  label: string;
  desc: string;
}

export const DIFFICULTIES: DifficultyTier[] = [
  {
    key: 'easy',
    label: 'Easy',
    desc: 'Basic rules only — no SAME, PLUS or chains — and a softer rival mind.',
  },
  {
    key: 'normal',
    label: 'Normal',
    desc: 'The rival plays exactly their own game: their rules, their style.',
  },
  {
    key: 'hard',
    label: 'Hard',
    desc: 'Chain Attack and Combo are always on, and the rival thinks one step sharper.',
  },
];

export function difficultyLabel(key: Difficulty): string {
  return DIFFICULTIES.find((tier) => tier.key === key)?.label ?? 'Normal';
}

/** Weak → strong AI personalities; difficulty shifts a rival one rung. */
const STYLE_LADDER: AIStyle[] = ['rookie', 'greedy', 'defender', 'tactician'];

function shiftStyle(style: AIStyle, steps: number): AIStyle {
  const index = STYLE_LADDER.indexOf(style);
  const next = Math.min(STYLE_LADDER.length - 1, Math.max(0, index + steps));
  return STYLE_LADDER[next];
}

/**
 * Applies a difficulty tier to a rival: Easy strips every special rule and
 * softens their mind, Normal is the identity, Hard always enables Combo and
 * Chain Attack and sharpens their mind. Pure and testable — the map dialog
 * previews with it and App applies it when the challenge starts.
 */
export function applyDifficulty(
  rules: Rules,
  style: AIStyle,
  difficulty: Difficulty,
): { rules: Rules; style: AIStyle } {
  if (difficulty === 'easy') {
    return { rules: { same: false, plus: false }, style: shiftStyle(style, -1) };
  }
  if (difficulty === 'hard') {
    return {
      rules: { ...rules, combo: true, chainAttack: true },
      style: shiftStyle(style, +1),
    };
  }
  return { rules, style };
}