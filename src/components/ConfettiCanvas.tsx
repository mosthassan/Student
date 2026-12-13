import React, { useEffect, useRef } from 'react';

interface ConfettiCanvasProps {
  active: boolean;
  variant?: 'princess' | 'classic';
}

type ShapeKind = 'heart' | 'star' | 'ribbon' | 'sparkle';

export const ConfettiCanvas: React.FC<ConfettiCanvasProps> = ({
  active,
  variant = 'princess',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!active) return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const colors =
      variant === 'princess'
        ? ['#EC4899', '#A855F7', '#F43F5E', '#F59E0B', '#38BDF8', '#10B981', '#F472B6']
        : ['#0284C7', '#F59E0B', '#10B981', '#F43F5E', '#38BDF8', '#FBBF24'];

    const shapes: ShapeKind[] = ['heart', 'star', 'ribbon', 'sparkle'];

    const particles = Array.from({ length: 95 }, () => ({
      x: canvas.width * (0.15 + Math.random() * 0.7),
      y: canvas.height * 0.35 + (Math.random() - 0.5) * 70,
      vx: (Math.random() - 0.5) * 12,
      vy: -Math.random() * 12 - 4,
      size: 8 + Math.random() * 7,
      color: colors[Math.floor(Math.random() * colors.length)],
      shape: shapes[Math.floor(Math.random() * shapes.length)],
      rotation: Math.random() * Math.PI * 2,
      vr: (Math.random() - 0.5) * 0.2,
      alpha: 1,
    }));

    const drawStar = (c: CanvasRenderingContext2D, r: number) => {
      c.beginPath();
      for (let i = 0; i < 5; i++) {
        const outerAngle = (i * 4 * Math.PI) / 5 - Math.PI / 2;
        const innerAngle = outerAngle + (2 * Math.PI) / 10;
        if (i === 0) c.moveTo(Math.cos(outerAngle) * r, Math.sin(outerAngle) * r);
        else c.lineTo(Math.cos(outerAngle) * r, Math.sin(outerAngle) * r);
        c.lineTo(Math.cos(innerAngle) * (r * 0.45), Math.sin(innerAngle) * (r * 0.45));
      }
      c.closePath();
      c.fill();
    };

    const drawHeart = (c: CanvasRenderingContext2D, s: number) => {
      const r = s * 0.6;
      c.beginPath();
      c.moveTo(0, r * 0.8);
      c.bezierCurveTo(-r * 1.4, -r * 0.2, -r * 0.8, -r * 1.3, 0, -r * 0.5);
      c.bezierCurveTo(r * 0.8, -r * 1.3, r * 1.4, -r * 0.2, 0, r * 0.8);
      c.closePath();
      c.fill();
    };

    let frame = 0;
    let rafId = 0;

    const tick = () => {
      frame += 1;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      let alive = false;
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.26;
        p.vx *= 0.988;
        p.rotation += p.vr;
        if (frame > 80) {
          p.alpha = Math.max(0, p.alpha - 0.022);
        }
        if (p.alpha > 0.02 && p.y < canvas.height + 40) {
          alive = true;
          ctx.save();
          ctx.globalAlpha = p.alpha;
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rotation);
          ctx.fillStyle = p.color;

          if (p.shape === 'heart') {
            drawHeart(ctx, p.size);
          } else if (p.shape === 'star') {
            drawStar(ctx, p.size * 0.7);
          } else if (p.shape === 'sparkle') {
            ctx.beginPath();
            ctx.arc(0, 0, p.size * 0.35, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.6);
          }
          ctx.restore();
        }
      }

      if (alive && frame < 155) {
        rafId = requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [active, variant]);

  if (!active) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 z-50 pointer-events-none"
    />
  );
};
