import { useCallback, useMemo, useState } from 'react';
import { CARD_MAP } from '../game/cards';
import type { CardDef, Rules } from '../game/types';
import { sound } from '../game/sound';
import Card from './Card';
import GameBackground from './GameBackground';
import MatchSettings from './MatchSettings';

interface Props {
  collection: string[];
  title: string;
  /**
   * When provided (Free Game), picking "Ready to Play" opens the match settings
   * window on top of the deck picker instead of starting the match right away.
   */
  matchRules?: { opponentName: string; initialRules: Rules };
  onConfirm: (deck: CardDef[], rules?: Rules) => void;
  onBack: () => void;
}

export default function DeckPicker({ collection, title, matchRules, onConfirm, onBack }: Props) {
  const [picked, setPicked] = useState<number[]>([]);
  const [showRules, setShowRules] = useState(false);

  const toggle = useCallback((i: number) => {
    sound.cursor();
    setPicked((p) => {
      if (p.includes(i)) {
        return p.filter((x) => x !== i);
      }
      if (p.length < 5) {
        return [...p, i];
      }
      return p;
    });
  }, []);
  const toggleHandlers = useMemo(() => collection.map((_, i) => () => toggle(i)), [collection, toggle]);

  const autoSelectBest = () => {
    sound.select();
    // Sort indices by card level descending, pick top 5
    const sortedIndices = collection
      .map((id, index) => ({ id, index, card: CARD_MAP[id] }))
      .filter((x) => Boolean(x.card))
      .sort((a, b) => b.card.level - a.card.level || (b.card.ranks[0] + b.card.ranks[1] + b.card.ranks[2] + b.card.ranks[3]) - (a.card.ranks[0] + a.card.ranks[1] + a.card.ranks[2] + a.card.ranks[3]))
      .slice(0, 5)
      .map((x) => x.index);

    setPicked(sortedIndices);
  };

  return (
    <div className="ps2-screen fade-in">
      <GameBackground theme="beach" showPyreflies />

      <div className="relative z-20 h-full flex flex-col p-3 sm:p-5 gap-3">
        {/* Top Header */}
        <div className="win px-4 py-2.5 flex flex-wrap justify-between items-center shadow-xl gap-2">
          <div>
            <span className="ps2-title text-2xl sm:text-3xl text-amber-200">{title}</span>
            <span className="ml-3 text-xs sm:text-sm text-cyan-200 bg-black/40 px-3 py-1 rounded border border-white/20">
              Deck: <b className="text-amber-300">{picked.length}</b> / 5 Cards Picked
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              className="btn btn-blue text-xs sm:text-sm !py-1.5"
              onClick={autoSelectBest}
            >
              Auto Best 5
            </button>
            <button
              className="btn btn-blue text-xs sm:text-sm !py-1.5"
              onClick={() => {
                sound.cancel();
                onBack();
              }}
            >
              Back
            </button>
            <button
              className="btn text-xs sm:text-sm !py-1.5"
              disabled={picked.length !== 5}
              onClick={() => {
                sound.select();
                if (matchRules) {
                  setShowRules(true);
                  return;
                }
                onConfirm(picked.map((i) => CARD_MAP[collection[i]]));
              }}
            >
              Ready to Play
            </button>
          </div>
        </div>

        {/* Selected Deck Ribbon */}
        <div className="win-sand px-4 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="text-xs font-bold uppercase tracking-wider text-amber-900">
            Current Hand ({picked.length}/5):
          </div>
          <div className="flex w-full sm:w-auto min-w-0 gap-2 sm:gap-3 overflow-x-auto py-1">
            {Array.from({ length: 5 }).map((_, slotIdx) => {
              const cardIdx = picked[slotIdx];
              const card = cardIdx !== undefined ? CARD_MAP[collection[cardIdx]] : null;
              return (
                <div
                  key={slotIdx}
                  onClick={() => cardIdx !== undefined && toggle(cardIdx)}
                  className="w-16 h-20 sm:w-20 sm:h-26 shrink-0 border-2 border-dashed border-amber-800/40 rounded flex items-center justify-center cursor-pointer hover:border-amber-900 bg-white/20"
                >
                  {card ? (
                    <Card card={card} owner="player" size="hand" showName interactive={false} />
                  ) : (
                    <span className="text-amber-800/40 text-xs font-serif font-bold">Slot {slotIdx + 1}</span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Collection Grid for Selection */}
        <div className="win flex-1 p-3 sm:p-4 overflow-y-auto">
          <div className="text-xs text-cyan-200 mb-2 font-serif italic">
            Click any card below to add or remove it from your 5-card playing hand:
          </div>
          <div className="binder-grid">
            {collection.map((id, i) => {
              const c = CARD_MAP[id];
              if (!c) return null;
              const isPicked = picked.includes(i);
              return (
                <div key={id + i} className="relative">
                  <Card
                    card={c}
                    owner="player"
                    size="binder"
                    selected={isPicked}
                    onClick={toggleHandlers[i]}
                    showName
                  />
                  {isPicked && (
                    <div className="absolute top-1 left-1 bg-amber-400 text-stone-900 font-extrabold text-[10px] px-1.5 rounded-full border border-white shadow">
                      ✓
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Match settings window — Free Game only, after the five cards are picked */}
      {showRules && matchRules && (
        <MatchSettings
          opponentName={matchRules.opponentName}
          initialRules={matchRules.initialRules}
          onClose={() => setShowRules(false)}
          onStart={(rules) => onConfirm(picked.map((i) => CARD_MAP[collection[i]]), rules)}
        />
      )}
    </div>
  );
}
