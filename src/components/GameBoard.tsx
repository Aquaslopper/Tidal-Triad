import { useEffect, useMemo, useRef, useState } from 'react';
import type { Board, CardDef, Opponent, Owner } from '../game/types';
import { CARD_MAP } from '../game/cards';
import { placeCard, countOwned, DEFAULT_ELEMENTAL_BOARD, describeRules, type ElementalBoard, type PlaceResult } from '../game/logic';
import { chooseMove } from '../game/ai';
import { sound } from '../game/sound';
import type { MatchMode } from '../game/store';
import { pickMatchBackground } from '../game/backgrounds';
import Card, { ELEMENT_ICONS } from './Card';
import GameBackground, { type BgTheme } from './GameBackground';
import PyreflyBurst, { BURST_MAX_MS, type Burst } from './PyreflyBurst';
import Typewriter from './Typewriter';

interface Props {
  opponent: Opponent;
  playerDeck: CardDef[]; // exactly 5 cards
  collectionSize: number;
  mode: MatchMode;
  onFinish: (result: 'win' | 'lose' | 'draw', takenCard?: CardDef, lostCard?: CardDef) => void;
  onQuit: () => void;
}

function shuffle<T>(items: T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
const CARD_DRAG_TYPE = 'application/x-tidal-card';

function getOpponentTheme(oppId: string): BgTheme {
  switch (oppId) {
    case 'rikka':
      return 'blitz';
    case 'miyu':
      return 'moonflow';
    case 'yevu':
      return 'temple';
    case 'bakkum':
    case 'cheer':
      return 'beach';
    default:
      return 'beach';
  }
}

export default function GameBoard({ opponent, playerDeck, collectionSize, mode, onFinish, onQuit }: Props) {
  const [background] = useState(pickMatchBackground);
  const [board, setBoard] = useState<Board>(Array(9).fill(null));
  const [pHand, setPHand] = useState<CardDef[]>(playerDeck);
  const [rivalDeck] = useState<CardDef[]>(() => shuffle(opponent.deck).slice(0, 5).map((id) => CARD_MAP[id]));
  const [eHand, setEHand] = useState<CardDef[]>(rivalDeck);
  const [turn, setTurn] = useState<Owner>(() => (Math.random() < 0.5 ? 'player' : 'enemy'));
  const [sel, setSel] = useState<number | null>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dragOverCell, setDragOverCell] = useState<number | null>(null);
  const [previewCell, setPreviewCell] = useState<number | null>(null);
  const [lastPlacedCell, setLastPlacedCell] = useState<number | null>(null);
  const [previewCard, setPreviewCard] = useState<{ card: CardDef; owner: Owner }>(() => ({
    card: playerDeck[0],
    owner: 'player',
  }));
  const [bannerText, setBannerText] = useState<string | null>(null);
  const [dialogue, setDialogue] = useState<string>(opponent.intro);
  const [over, setOver] = useState<null | { result: 'win' | 'lose' | 'draw' }>(null);
  const [pick, setPick] = useState(false);
  const [lostCard, setLostCard] = useState<CardDef | null>(null);
  const [bursts, setBursts] = useState<Burst[]>([]);
  const burstSeq = useRef(0);
  const timers = useRef<number[]>([]);
  const kickoffPlayed = useRef(false);
  const cellRefs = useRef<(HTMLDivElement | null)[]>([]);
  const dragRects = useRef<(DOMRect | null)[] | null>(null);
  const dragRectFrame = useRef<number | null>(null);

  useEffect(() => {
    const invalidate = () => { dragRects.current = null; };
    window.addEventListener('resize', invalidate);
    window.addEventListener('scroll', invalidate, true);
    return () => {
      window.removeEventListener('resize', invalidate);
      window.removeEventListener('scroll', invalidate, true);
      if (dragRectFrame.current !== null) cancelAnimationFrame(dragRectFrame.current);
    };
  }, []);

  // FFX pyrefly dissolve: flipped cards burst into glowing motes.
  const spawnBurst = (cells: number[]) => {
    if (!cells.length) return;
    const id = ++burstSeq.current;
    setBursts((current) => [...current.slice(-3), { id, cells }]);
    // Derived from the real animation length; the old hardcoded 1100ms cut
    // the slowest motes off mid-flight.
    later(() => setBursts((current) => current.filter((b) => b.id !== id)), BURST_MAX_MS);
  };

  const later = (callback: () => void, delay: number) => {
    timers.current.push(window.setTimeout(callback, delay));
  };

  // SAME/PLUS banner, plus a dedicated chain banner whenever chain flips happen.
  const announceSpecial = (res: PlaceResult) => {
    if (res.flipped.length > 0) later(() => sound.flip(), 150);
    if (!res.special && res.chained === 0) return;
    later(() => (res.chained > 0 ? sound.chain() : sound.combo()), 300);
    const label = res.chained > 0
      ? `${res.special ? `${res.special.toUpperCase()} + ` : ''}${opponent.rules.chainAttack ? 'CHAIN ATTACK!' : 'COMBO!'}`
      : `${res.special!.toUpperCase()}!`;
    setBannerText(label);
    later(() => setBannerText(null), 1400);
  };

  useEffect(() => () => timers.current.forEach((id) => window.clearTimeout(id)), []);

  const theme = getOpponentTheme(opponent.id);
  // One shared elemental layout for the AI, both placements, and the tile UI.
  const elements: ElementalBoard = useMemo(
    () => opponent.rules.elemental ? DEFAULT_ELEMENTAL_BOARD : {},
    [opponent.rules.elemental],
  );
  const pScore = countOwned(board, 'player', pHand.length);
  const eScore = countOwned(board, 'enemy', eHand.length);
  const filled = board.filter(Boolean).length;
  const chainsPossible = Boolean(
    opponent.rules.chainAttack || (opponent.rules.combo && (opponent.rules.same || opponent.rules.plus)),
  );

  // Placement preview: while hovering or dragging over an empty space, show
  // which enemy cards would flip — and which flips come purely from a chain
  // reaction, so chain opportunities are visible before committing a card.
  const placementPreview = useMemo(() => {
    if (previewCell === null || sel === null || over || turn !== 'player') return null;
    const card = pHand[sel];
    if (!card || board[previewCell]) return null;
    const withCombo = placeCard(board, previewCell, card, 'player', opponent.rules, elements);
    const chains = new Set<number>();
    if (chainsPossible) {
      const plain = placeCard(board, previewCell, card, 'player', { ...opponent.rules, combo: false, chainAttack: false }, elements);
      withCombo.flipped.forEach((n) => {
        if (!plain.flipped.includes(n)) chains.add(n);
      });
    }
    return { flips: new Set(withCombo.flipped), chains };
  }, [board, previewCell, sel, over, turn, pHand, opponent.rules, elements, chainsPossible]);

  // Kickoff banner must clean up even if the player leaves during the coin toss.
  useEffect(() => {
    if (!kickoffPlayed.current) {
      sound.whistle();
      kickoffPlayed.current = true;
    }
    setBannerText(turn === 'player' ? 'You start!' : 'Rival starts!');
    const timer = window.setTimeout(() => setBannerText(null), 1800);
    return () => window.clearTimeout(timer);
    // A match is mounted fresh each time; changing turns should not restart the banner.
  }, []);

  // Enemy turn
  useEffect(() => {
    if (over || turn !== 'enemy' || filled >= 9) return;
    const timer = setTimeout(() => {
      const mv = chooseMove(opponent.style, board, eHand, pHand, opponent.rules, elements);
      const card = eHand[mv.handIndex];
      sound.placeCard();
      const res = placeCard(board, mv.cell, card, 'enemy', opponent.rules, elements);

      announceSpecial(res);
      spawnBurst([...res.flipped, mv.cell]);

      setBoard(res.board);
      setLastPlacedCell(mv.cell);
      later(() => setLastPlacedCell((cur) => (cur === mv.cell ? null : cur)), 420);
      setEHand(eHand.filter((_, i) => i !== mv.handIndex));

      if (res.chained > 0) {
        setDialogue(`${opponent.name}: “The chain keeps rolling — ${res.chained} more card(s) swept up by the tide!”`);
      } else if (res.flipped.length > 1) {
        setDialogue(`${opponent.name}: “That’s how we control the tide!”`);
      } else {
        setDialogue(`${opponent.name} plays ${card.name}.`);
      }
      setTurn('player');
    }, 1000);
    return () => clearTimeout(timer);
  }, [turn, board, eHand, pHand, opponent, over, filled]);

  // Game over check
  useEffect(() => {
    if (filled < 9 || over) return;
    const timer = setTimeout(() => {
      const p = countOwned(board, 'player', pHand.length);
      const e = countOwned(board, 'enemy', eHand.length);
      const result = p > e ? 'win' : p < e ? 'lose' : 'draw';
      setOver({ result });

      if (result === 'win') {
        sound.victory();
        setDialogue(`${opponent.name}: “${opponent.loseQuote}”`);
      } else if (result === 'lose') {
        sound.defeat();
        setDialogue(`${opponent.name}: “${opponent.winQuote}”`);
        if (mode === 'stake') {
          // FF8-style: the rival claims a random card from your deck, not always your best.
          const lost = playerDeck[Math.floor(Math.random() * playerDeck.length)];
          setLostCard(lost);
        }
      } else {
        sound.select();
        setDialogue('“A draw! The spirits of the sea remain at balance.”');
      }
    }, 700);
    return () => clearTimeout(timer);
  }, [filled, board, pHand.length, eHand.length, over, playerDeck, opponent, mode]);

  const handleCardClickInHand = (index: number) => {
    if (turn !== 'player' || over) return;
    sound.cursor();
    setSel(index);
    setPreviewCard({ card: pHand[index], owner: 'player' });
  };

  const placePlayerCard = (cell: number, handIndex: number) => {
    if (turn !== 'player' || board[cell] || over) return;
    const card = pHand[handIndex];
    if (!card) return;
    sound.placeCard();
    const res = placeCard(board, cell, card, 'player', opponent.rules, elements);

    announceSpecial(res);
    spawnBurst([...res.flipped, cell]);

    setBoard(res.board);
    setLastPlacedCell(cell);
    later(() => setLastPlacedCell((cur) => (cur === cell ? null : cur)), 420);
    setPHand(pHand.filter((_, i) => i !== handIndex));
    setSel(null);
    setDragIndex(null);
    setDragOverCell(null);
    setPreviewCell(null);
    setDialogue(
      `You played ${card.name}!` +
      (res.flipped.length ? ` Flipped ${res.flipped.length} card(s)!` : '') +
      (res.chained > 0 ? ` Chain swept ${res.chained} more!` : ''),
    );
    setTurn('enemy');
  };

  const playToCell = (cell: number) => {
    if (sel !== null) placePlayerCard(cell, sel);
  };

  // Resolve drops anywhere on the board frame (including grid gaps and padding
  // under the centered drag ghost) to a cell, without depending on async drag state.
  const dropTargetAt = (x: number, y: number, fresh = false): number | null => {
    // Reuse layout reads within a frame, but always remeasure for the actual drop.
    if (fresh || !dragRects.current) {
      dragRects.current = cellRefs.current.map((el) => el?.getBoundingClientRect() ?? null);
      if (dragRectFrame.current === null) {
        dragRectFrame.current = requestAnimationFrame(() => {
          dragRects.current = null;
          dragRectFrame.current = null;
        });
      }
    }
    const rects = dragRects.current;
    let nearest: number | null = null;
    let bestDist = Infinity;
    for (let i = 0; i < 9; i++) {
      const rect = rects[i];
      if (!rect) continue;
      if (x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom) {
        return board[i] ? null : i;
      }
      if (board[i]) continue;
      const dx = Math.max(rect.left - x, 0, x - rect.right);
      const dy = Math.max(rect.top - y, 0, y - rect.bottom);
      const dist = dx * dx + dy * dy;
      if (dist < bestDist) {
        bestDist = dist;
        nearest = i;
      }
    }
    return nearest;
  };

  // Only the five cards actually dealt to this rival may be claimed.
  const takeable = [...new Map(rivalDeck.map((card) => [card.id, card])).values()];

  return (
    <div className="ps2-screen game-screen fade-in">
      <GameBackground theme={theme} image={background} showPyreflies />

      <div className="relative z-20 h-full min-h-[500px] flex flex-col justify-between p-2 sm:p-4">
        {/* Top PS2 HUD Bar */}
        <div className="win px-2.5 sm:px-6 py-2 grid grid-cols-2 sm:flex sm:items-center sm:justify-between gap-y-1 shadow-xl">
          {/* Player Score & Indicator */}
          <div className="flex items-center gap-1.5 sm:gap-3 min-w-0">
            <div className="relative">
              <div
                className={`w-4 h-4 rounded-full bg-cyan-400 border-2 border-white ${
                  turn === 'player' ? 'animate-ping absolute' : ''
                }`}
              />
              <div className="w-4 h-4 rounded-full bg-cyan-400 border-2 border-white relative z-10" />
            </div>
            <div className="flex flex-col items-start">
              <div className="text-[10px] sm:text-xs text-cyan-200 uppercase tracking-widest font-bold">You (Besaid)</div>
              <div key={pScore} className="ps2-title text-2xl sm:text-4xl text-cyan-200 font-extrabold leading-none score-pulse">{pScore}</div>
            </div>
          </div>

          {/* Center Arena Status & Rules */}
          <div className="order-3 col-span-2 sm:order-none sm:col-auto text-center max-w-md px-2">
            <div className="ps2-title text-sm sm:text-base text-amber-200 font-serif">
              {opponent.location}
            </div>
            <div className="text-[10px] sm:text-xs text-cyan-100 flex items-center justify-center gap-2 mt-0.5">
              <span className="bg-black/50 px-2 py-0.5 rounded border border-white/20">
                {turn === 'player' ? 'Your Turn' : `${opponent.name}'s Turn`}
              </span>
              <span className="text-amber-300 font-semibold">
                Rules: {describeRules(opponent.rules, ' · ')}
              </span>
            </div>
          </div>

          {/* Opponent Score & Indicator */}
          <div className="order-2 sm:order-none flex items-center justify-end gap-1 sm:gap-3 min-w-0">
            <div className="text-right flex flex-col items-end">
              <div className="text-[9px] sm:text-xs text-orange-200 uppercase tracking-tight sm:tracking-widest font-bold max-w-20 sm:max-w-none truncate">
                {opponent.name}
              </div>
              <div key={eScore} className="ps2-title text-2xl sm:text-4xl text-orange-300 font-extrabold leading-none score-pulse">
                {eScore}
              </div>
            </div>
            <div className="relative hidden sm:block">
              <div
                className={`w-4 h-4 rounded-full bg-orange-400 border-2 border-white ${
                  turn === 'enemy' ? 'animate-ping absolute' : ''
                }`}
              />
              <div className="w-4 h-4 rounded-full bg-orange-400 border-2 border-white relative z-10" />
            </div>
            <button
              className="btn btn-blue text-[10px] sm:text-sm !py-1 !px-1.5 sm:!px-2.5 ml-1 sm:ml-2"
              onClick={() => {
                sound.cancel();
                onQuit();
              }}
            >
              Quit
            </button>
          </div>
        </div>

        {/* Center Arena: balanced size, clear of the top and bottom UI */}
        <div className="game-arena relative flex-1 flex items-center justify-center gap-2 sm:gap-4 md:gap-6 py-1 min-h-0">
          {/* Player Hand: click to select, or drag straight onto the board */}
          <div className="flex flex-col justify-center shrink-0">
            <div className="text-[10px] sm:text-xs text-cyan-200 font-bold uppercase tracking-widest text-center">
              Hand ({pHand.length})
              <div className="normal-case tracking-normal text-amber-100/90 font-normal text-[9px] sm:text-[10px]">drag or click</div>
              {chainsPossible && (
                <div className="normal-case tracking-normal text-fuchsia-300 font-normal text-[9px] sm:text-[10px]">⚡ purple glow = chain flip</div>
              )}
            </div>
            {pHand.map((c, i) => (
              <div
                key={c.id + i}
                draggable={turn === 'player' && !over}
                role="button"
                tabIndex={turn === 'player' && !over ? 0 : -1}
                aria-label={`Select ${c.name}, top ${c.ranks[0]}, right ${c.ranks[1]}, bottom ${c.ranks[2]}, left ${c.ranks[3]}`}
                title="Drag onto the board, or click then choose a space"
                onMouseEnter={() => setPreviewCard({ card: c, owner: 'player' })}
                onClick={() => handleCardClickInHand(i)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    handleCardClickInHand(i);
                  }
                }}
                onDragStart={(e) => {
                  if (turn !== 'player' || over) return;
                  setDragIndex(i);
                  setSel(i);
                  setPreviewCard({ card: c, owner: 'player' });
                  sound.cursor();
                  e.dataTransfer.effectAllowed = 'move';
                  e.dataTransfer.setData(CARD_DRAG_TYPE, String(i));
                  e.dataTransfer.setDragImage(e.currentTarget, e.currentTarget.clientWidth / 2, e.currentTarget.clientHeight / 2);
                }}
                onDragEnd={() => {
                  setDragIndex(null);
                  setDragOverCell(null);
                  setPreviewCell(null);
                }}
                className={`game-hand-card ${dragIndex === i ? 'card-dragging' : turn === 'player' && !over ? 'card-draggable' : ''}`}
              >
                <Card
                  card={c}
                  owner="player"
                  size="hand"
                  selected={sel === i}
                />
              </div>
            ))}
          </div>

          {/* Main 3x3 Arena Grid: large, but safely inside the screen UI */}
          <div
            className="win-sand p-2 sm:p-3 rounded-lg shadow-2xl relative border-4 border-[#ffefa8]"
            onDragOver={(e) => {
              if (turn !== 'player' || over || !e.dataTransfer.types.includes(CARD_DRAG_TYPE)) return;
              const target = dropTargetAt(e.clientX, e.clientY);
              if (target === null) return;
              e.preventDefault();
              e.dataTransfer.dropEffect = 'move';
              setDragOverCell(target);
              setPreviewCell(target);
            }}
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                setDragOverCell(null);
                setPreviewCell(null);
              }
            }}
            onDrop={(e) => {
              if (!e.dataTransfer.types.includes(CARD_DRAG_TYPE)) return;
              e.preventDefault();
              if (turn !== 'player' || over) return;
              const raw = e.dataTransfer.getData(CARD_DRAG_TYPE);
              if (!/^\d+$/.test(raw)) return;
              const handIndex = Number(raw);
              if (!Number.isInteger(handIndex) || handIndex < 0 || handIndex >= pHand.length) return;
              const target = dropTargetAt(e.clientX, e.clientY, true);
              if (target !== null) placePlayerCard(target, handIndex);
            }}
          >
            {/* Ambient sphere ring */}
            <div className="absolute inset-0 border-2 border-amber-600/30 rounded pointer-events-none" />

            <div className="grid grid-cols-3 gap-1.5 sm:gap-2 relative">
              <PyreflyBurst bursts={bursts} />
              {board.map((cell, i) => (
                <div
                  key={i}
                  ref={(el) => { cellRefs.current[i] = el; }}
                  role="button"
                  tabIndex={!cell && sel !== null && turn === 'player' ? 0 : -1}
                  aria-label={cell ? `${cell.card.name}, ${cell.owner} card` : `Empty space ${i + 1}${sel !== null ? ', place selected card' : ''}`}
                  onClick={() => playToCell(i)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      playToCell(i);
                    }
                  }}
                  onMouseEnter={() => {
                    if (cell) {
                      setPreviewCard({ card: cell.card, owner: cell.owner });
                    } else if (sel !== null && turn === 'player' && !over) {
                      setPreviewCell(i);
                    }
                  }}
                  onMouseLeave={() => setPreviewCell((cur) => (cur === i ? null : cur))}
                  className={`game-board-cell cell relative rounded-md flex items-center justify-center p-1 transition-all ${
                    !cell && placementPreview?.chains.has(i)
                      ? 'cell-preview-chain'
                      : !cell && placementPreview?.flips.has(i)
                      ? 'cell-preview-flip'
                      : !cell && sel !== null && turn === 'player'
                      ? 'cell-open animate-pulse'
                      : ''
                  } ${!cell && dragIndex !== null && turn === 'player' ? 'cell-drop-ready' : ''} ${
                    dragOverCell === i ? 'cell-drop-hover' : ''
                  }`}
                >
                  {!cell && placementPreview?.chains.has(i) && (
                    <span
                      className="absolute top-0 right-1 z-10 text-[10px] sm:text-sm drop-shadow"
                      title="Combo chain capture!"
                    >
                      ⚡
                    </span>
                  )}
                  {cell ? (
                    <div className={`relative w-full h-full ${lastPlacedCell === i ? 'card-placed' : ''}`}>
                      <Card
                        card={cell.card}
                        owner={cell.owner}
                        flipped={cell.justFlipped}
                        size="board"
                        tileElement={elements[i]}
                      />
                      {elements[i] && (
                        <span
                          className="absolute -bottom-1 -right-1 z-10 w-4 h-4 rounded-full bg-black/70 border border-white/50 flex items-center justify-center text-[9px]"
                          title={`${ELEMENT_ICONS[elements[i]!].label} tile`}
                        >
                          {ELEMENT_ICONS[elements[i]!].icon}
                        </span>
                      )}
                    </div>
                  ) : elements[i] ? (
                    <div className="text-2xl sm:text-3xl" title={`${ELEMENT_ICONS[elements[i]!].label} tile`}>
                      {ELEMENT_ICONS[elements[i]!].icon}
                    </div>
                  ) : (
                    <div className={`font-serif ${dragOverCell === i ? 'text-amber-700 text-4xl' : 'text-white/25 text-3xl'}`}>
                      ✦
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* In-game Floating Combo Banner */}
            {bannerText && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-30">
                <div className="win px-4 sm:px-6 py-3 border-4 border-amber-300 shadow-[0_0_30px_rgba(255,200,50,0.8)] banner-pop">
                  <span className="ps2-title text-2xl sm:text-4xl text-amber-300 font-extrabold tracking-widest whitespace-nowrap">
                    {bannerText}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Enemy Hand (Right Side - Sized nicely) */}
          <div className="flex flex-col justify-center shrink-0">
            <div className="text-[10px] sm:text-xs text-orange-200 font-bold uppercase tracking-widest text-center">
              Rival ({eHand.length})
            </div>
            {eHand.map((c, i) => (
              <div key={c.id + i} className="game-hand-card">
                <Card
                  card={c}
                  owner="enemy"
                  size="hand"
                  hidden={opponent.id !== 'tutor'}
                />
              </div>
            ))}
          </div>

          {/* Card Inspector: open from match start; docked in the right margin
              outside flex flow so the playfield stays centered and never shifts. */}
          <div className="hidden 2xl:flex absolute right-0 top-1/2 -translate-y-1/2 z-10 win-sand w-64 max-h-full overflow-y-auto p-3 flex-col items-center gap-2 border-2 border-amber-200">
            <div className="text-[10px] uppercase font-bold tracking-widest text-amber-900">Card Inspector</div>
            <Card card={previewCard.card} owner={previewCard.owner} size="lg" showName interactive={false} />
            <div className="text-center">
              <div className="font-serif font-bold text-sm text-stone-900">{previewCard.card.name}</div>
              <div className="text-[11px] text-stone-600 italic mt-1 leading-tight">{previewCard.card.flavor}</div>
            </div>
          </div>
        </div>

        {/* Bottom Dialogue / Slice-of-Life Message Window */}
        <div className="win mx-2 sm:mx-6 mb-1 p-2.5 sm:p-3 flex items-center gap-3">
          <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-full border-2 border-white flex items-center justify-center text-xl sm:text-2xl shrink-0" style={{ background: opponent.color }}>
            {opponent.avatarIcon || '👤'}
          </div>
          <div className="flex-1 min-w-0">
            {/* FFX-style speaker nameplate: bracketed gold name, title in cyan */}
            <div className="text-[10px] sm:text-xs font-bold flex items-center gap-2">
              <span className="text-amber-300 tracking-wide">[ {opponent.name} ]</span>
              <span className="text-cyan-200 opacity-80 font-normal">{opponent.title}</span>
            </div>
            <div className="text-xs sm:text-sm text-white font-serif truncate sm:whitespace-normal">
              <Typewriter text={dialogue} />
            </div>
          </div>
          {mode === 'tutorial' && (
            <div className="text-xs text-amber-300 italic hidden md:block">
              {turn === 'player'
                ? sel === null
                  ? 'Drag a card onto the board, or click a card first'
                  : 'Drop it on a glowing space, or click one'
                : 'Thinking...'}
            </div>
          )}
        </div>
      </div>

      {/* Game Over Stakes & Reward Overlay */}
      {over && (
        <div className="absolute inset-0 z-[70] bg-black/70 flex items-center justify-center p-4 fade-in">
          <div className={`win p-5 sm:p-6 w-full max-w-2xl max-h-[calc(100dvh-1rem)] overflow-y-auto text-center border-4 border-amber-300 shadow-[0_0_50px_rgba(0,0,0,0.8)] ${over.result === 'win' ? 'victory-glow' : ''}`}>
            <div
              className={`ps2-title text-5xl sm:text-6xl font-extrabold ${
                over.result === 'win'
                  ? 'text-amber-300'
                  : over.result === 'lose'
                  ? 'text-red-400'
                  : 'text-cyan-200'
              }`}
            >
              {over.result === 'win' ? 'VICTORY' : over.result === 'lose' ? 'DEFEAT' : 'DRAW'}
            </div>
            <div className="text-cyan-100 text-lg mt-1 font-serif">
              Final Score: {pScore} – {eScore}
            </div>

            <div className="my-4 bg-black/40 p-3 rounded border border-white/20 italic text-amber-100 text-sm">
              “{over.result === 'win' ? opponent.loseQuote : over.result === 'lose' ? opponent.winQuote : 'The match ends peacefully on the warm sand.'}”
            </div>

            {/* Victory Card Spoils Selection */}
            {over.result === 'win' && mode !== 'free' && !pick && (
              <div>
                <p className="text-amber-200 font-bold mb-3 text-sm sm:text-base">
                  Choose one of {opponent.name}’s cards to add to your collection binder!
                </p>
                <div className="flex flex-wrap justify-center gap-3 max-h-56 overflow-y-auto p-2 win-sand rounded">
                  {takeable.map((c) => (
                    <button
                      type="button"
                      key={c.id}
                      aria-label={`Claim ${c.name}`}
                      onClick={() => {
                        sound.select();
                        setPick(true);
                        onFinish('win', c);
                      }}
                      className="cursor-pointer hover:scale-105 focus-visible:outline-2 focus-visible:outline-amber-300 transition-transform"
                    >
                      <Card card={c} owner="enemy" size="sm" showName />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {over.result === 'win' && mode === 'free' && (
              <div>
                <p className="text-cyan-100 my-4">A good match on the sunny shore. No cards change hands in Free Game.</p>
                <button className="btn" onClick={() => onFinish('win')}>Back to beach</button>
              </div>
            )}

            {/* Defeat Card Loss */}
            {over.result === 'lose' && mode === 'stake' && (
              <div>
                <p className="text-red-300 mb-2">
                  {opponent.name} claims your <b>{lostCard?.name}</b>...
                </p>
                {lostCard && (
                  <div className="flex justify-center my-3">
                    <Card card={lostCard} owner="player" size="md" showName />
                  </div>
                )}
                {collectionSize <= 5 && (
                  <p className="text-cyan-100 text-sm">The village lends you a Reef Darter, so you can always play another match.</p>
                )}
                <button
                  className="btn mt-3"
                  onClick={() => {
                    sound.select();
                    onFinish('lose', undefined, lostCard ?? undefined);
                  }}
                >
                  Return to Island
                </button>
              </div>
            )}

            {over.result === 'lose' && mode !== 'stake' && (
              <div>
                <p className="text-cyan-100 my-4">No stakes this time. Your cards stay in the binder.</p>
                <button className="btn" onClick={() => onFinish('lose')}>Continue</button>
              </div>
            )}

            {/* Draw */}
            {over.result === 'draw' && (
              <div>
                <p className="text-cyan-100 mb-4">No cards change hands.</p>
                <button
                  className="btn mt-2"
                  onClick={() => {
                    sound.select();
                    onFinish('draw');
                  }}
                >
                  Continue
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
