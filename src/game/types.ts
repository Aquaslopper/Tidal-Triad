export type Owner = 'player' | 'enemy';

export type ElementType = 'water' | 'fire' | 'thunder' | 'ice' | 'holy' | 'wind' | 'earth' | 'none';

export interface CardDef {
  id: string;
  name: string;
  art: string;
  level: number;
  /** top, right, bottom, left (1-10, 10 shown as A) */
  ranks: [number, number, number, number];
  flavor: string;
  element?: ElementType;
  filter?: string;
  sphere?: 'Power' | 'Mana' | 'Speed' | 'Ability' | 'Fayth';
}

export interface BoardCard {
  card: CardDef;
  owner: Owner;
  justFlipped?: boolean;
}

export type Board = (BoardCard | null)[];

export type AIStyle = 'rookie' | 'greedy' | 'defender' | 'tactician';

export interface Rules {
  same: boolean;
  plus: boolean;
  /** FF8 Combo rule: cards captured by Same/Plus chain-flip weaker neighbors. Needs Same or Plus. */
  combo?: boolean;
  /** FF15-style Chain Attack: basic captures chain too — a flipped card attacks its neighbors. */
  chainAttack?: boolean;
  elemental?: boolean;
  /** Edges count as A during Same checks. */
  sameWall?: boolean;
}

export interface Opponent {
  id: string;
  name: string;
  title: string;
  location: string;
  style: AIStyle;
  rules: Rules;
  deck: string[];
  rematchDeck?: string[];
  x: number;
  y: number;
  intro: string;
  winQuote: string;
  loseQuote: string;
  color: string;
  avatarIcon: string;
  chapterTitle?: string;
  chapterStory?: string;
}
