import { useEffect, useRef } from 'react';

interface Props {
  count?: number;
  colorScheme?: 'tropical' | 'sunset' | 'farplane';
  speed?: number;
}

interface Particle {
  x: number;
  y: number;
  size: number;
  baseAlpha: number;
  alpha: number;
  vy: number;
  vx: number;
  pulsePhase: number;
  pulseSpeed: number;
  color: string;
  glow?: HTMLCanvasElement;
}

export default function Pyreflies({ count = 35, colorScheme = 'tropical', speed = 0.6 }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId: number;
    let width = (canvas.width = canvas.parentElement?.clientWidth || window.innerWidth);
    let height = (canvas.height = canvas.parentElement?.clientHeight || window.innerHeight);

    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = canvas.parentElement?.clientWidth || window.innerWidth;
      height = canvas.height = canvas.parentElement?.clientHeight || window.innerHeight;
    };
    window.addEventListener('resize', handleResize);

    const colors =
      colorScheme === 'sunset'
        ? ['#ffe88a', '#ff9a52', '#ff5983', '#fcd074']
        : colorScheme === 'farplane'
        ? ['#7df9ff', '#ba8fff', '#e4b5ff', '#94e5ff']
        : ['#99f6e4', '#fed7aa', '#fef08a', '#67e8f9'];

    const particles: Particle[] = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      size: 2.5 + Math.random() * 3.5,
      baseAlpha: 0.3 + Math.random() * 0.5,
      alpha: 0.5,
      vy: -(0.25 + Math.random() * 0.45) * speed,
      vx: (Math.random() - 0.5) * 0.4 * speed,
      pulsePhase: Math.random() * Math.PI * 2,
      pulseSpeed: 0.025 + Math.random() * 0.035,
      color: colors[Math.floor(Math.random() * colors.length)],
    }));

    // Build each glow once instead of constructing a radial gradient every frame.
    particles.forEach((p) => {
      const rad = p.size * 2.8;
      const sprite = document.createElement('canvas');
      sprite.width = sprite.height = Math.ceil(rad * 2) + 2;
      const spriteCtx = sprite.getContext('2d');
      if (!spriteCtx) return;
      const center = sprite.width / 2;
      const grad = spriteCtx.createRadialGradient(center, center, 0, center, center, rad);
      grad.addColorStop(0, p.color);
      grad.addColorStop(0.4, p.color);
      grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      spriteCtx.fillStyle = grad;
      spriteCtx.beginPath();
      spriteCtx.arc(center, center, rad, 0, Math.PI * 2);
      spriteCtx.fill();
      p.glow = sprite;
    });

    const render = () => {
      ctx.clearRect(0, 0, width, height);

      particles.forEach((p) => {
        p.pulsePhase += p.pulseSpeed;
        p.y += p.vy;
        p.x += p.vx + Math.sin(p.pulsePhase) * 0.3;
        p.alpha = p.baseAlpha * (0.6 + 0.4 * Math.sin(p.pulsePhase));

        if (p.y < -15) {
          p.y = height + 10;
          p.x = Math.random() * width;
        }
        if (p.x < -15) p.x = width + 10;
        if (p.x > width + 15) p.x = -10;

        ctx.save();
        ctx.globalAlpha = p.alpha;
        if (p.glow) {
          ctx.drawImage(p.glow, p.x - p.glow.width / 2, p.y - p.glow.height / 2);
        } else {
          // Preserve the glow if an offscreen 2D context is unavailable.
          const rad = p.size * 2.8;
          const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, rad);
          grad.addColorStop(0, p.color);
          grad.addColorStop(0.4, p.color);
          grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
          ctx.fill();
        }

        // Bright white core (PS2 lens bloom look)
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 0.55, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      animId = requestAnimationFrame(render);
    };

    const handleVisibility = () => {
      if (document.hidden) cancelAnimationFrame(animId);
      else render();
    };
    document.addEventListener('visibilitychange', handleVisibility);
    if (!document.hidden) render();

    return () => {
      cancelAnimationFrame(animId);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('resize', handleResize);
    };
  }, [count, colorScheme, speed]);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 pointer-events-none z-20"
      style={{ mixBlendMode: 'screen' }}
    />
  );
}
