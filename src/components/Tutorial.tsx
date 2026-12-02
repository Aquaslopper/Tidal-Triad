import { useState } from 'react';
import { CARD_MAP } from '../game/cards';
import { sound } from '../game/sound';
import Card from './Card';
import GameBackground from './GameBackground';

interface Props {
  onPractice: () => void;
  onBack: () => void;
}

const PAGES = [
  {
    title: 'I. The 3×3 Sand Arena',
    text: 'Tidal Triad is played on a 3×3 grid sketched into the warm island sand. Each player brings 5 cards. You and your rival take turns placing one card at a time into an open space. When all 9 spaces are filled, the player controlling the most cards on the board (plus the card left in hand) wins!',
    demo: 'board',
  },
  {
    title: 'II. The Four Sacred Numbers',
    text: 'Look at the cross in the top-left of every card. It has four numbers: Top, Right, Bottom, and Left (from 1 to 9, and “A” which stands for 10). When cards touch edges in the grid, these numbers determine who controls the territory.',
    demo: 'card',
  },
  {
    title: 'III. Flipping the Tide',
    text: 'When you place a card next to an opponent’s card, compare the touching numbers! If your touching number is HIGHER than the opponent’s number, their card flips to your color! Flipped cards can be flipped back later, so plan your positions carefully.',
    demo: 'flip',
  },
  {
    title: 'IV. The SAME Rule',
    text: 'On certain beaches (like the Luca Stadium), the SAME rule is active. If your placed card matches the numbers of two or more touching cards simultaneously, both cards flip to your side immediately—even if your numbers were lower than theirs!',
    demo: 'same',
  },
  {
    title: 'V. The PLUS Rule & Combos',
    text: 'With the PLUS rule (favored by Al Bhed salvagers), add your card’s number to each neighbor’s touching number. If two or more of those sums are equal, all matching cards flip! Even better: any card flipped via SAME or PLUS triggers a Combo chain-flip against weaker neighbors!',
    demo: 'plus',
  },
  {
    title: 'VI. The Winner’s Spoils',
    text: 'Win the match, and you claim one card from the rival’s deck into your personal collection binder! Lose, and they claim your highest card. Safe cards are kept in your binder forever. Ready to practice?',
    demo: 'score',
  },
];

export default function Tutorial({ onPractice, onBack }: Props) {
  const [i, setI] = useState(0);
  const p = PAGES[i];
  const a = CARD_MAP['fin2'] || CARD_MAP['fin1'];
  const b = CARD_MAP['crab1'];
  const c = CARD_MAP['bird2'];

  return (
    <div className="ps2-screen fade-in">
      <GameBackground theme="beach" showPyreflies />

      <div className="relative z-20 h-full flex items-center justify-center p-3 sm:p-6">
        <div className="win p-5 sm:p-8 w-full max-w-2xl max-h-[94dvh] overflow-y-auto border-4 border-amber-300 shadow-2xl">
          <div className="flex justify-between items-baseline border-b border-white/20 pb-3">
            <div className="ps2-title text-2xl sm:text-3xl text-amber-200">{p.title}</div>
            <div className="text-xs sm:text-sm text-cyan-200 bg-black/40 px-2 py-0.5 rounded border border-white/20">
              Page {i + 1} / {PAGES.length}
            </div>
          </div>

          <p className="mt-4 text-amber-100 font-serif leading-relaxed text-sm sm:text-base">
            {p.text}
          </p>

          {/* Interactive Demonstration Area */}
          <div className="my-6 min-h-[190px] flex justify-center items-center p-4 win-sand rounded-lg border-2 border-[#fff1bd]">
            {p.demo === 'board' && (
              <div className="p-2 grid grid-cols-3 gap-2 bg-black/10 rounded">
                {Array.from({ length: 9 }).map((_, k) => (
                  <div key={k} className="cell w-14 h-18 sm:w-18 sm:h-24 rounded flex items-center justify-center text-stone-500 font-serif text-lg">
                    {k === 4 ? '✦' : ''}
                  </div>
                ))}
              </div>
            )}

            {p.demo === 'card' && (
              <div className="flex items-center gap-6">
                <Card card={a} owner="player" size="lg" showName interactive={false} />
                <div className="text-stone-900 font-serif text-sm space-y-1.5 bg-white/40 p-3 rounded">
                  <div>▲ Top Rank: <b className="text-lg text-blue-900">{a.ranks[0]}</b></div>
                  <div>▶ Right Rank: <b className="text-lg text-blue-900">{a.ranks[1]}</b></div>
                  <div>▼ Bottom Rank: <b className="text-lg text-blue-900">{a.ranks[2]}</b></div>
                  <div>◀ Left Rank: <b className="text-lg text-blue-900">{a.ranks[3]}</b></div>
                </div>
              </div>
            )}

            {p.demo === 'flip' && (
              <div className="flex items-center gap-3 sm:gap-6">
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

            {p.demo === 'same' && (
              <div className="text-center space-y-2">
                <div className="flex items-center justify-center gap-3">
                  <Card card={a} owner="player" size="sm" showName interactive={false} />
                  <span className="text-2xl font-bold text-amber-900">+</span>
                  <Card card={b} owner="enemy" size="sm" showName interactive={false} />
                  <span className="text-2xl font-bold text-amber-900">+</span>
                  <Card card={c} owner="enemy" size="sm" showName interactive={false} />
                </div>
                <div className="text-xs sm:text-sm font-serif text-stone-900 bg-white/50 p-2 rounded">
                  If two touching sides match your card’s numbers (e.g. 5 = 5 and 3 = 3),
                  <br />
                  <b className="text-amber-800 uppercase tracking-wider">BOTH rival cards flip instantly!</b>
                </div>
              </div>
            )}

            {p.demo === 'plus' && (
              <div className="text-center space-y-2">
                <div className="text-xs sm:text-sm font-serif text-stone-900 bg-white/50 p-2 rounded">
                  Sum of Top Sides: <b>4 + 3 = 7</b>
                  <br />
                  Sum of Left Sides: <b>2 + 5 = 7</b>
                  <br />
                  <span className="text-amber-900 font-bold">Both sums equal 7 → PLUS triggered!</span>
                </div>
              </div>
            )}

            {p.demo === 'score' && (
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
            )}
          </div>

          {/* Navigation Controls */}
          <div className="mt-4 flex justify-between items-center">
            <button
              className="btn btn-blue text-sm"
              onClick={() => {
                sound.cursor();
                if (i === 0) {
                  onBack();
                } else {
                  setI(i - 1);
                }
              }}
            >
              {i === 0 ? 'Back to Menu' : 'Previous'}
            </button>

            {i < PAGES.length - 1 ? (
              <button
                className="btn text-sm"
                onClick={() => {
                  sound.cursor();
                  setI(i + 1);
                }}
              >
                Next Rule
              </button>
            ) : (
              <button
                className="btn text-sm"
                onClick={() => {
                  sound.select();
                  onPractice();
                }}
              >
                Start Practice Match
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
