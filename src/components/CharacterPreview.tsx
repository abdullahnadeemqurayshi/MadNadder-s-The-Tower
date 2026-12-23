import { useEffect, useRef } from 'react';
import { drawArticulatedHero } from '../game/characterRenderer';
import type { ClassId, EquipSlot, Item } from '../game/types';

interface CharacterPreviewProps {
  classId: ClassId;
  equipped: Partial<Record<EquipSlot, Item>>;
  width?: number;
  height?: number;
  scale?: number;
}

export function CharacterPreview({
  classId,
  equipped,
  width = 128,
  height = 128,
  scale = 3.2,
}: CharacterPreviewProps) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    const start = performance.now();
    const render = (ts: number) => {
      const t = (ts - start) / 1000;
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, width, height);

      // Subtle glowing pedestal beneath boots
      const g = ctx.createRadialGradient(width / 2, height * 0.72, 4, width / 2, height * 0.72, width * 0.36);
      g.addColorStop(0, 'rgba(217,154,62,0.28)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, width, height);

      drawArticulatedHero(ctx, {
        classId,
        x: width / 2,
        y: height * 0.74,
        facing: 1,
        moving: false,
        speedRatio: 0,
        stridePhase: 0,
        worldTime: t,
        attackProgress: 0,
        lungeAngle: 0,
        hitFlash: 0,
        healFlash: 0,
        levelUpFlash: 0,
        smokeVeil: false,
        equipped,
        scale,
      });

      raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [classId, equipped, width, height, scale]);

  return (
    <canvas
      ref={ref}
      width={width}
      height={height}
      className="pixelated block mx-auto"
    />
  );
}
