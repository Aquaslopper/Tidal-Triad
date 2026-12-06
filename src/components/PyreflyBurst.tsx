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

/** Brief hold on the cell before motes scatter, so the card reads as dissolving. */
const DISSOLVE_HOLD_MS = 120;
/** Longest a single mote can live, including its stagger. */
export const BURST_MAX_MS = DISSOLVE_HOLD_MS + 90 + (750 + 400) + 100;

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

  const reducedMotion = useMemo(
    () => typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches),
    [],
  );

  const particles = useMemo<Particle[]>(() => {
    const out: Particle[] = [];
    bursts.forEach((burst) => {
      burst.cells.forEach((cell) => {
        const col = cell % 3;
        const row = Math.floor(cell / 3);
        const count = reducedMotion ? 1 : 10;
        for (let i = 0; i < count; i++) {
          const angle = Math.random() * Math.PI * 2;
          const dist = 28 + Math.random() * 46;
          out.push({
            left: `${((col + 0.5) / 3) * 100}%`,
            top: `${((row + 0.5) / 3) * 100}%`,
            size: (reducedMotion ? 26 : 0) || 4 + Math.random() * 6,
            color: COLORS[Math.floor(Math.random() * COLORS.length)],
            dx: `${Math.cos(angle) * dist}px`,
            // Upward bias: pyreflies rise as they scatter.
            dy: `${Math.sin(angle) * dist * 0.55 - 26}px`,
            duration: 750 + Math.random() * 400,
            delay: DISSOLVE_HOLD_MS + Math.random() * 90,
          });
        }
      });
    });
    return out;
  }, [bursts, reducedMotion]);

  if (!enabled || !particles.length) return null;

  return (
    <div className="absolute inset-0 pointer-events-none z-20 overflow-visible" aria-hidden="true">
      {particles.map((p, i) => (
        <span
          key={i}
          className={reducedMotion ? 'pyrefly-glow' : 'pyrefly-mote'}
          style={
            reducedMotion
              ? { left: p.left, top: p.top, width: p.size, height: p.size, background: p.color, boxShadow: `0 0 16px 6px ${p.color}` }
              : {
                  left: p.left,
                  top: p.top,
                  width: p.size,
                  height: p.size,
                  background: `radial-gradient(circle, #ffffff 0%, ${p.color} 55%, transparent 100%)`,
                  boxShadow: `0 0 10px 3px ${p.color}, 0 0 2px 1px rgba(255,255,255,0.9)`,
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
