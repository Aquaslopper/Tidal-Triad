import { useCallback, useEffect, useRef, useState } from 'react';
import { sound } from '../game/sound';
import { userMusic } from '../game/music';
import { reportStartupPhase, startupTimingEnabled } from '../game/startup';
import GameBackground from './GameBackground';

interface Props {
  onNav: (s: 'map' | 'free' | 'tutorial' | 'collection' | 'story' | 'options') => void;
  onReset: () => void;
  stats: { wins: number; losses: number; cards: number };
}

const ITEMS: { key: 'map' | 'free' | 'tutorial' | 'collection' | 'story' | 'options'; label: string; desc: string }[] = [
  { key: 'map', label: 'Island Map', desc: 'Journey across Spira and challenge legendary rivals' },
  { key: 'free', label: 'Free Game', desc: 'Casual beach match with your chosen 5 cards & custom rules' },
  { key: 'collection', label: 'Card Binder', desc: 'Archive all 60 cards, even those lost in a match' },
  { key: 'story', label: 'Pilgrimage Chronicles', desc: 'Slice-of-life tales & memories from the journey' },
  { key: 'tutorial', label: 'How to Play', desc: 'Rules, SAME / PLUS combos, and practice match' },
  { key: 'options', label: 'Options', desc: 'Volume, display, and save backups' },
];

export default function StartScreen({ onNav, onReset, stats }: Props) {
  const [hover, setHover] = useState(0);
  const [muted, setMuted] = useState(sound.muted);
  const [ambientOn, setAmbientOn] = useState(sound.ambientPlaying);
  const [timingEnabled] = useState(startupTimingEnabled);
  const imageReported = useRef(false);

  useEffect(() => {
    if (!timingEnabled) return;
    const frame = requestAnimationFrame(() => reportStartupPhase('title-rendered'));
    return () => cancelAnimationFrame(frame);
  }, [timingEnabled]);

  const handleTitleImageLoad = useCallback(() => {
    if (imageReported.current) return;
    imageReported.current = true;
    reportStartupPhase('title-background-loaded');
  }, []);

  const toggleSound = () => {
    const isMuted = sound.toggleMute();
    userMusic.setMuted(isMuted);
    setMuted(isMuted);
  };

  const toggleOceanAmbient = () => {
    if (ambientOn) {
      sound.stopOceanAmbient();
      setAmbientOn(false);
    } else {
      sound.startOceanAmbient();
      setAmbientOn(sound.ambientPlaying);
    }
  };

  return (
    <div className="ps2-screen start-screen fade-in">
      <div className="relative min-h-full">
        <GameBackground
          theme="beach"
          image="./img/bg-title.jpg"
          showPyreflies
          onImageLoad={timingEnabled ? handleTitleImageLoad : undefined}
        />

        <div className="relative z-20 min-h-[100dvh] flex flex-col items-center justify-between p-4 sm:p-6">
        <div className="w-full max-w-xl flex justify-between items-center text-xs text-amber-200">
          <div className="flex items-center gap-2">
            <button
              onClick={toggleSound}
              className="win px-2.5 py-1 text-xs hover:bg-white/10 flex items-center gap-1.5"
              title="Mute or unmute all sound"
            >
              <span>{muted ? '🔇' : '🔊'}</span>
              <span>{muted ? 'Sound Off' : 'Sound On'}</span>
            </button>
            <button
              onClick={toggleOceanAmbient}
              className={`win px-2.5 py-1 text-xs hover:bg-white/10 flex items-center gap-1.5 ${
                ambientOn ? 'border-cyan-300 text-cyan-200 shadow-[0_0_8px_rgba(30,200,255,0.4)]' : ''
              }`}
              title="Toggle synthesized ocean surf ambient"
            >
              <span>🌊</span>
              <span>{ambientOn ? 'Surf Sound: On' : 'Surf Sound: Off'}</span>
            </button>
          </div>

          <div className="text-amber-300/80 font-serif italic text-right hidden sm:block">
            “Listen to my story. This may be our last chance.”
          </div>
        </div>

        <div className="text-center my-auto">
          <div className="ps2-title text-amber-200 text-base sm:text-lg tracking-[0.35em] uppercase font-semibold">
            Archipelago of Spira
          </div>
          <h1 className="ps2-title text-5xl sm:text-7xl md:text-8xl font-black text-white mt-1 shine tracking-wider">
            TIDAL <span className="text-amber-300">TRIAD</span>
          </h1>
          <div className="text-cyan-100 txt-shadow mt-2 text-sm sm:text-base italic font-serif">
            A PS2-Era Beach Card Pilgrimage · Same, Plus &amp; Combo Rules
          </div>
        </div>

        <div className="win p-4 sm:p-5 w-full max-w-lg border-4 border-amber-300 shadow-2xl">
          <div className="space-y-1">
            {ITEMS.map((it, i) => (
              <button
                key={it.key}
                onMouseEnter={() => {
                  setHover(i);
                  sound.cursor();
                }}
                onClick={() => {
                  sound.select();
                  void userMusic.play().catch(() => { /* User can start music from Options if playback was blocked. */ });
                  onNav(it.key);
                }}
                className={`w-full flex items-center gap-3 px-3 py-2 text-left rounded transition-all ${
                  hover === i ? 'bg-amber-400/20 shadow-inner' : 'hover:bg-white/5'
                }`}
              >
                <span className={`w-5 text-amber-300 font-bold text-lg ${hover === i ? 'cursor-hand' : 'opacity-0'}`}>
                  ▶
                </span>
                <div className="flex-1">
                  <div className="font-serif text-lg sm:text-xl text-white txt-shadow font-bold leading-tight">
                    {it.label}
                  </div>
                  <div className="text-[11px] sm:text-xs text-cyan-200 opacity-90">{it.desc}</div>
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="win-sand px-4 py-2 text-xs sm:text-sm flex flex-wrap gap-4 sm:gap-8 items-center justify-center rounded-lg shadow-md mt-3">
          <span>Wins: <b className="text-emerald-800 text-base">{stats.wins}</b></span>
          <span>Losses: <b className="text-rose-800 text-base">{stats.losses}</b></span>
          <span>Cards in Binder: <b className="text-blue-900 text-base">{stats.cards}</b></span>
          <button
            onClick={() => {
              sound.cancel();
              onReset();
            }}
            className="underline text-red-800 text-xs hover:text-red-950 font-semibold ml-2"
          >
            Reset Memory Card
          </button>
        </div>
        </div>
      </div>
    </div>
  );
}
