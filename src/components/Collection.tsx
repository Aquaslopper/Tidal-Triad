import { useMemo, useState } from 'react';
import { CARDS, OPPONENTS, STARTER_DECK } from '../game/cards';
import { SHORE_FINDS } from '../game/exploration';
import type { CardDef } from '../game/types';
import { sound } from '../game/sound';
import Card from './Card';
import GameBackground from './GameBackground';

interface Props {
  collection: string[];
  seen: string[];
  visited: string[];
  onBack: () => void;
}

const ELEMENTS: { id: string; label: string; icon: string }[] = [
  { id: 'all', label: 'All', icon: '✦' },
  { id: 'water', label: 'Water', icon: '💧' },
  { id: 'fire', label: 'Fire', icon: '🔥' },
  { id: 'thunder', label: 'Thunder', icon: '⚡' },
  { id: 'ice', label: 'Ice', icon: '❄️' },
  { id: 'holy', label: 'Holy', icon: '✨' },
  { id: 'wind', label: 'Wind', icon: '🍃' },
  { id: 'earth', label: 'Earth', icon: '🪨' },
];

function sourceFor(card: CardDef) {
  const find = SHORE_FINDS.find((stop) => stop.rewardId === card.id);
  if (find) return `Explore ${find.name} on the Island Map`;
  if (STARTER_DECK.includes(card.id)) return 'Starter cards / beach rivals';
  const rival = OPPONENTS.find((opp) => opp.deck.includes(card.id));
  if (rival) return `Win from ${rival.name} on the Island Map`;
  const rematch = OPPONENTS.find((opp) => opp.rematchDeck?.includes(card.id));
  return rematch ? `Win from ${rematch.name} in a rare rematch` : 'Explore the island';
}

const SORTED_CARDS = [...CARDS].sort((a, b) => a.level - b.level);
const CARD_SOURCES = new Map(CARDS.map((card) => [card.id, sourceFor(card)]));

function CardDetails({ card, known, copies }: { card: CardDef; known: boolean; copies: number }) {
  return (
    <div className="w-full flex flex-col items-center gap-3 text-center">
      <div className="text-[11px] font-bold uppercase tracking-widest text-amber-900">Card record</div>
      {known ? (
        <div className={copies ? '' : 'grayscale opacity-75'}>
          <Card card={card} owner="player" size="lg" showName interactive={false} />
        </div>
      ) : (
        <div className="card card-back card-player w-40 sm:w-48 md:w-56 aspect-[3/4] flex items-center justify-center text-6xl font-serif text-amber-200">?</div>
      )}
      <div>
        <div className="ps2-title text-xl sm:text-2xl font-bold text-stone-900">
          {known ? card.name : 'Undiscovered'}
        </div>
        {known && (
          <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-800 mt-1">
            Level {card.level} · {card.element} · {card.sphere} Sphere
          </div>
        )}
      </div>
      <p className="w-full bg-black/10 p-3 rounded text-sm italic font-serif text-stone-800 leading-relaxed">
        {known ? card.flavor : 'A card still waiting to be discovered along the coast.'}
      </p>
      <div className="w-full border-t border-stone-400/40 pt-2 text-xs text-stone-700">
        <div>{copies ? `${copies} in binder` : known ? 'Recorded, but no copy in binder' : 'Not yet found'}</div>
        <div className="mt-1 font-semibold">{CARD_SOURCES.get(card.id)}</div>
      </div>
    </div>
  );
}

