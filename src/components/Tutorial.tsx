import { useState } from 'react';
import { CARD_MAP } from '../game/cards';
import { COMBO_DEMO_RULES, comboDemoScenario } from '../game/demo';
import { DEFAULT_ELEMENTAL_BOARD, placeCard, type ElementalBoard } from '../game/logic';
import type { Board, Rules } from '../game/types';
import { sound } from '../game/sound';
import Card, { ELEMENT_ICONS, SPHERE_COLORS } from './Card';
import GameBackground from './GameBackground';

interface Props {
  onPractice: () => void;
  onBack: () => void;
}

type DemoKind =
  | 'board'
  | 'card'
  | 'flip'
  | 'same'
  | 'plus'
  | 'score'
  | 'combo'
  | 'chainAttack'
  | 'sameWall'
  | 'elemental'
  | 'symbols';

interface Topic {
  id: DemoKind;
  label: string;
  subtitle: string;
  title: string;
  tag: string;
  text: string;
  demo: DemoKind;
}

const TOPICS: Topic[] = [
  {
    id: 'board',
    label: 'I. The 3×3 Sand Arena',
    subtitle: 'Basics · Hands & turns',
    title: 'I. The 3×3 Sand Arena',
    tag: 'Basics',
    text: 'Tidal Triad is played on a 3×3 grid sketched into the warm island sand. Each player brings 5 cards. You and your rival take turns placing one card at a time into an open space — drag a card onto the board, or click a card and then click a glowing space.\n\nWhen all 9 spaces are filled, your score is the cards you control on the board plus any card left in your hand. The higher score wins!',
    demo: 'board',
  },
  {
    id: 'card',
    label: 'II. The Four Sacred Numbers',
    subtitle: 'Basics · Reading ranks',
    title: 'II. The Four Sacred Numbers',
    tag: 'Basics',
    text: 'Look at the cross in the top-left of every card. It has four numbers: Top, Right, Bottom, and Left (from 1 to 9, and “A” which stands for 10).\n\nOnly touching edges compare: your right number faces the left number of the card beside you, your bottom faces the top of the card below you, and so on.',
    demo: 'card',
  },
  {
    id: 'flip',
    label: 'III. Flipping the Tide',
    subtitle: 'Basic rule · Higher rank wins',
    title: 'III. Flipping the Tide',
    tag: 'Basic Capture',
    text: 'When you place a card next to an opponent’s card, compare the touching numbers! If your touching number is strictly HIGHER than the opponent’s number, their card flips to your color. Ties never flip.\n\nOnly the card you just placed attacks — flipping an enemy does not spread further unless Combo or Chain Attack is active. Flipped cards can be flipped back later, so guard your weak sides!\n\nTip: while hovering or dragging over an empty space with a card selected, an amber glow marks enemy cards this placement would flip.',
    demo: 'flip',
  },
  {
    id: 'same',
    label: 'IV. The SAME Rule',
    subtitle: 'Special rule · Match 2+ sides',
    title: 'IV. The SAME Rule',
    tag: 'Special Rule',
    text: 'If your placed card’s touching numbers EQUAL the touching numbers of two or more neighboring cards at the same time, every matched enemy card flips to your side — even on ties that basic capture would leave alone!\n\nSAME always compares the original printed numbers on the cards (elemental tile bonuses do not count).',
    demo: 'same',
  },
  {
    id: 'plus',
    label: 'V. The PLUS Rule',
    subtitle: 'Special rule · Equal sums',
    title: 'V. The PLUS Rule',
    tag: 'Special Rule',
    text: 'Add your placed card’s touching number to each neighbor’s touching number. If two or more of those sums are EQUAL, every enemy card in those matching pairs flips to your side — even when your numbers were lower than theirs!\n\nLike SAME, PLUS uses printed numbers only. If Combo is also active, cards captured by PLUS start a chain reaction.',
    demo: 'plus',
  },
  {
    id: 'score',
    label: 'VI. The Winner’s Spoils',
    subtitle: 'Scoring · Stakes & rewards',
    title: 'VI. The Winner’s Spoils',
    tag: 'Scoring & Stakes',
    text: 'Both scores always add up to 10 (9 cards on the board + 1 card left in the second player’s hand). A 5–5 finish is a draw: nobody loses a card.\n\n• Island Map rivals (Stake): win to choose one of the five cards your rival actually played and add it to your binder. Lose, and the rival claims one random card from the five you brought — so every card in your deck is at risk! If your binder ever drops to 5 cards or fewer, the village lends you a Reef Darter so you can keep playing.\n• Free Game & Practice: no cards change hands, win or lose.',
    demo: 'score',
  },
  {
    id: 'combo',
    label: 'COMBO — Chain Reactions',
    subtitle: 'Special rule · Needs Same or Plus',
    title: 'COMBO — Chain Reactions',
    tag: 'Needs Same or Plus',
    text: 'COMBO (FF8-style) turns a SAME or PLUS capture into a rolling wave. Every card flipped by SAME or PLUS immediately attacks its own neighboring enemy cards using its own ranks, and any card that chain-flips attacks onward too!\n\nBasic captures alone do not trigger Combo — Same or Plus must be switched on. Combo is active on later island rivals and on Hard difficulty.',
    demo: 'combo',
  },
  {
    id: 'chainAttack',
    label: 'CHAIN ATTACK — Rolling Sweeps',
    subtitle: 'Special rule · Basic captures spread',
    title: 'CHAIN ATTACK — Rolling Sweeps',
    tag: 'Special Rule',
    text: 'CHAIN ATTACK (FF15-style) lets EVERY capture keep spreading — no Same or Plus needed. When your placed card flips an enemy by basic capture (higher rank), that newly flipped card attacks its weaker enemy neighbors with its own ranks, and the sweep keeps rolling.\n\nChain Attack is on by default in Free Game and always on in Hard difficulty. When Combo or Chain Attack is possible, a purple ⚡ glow on the placement preview marks flips caused purely by a chain.',
    demo: 'chainAttack',
  },
  {
    id: 'sameWall',
    label: 'SAME WALL — Board Edges',
    subtitle: 'Special rule · Needs Same',
    title: 'SAME WALL — Board Edges',
    tag: 'Needs Same',
    text: 'With SAME WALL, the outer edges of the 3×3 board count as an A (10) for SAME checks. An A on your placed card facing the board edge matches the wall, so you only need one more equal touching neighbor to trigger SAME.\n\nSame Wall only extends SAME — Same must be active first, and walls never count for basic captures or PLUS.',
    demo: 'sameWall',
  },
  {
    id: 'elemental',
    label: 'ELEMENTAL — Tile Bonuses',
    subtitle: 'Special rule · +1 / −1 ranks',
    title: 'ELEMENTAL — Tile Bonuses',
    tag: 'Special Rule',
    text: 'Element symbols appear on the four corner spaces and the center space (🔥 Fire, 💧 Water, ⚡ Thunder, ❄️ Ice, and 🪨 Earth).\n\n• A card matching its tile’s element gains +1 on all four sides.\n• Any card of a different element (or no element) loses 1 on all four sides.\n\nThe adjusted numbers apply to basic captures and chain sweeps. SAME and PLUS still use printed numbers. A boosted A (10 + 1) displays as A+.',
    demo: 'elemental',
  },
  {
    id: 'symbols',
    label: 'Card Symbols & Bottom Badges',
    subtitle: 'Card guide · Pips, ★ level & icons',
    title: 'Card Symbols & Bottom Badges',
    tag: 'Card Anatomy',
    text: 'Every mark on a card tells you something at a glance. The bottom-left pill holds the two symbols players ask about most: the colored Sphere pip and the ★ Level. Here is what every symbol on a card means.',
    demo: 'symbols',
  },
];

