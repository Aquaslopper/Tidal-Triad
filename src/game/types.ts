export type Owner = 'player' | 'enemy';

export type ElementType = 'water' | 'fire' | 'thunder' | 'ice' | 'holy' | 'wind' | 'earth' | 'none';

export interface CardDef {
  id: string;
  name: string;
  art: string; // base image key: c-fin, c-crab, c-bird, c-hound, c-golem, c-serpent, c-sprite, c-whale
  level: number;
  /** top, right, bottom, left (1-10, 10 shown as A) */
  ranks: [number, number, number, number];
  flavor: string;
  element?: ElementType;
  filter?: string; // CSS filter for color variation on PS2 renders
  sphere?: 'Power' | 'Mana' | 'Speed' | 'Ability' | 'Fayth';
}

export interface BoardCard {
  card: CardDef;
  owner: Owner;
  justFlipped?: boolean;
}

export type Board = (BoardCard | null)[]; // 9 cells, row-major

export type AIStyle = 'rookie' | 'greedy' | 'defender' | 'tactician';

export interface Rules {
  same: boolean;
  plus: boolean;
}

export interface Opponent {
  id: string;
  name: string;
  title: string;
  location: string;
  style: AIStyle;
  rules: Rules;
  deck: string[]; // card ids
  rematchDeck?: string[]; // new cards enter the rotation after the first win
  x: number; // map % position
  y: number;
  intro: string;
  winQuote: string;
  loseQuote: string;
  color: string;
  avatarIcon: string;
  chapterTitle?: string;
  chapterStory?: string;
}
