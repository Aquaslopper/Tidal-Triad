import { useEffect, useState } from 'react';
import { describeRules, normalizeRules } from '../game/logic';
import type { Rules } from '../game/types';
import { sound } from '../game/sound';
import ComboDemo from './ComboDemo';

interface Props {
  opponentName: string;
  initialRules: Rules;
  onStart: (rules: Rules) => void;
  onClose: () => void;
}

type RuleKey = 'same' | 'plus' | 'combo' | 'chainAttack' | 'sameWall' | 'elemental';

interface RuleRow {
  key: RuleKey;
  name: string;
  desc: string;
  /** The rule that must be active before this one can be switched on. */
  needs?: { label: string; test: (rules: Rules) => boolean };
}

const RULE_ROWS: RuleRow[] = [
  {
    key: 'same',
    name: 'Same',
    desc: 'If your placed card matches the touching numbers of two or more neighbors, every matched card is captured together.',
  },
  {
    key: 'plus',
    name: 'Plus',
    desc: 'If two or more pairs of touching numbers add up to the same total, all cards in those pairs are captured together.',
  },
  {
    key: 'combo',
    name: 'Combo',
    desc: 'FF8-style: cards captured by SAME or PLUS immediately strike back — weaker neighboring enemy cards are captured too, and the chain keeps rolling.',
    needs: { label: 'Needs Same or Plus', test: (rules) => rules.same || rules.plus },
  },
  {
    key: 'chainAttack',
    name: 'Chain Attack',
    desc: 'FF15-style: EVERY basic capture keeps spreading — the card you flip attacks its neighbors with its own value, weaker enemy cards fall, and the sweep continues.',
  },
  {
    key: 'sameWall',
    name: 'Same Wall',
    desc: 'The outer edges of the board count as an A for SAME matches, so an A facing the edge can complete a match.',
    needs: { label: 'Needs Same', test: (rules) => rules.same },
  },
  {
    key: 'elemental',
    name: 'Elemental',
    desc: 'Elemental tiles appear on the board: cards of the matching element gain +1 on every side, all other cards lose 1.',
  },
];

function RuleToggle({ row, rules, onToggle }: { row: RuleRow; rules: Rules; onToggle: (key: RuleKey) => void }) {
  const enabled = Boolean(rules[row.key]);
  const available = !row.needs || row.needs.test(rules);
  return (
    <div
      className={`rounded border p-3 flex items-center gap-3 transition-colors ${
        enabled && available ? 'border-amber-300/80 bg-black/35' : 'border-white/20 bg-black/20'
      } ${available ? '' : 'opacity-55'}`}
    >
      <div className="flex-1 min-w-0">
        <div className="flex items-baseline gap-2 flex-wrap">
          <span className={`ps2-title font-bold text-base sm:text-lg ${enabled && available ? 'text-amber-300' : 'text-white'}`}>
            {row.name.toUpperCase()}
          </span>
          {!available && row.needs && (
            <span className="text-[10px] uppercase tracking-wider text-amber-200 border border-amber-300/60 bg-amber-400/10 rounded px-1.5 py-0.5 font-bold">
              {row.needs.label}
            </span>
          )}
        </div>
        <p className="text-[11px] sm:text-xs text-cyan-100 leading-snug mt-0.5">{row.desc}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={enabled && available}
        aria-label={`${row.name} rule`}
        disabled={!available}
        onClick={() => onToggle(row.key)}
        className={`w-[4.5rem] h-7 shrink-0 rounded-full border-2 flex items-center justify-between px-1 transition-colors ${
          enabled && available
            ? 'bg-amber-400 border-amber-100'
            : 'bg-slate-800/90 border-white/40'
        } ${available ? 'cursor-pointer hover:brightness-110' : 'cursor-default'}`}
      >
        <span className={`text-[9px] font-extrabold tracking-wider ${enabled && available ? 'text-stone-900 order-1' : 'text-white/70 order-2'}`}>
          {enabled && available ? 'ON' : 'OFF'}
        </span>
        <span className={`w-5 h-5 rounded-full bg-white border border-stone-400 shadow ${enabled && available ? 'order-2' : 'order-1'}`} />
      </button>
    </div>
  );
}

/**
 * The match settings window: opens after the five cards are picked in a Free
 * Game, mirroring the Card Queen's rule changes from Final Fantasy VIII.
 */
export default function MatchSettings({ opponentName, initialRules, onStart, onClose }: Props) {
  const [rules, setRules] = useState<Rules>(() => normalizeRules(initialRules));
  const [demoOpen, setDemoOpen] = useState(false);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      // The combo demo owns Escape while it is open.
      if (event.key === 'Escape' && !demoOpen) {
        sound.cancel();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, demoOpen]);

  const toggle = (key: RuleKey) => {
    sound.cursor();
    setRules((current) => normalizeRules({ ...current, [key]: !current[key] }));
  };

  return (
    <div className="absolute inset-0 z-[60] bg-black/70 flex items-center justify-center p-3 sm:p-6 fade-in">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="match-settings-title"
        className="win p-4 sm:p-5 w-full max-w-2xl max-h-[calc(100dvh-1.5rem)] overflow-y-auto border-4 border-amber-300 shadow-[0_0_50px_rgba(0,0,0,0.8)]"
      >
        <div className="text-center">
          <div id="match-settings-title" className="ps2-title text-2xl sm:text-3xl text-amber-300 font-extrabold tracking-widest">
            MATCH SETTINGS
          </div>
          <p className="text-xs sm:text-sm text-cyan-100 font-serif italic mt-1">
            Free Game vs {opponentName} — choose the arena rules, just like the Card Queen’s rule changes.
          </p>
        </div>

        <div className="mt-4 space-y-2">
          {RULE_ROWS.map((row) => (
            <RuleToggle key={row.key} row={row} rules={rules} onToggle={toggle} />
          ))}
        </div>

        <p className="mt-3 text-[11px] text-cyan-200/90 italic text-center px-2 leading-snug">
          CHAIN ATTACK (on by default) makes every capture roll into the cards behind it. COMBO chains SAME/PLUS
          captures — switch one of those on first. Watch for the glowing banner when a chain fires.
        </p>

        <div className="mt-3 win-sand px-3 py-2 text-center">
          <span className="text-[10px] uppercase font-bold tracking-widest text-amber-900">Active rules: </span>
          <span className="text-sm font-serif font-bold text-stone-900">{describeRules(rules)}</span>
        </div>

        <div className="mt-4 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            className="btn btn-blue text-xs sm:text-sm"
            onClick={() => {
              sound.cancel();
              onClose();
            }}
          >
            Back to Deck
          </button>
          <button
            type="button"
            className="btn text-xs sm:text-sm"
            onClick={() => {
              sound.select();
              setDemoOpen(true);
            }}
          >
            ▶ Combo Demo
          </button>
          <button
            type="button"
            className="btn text-xs sm:text-sm"
            onClick={() => {
              sound.select();
              onStart(normalizeRules(rules));
            }}
          >
            Start Match
          </button>
        </div>
      </div>

      {demoOpen && (
        <ComboDemo
          onClose={() => {
            sound.cancel();
            setDemoOpen(false);
          }}
        />
      )}
    </div>
  );
}