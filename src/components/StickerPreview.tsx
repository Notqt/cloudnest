import React, { useEffect, useRef } from 'react';
import { drawStickerVector } from '../services/stickerRenderer';
import type { StickerKind } from '../types';

export const StickerPreview: React.FC<{ kind: StickerKind; size?: number }> = ({
  kind,
  size = 44,
}) => {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);
    ctx.translate(size / 2, size / 2);
    drawStickerVector(ctx, kind, size * 0.42);
  }, [kind, size]);

  return <canvas ref={ref} style={{ width: size, height: size }} className="block" />;
};
