import { useEffect, useRef } from 'react';
import { drawBoss, BossDrawPart } from '../game/sprites';
import { BossId } from '../game/types';

interface Props {
  bossId: BossId;
  width?: number;
  height?: number;
}

export function BossPreviewCanvas({ bossId, width = 108, height = 56 }: Props) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = width * dpr;
    canvas.height = height * dpr;

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const parts: BossDrawPart[] =
      bossId === 'b52'
        ? [
            { id: 'L_OUT', ox: -108, oy: -28, alive: true, hpRatio: 1, flash: 0 },
            { id: 'L_IN', ox: -58, oy: -8, alive: true, hpRatio: 1, flash: 0 },
            { id: 'R_IN', ox: 58, oy: -8, alive: true, hpRatio: 1, flash: 0 },
            { id: 'R_OUT', ox: 108, oy: -28, alive: true, hpRatio: 1, flash: 0 },
          ]
        : bossId === 'tu160'
        ? [
            { id: 'ENG_L', ox: -46, oy: -6, alive: true, hpRatio: 1, flash: 0 },
            { id: 'ENG_R', ox: 46, oy: -6, alive: true, hpRatio: 1, flash: 0 },
          ]
        : [];

    const scale = Math.min(width / 380, height / 195);
    drawBoss(ctx, bossId, width / 2, height / 2 + 2, 0.2, 1, 0, 1, bossId === 'tu160' ? 0.25 : 0, parts, scale);
    ctx.restore();
  }, [bossId, width, height]);

  return (
    <canvas
      ref={ref}
      style={{ width, height }}
      className="block pointer-events-none shrink-0"
      aria-hidden="true"
    />
  );
}
