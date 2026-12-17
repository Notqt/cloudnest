import { useCallback, useEffect, useRef, useState } from 'react';

interface Position {
  x: number;
  y: number;
}

interface UseDraggableFloatingOptions {
  storageKey: string;
  defaultPosition: () => Position;
  margin?: number;
  onPickup?: () => void;
  onDrop?: () => void;
  onTap?: () => void;
}

export function useDraggableFloating({
  storageKey,
  defaultPosition,
  margin = 10,
  onPickup,
  onDrop,
  onTap,
}: UseDraggableFloatingOptions) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<Position>(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const p = JSON.parse(saved);
        if (typeof p?.x === 'number' && typeof p?.y === 'number') return p;
      }
    } catch {}
    return defaultPosition();
  });

  const posRef = useRef(pos);
  posRef.current = pos;

  const [isDragging, setIsDragging] = useState(false);
  const dragState = useRef<{
    active: boolean;
    moved: boolean;
    pointerId: number | null;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  }>({
    active: false,
    moved: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    originX: 0,
    originY: 0,
  });

  const clampPos = useCallback(
    (raw: Position): Position => {
      const w = typeof window !== 'undefined' ? window.innerWidth : 400;
      const h = typeof window !== 'undefined' ? window.innerHeight : 800;
      const boxW = containerRef.current?.offsetWidth || 84;
      const boxH = containerRef.current?.offsetHeight || 88;
      return {
        x: Math.min(Math.max(margin, raw.x), Math.max(margin, w - boxW - margin)),
        y: Math.min(Math.max(margin + 52, raw.y), Math.max(margin + 52, h - boxH - margin - 74)),
      };
    },
    [margin]
  );

  useEffect(() => {
    const onResize = () => {
      setPos((prev) => clampPos(prev));
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [clampPos]);

  const setPosition = useCallback(
    (next: Position) => {
      const clamped = clampPos(next);
      posRef.current = clamped;
      setPos(clamped);
      try {
        localStorage.setItem(storageKey, JSON.stringify(clamped));
      } catch {}
    },
    [clampPos, storageKey]
  );

  const onPointerDown = useCallback((e: React.PointerEvent) => {
    if ((e.target as HTMLElement)?.closest('[data-no-drag]')) return;
    dragState.current = {
      active: true,
      moved: false,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: posRef.current.x,
      originY: posRef.current.y,
    };
  }, []);

  const onPointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (!dragState.current.active) return;
      const dx = e.clientX - dragState.current.startX;
      const dy = e.clientY - dragState.current.startY;
      if (!dragState.current.moved && Math.hypot(dx, dy) > 8) {
        dragState.current.moved = true;
        setIsDragging(true);
        try {
          (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
        } catch {}
        onPickup?.();
      }
      if (dragState.current.moved) {
        const clamped = clampPos({
          x: dragState.current.originX + dx,
          y: dragState.current.originY + dy,
        });
        posRef.current = clamped;
        setPos(clamped);
      }
    },
    [clampPos, onPickup]
  );

  const onPointerUp = useCallback(
    (e: React.PointerEvent) => {
      if (!dragState.current.active) return;
      const didMove = dragState.current.moved;
      dragState.current.active = false;
      dragState.current.moved = false;
      setIsDragging(false);
      try {
        if ((e.currentTarget as HTMLElement).hasPointerCapture?.(e.pointerId)) {
          (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
        }
      } catch {}
      if (didMove) {
        try {
          localStorage.setItem(storageKey, JSON.stringify(posRef.current));
        } catch {}
        onDrop?.();
      } else {
        onTap?.();
      }
    },
    [onDrop, onTap, storageKey]
  );

  return {
    containerRef,
    pos,
    posRef,
    isDragging,
    setPosition,
    onPointerDown,
    onPointerMove,
    onPointerUp,
  };
}