function enemyBoard(entries: [number, string][]): Board {
  const board: Board = Array(9).fill(null);
  entries.forEach(([index, id]) => {
    board[index] = { card: CARD_MAP[id], owner: 'enemy' };
  });
  return board;
}

const SAME_BOARD = enemyBoard([[1, 'bird1'], [3, 'hound1']]);
const PLUS_BOARD = enemyBoard([[1, 'crab2'], [3, 'crab1_moss']]);
const CHAIN_BOARD = enemyBoard([[4, 'sprite1'], [5, 'fin1_gold']]);
const WALL_BOARD = enemyBoard([[0, 'turtle3']]);
const COMBO_SCENARIO = comboDemoScenario();

function MiniBoard({
  board,
  highlight,
  elements,
  walls,
}: {
  board: Board;
  highlight?: number;
  elements?: ElementalBoard;
  walls?: boolean;
}) {
  return (
    <div className={`grid grid-cols-3 gap-1 p-1.5 bg-black/10 rounded ${walls ? 'outline-2 outline-dashed outline-amber-600' : ''}`}>
      {board.map((cell, i) => {
        const tile = elements?.[i];
        const tileIcon = tile ? ELEMENT_ICONS[tile].icon : '';
        return (
          <div
            key={i}
            className={`relative w-11 sm:w-14 aspect-[3/4] rounded flex items-center justify-center ${
              cell ? '' : 'cell'
            } ${highlight === i ? 'ring-2 ring-amber-500' : ''}`}
          >
            {cell ? (
              <Card card={cell.card} owner={cell.owner} size="binder" interactive={false} tileElement={tile} />
            ) : (
              <span className="text-stone-600/80 text-sm">{tileIcon || (highlight === i ? '✦' : '')}</span>
            )}
            {cell && tile && tileIcon && (
              <span className="absolute -bottom-1 -right-1 w-3.5 h-3.5 rounded-full bg-black/75 border border-white/50 text-[8px] flex items-center justify-center">
                {tileIcon}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}

/** Runs the real rules engine so each rule panel shows an exact before/after capture. */
function RuleBoardDemo({
  before,
  cell,
  cardId,
  rules,
  caption,
  walls,
}: {
  before: Board;
  cell: number;
  cardId: string;
  rules: Rules;
  caption: string;
  walls?: boolean;
}) {
  const after = placeCard(before, cell, CARD_MAP[cardId], 'player', rules).board;
  return (
    <div className="flex flex-col items-center gap-2.5 w-full">
      <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-4">
        <div className="text-center">
          <div className="text-[10px] font-bold uppercase tracking-wider text-stone-700 mb-1">Before</div>
          <MiniBoard board={before} highlight={cell} walls={walls} />
        </div>
        <div className="text-2xl font-bold text-amber-800">→</div>
        <div className="text-center">
          <div className="text-[10px] font-bold uppercase tracking-wider text-sky-800 mb-1">
            Play {CARD_MAP[cardId].name}
          </div>
          <MiniBoard board={after} highlight={cell} walls={walls} />
        </div>
      </div>
      <div className="max-w-md text-xs sm:text-sm font-serif text-stone-900 bg-white/60 px-3 py-1.5 rounded text-center leading-snug">
        {caption}
      </div>
    </div>
  );
}

const ELEMENT_LIST = ['water', 'fire', 'thunder', 'ice', 'holy', 'wind', 'earth'] as const;

export default function Tutorial({ onPractice, onBack }: Props) {
  const [selected, setSelected] = useState(0);
  const topic = TOPICS[selected] ?? TOPICS[0];
  const a = CARD_MAP['fin2'] || CARD_MAP['fin1'];
  const b = CARD_MAP['crab1'];

  const startPractice = () => {
    sound.select();
    onPractice();
  };

  const goBack = () => {
    sound.cancel();
    onBack();
  };

  return (
    <div className="ps2-screen fade-in">
      <GameBackground theme="beach" showPyreflies />

      <div className="relative z-20 h-full flex flex-col p-3 sm:p-6 gap-3">
        {/* Header */}
        <div className="win px-4 py-2.5 flex flex-wrap justify-between items-center gap-2 shadow-xl">
          <div>
            <span className="ps2-title text-2xl sm:text-3xl text-amber-200">How to Play</span>
            <span className="ml-3 text-cyan-200 text-xs sm:text-sm">Choose a rule or guide on the left</span>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" className="btn text-xs sm:text-sm !py-1.5" onClick={startPractice}>
              Start Practice Match
            </button>
            <button type="button" className="btn btn-blue text-xs sm:text-sm !py-1.5" onClick={goBack}>
              Back
            </button>
          </div>
        </div>

        {/* Topic list + selected rule panel */}
        <div className="flex-1 flex flex-col md:flex-row gap-4 min-h-0">
          <div
            role="tablist"
            aria-label="Tutorial topics"
            className="win w-full md:w-72 lg:w-80 max-h-44 md:max-h-none p-3 overflow-y-auto space-y-1.5 shrink-0"
          >
            <div className="text-[10px] text-cyan-200 uppercase font-bold tracking-widest px-2 py-1">
              Rules &amp; Guides
            </div>
            {TOPICS.map((item, i) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                id={`tutorial-tab-${item.id}`}
                aria-selected={selected === i}
                aria-controls="tutorial-panel"
                tabIndex={selected === i ? 0 : -1}
                onClick={() => {
                  sound.cursor();
                  setSelected(i);
                }}
                onKeyDown={(event) => {
                  let next: number | null = null;
                  if (event.key === 'ArrowDown' || event.key === 'ArrowRight') next = (i + 1) % TOPICS.length;
                  else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') next = (i - 1 + TOPICS.length) % TOPICS.length;
                  else if (event.key === 'Home') next = 0;
                  else if (event.key === 'End') next = TOPICS.length - 1;
                  if (next === null) return;
                  event.preventDefault();
                  sound.cursor();
                  setSelected(next);
                  document.getElementById(`tutorial-tab-${TOPICS[next].id}`)?.focus();
                }}
                className={`w-full text-left p-2.5 rounded transition-all flex items-start gap-2.5 ${
                  selected === i
                    ? 'bg-amber-400/30 border border-amber-300 shadow-[0_0_12px_rgba(255,200,50,0.4)]'
                    : 'hover:bg-white/10 border border-transparent'
                }`}
              >
                <span className="text-amber-300 font-bold text-sm mt-0.5">{selected === i ? '▶' : '✦'}</span>
                <div className="min-w-0 flex-1">
                  <div className="font-serif text-sm text-white font-semibold">{item.label}</div>
                  <div className="text-[11px] text-cyan-200">{item.subtitle}</div>
                </div>
              </button>
            ))}
          </div>

          <div
            role="tabpanel"
            id="tutorial-panel"
            tabIndex={0}
            aria-labelledby={`tutorial-tab-${topic.id}`}
            className="win flex-1 min-h-0 p-4 sm:p-6 overflow-y-auto border-4 border-amber-300 shadow-2xl flex flex-col"
          >
            <div className="flex flex-wrap justify-between items-center gap-2 border-b border-white/20 pb-3">
              <h2 className="ps2-title text-2xl sm:text-3xl text-amber-200">{topic.title}</h2>
              <span className="text-[11px] sm:text-xs font-bold text-cyan-200 bg-black/40 px-2 py-0.5 rounded border border-white/20">
                {topic.tag}
              </span>
            </div>

            <p className="mt-4 text-amber-100 font-serif leading-relaxed text-sm sm:text-base whitespace-pre-line">
              {topic.text}
            </p>

            {/* Demonstration Area */}
            <div className="my-5 flex-1 min-h-[210px] flex justify-center items-center p-3 sm:p-4 win-sand rounded-lg border-2 border-[#fff1bd]">
              {topic.demo === 'board' && (
                <div className="p-2 grid grid-cols-3 gap-2 bg-black/10 rounded">
                  {Array.from({ length: 9 }).map((_, k) => (
                    <div key={k} className="cell w-14 h-18 sm:w-18 sm:h-24 rounded flex items-center justify-center text-stone-500 font-serif text-lg">
                      {k === 4 ? '✦' : ''}
                    </div>
                  ))}
                </div>
              )}

              {topic.demo === 'card' && (
                <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-6">
                  <Card card={a} owner="player" size="lg" showName interactive={false} />
                  <div className="text-stone-900 font-serif text-sm space-y-1.5 bg-white/40 p-3 rounded">
                    <div>▲ Top Rank: <b className="text-lg text-blue-900">{a.ranks[0]}</b></div>
                    <div>▶ Right Rank: <b className="text-lg text-blue-900">{a.ranks[1]}</b></div>
                    <div>▼ Bottom Rank: <b className="text-lg text-blue-900">{a.ranks[2]}</b></div>
                    <div>◀ Left Rank: <b className="text-lg text-blue-900">{a.ranks[3]}</b></div>
                    <div className="pt-1 border-t border-stone-400/40 text-xs text-stone-700">A = 10 (strongest printed rank)</div>
                  </div>
                </div>
              )}

              {topic.demo === 'flip' && (
                <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-6">
                  <div className="text-center">
                    <div className="text-xs font-bold text-sky-900 mb-1">Your Card</div>
                    <Card card={a} owner="player" size="md" showName interactive={false} />
                  </div>
                  <div className="text-center font-bold text-stone-800 text-sm">
                    <div className="text-2xl text-amber-700">⚔️</div>
                    <div>{a.ranks[1]} vs {b.ranks[3]}</div>
                    <div className="text-xs text-emerald-700 mt-0.5">Higher wins!</div>
                  </div>
                  <div className="text-center">
                    <div className="text-xs font-bold text-emerald-900 mb-1">Flipped to You!</div>
                    <Card card={b} owner="player" size="md" flipped showName interactive={false} />
                  </div>
                </div>
              )}

              {topic.demo === 'same' && (
                <RuleBoardDemo
                  before={SAME_BOARD}
                  cell={4}
                  cardId="fin1"
                  rules={{ same: true, plus: false }}
                  caption="Reef Darter’s Top 2 = Palm Screecher’s Bottom 2, and its Left 3 = Dune Pup’s Right 3. Two equal sides → BOTH flip!"
                />
              )}

              {topic.demo === 'plus' && (
                <RuleBoardDemo
                  before={PLUS_BOARD}
                  cell={4}
                  cardId="fin1"
                  rules={{ same: false, plus: true }}
                  caption="Top pair: 2 + 5 = 7. Left pair: 3 + 4 = 7. Equal sums flip BOTH even though Reef Darter’s numbers were lower!"
                />
              )}

              {topic.demo === 'score' && (
                <div className="text-center space-y-3">
                  <div className="flex items-center gap-8">
                    <div className="text-center">
                      <div className="ps2-title text-5xl text-sky-700 font-extrabold">6</div>
                      <div className="text-xs font-bold text-stone-700">You (Winner)</div>
                    </div>
                    <div className="text-2xl font-serif text-amber-800 font-bold">VS</div>
                    <div className="text-center">
                      <div className="ps2-title text-5xl text-orange-700 font-extrabold">4</div>
                      <div className="text-xs font-bold text-stone-700">Rival</div>
                    </div>
                  </div>
                  <div className="text-xs font-serif text-stone-800 bg-white/50 px-3 py-1.5 rounded">
                    6 + 4 = 10 total cards · 5–5 is a draw
                  </div>
                </div>
              )}

              {topic.demo === 'combo' && (
                <RuleBoardDemo
                  before={COMBO_SCENARIO.board}
                  cell={COMBO_SCENARIO.targetCell}
                  cardId={COMBO_SCENARIO.card.id}
                  rules={COMBO_DEMO_RULES}
                  caption="Gale Plume triggers SAME (6 = 6 and 2 = 2), flipping 2 cards — then COMBO sweeps 3 weaker neighbors: 5 flips in one play!"
                />
              )}

              {topic.demo === 'chainAttack' && (
                <RuleBoardDemo
                  before={CHAIN_BOARD}
                  cell={3}
                  cardId="fin1"
                  rules={{ same: false, plus: false, chainAttack: true }}
                  caption="Basic capture: Right 4 > 2 flips Tidepool Wisp. CHAIN ATTACK rolls on: Wisp’s own Right 3 > 1 flips Golden Minnow too!"
                />
              )}

              {topic.demo === 'sameWall' && (
                <RuleBoardDemo
                  before={WALL_BOARD}
                  cell={3}
                  cardId="whale1"
                  rules={{ same: true, plus: false, sameWall: true }}
                  walls
                  caption="Dashed border = wall counts as A. Elder Tidewhale’s Left A matches the wall and Top 8 = Deep Drifter’s Bottom 8 → SAME flips it!"
                />
              )}

              {topic.demo === 'elemental' && (
                <div className="flex flex-col items-center gap-3 w-full">
                  <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-5">
                    <div className="text-center">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-stone-700 mb-1">Elemental Tiles</div>
                      <MiniBoard board={Array(9).fill(null)} elements={DEFAULT_ELEMENTAL_BOARD} />
                    </div>
                    <div className="text-center">
                      <div className="text-[10px] font-bold text-emerald-800 mb-1">🔥 Match: +1 all sides</div>
                      <div className="w-20 sm:w-24">
                        <Card card={CARD_MAP['hound1']} owner="player" size="binder" tileElement="fire" interactive={false} />
                      </div>
                      <div className="text-[10px] font-serif text-stone-700 mt-1">1·3·4·3 → 2·4·5·4</div>
                    </div>
                    <div className="text-center">
                      <div className="text-[10px] font-bold text-rose-800 mb-1">🔥 Mismatch: −1 all sides</div>
                      <div className="w-20 sm:w-24">
                        <Card card={CARD_MAP['fin2']} owner="player" size="binder" tileElement="fire" interactive={false} />
                      </div>
                      <div className="text-[10px] font-serif text-stone-700 mt-1">5·3·4·4 → 4·2·3·3</div>
                    </div>
                  </div>
                  <div className="max-w-md text-xs font-serif text-stone-900 bg-white/60 px-3 py-1.5 rounded text-center leading-snug">
                    Shown on a 🔥 Fire tile. Printed ranks still count for SAME / PLUS; a boosted A displays as <b>A+</b>.
                  </div>
                </div>
              )}

              {topic.demo === 'symbols' && (
                <div className="flex flex-col xl:flex-row items-center xl:items-start justify-center gap-4 w-full">
                  <div className="flex flex-col items-center gap-1 shrink-0">
                    <Card card={CARD_MAP['aeon_ifrita']} owner="player" size="md" showName interactive={false} />
                    <span className="text-[11px] font-serif text-stone-700 italic">★6+ cards gain a gold frame</span>
                  </div>
                  <div className="w-full max-w-md space-y-2 text-xs font-serif text-stone-900">
                    <div className="bg-white/60 p-2.5 rounded">
                      <div className="font-bold text-amber-900 uppercase text-[10px] tracking-wider">Bottom-Left · Sphere Pip</div>
                      <div className="flex flex-wrap gap-x-3 gap-y-1 mt-1">
                        {Object.entries(SPHERE_COLORS).map(([name, color]) => (
                          <span key={name} className="inline-flex items-center gap-1">
                            <span className="w-2.5 h-2.5 rounded-full border border-black/30" style={{ background: color }} />
                            {name}
                          </span>
                        ))}
                      </div>
                      <p className="text-[11px] text-stone-700 mt-1">
                        Sphere Grid family tag for your binder — it does not change battle numbers.
                      </p>
                    </div>

                    <div className="bg-white/60 p-2.5 rounded">
                      <div className="font-bold text-amber-900 uppercase text-[10px] tracking-wider">Bottom-Left · ★ Level (1–8)</div>
                      <p className="text-[11px] text-stone-800 mt-0.5">
                        Overall power tier. Higher ★ cards carry stronger ranks, are picked first by <b>Auto Best 5</b>, and can be
                        filtered in the Collection binder. <b>★6+</b> cards wear a gold ring &amp; shimmer.
                      </p>
                    </div>

                    <div className="bg-white/60 p-2.5 rounded">
                      <div className="font-bold text-amber-900 uppercase text-[10px] tracking-wider">Corner Badge · Element</div>
                      <div className="flex flex-wrap gap-x-2.5 gap-y-1 mt-1">
                        {ELEMENT_LIST.map((el) => (
                          <span key={el} className="inline-flex items-center gap-0.5">
                            {ELEMENT_ICONS[el].icon} {ELEMENT_ICONS[el].label}
                          </span>
                        ))}
                      </div>
                      <p className="text-[11px] text-stone-700 mt-1">
                        Top-right on board/inspector cards, bottom-right on hand cards. Only matters under the ELEMENTAL rule;
                        a few rare cards have no element icon.
                      </p>
                    </div>

                    <div className="bg-white/60 p-2.5 rounded text-[11px] text-stone-800 leading-snug">
                      <b className="text-sky-800">Blue border/tint</b> = yours · <b className="text-orange-800">Orange border/tint</b> = rival’s.
                      Ranks sit top-left (<b>A</b> = 10); the name banner appears on inspected and binder cards.
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Footer actions stay reachable from every topic */}
            <div className="mt-auto pt-3 border-t border-white/20 flex flex-wrap justify-between items-center gap-2">
              <button type="button" className="btn btn-blue text-xs sm:text-sm" onClick={goBack}>
                Back to Menu
              </button>
              <button type="button" className="btn text-xs sm:text-sm" onClick={startPractice}>
                Start Practice Match
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
