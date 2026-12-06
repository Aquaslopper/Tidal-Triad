import { useState } from 'react';
import { CARD_MAP, OPPONENTS } from '../game/cards';
import { applyDifficulty, DIFFICULTIES, type Difficulty } from '../game/difficulty';
import { canExplore, SHORE_FINDS, type ShoreFind } from '../game/exploration';
import { describeRules } from '../game/logic';
import type { Opponent } from '../game/types';
import { sound } from '../game/sound';
import Pyreflies from './Pyreflies';
import Card from './Card';

interface Props {
  defeated: string[];
  visited: string[];
  collection: string[];
  onChallenge: (o: Opponent, rematch: boolean, difficulty: Difficulty) => void;
  onCollectFind: (find: ShoreFind) => void;
  onBack: () => void;
  onOpenStory?: () => void;
}

const STYLE_DESC: Record<string, string> = {
  rookie: 'Plays casually. Learning the ropes of the island game.',
  greedy: 'Aggressively snatches any open flip immediately.',
  defender: 'Protects open vulnerabilities and balances perimeter.',
  tactician: 'Calculates counter-replies and looks ahead.',
};

export default function MapScreen({ defeated, visited, collection, onChallenge, onCollectFind, onBack, onOpenStory }: Props) {
  const [mode, setMode] = useState<'rivals' | 'shore'>('rivals');
  const [sel, setSel] = useState<Opponent | null>(null);
  const [selectedFind, setSelectedFind] = useState<ShoreFind | null>(null);
  const [difficulty, setDifficulty] = useState<Difficulty>('normal');

  // Live preview of how the chosen difficulty reshapes this rival.
  const applied = sel ? applyDifficulty(sel.rules, sel.style, difficulty) : null;
  const tierDesc = DIFFICULTIES.find((tier) => tier.key === difficulty)?.desc ?? '';

  return (
    <div className="ps2-screen fade-in">
      {/* World Map Backdrop */}
      <img
        src="./img/map-island.jpg"
        className="pix absolute inset-0 w-full h-full object-cover"
        alt="Island Map"
      />
      <div className="absolute inset-0 bg-gradient-to-b from-[#06324f]/25 via-transparent to-[#06324f]/45" />
      <Pyreflies count={25} colorScheme="tropical" speed={0.4} />

      <div className="relative z-20 h-full flex flex-col">
        {/* Top Header — in normal flow (not absolute) so map pins can never
            slide behind it; the pin layer below only gets the space left over. */}
        <div className="relative z-30 shrink-0 mx-3 mt-3 sm:mx-5 sm:mt-5 win px-3 sm:px-4 py-2.5 flex flex-wrap justify-between items-center shadow-xl gap-2">
          <span className="ps2-title text-xl sm:text-3xl text-amber-200">Spira Archipelago Map</span>
          <div className="flex items-center gap-2 text-xs">
            <button
              className={`px-2.5 py-1 border rounded ${mode === 'rivals' ? 'bg-amber-300 text-blue-950 border-white font-bold' : 'bg-blue-950/70 text-cyan-100 border-white/30'}`}
              onClick={() => { sound.cursor(); setMode('rivals'); }}
              aria-pressed={mode === 'rivals'}
            >
              Rivals {defeated.length}/{OPPONENTS.length}
            </button>
            <button
              className={`px-2.5 py-1 border rounded ${mode === 'shore' ? 'bg-amber-300 text-blue-950 border-white font-bold' : 'bg-blue-950/70 text-cyan-100 border-white/30'}`}
              onClick={() => { sound.cursor(); setMode('shore'); }}
              aria-pressed={mode === 'shore'}
            >
              Explore {visited.length}/{SHORE_FINDS.length}
            </button>
          </div>
          <div className="flex items-center gap-2">
            {onOpenStory && (
              <button
                className="btn text-xs sm:text-sm !py-1.5"
                onClick={() => {
                  sound.select();
                  onOpenStory();
                }}
              >
                📖 Story Log ({defeated.length + visited.length})
              </button>
            )}
            <button
              className="btn btn-blue text-xs sm:text-sm !py-1.5"
              onClick={() => {
                sound.cancel();
                onBack();
              }}
            >
              Back
            </button>
          </div>
        </div>

        {/* Pin layer: fills only the area below the header, so no pin
            (or shore marker) can ever be hidden behind the banner. */}
        <div className="relative flex-1 min-h-0">
        {/* Opponent Pins on Map */}
        {mode === 'rivals' && OPPONENTS.map((o, i) => {
          const locked = i > 0 && !defeated.includes(OPPONENTS[i - 1].id);
          const done = defeated.includes(o.id);
          return (
            <button
              key={o.id}
              data-pin={o.id}
              disabled={locked}
              onMouseEnter={() => {
                if (!locked) sound.cursor();
              }}
              onClick={() => {
                if (!locked) {
                  sound.select();
                  setDifficulty('normal');
                  setSel(o);
                }
              }}
              className={`absolute z-10 pin transition-transform hover:scale-110 active:scale-95 focus-visible:outline-2 focus-visible:outline-amber-300 ${locked ? 'pointer-events-none' : ''}`}
              style={{ left: `${o.x}%`, top: `${o.y}%` }}
            >
              <div className="flex flex-col items-center">
                <div
                  className={`w-11 h-11 sm:w-14 sm:h-14 rounded-full border-3 sm:border-4 border-white flex items-center justify-center text-xl sm:text-2xl shadow-[0_4px_10px_rgba(0,0,0,0.6)] ${
                    locked
                      ? 'grayscale brightness-50 opacity-70 cursor-not-allowed'
                      : done
                      ? 'ring-4 ring-amber-300 ring-offset-1'
                      : 'animate-pulse'
                  }`}
                  style={{ background: o.color }}
                >
                  {locked ? '🔒' : done ? '★' : o.avatarIcon || '!'}
                </div>
                <div className="win-sand px-2 py-0.5 text-[10px] sm:text-xs font-bold mt-1 whitespace-nowrap shadow-md">
                  {o.name}
                </div>
                <div className="text-[9px] text-cyan-100 txt-shadow font-semibold">
                  {o.title}
                </div>
              </div>
            </button>
          );
        })}

        {mode === 'shore' && SHORE_FINDS.map((find) => {
          const unlocked = canExplore(find, defeated);
          const found = visited.includes(find.id);
          const recoverable = found && !collection.includes(find.rewardId);
          return (
            <button
              key={find.id}
              data-pin={find.id}
              type="button"
              disabled={!unlocked}
              aria-label={unlocked ? `Explore ${find.name}${found ? ', previously discovered' : ''}` : `${find.name} is locked`}
              title={unlocked ? find.name : 'Win the previous rival match to explore here'}
              onClick={() => { sound.select(); setSelectedFind(find); }}
              className={`absolute z-10 pin group focus-visible:outline-2 focus-visible:outline-amber-300 ${unlocked ? '' : 'pointer-events-none'}`}
              style={{ left: `${find.x}%`, top: `${find.y}%` }}
            >
              <span className={`block w-9 h-9 sm:w-11 sm:h-11 rotate-45 border-[3px] border-white shadow-[0_4px_12px_rgba(0,0,0,0.6)] transition-transform group-hover:scale-110 ${unlocked ? 'bg-[#ebb85d]' : 'bg-slate-500/70'}`}>
                <span className="block -rotate-45 leading-[30px] sm:leading-[38px] text-lg sm:text-xl text-[#184a72] font-serif font-bold">
                  {unlocked ? recoverable ? '+' : found ? 'o' : '*' : '?'}
                </span>
              </span>
              <span className="win-sand inline-block mt-3 px-2 py-0.5 text-[10px] sm:text-xs font-bold whitespace-nowrap shadow-md">
                {unlocked ? find.name : 'Uncharted shore'}
              </span>
            </button>
          );
        })}

        </div>

        {/* Opponent Challenge Dialog Modal */}
        {sel && (
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-4 z-40"
            onClick={() => {
              sound.cancel();
              setSel(null);
            }}
          >
            <div
              className="win p-5 sm:p-6 w-full max-w-lg max-h-[calc(100dvh-2rem)] overflow-y-auto fade-in border-4 border-amber-300 shadow-2xl"
              role="dialog"
              aria-modal="true"
              aria-label={`Challenge ${sel.name}`}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center gap-4 border-b border-white/20 pb-4">
                <div
                  className="w-16 h-16 sm:w-20 sm:h-20 rounded-full border-4 border-white text-3xl sm:text-4xl flex items-center justify-center shadow-lg shrink-0"
                  style={{ background: sel.color }}
                >
                  {sel.avatarIcon}
                </div>
                <div>
                  <div className="ps2-title text-2xl sm:text-3xl text-white font-bold">{sel.name}</div>
                  <div className="text-cyan-200 text-sm font-semibold">{sel.title}</div>
                  <div className="text-amber-300 text-xs mt-0.5 font-serif">📍 {sel.location}</div>
                </div>
              </div>

              {/* Slice of Life Dialogue */}
              <div className="mt-4 bg-black/40 p-3 rounded border border-white/20">
                <div className="text-[10px] uppercase font-bold tracking-widest text-cyan-300">Dialogue</div>
                <p className="italic text-amber-100 text-sm mt-1 leading-relaxed">“{sel.intro}”</p>
              </div>

              {/* Difficulty Selector */}
              <div className="mt-4">
                <div className="text-[10px] uppercase font-bold tracking-widest text-cyan-300 mb-1.5">Difficulty</div>
                <div className="flex gap-2" role="group" aria-label="Match difficulty">
                  {DIFFICULTIES.map((tier) => (
                    <button
                      key={tier.key}
                      type="button"
                      aria-pressed={difficulty === tier.key}
                      onClick={() => {
                        sound.cursor();
                        setDifficulty(tier.key);
                      }}
                      className={`flex-1 px-2 py-1.5 border-2 rounded text-xs sm:text-sm font-bold transition-colors ${
                        difficulty === tier.key
                          ? 'bg-amber-300 text-blue-950 border-white shadow'
                          : 'bg-blue-950/70 text-cyan-100 border-white/30 hover:border-white/70'
                      }`}
                    >
                      {tier.label}
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-amber-100/90 italic mt-1.5 leading-snug">{tierDesc}</p>
              </div>

              {/* Match Details */}
              <div className="mt-4 space-y-1.5 text-xs sm:text-sm">
                <div>
                  <span className="text-cyan-300 font-bold">Play Style:</span>{' '}
                  <span className="text-stone-200">{applied ? STYLE_DESC[applied.style] : STYLE_DESC[sel.style]}</span>
                </div>
                <div>
                  <span className="text-cyan-300 font-bold">Arena Rules:</span>{' '}
                  <span className="text-amber-200 font-bold">
                    {applied ? describeRules(applied.rules) : describeRules(sel.rules)}
                  </span>
                </div>
                <div>
                  <span className="text-cyan-300 font-bold">Match Stakes:</span>{' '}
                  <span className="text-stone-200">Winner claims 1 card from the loser's hand!</span>
                </div>
              </div>

              {defeated.includes(sel.id) && sel.rematchDeck && (
                <p className="mt-3 border-t border-white/20 pt-3 text-xs text-amber-200">
                  Rematch unlocked: a new rotation of cards awaits. Play again to find rare additions for your binder.
                </p>
              )}

              {/* Action Buttons */}
              <div className="mt-6 flex flex-wrap gap-3 justify-end">
                <button
                  className="btn btn-blue text-sm"
                  onClick={() => {
                    sound.cancel();
                    setSel(null);
                  }}
                >
                  Cancel
                </button>
                <button
                  className="btn btn-blue text-sm"
                  onClick={() => {
                    sound.select();
                    onChallenge(sel, false, difficulty);
                  }}
                >
                  {defeated.includes(sel.id) ? 'Classic Match' : 'Challenge Rival'}
                </button>
                {defeated.includes(sel.id) && sel.rematchDeck && (
                  <button
                    className="btn text-sm"
                    onClick={() => { sound.select(); onChallenge(sel, true, difficulty); }}
                  >
                    Rare Rematch
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {selectedFind && (
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-4 z-40"
            onClick={() => setSelectedFind(null)}
          >
            <div
              className="win p-5 sm:p-6 w-full max-w-lg max-h-[calc(100dvh-2rem)] overflow-y-auto fade-in border-4 border-amber-300 shadow-2xl"
              role="dialog"
              aria-modal="true"
              aria-label={selectedFind.name}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="text-[10px] tracking-[0.25em] uppercase text-cyan-200">Shore find / {selectedFind.region}</div>
              <h2 className="ps2-title text-3xl text-amber-200 mt-1">{selectedFind.name}</h2>
              <p className="win-sand p-4 mt-4 font-serif text-sm leading-relaxed">{selectedFind.story}</p>
              <div className="flex items-center gap-4 mt-5">
                <Card card={CARD_MAP[selectedFind.rewardId]} owner="player" size="sm" showName interactive={false} />
                <div className="text-sm text-amber-100 font-serif">
                  <div className="font-bold text-lg text-white">{CARD_MAP[selectedFind.rewardId].name}</div>
                  <p className="mt-1">
                    {!visited.includes(selectedFind.id)
                      ? 'A new card for your binder, found without a match.'
                      : collection.includes(selectedFind.rewardId)
                        ? 'Recorded in your journey. Your card is in the binder.'
                        : 'This card was lost in a match. You can find it here again.'}
                  </p>
                </div>
              </div>
              <div className="flex justify-end gap-3 mt-6">
                <button className="btn btn-blue text-sm" onClick={() => { sound.cancel(); setSelectedFind(null); }}>Close</button>
                {(!visited.includes(selectedFind.id) || !collection.includes(selectedFind.rewardId)) && (
                  <button className="btn text-sm" onClick={() => { sound.select(); onCollectFind(selectedFind); }}>
                    {visited.includes(selectedFind.id) ? 'Find again' : 'Add to binder'}
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