export default function Collection({ collection, seen, visited, onBack }: Props) {
  const [sel, setSel] = useState<CardDef>(() => CARDS.find((card) => collection.includes(card.id)) ?? CARDS[0]);
  const [filterElem, setFilterElem] = useState<string>('all');
  const [filterLevel, setFilterLevel] = useState<number | 'all'>('all');
  const [missingOnly, setMissingOnly] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);

  const counts = useMemo(() => {
    const result: Record<string, number> = {};
    collection.forEach((id) => (result[id] = (result[id] ?? 0) + 1));
    return result;
  }, [collection]);
  const ownedCount = Object.keys(counts).length;
  const known = useMemo(() => new Set(seen), [seen]);

  const filtered = useMemo(() => SORTED_CARDS.filter((c) => {
    if (filterElem !== 'all' && c.element !== filterElem) return false;
    if (filterLevel !== 'all' && c.level !== filterLevel) return false;
    if (missingOnly && known.has(c.id)) return false;
    return true;
  }), [filterElem, filterLevel, missingOnly, known]);

  return (
    <div className="ps2-screen fade-in">
      <GameBackground theme="beach" showPyreflies />

      <div className="relative z-20 h-full flex flex-col p-3 sm:p-5 gap-3">
        {/* Top Bar */}
        <div className="win px-4 py-2.5 flex flex-wrap justify-between items-center gap-2 shadow-xl">
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <span className="ps2-title text-2xl sm:text-3xl text-amber-200">Card Binder</span>
            <span className="text-xs sm:text-sm text-cyan-200 bg-black/40 px-3 py-1 rounded border border-white/20">
              Archive: <b>{known.size}</b> / {CARDS.length}
            </span>
            <span className="text-xs sm:text-sm text-cyan-200 bg-black/40 px-3 py-1 rounded border border-white/20">
              Binder: {ownedCount} types · Shore finds: {visited.length}/{SHORE_FINDS.length}
            </span>
          </div>
          <button
            className="btn btn-blue text-sm"
            onClick={() => {
              sound.cancel();
              onBack();
            }}
          >
            Back
          </button>
        </div>

        {/* Filter bar */}
        <div className="win px-3 py-2 flex flex-wrap gap-2 items-center text-xs">
          <span className="text-amber-200 font-bold uppercase tracking-wider">Element:</span>
          {ELEMENTS.map((elem) => (
            <button
              key={elem.id}
              onClick={() => {
                sound.cursor();
                setFilterElem(elem.id);
              }}
              className={`px-2 py-0.5 rounded transition-all ${
                filterElem === elem.id
                  ? 'bg-amber-400 text-stone-900 font-bold shadow'
                  : 'bg-black/40 text-cyan-100 hover:bg-white/10'
              }`}
            >
              {elem.icon} {elem.label}
            </button>
          ))}

          <span className="text-amber-200 font-bold uppercase tracking-wider ml-auto">Level:</span>
          {(['all', 1, 2, 3, 4, 5, 6, 7, 8] as const).map((lvl) => (
            <button
              key={String(lvl)}
              onClick={() => {
                sound.cursor();
                setFilterLevel(lvl);
              }}
              className={`px-2 py-0.5 rounded transition-all ${
                filterLevel === lvl
                  ? 'bg-amber-400 text-stone-900 font-bold shadow'
                  : 'bg-black/40 text-cyan-100 hover:bg-white/10'
              }`}
            >
              {lvl === 'all' ? 'All' : `L${lvl}`}
            </button>
          ))}
          <button
            onClick={() => { sound.cursor(); setMissingOnly((value) => !value); }}
            aria-pressed={missingOnly}
            className={`px-2 py-0.5 rounded ${missingOnly ? 'bg-amber-400 text-stone-900 font-bold' : 'bg-black/40 text-cyan-100 hover:bg-white/10'}`}
          >
            Missing only
          </button>
        </div>

        {/* Unseen cards stay face-down, while the archive remembers lost cards. */}
        <div className="flex-1 flex gap-4 min-h-0">
          <div className="win flex-1 min-w-0 p-3 overflow-y-auto">
            <div className="binder-grid">
              {filtered.map((card) => {
                const copies = counts[card.id] ?? 0;
                const discovered = known.has(card.id);
                return (
                  <button
                    type="button"
                    key={card.id}
                    aria-label={discovered ? `${card.name}, ${copies} in binder` : `Undiscovered card, ${CARD_SOURCES.get(card.id)}`}
                    className={`relative min-w-0 text-left focus-visible:outline-2 focus-visible:outline-amber-300 ${sel.id === card.id ? 'ring-2 ring-amber-300' : ''}`}
                    onClick={() => { sound.cursor(); setSel(card); setDetailOpen(true); }}
                  >
                    {discovered ? (
                      <div className={copies ? '' : 'grayscale opacity-65'}>
                        <Card card={card} owner="player" size="binder" showName interactive={false} />
                      </div>
                    ) : (
                      <div className="card card-back card-player w-full aspect-[3/4] flex items-center justify-center text-3xl font-serif text-amber-200">?</div>
                    )}
                    {copies > 0 && (
                      <span className="absolute -bottom-1 -right-1 bg-amber-400 text-black font-bold text-[11px] px-1.5 rounded border border-white">x{copies}</span>
                    )}
                    {discovered && !copies && (
                      <span className="absolute bottom-1 inset-x-1 text-center bg-black/80 text-amber-100 text-[10px]">Archived</span>
                    )}
                  </button>
                );
              })}
            </div>
            {filtered.length === 0 && (
              <div className="text-center py-16 text-cyan-200 italic font-serif">No cards match this filter.</div>
            )}
          </div>

          <aside className="win-sand hidden lg:block w-72 xl:w-80 p-4 overflow-y-auto shrink-0 border-4 border-[#fff1bd]">
            <CardDetails card={sel} known={known.has(sel.id)} copies={counts[sel.id] ?? 0} />
          </aside>
        </div>
      </div>

      {detailOpen && (
        <div className="lg:hidden absolute inset-0 z-[70] bg-black/70 p-3 flex items-center justify-center" onClick={() => setDetailOpen(false)}>
          <div className="win-sand w-full max-w-sm max-h-[94dvh] overflow-y-auto p-4" role="dialog" aria-modal="true" aria-label="Card record" onClick={(event) => event.stopPropagation()}>
            <CardDetails card={sel} known={known.has(sel.id)} copies={counts[sel.id] ?? 0} />
            <button className="btn btn-blue text-sm mt-4 w-full" onClick={() => setDetailOpen(false)}>Close</button>
          </div>
        </div>
      )}
    </div>
  );
}
