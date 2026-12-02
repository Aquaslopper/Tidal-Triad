import { useState } from 'react';
import { CARD_MAP, OPPONENTS } from '../game/cards';
import { SHORE_FINDS } from '../game/exploration';
import { sound } from '../game/sound';
import GameBackground from './GameBackground';

interface Props {
  defeated: string[];
  visited: string[];
  onBack: () => void;
}

const PROLOGUE = {
  title: 'Prologue: “Listen to my story.”',
  location: 'Besaid Beach, Morning',
  text: `“Listen to my story. This may be our last chance.”

The warm sea breeze carried the scent of salty tide and sweet crushed starfruit. We sat beneath the palm trees, watching sunlight dance across the water. We had traveled so far across the islands—past Kilika’s swaying stilt-houses, across the sunlit Blitz arenas of Luca, through the shoals and into the quiet stone cloisters of the Fayth.

Everywhere we went, people played Tidal Triad. In the shadow of colossal threats, in between dangerous pilgrimages, this game brought laughter back to the beaches. When you hold five cards in your hand, listening to the waves break against the reef, the worries of the world wash away with the outgoing tide.`,
};

export default function StoryChronicles({ defeated, visited, onBack }: Props) {
  const [selectedIdx, setSelectedIdx] = useState(0);

  const chapters = [
    {
      id: 'prologue',
      title: PROLOGUE.title,
      location: PROLOGUE.location,
      text: PROLOGUE.text,
      unlocked: true,
      author: 'Tidan · Ace Forward',
    },
    ...OPPONENTS.map((o) => ({
      id: o.id,
      title: o.chapterTitle || o.name,
      location: o.location,
      text: o.chapterStory || o.intro,
      unlocked: defeated.includes(o.id),
      author: `${o.name} (${o.title})`,
    })),
    ...SHORE_FINDS.map((find) => ({
      id: find.id,
      title: `Coast note: ${find.name}`,
      location: find.region,
      text: `${find.story}\n\nTucked into the journey's binder: ${CARD_MAP[find.rewardId].name}.`,
      unlocked: visited.includes(find.id),
      author: 'Your travel notes',
    })),
  ];

  const current = chapters[selectedIdx] || chapters[0];

  return (
    <div className="ps2-screen fade-in">
      <GameBackground theme="beach" showPyreflies />

      <div className="relative z-20 h-full flex flex-col p-3 sm:p-6 gap-3">
        {/* Header */}
        <div className="win px-4 py-2.5 flex flex-wrap justify-between items-center gap-2 shadow-xl">
          <div>
            <span className="ps2-title text-2xl sm:text-3xl text-amber-200">Pilgrimage Chronicles</span>
            <span className="ml-3 text-cyan-200 text-xs sm:text-sm">
              {defeated.length}/{OPPONENTS.length} rival tales · {visited.length}/{SHORE_FINDS.length} coast notes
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

        {/* Content Body */}
        <div className="flex-1 flex flex-col md:flex-row gap-4 min-h-0">
          {/* Chapter Select List */}
          <div className="win w-full md:w-80 max-h-40 md:max-h-none p-3 overflow-y-auto space-y-1.5 shrink-0">
            <div className="text-[10px] text-cyan-200 uppercase font-bold tracking-widest px-2 py-1">
              Select Chapter
            </div>
            {chapters.map((ch, i) => (
              <button
                key={ch.id}
                onClick={() => {
                  if (ch.unlocked) {
                    sound.cursor();
                    setSelectedIdx(i);
                  }
                }}
                disabled={!ch.unlocked}
                className={`w-full text-left p-2.5 rounded transition-all flex items-start gap-2.5 ${
                  selectedIdx === i
                    ? 'bg-amber-400/30 border border-amber-300 shadow-[0_0_12px_rgba(255,200,50,0.4)]'
                    : ch.unlocked
                    ? 'hover:bg-white/10 border border-transparent'
                    : 'opacity-45 grayscale cursor-not-allowed border border-transparent'
                }`}
              >
                <span className="text-amber-300 font-bold text-sm mt-0.5">
                  {ch.unlocked ? (selectedIdx === i ? '▶' : '✦') : '🔒'}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="font-serif text-sm text-white truncate font-semibold">
                    {ch.unlocked ? ch.title : 'Undiscovered Tale'}
                  </div>
                  <div className="text-[11px] text-cyan-200 truncate">
                    {ch.unlocked ? ch.location : i > OPPONENTS.length ? 'Explore the island to unlock' : 'Defeat rival to unlock'}
                  </div>
                </div>
              </button>
            ))}
          </div>

          {/* Reading Window */}
          <div className="win-sand flex-1 min-h-0 p-5 sm:p-8 overflow-y-auto rounded-lg shadow-2xl flex flex-col justify-between border-4 border-[#fff1bd]">
            <div>
              <div className="flex items-center justify-between border-b border-amber-900/20 pb-3">
                <div>
                  <div className="ps2-title text-2xl sm:text-3xl font-bold text-stone-900">
                    {current.title}
                  </div>
                  <div className="text-xs sm:text-sm text-amber-800 font-serif italic mt-0.5">
                    📍 {current.location} · Recorded by {current.author}
                  </div>
                </div>
                <div className="text-3xl opacity-80">📖</div>
              </div>

              <div className="mt-5 space-y-4 text-stone-900 font-serif text-sm sm:text-base leading-relaxed whitespace-pre-line">
                {current.text}
              </div>
            </div>

            <div className="mt-6 pt-3 border-t border-amber-900/20 flex items-center justify-between text-xs text-stone-600 italic">
              <span>“As long as the tide turns, our stories stay alive on this beach.”</span>
              <span>Spira Pilgrimage Log</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
