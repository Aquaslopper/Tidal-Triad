import { useEffect, useMemo, useState } from 'react';
import { effectsEnabled, onEffectsChange } from '../game/effects';

export interface Burst {
  id: number;
  cells: number[];
}

interface Props {
  bursts: Burst[];
}

interface Particle {
  left: string;
  top: string;
  size: number;
  color: string;
  dx: string;
  dy: string;
  duration: number;
  delay: number;
}

// Saturated pyrefly palette: pale motes wash out against the bright sand
// board, so bursts use deep cyan/blue/violet with a white-hot core.
const COLORS = ['#22d3ee', '#38bdf8', '#818cf8', '#67e8f9', '#a5f3fc'];

/** Hold on the cell before motes scatter, so the card reads as dissolving (doubled). */
const DISSOLVE_HOLD_MS = 240;
const STAGGER_MAX_MS = 180;
const MOTE_MIN_MS = 1500;
const MOTE_VARIANCE_MS = 800;
/** Longest a single mote can live, including its stagger. */
export const BURST_MAX_MS = DISSOLVE_HOLD_MS + STAGGER_MAX_MS + MOTE_MIN_MS + MOTE_VARIANCE_MS + 100;

/**
 * FFX pyrefly dissolve: when cards flip, they burst into glowing motes that
 * drift upward and fade — the same visual language as enemies dissolving
 * into pyreflies in FFX. Purely decorative (pointer-events none).
 *
 * Effects default ON and are toggled in Options. For motion-sensitive
 * players (or when effects are off) the burst degrades to a single static
 * glow flash per cell rather than disappearing without explanation.
 */
export default function PyreflyBurst({ bursts }: Props) {
  const [enabled, setEnabled] = useState(effectsEnabled);

  useEffect(() => onEffectsChange(setEnabled), []);

  // Effects ON/OFF is the sole control (see effects.ts). Reduced-motion
  // users still get visible feedback: the CSS media query freezes the
  // motes as static glowing dots instead of animating them.
  const staticGlow = !enabled;

  const particles = useMemo<Particle[]>(() => {
    const out: Particle[] = [];
    bursts.forEach((burst) => {
      burst.cells.forEach((cell) => {
        const col = cell % 3;
        const row = Math.floor(cell / 3);
        const count = staticGlow ? 1 : 16;
        for (let i = 0; i < count; i++) {
          const angle = Math.random() * Math.PI * 2;
          const dist = 52 + Math.random() * 88;
          out.push({
            left: `${((col + 0.5) / 3) * 100}%`,
            top: `${((row + 0.5) / 3) * 100}%`,
            size: staticGlow ? 56 : 12 + Math.random() * 14,
            color: COLORS[Math.floor(Math.random() * COLORS.length)],
            dx: `${Math.cos(angle) * dist}px`,
            // Upward bias: pyreflies rise as they scatter.
            dy: `${Math.sin(angle) * dist * 0.55 - 52}px`,
            duration: MOTE_MIN_MS + Math.random() * MOTE_VARIANCE_MS,
            delay: DISSOLVE_HOLD_MS + Math.random() * STAGGER_MAX_MS,
          });
        }
      });
    });
    return out;
  }, [bursts, staticGlow]);

  if (!particles.length) return null;

  return (
    <div className="absolute inset-0 pointer-events-none z-20 overflow-visible" aria-hidden="true">
      {particles.map((p, i) => (
        <span
          key={i}
          className={staticGlow ? 'pyrefly-glow' : 'pyrefly-mote'}
          style={
            staticGlow
              ? { left: p.left, top: p.top, width: p.size, height: p.size, background: p.color, boxShadow: `0 0 28px 10px ${p.color}` }
              : {
                  left: p.left,
                  top: p.top,
                  width: p.size,
                  height: p.size,
                  // Glow comes from the gradient alone (no box-shadow repaint).
                  background: `radial-gradient(circle, #ffffff 0%, ${p.color} 55%, transparent 100%)`,
                  ['--dx' as string]: p.dx,
                  ['--dy' as string]: p.dy,
                  animationDuration: `${p.duration}ms`,
                  animationDelay: `${p.delay}ms`,
                }
          }
        />
      ))}
    </div>
  );
}
