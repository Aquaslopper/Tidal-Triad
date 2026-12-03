import { useEffect, useRef, useState } from 'react';
import { COMBO_DEMO_RULES, comboDemoScenario } from '../game/demo';
import { placeCard } from '../game/logic';
import type { Board } from '../game/types';
import { sound } from '../game/sound';
import Card from './Card';

interface Props {
  onClose: () => void;
}

/**
 * A scripted, one-placement demo that guarantees the player sees the COMBO
 * rule in action: SAME captures two cards and the chain sweeps three more.
 * Opened from the Free Game match settings window.
 */
export default function ComboDemo({ onClose }: Props) {
  const [scenario] = useState(comboDemoScenario);
  const [board, setBoard] = useState<Board>(scenario.board);
  const [banner, setBanner] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const timers = useRef<number[]>([]);

  useEffect(() => () => timers.current.forEach((id) => window.clearTimeout(id)), []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        sound.cancel();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const play = () => {
    if (done || board[scenario.targetCell]) return;
    sound.placeCard();
    const res = placeCard(board, scenario.targetCell, scenario.card, 'player', COMBO_DEMO_RULES);
    setBoard(res.board);
    if (res.flipped.length > 0) timers.current.push(window.setTimeout(() => sound.flip(), 150));
    if (res.chained > 0) {
      timers.current.push(window.setTimeout(() => sound.combo(), 350));
      setBanner('SAME + COMBO!');
      timers.current.push(window.setTimeout(() => setBanner(null), 1600));
    }
    setDone(true);
  };

  const reset = () => {
    sound.cursor();
    setBoard(scenario.board);
    setBanner(null);
    setDone(false);
  };

  return (
    <div className="absolute inset-0 z-[80] bg-black/80 flex items-center justify-center p-3 sm:p-6 fade-in">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="combo-demo-title"
        className="win p-4 sm:p-6 w-full max-w-3xl max-h-[calc(100dvh-1.5rem)] overflow-y-auto border-4 border-fuchsia-300 shadow-[0_0_50px_rgba(0,0,0,0.85)]"
      >
        <div className="text-center">
          <div id="combo-demo-title" className="ps2-title text-2xl sm:text-3xl text-fuchsia-300 font-extrabold tracking-widest">
            COMBO DEMO
          </div>
          <p className="text-xs sm:text-sm text-cyan-100 font-serif italic mt-1">
            A staged board — play <b className="text-amber-200">{scenario.card.name}</b> on the glowing center space and watch the chain reaction.
          </p>
        </div>

        <div className="mt-4 flex items-center justify-center gap-3 sm:gap-5">
          <div className="demo-board win-sand p-2 sm:p-3 rounded-lg relative border-4 border-[#ffefa8] shrink-0">
            <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
              {board.map((cell, i) => {
                const isTarget = !cell && i === scenario.targetCell && !done;
                return (
                  <div
                    key={i}
                    role={isTarget ? 'button' : undefined}
                    tabIndex={isTarget ? 0 : -1}
                    aria-label={isTarget ? `Place ${scenario.card.name} here` : cell ? `${cell.card.name}, enemy card` : `Empty space ${i + 1}`}
                    onClick={isTarget ? play : undefined}
                    onKeyDown={
                      isTarget
                        ? (event) => {
                            if (event.key === 'Enter' || event.key === ' ') {
                              event.preventDefault();
                              play();
                            }
                          }
                        : undefined
                    }
                    className={`game-board-cell cell relative rounded-md flex items-center justify-center p-1 transition-all ${
                      isTarget ? 'cell-open animate-pulse cursor-pointer' : ''
                    }`}
                  >
                    {cell ? (
                      <div className={`relative w-full h-full ${cell.justFlipped ? 'card-placed' : ''}`}>
                        <Card card={cell.card} owner={cell.owner} flipped={cell.justFlipped} size="board" />
                      </div>
                    ) : (
                      <div className={`font-serif text-3xl ${isTarget ? 'text-amber-700' : 'text-white/25'}`}>✦</div>
                    )}
                  </div>
                );
              })}
            </div>

            {banner && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-30">
                <div className="win px-4 sm:px-6 py-3 border-4 border-amber-300 shadow-[0_0_30px_rgba(255,200,50,0.8)] animate-bounce">
                  <span className="ps2-title text-2xl sm:text-4xl text-amber-300 font-extrabold tracking-widest whitespace-nowrap">
                    {banner}
                  </span>
                </div>
              </div>
            )}
          </div>

          {!done && (
            <div className="flex flex-col items-center gap-1 shrink-0">
              <div className="text-[10px] sm:text-xs text-amber-200 font-bold uppercase tracking-widest text-center">
                Your card
              </div>
              <div className="w-20 sm:w-24">
                <Card card={scenario.card} owner="player" size="board" showName />
              </div>
            </div>
          )}
        </div>

        <div className="mt-4 win-sand px-3 py-2 text-center text-xs sm:text-sm text-stone-900 font-serif leading-snug">
          {done ? (
            <>
              <b>SAME!</b> Gale Plume&apos;s top 6 matched Moonlight Naiad&apos;s 6, and its right 2 matched Sand
              Nipper&apos;s 2 — both were captured. Then the <b>COMBO</b> chain swept on: Naiad&apos;s 7 beat Dune
              Pup&apos;s 3, Sand Nipper&apos;s 4 beat Reef Darter&apos;s 2, and Dune Pup&apos;s 4 beat Shore
              Sentinel&apos;s 2. <b>Five cards flipped from one placement — three purely by chain!</b>
            </>
          ) : (
            <>
              Tap the glowing center space to play the card. In a real match the same thing happens wherever a
              SAME or PLUS capture lands next to weaker enemy cards.
            </>
          )}
        </div>

        <div className="mt-4 flex flex-wrap justify-center gap-3">
          <button type="button" className="btn btn-blue text-xs sm:text-sm" onClick={reset}>
            Replay Demo
          </button>
          <button
            type="button"
            className="btn text-xs sm:text-sm"
            onClick={() => {
              sound.cancel();
              onClose();
            }}
          >
            Close
          </button>
        </div>

        <p className="mt-3 text-center text-[11px] text-cyan-200/90 italic">
          In real matches: hover or drag over an empty space with a card selected — a purple ⚡ glow means that
          placement would trigger a chain.
        </p>
      </div>
    </div>
  );
}