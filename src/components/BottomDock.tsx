import React, { useEffect, useState } from 'react';
import { BookHeart, Camera, LayoutGrid, Settings } from 'lucide-react';
import { useCloudnest } from '../context/CloudnestContext';
import { useIsHorizontalDock } from '../hooks/useLayoutMode';
import { soundFx } from '../services/soundEffects';
import type { AppTab } from '../types';

const TABS: Array<{ id: AppTab; label: string; icon: typeof LayoutGrid }> = [
  { id: 'board', label: 'Nest', icon: LayoutGrid },
  { id: 'camera', label: 'Camera', icon: Camera },
  { id: 'journal', label: 'Journal', icon: BookHeart },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export const BottomDock: React.FC = () => {
  const { activeTab, setActiveTab, tokens } = useCloudnest();
  const isHorizontalDock = useIsHorizontalDock();
  const [inputFocused, setInputFocused] = useState(false);

  useEffect(() => {
    let blurTimer: ReturnType<typeof setTimeout> | null = null;
    const checkFocus = () => {
      const el = document.activeElement;
      const isTextInput =
        el instanceof HTMLInputElement
          ? !['checkbox', 'radio', 'range', 'button', 'submit', 'file', 'color'].includes(el.type)
          : el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement;
      setInputFocused(Boolean(isTextInput));
    };
    const onFocusOut = () => {
      if (blurTimer) clearTimeout(blurTimer);
      blurTimer = setTimeout(checkFocus, 80);
    };
    document.addEventListener('focusin', checkFocus);
    document.addEventListener('focusout', onFocusOut);
    return () => {
      document.removeEventListener('focusin', checkFocus);
      document.removeEventListener('focusout', onFocusOut);
      if (blurTimer) clearTimeout(blurTimer);
    };
  }, []);

  const hideForKeyboard = !isHorizontalDock && inputFocused;

  // Strictly 100% solid opaque tactile dock (zero glassmorphism)
  const dockSurface = tokens.mode === 'velvet' ? '#230D14' : '#F3E7D9';
  const dockBorder = tokens.mode === 'velvet' ? '#582132' : '#D5BFAD';
  const idleTileBg = tokens.mode === 'velvet' ? '#31141E' : '#FFFFFF';

  return (
    <nav
      aria-label="Primary navigation"
      className={
        isHorizontalDock
          ? 'pointer-events-none fixed left-0 top-1/2 z-30 flex -translate-y-1/2 items-center pl-[max(12px,env(safe-area-inset-left))]'
          : `pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center px-4 pb-[max(12px,env(safe-area-inset-bottom))] transition-all duration-150 ${
              hideForKeyboard ? 'translate-y-24 opacity-0' : 'translate-y-0 opacity-100'
            }`
      }
    >
      <div
        style={{
          backgroundColor: dockSurface,
          borderColor: dockBorder,
          boxShadow: '0 8px 24px rgba(36, 16, 20, 0.2)',
        }}
        className={`pointer-events-auto flex items-center rounded-[22px] border ${
          isHorizontalDock ? 'flex-col gap-2 px-2.5 py-2.5' : 'flex-row gap-2.5 px-3.5 py-2'
        }`}
      >
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              aria-label={tab.label}
              aria-current={active ? 'page' : undefined}
              onClick={() => {
                if (tab.id !== activeTab) soundFx.pinTap();
                setActiveTab(tab.id);
              }}
              className="flex min-w-[52px] cursor-pointer flex-col items-center justify-center rounded-xl py-0.5 select-none active:scale-95 transition-transform duration-150"
            >
              <div
                style={{
                  backgroundColor: active ? tokens.bgBurgundy : idleTileBg,
                  color: active ? tokens.inkOnBurgundy : tokens.inkSecondary,
                  borderColor: active ? tokens.accentBrass : dockBorder,
                }}
                className="flex size-11 items-center justify-center rounded-[14px] border transition-colors duration-150"
              >
                <Icon className="h-[19px] w-[19px]" strokeWidth={active ? 2.2 : 1.8} />
              </div>
              <span
                style={{
                  color: active ? tokens.accentBurgundy : tokens.inkMuted,
                }}
                className={`mt-1 text-[10px] leading-none ${
                  active ? 'font-bold' : 'font-medium'
                }`}
              >
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
