import { useMemo } from 'react';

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

// Pyrefly palette shared with the ambient Pyreflies layer (tropical scheme).
const COLORS = ['#99f6e4', '#fed7aa', '#fef08a', '#67e8f9', '#ffffff'];

/**
 * FFX pyrefly dissolve: when cards flip, they burst into glowing motes that
 * drift upward and fade — the same visual language as enemies dissolving
 * into pyreflies in FFX. Purely decorative (pointer-events none) and
 * disabled for reduced-motion users.
 */
export default function PyreflyBurst({ bursts }: Props) {
  const particles = useMemo<Particle[]>(() => {
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return [];
    }
    const out: Particle[] = [];
    bursts.forEach((burst) => {
      burst.cells.forEach((cell) => {
        const col = cell % 3;
        const row = Math.floor(cell / 3);
        const count = 10;
        for (let i = 0; i < count; i++) {
          const angle = Math.random() * Math.PI * 2;
          const dist = 28 + Math.random() * 46;
          out.push({
            left: `${((col + 0.5) / 3) * 100}%`,
            top: `${((row + 0.5) / 3) * 100}%`,
            size: 3 + Math.random() * 5,
            color: COLORS[Math.floor(Math.random() * COLORS.length)],
            dx: `${Math.cos(angle) * dist}px`,
            // Upward bias: pyreflies rise as they scatter.
            dy: `${Math.sin(angle) * dist * 0.55 - 26}px`,
            duration: 650 + Math.random() * 350,
            delay: Math.random() * 90,
          });
        }
      });
    });
    return out;
  }, [bursts]);

  if (!particles.length) return null;

  return (
    <div className="absolute inset-0 pointer-events-none z-20 overflow-visible" aria-hidden="true">
      {particles.map((p, i) => (
        <span
          key={i}
          className="pyrefly-mote"
          style={{
            left: p.left,
            top: p.top,
            width: p.size,
            height: p.size,
            background: p.color,
            boxShadow: `0 0 8px 2px ${p.color}`,
            ['--dx' as string]: p.dx,
            ['--dy' as string]: p.dy,
            animationDuration: `${p.duration}ms`,
            animationDelay: `${p.delay}ms`,
          }}
        />
      ))}
    </div>
  );
}
