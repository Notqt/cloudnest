import React, { useEffect, useRef, useState } from 'react';
import { useCloudnest } from '../context/CloudnestContext';
import { useIsHorizontalDock } from '../hooks/useLayoutMode';
import { soundFx } from '../services/soundEffects';
import type { MascotState } from '../types';
import { Mascot3D } from './Mascot3D';

const CLOUD_QUIPS = [
  'arf! checking our nest!',
  'did someone say snacks?',
  'ready for our next date!',
  'tail wagging for u two',
  'patrolling the board!',
  'cozy corner patrol',
];

export const CloudWalker: React.FC = () => {
  const { settings, isModalOpen, tokens } = useCloudnest();
  const isHorizontalDock = useIsHorizontalDock();
  const [x, setX] = useState(24);
  const [dir, setDir] = useState<1 | -1>(1);
  const [petState, setPetState] = useState<MascotState>('isWalking');
  const [quip, setQuip] = useState<string | null>(null);
  const targetXRef = useRef(180);
  const xRef = useRef(24);
  const pauseUntilRef = useRef(0);

  const shouldHide = !settings.cloudRoamingEnabled || isModalOpen;

  useEffect(() => {
    if (shouldHide) return;
    let raf = 0;
    let last = performance.now();

    const pickNewTarget = () => {
      const minX = isHorizontalDock ? 96 : 12;
      const maxW = Math.max(140, (typeof window !== 'undefined' ? window.innerWidth : 380) - 96 - minX);
      targetXRef.current = minX + Math.random() * maxW;
    };
    pickNewTarget();

    const step = (now: number) => {
      raf = requestAnimationFrame(step);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      if (now < pauseUntilRef.current) return;

      const diff = targetXRef.current - xRef.current;
      if (Math.abs(diff) < 6) {
        setPetState(Math.random() < 0.25 ? 'isNapping' : 'isIdle');
        pauseUntilRef.current = now + 2400 + Math.random() * 3200;
        setTimeout(() => {
          pickNewTarget();
          setPetState('isWalking');
        }, 2300);
        return;
      }

      const nextDir: 1 | -1 = diff > 0 ? 1 : -1;
      setDir(nextDir);
      setPetState('isWalking');
      const speed = 34; // calm cozy stroll px/sec
      xRef.current += nextDir * speed * dt;
      setX(xRef.current);
    };

    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [shouldHide]);

  if (shouldHide) return null;

  const handlePetCloud = () => {
    soundFx.pinTap();
    setPetState('isHappy');
    pauseUntilRef.current = performance.now() + 2200;
    const msg = CLOUD_QUIPS[Math.floor(Math.random() * CLOUD_QUIPS.length)];
    setQuip(msg);
    setTimeout(() => {
      setQuip(null);
      setPetState('isWalking');
    }, 2300);
  };

  return (
    <div
      style={{
        transform: `translate3d(${Math.round(x)}px, 0, 0)`,
        bottom: isHorizontalDock
          ? 'calc(env(safe-area-inset-bottom, 0px) + 12px)'
          : 'calc(env(safe-area-inset-bottom, 0px) + 84px)',
      }}
      className="pointer-events-none fixed left-0 z-20 transition-opacity duration-200"
    >
      <div className="pointer-events-auto relative flex flex-col items-center">
        {quip && (
          <div
            style={{
              backgroundColor: tokens.bgSurface,
              color: tokens.inkPrimary,
              borderColor: tokens.borderStrong,
            }}
            className="animate-gentle-pop mb-0.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium shadow-sm whitespace-nowrap"
          >
            {quip}
          </div>
        )}
        <Mascot3D
          character="cloud"
          status={petState}
          walkDirection={dir}
          size={64}
          onClick={handlePetCloud}
        />
      </div>
    </div>
  );
};
