import { memo } from 'react';
import type { CardDef, Owner, ElementType } from '../game/types';
import { rankLabel } from '../game/logic';

interface Props {
  card: CardDef;
  owner: Owner;
  flipped?: boolean;
  selected?: boolean;
  onClick?: () => void;
  size?: 'sm' | 'md' | 'hand' | 'binder' | 'board' | 'lg' | 'xl';
  hidden?: boolean;
  showName?: boolean;
  interactive?: boolean;
  /** Element of the board tile this card occupies; adjusts displayed ranks. */
  tileElement?: ElementType;
}

export const ELEMENT_ICONS: Record<ElementType, { icon: string; color: string; label: string }> = {
  water: { icon: '💧', color: '#38bdf8', label: 'Water' },
  fire: { icon: '🔥', color: '#f87171', label: 'Fire' },
  thunder: { icon: '⚡', color: '#facc15', label: 'Thunder' },
  ice: { icon: '❄️', color: '#a5f3fc', label: 'Ice' },
  holy: { icon: '✨', color: '#fef08a', label: 'Holy' },
  wind: { icon: '🍃', color: '#86efac', label: 'Wind' },
  earth: { icon: '🪨', color: '#fdba74', label: 'Earth' },
  none: { icon: '', color: '#ffffff', label: '' },
};

export const SPHERE_COLORS: Record<string, string> = {
  Power: '#ef4444',
  Mana: '#8b5cf6',
  Speed: '#10b981',
  Ability: '#f59e0b',
  Fayth: '#eab308',
};

function Card({
  card,
  owner,
  flipped,
  selected,
  onClick,
  size = 'md',
  hidden,
  showName,
  interactive = true,
  tileElement,
}: Props) {
  const sizeClasses = {
    sm: 'w-20 md:w-24 text-xs aspect-[3/4]',
    md: 'w-24 sm:w-28 md:w-32 lg:w-36 text-sm aspect-[3/4]',
    hand: 'w-full h-full text-[clamp(11px,1.5vw,18px)] aspect-[3/4]',
    binder: 'w-full text-sm aspect-[3/4]',
    board: 'w-full h-full text-[clamp(13px,1.8vw,24px)] aspect-[3/4]',
    lg: 'w-40 sm:w-48 md:w-56 text-lg aspect-[3/4]',
    xl: 'w-52 sm:w-64 md:w-72 text-xl aspect-[3/4]',
  }[size];

  if (hidden) {
    return (
      <div
        className={`card card-back card-enemy ${sizeClasses} shadow-lg transition-transform ${
          onClick && interactive ? 'cursor-pointer hover:scale-105' : ''
        }`}
      >
        <div className="absolute inset-0 flex flex-col items-center justify-center p-2">
          <div className="w-8 h-8 md:w-12 md:h-12 rounded-full border-2 border-amber-300/60 bg-amber-900/40 flex items-center justify-center text-amber-200 font-serif font-bold text-lg shadow-inner">
            ✦
          </div>
          <div className="text-[10px] md:text-xs text-amber-200/70 font-serif tracking-widest mt-1 uppercase">
            Spira
          </div>
        </div>
      </div>
    );
  }

  const [t, r, b, l] = card.ranks;
  // Elemental tiles raise matching cards by 1 and weaken others by 1 (FF8 rule).
  const bonus = tileElement ? (card.element === tileElement ? 1 : -1) : 0;
  const elem = card.element ? ELEMENT_ICONS[card.element] : null;
  const isHighLevel = card.level >= 6;
  const rankSize = size === 'lg' || size === 'xl' ? 'text-[1.15em]' : 'text-[0.85em]';
  const rankWidth = size === 'hand' ? 'w-[50%]' : 'w-[40%]';

  return (
    <div
      onClick={onClick}
      className={`card ${
        owner === 'player' ? 'card-player' : 'card-enemy'
      } ${sizeClasses} ${flipped ? 'card-flip' : ''} ${selected ? 'card-selected' : ''} ${
        onClick && interactive ? 'cursor-pointer hover:brightness-110 hover:-translate-y-1' : ''
      } ${isHighLevel ? 'ring-2 ring-amber-300/80 shadow-[0_0_15px_rgba(250,204,21,0.5)]' : ''} transition-all duration-150`}
    >
      {/* 3D Creature Render with filter variations */}
      <img
        src={`./img/${card.art}.jpg`}
        alt={card.name}
        className="pix w-full h-full object-cover"
        style={{ filter: card.filter || undefined }}
        draggable={false}
        loading={size === 'binder' ? 'lazy' : undefined}
        decoding="async"
      />

      {/* Ownership tint: a strong, glanceable color wash over the art */}
      <div
        className={`absolute inset-0 pointer-events-none ${owner === 'player' ? 'card-tint-player' : 'card-tint-enemy'}`}
        aria-hidden="true"
      />

      {/* Light vignette only, so the creature render stays readable */}
      <div className="absolute inset-0 bg-gradient-to-b from-black/20 via-transparent to-black/30 pointer-events-none" />

      {/* Ranks Cross (classic Triple Triad layout) with darkened backing */}
      <div className={`absolute left-1 top-1 aspect-square pointer-events-none rank-quadrant ${rankWidth}`}>
        <span className={`card-rank rank-top ${rankSize}`}>
          {rankLabel(t + bonus)}
        </span>
        <span className={`card-rank rank-right ${rankSize}`}>
          {rankLabel(r + bonus)}
        </span>
        <span className={`card-rank rank-bottom ${rankSize}`}>
          {rankLabel(b + bonus)}
        </span>
        <span className={`card-rank rank-left ${rankSize}`}>
          {rankLabel(l + bonus)}
        </span>
      </div>

      {/* Element Badge */}
      {elem && elem.icon && (
        <div
          className={`absolute rounded-full bg-black/70 border border-white/60 flex items-center justify-center shadow-md ${size === 'hand' ? 'right-0.5 bottom-5 w-3.5 h-3.5 text-[8px]' : 'right-1 top-1 w-4 h-4 sm:w-5 sm:h-5 md:w-6 md:h-6 text-[9px] sm:text-xs'}`}
          title={`Element: ${elem.label}`}
        >
          {elem.icon}
        </div>
      )}

      {/* Sphere Type & Level Pip */}
      <div className={`absolute left-1 bottom-1 flex items-center gap-0.5 bg-black/60 rounded border border-white/25 font-bold ${size === 'hand' ? 'px-1 py-0 text-[0.6em]' : 'px-1.5 py-0.5 text-[0.65em] md:text-[0.7em]'}`}>
        {card.sphere && (
          <span
            className="w-1.5 h-1.5 rounded-full inline-block"
            style={{ background: SPHERE_COLORS[card.sphere] || '#fff' }}
            title={`${card.sphere} Sphere`}
          />
        )}
        <span className="text-amber-200">★{card.level}</span>
      </div>

      {/* Card Name */}
      {showName && (
        <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/95 via-black/80 to-transparent text-center text-[0.68em] md:text-[0.72em] py-0.5 truncate px-1 border-t border-white/20 font-serif text-amber-100">
          {card.name}
        </div>
      )}

      {/* High-level Fayth Shimmer */}
      {isHighLevel && (
        <div className="absolute inset-0 pointer-events-none bg-gradient-to-tr from-amber-400/10 via-transparent to-amber-200/20 mix-blend-overlay" />
      )}
    </div>
  );
}

export default memo(Card);
