import { useEffect, useRef } from 'react';
import { drawPlayerJet } from '../game/sprites';
import { JetId } from '../game/types';

interface Props {
  jetId: JetId;
  active?: boolean;
  width?: number;
  height?: number;
}

export function JetPreviewCanvas({ jetId, active = false, width = 96, height = 84 }: Props) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = width * dpr;
    canvas.height = height * dpr;

    let raf = 0;
    const start = performance.now();

    const draw = (now: number) => {
      const t = (now - start) / 1000;
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      const scale = Math.min(width, height) / 76;
      const bank = active ? Math.sin(t * 2.1) * 0.25 : 0;
      const bobY = active ? Math.cos(t * 2.8) * 2.5 : 0;
      drawPlayerJet(ctx, jetId, width / 2, height / 2 + bobY + 2, scale, bank, t, active ? 1.1 : 0.65, true, 1);

      ctx.restore();
      if (active) {
        raf = requestAnimationFrame(draw);
      }
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [jetId, active, width, height]);

  return (
    <canvas
      ref={ref}
      style={{ width, height }}
      className="block pointer-events-none shrink-0"
      aria-hidden="true"
    />
  );
}
