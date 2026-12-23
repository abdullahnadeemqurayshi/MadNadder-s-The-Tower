import { useEffect, useRef } from 'react';
import { getPortraitCanvas } from '../game/portraits';

interface PixelPortraitProps {
  portraitKey: string;
  size?: number;
  talking?: boolean;
  className?: string;
  alt?: string;
}

export function PixelPortrait({
  portraitKey,
  size = 64,
  talking = false,
  className = '',
  alt = 'Portrait',
}: PixelPortraitProps) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, cv.width, cv.height);
    const src = getPortraitCanvas(portraitKey, talking);
    ctx.drawImage(src, 0, 0, cv.width, cv.height);
  }, [portraitKey, talking]);

  return (
    <canvas
      ref={ref}
      width={64}
      height={64}
      aria-label={alt}
      className={`pixelated block shrink-0 ${className}`}
      style={{ width: size, height: size }}
    />
  );
}
