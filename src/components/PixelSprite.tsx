import { useMemo } from 'react';
import { getSpriteDataUrl } from '../game/sprites';

interface PixelSpriteProps {
  spriteKey: string;
  size?: number;
  className?: string;
  alt?: string;
}

export function PixelSprite({ spriteKey, size = 32, className = '', alt = '' }: PixelSpriteProps) {
  const url = useMemo(() => getSpriteDataUrl(spriteKey), [spriteKey]);
  if (!url) return null;
  return (
    <img
      src={url}
      alt={alt}
      width={size}
      height={size}
      draggable={false}
      className={`pixelated shrink-0 pointer-events-none select-none ${className}`}
      style={{ width: size, height: size }}
    />
  );
}
