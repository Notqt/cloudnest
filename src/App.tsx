import { useEffect } from 'react';
import { CloudnestProvider, useCloudnest } from './context/CloudnestContext';
import { useIsHorizontalDock } from './hooks/useLayoutMode';
import { formatCoupleNames } from './services/storageService';
import { BoardView } from './components/BoardView';
import { BottomDock } from './components/BottomDock';
import { CameraStudioView } from './components/CameraStudioView';
import { CloudWalker } from './components/CloudWalker';
import { FloatingPenggayAssistant } from './components/FloatingPenggayAssistant';
import { HouseAndSettingsView } from './components/HouseAndSettingsView';
import { JournalView } from './components/JournalView';
import { OtaUpdateBanner } from './components/OtaUpdateBanner';
import { WrappedModal } from './components/WrappedModal';

declare global {
  interface Window {
    __cloudnestHandleBack?: () => boolean;
  }
}

function CloudnestShell() {
  const { ready, activeTab, setActiveTab, settings, tokens, toastMessage } = useCloudnest();
  const isHorizontalDock = useIsHorizontalDock();

  useEffect(() => {
    window.__cloudnestHandleBack = () => {
      if (activeTab !== 'board') {
        setActiveTab('board');
        return true;
      }
      return false;
    };
    return () => {
      delete window.__cloudnestHandleBack;
    };
  }, [activeTab, setActiveTab]);

  if (!ready) {
    return (
      <div
        style={{ backgroundColor: tokens.bgCanvas, color: tokens.inkPrimary }}
        className="flex min-h-dvh flex-col items-center justify-center p-6 text-center"
      >
        <img
          src="./branding/cloud-logo.png"
          alt="Cloudnest"
          className="mb-3 h-20 w-20 rounded-full border border-[#6B1D2F]/25 object-cover"
        />
        <h1 className="font-serif-editorial text-3xl font-bold">Cloudnest</h1>
      </div>
    );
  }

  const ownerSubtitle = formatCoupleNames(settings.partnerA, settings.partnerB);

  return (
    <div
      style={{
        backgroundColor: tokens.bgCanvas,
        color: tokens.inkPrimary,
      }}
      className="min-h-dvh overflow-x-clip"
    >
      {/* Editorial Stationery Masthead */}
      <header
        style={{
          backgroundColor: tokens.bgSurface,
          borderColor: tokens.borderHairline,
        }}
        className="sticky top-0 z-20 border-b px-4 pb-2.5 pt-[calc(env(safe-area-inset-top,0px)+10px)]"
      >
        <div className="mx-auto flex max-w-4xl items-center justify-between">
          <button
            type="button"
            onClick={() => setActiveTab('board')}
            style={{ color: tokens.inkPrimary }}
            className="flex cursor-pointer items-center gap-2.5 text-left"
          >
            <img
              src="./branding/cloud-logo.png"
              alt="Cloudnest logo"
              className="h-9 w-9 rounded-full border border-[#6B1D2F]/25 object-cover"
            />
            <div>
              <h1 className="font-serif-editorial text-[26px] font-bold leading-none">
                Cloudnest
              </h1>
              <p style={{ color: tokens.inkMuted }} className="mt-0.5 text-[11px] font-medium">
                {ownerSubtitle}
              </p>
            </div>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main
        className={`mx-auto max-w-4xl pt-3.5 ${
          isHorizontalDock ? 'pl-24 pr-5 pb-8' : 'px-3.5 pb-24'
        }`}
      >
        {activeTab === 'board' && <BoardView />}
        {activeTab === 'camera' && <CameraStudioView />}
        {activeTab === 'journal' && <JournalView />}
        {activeTab === 'settings' && <HouseAndSettingsView />}
      </main>

      <OtaUpdateBanner />
      <WrappedModal />
      <CloudWalker />
      <FloatingPenggayAssistant />
      <BottomDock />

      {toastMessage && (
        <div
          style={{
            backgroundColor: tokens.bgBurgundyDeep,
            color: tokens.inkOnBurgundy,
            boxShadow: '0 8px 20px rgba(36, 16, 20, 0.25)',
          }}
          className="animate-gentle-pop fixed left-1/2 top-16 z-50 -translate-x-1/2 rounded-xl px-4 py-2 text-xs font-semibold"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <CloudnestProvider>
      <CloudnestShell />
    </CloudnestProvider>
  );
}
