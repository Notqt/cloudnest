import React, { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Share } from '@capacitor/share';
import {
  Check,
  CircleDot,
  Cookie,
  Copy,
  GitBranch,
  Heart,
  Link2,
  Moon,
  RefreshCw,
  Share2,
  Sparkles,
  Sun,
  Trees,
  Unlink,
  Volume2,
} from 'lucide-react';
import { useCloudnest } from '../context/CloudnestContext';
import {
  getInstalledVersion,
  type InstalledVersionState,
} from '../services/otaService';
import {
  buildPairDeepLink,
  buildPairInviteMessage,
} from '../services/pairSyncService';
import { soundFx } from '../services/soundEffects';
import { speakPenggayText } from '../services/speechService';
import type { HouseMood } from '../types';

const HOUSE_MOODS: Array<{
  id: HouseMood;
  label: string;
  icon: typeof CircleDot;
}> = [
  { id: 'playing', label: 'Ball Play', icon: CircleDot },
  { id: 'snack', label: 'Snack Time', icon: Cookie },
  { id: 'napping', label: 'Cozy Nap', icon: Moon },
  { id: 'stargazing', label: 'Stargazing', icon: Sparkles },
  { id: 'picnic', label: 'Garden Picnic', icon: Trees },
  { id: 'cuddling', label: 'Cuddle Couch', icon: Heart },
];

export const HouseAndSettingsView: React.FC = () => {
  const {
    settings,
    tokens,
    updateSettings,
    createCouplePair,
    joinCouplePair,
    leaveCouplePair,
    syncCoupleNow,
    isSyncingPair,
    isCheckingUpdates,
    checkUpdatesNow,
    showToast,
  } = useCloudnest();

  const [joinInput, setJoinInput] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [installedVer, setInstalledVer] = useState<InstalledVersionState | null>(null);

  useEffect(() => {
    void getInstalledVersion().then(setInstalledVer);
  }, []);

  const handleCopyInvite = async () => {
    if (!settings.pairCode) return;
    const msg = buildPairInviteMessage(settings.pairCode);
    try {
      await navigator.clipboard.writeText(msg);
      setCopiedCode(true);
      showToast('Copied pairing code & link!');
      setTimeout(() => setCopiedCode(false), 2200);
    } catch {
      showToast(`Pairing code: ${settings.pairCode}`);
    }
  };

  const handleShareInvite = async () => {
    if (!settings.pairCode) return;
    const text = buildPairInviteMessage(settings.pairCode);
    const url = buildPairDeepLink(settings.pairCode);
    if (Capacitor.isNativePlatform()) {
      try {
        await Share.share({
          title: 'Join my Cloudnest',
          text,
          url,
          dialogTitle: 'Share Couple Pairing Link',
        });
        return;
      } catch {}
    }
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title: 'Join my Cloudnest', text, url });
        return;
      } catch {}
    }
    await handleCopyInvite();
  };

  const handleCheckUpdates = async () => {
    const res = await checkUpdatesNow(true);
    if (res.status === 'update-available' || res.status === 'apk-required') {
      showToast(`Update v${res.manifest?.versionName} found!`);
    } else if (res.status === 'error') {
      showToast(res.error || 'Could not reach updates server right now.');
    } else {
      showToast('Cloudnest is up to date!');
    }
  };

  return (
    <div className="space-y-4 pb-24">
      {/* Couple Pairing */}
      <section
        style={{
          backgroundColor: tokens.bgSurface,
          borderColor: tokens.borderHairline,
        }}
        className="space-y-3 rounded-2xl border p-4"
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-serif-editorial text-xl font-bold">Couple Pairing</h3>
          {settings.pairCode && (
            <span
              style={{
                backgroundColor: tokens.bgBlushTint,
                color: tokens.accentBurgundy,
              }}
              className="rounded-md px-2 py-0.5 text-[10px] font-semibold"
            >
              Connected
            </span>
          )}
        </div>

        {settings.pairCode ? (
          <div className="space-y-2.5">
            <div
              style={{
                backgroundColor: tokens.bgSurfaceAlt,
                borderColor: tokens.borderHairline,
              }}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5"
            >
              <div>
                <div style={{ color: tokens.inkMuted }} className="text-[10px] font-medium">
                  Shared Nest Code
                </div>
                <div className="font-stamp text-sm font-bold tracking-wide">
                  {settings.pairCode}
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleCopyInvite}
                  style={{
                    backgroundColor: tokens.bgSurface,
                    borderColor: tokens.borderHairline,
                  }}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold"
                >
                  {copiedCode ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                  {copiedCode ? 'Copied' : 'Copy'}
                </button>
                <button
                  type="button"
                  onClick={handleShareInvite}
                  style={{
                    backgroundColor: tokens.bgBurgundy,
                    color: tokens.inkOnBurgundy,
                  }}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold"
                >
                  <Share2 className="h-3 w-3" /> Invite
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                disabled={isSyncingPair}
                onClick={async () => {
                  const ok = await syncCoupleNow();
                  showToast(ok ? 'Synced shared Nest!' : 'Could not reach sync relay right now.');
                }}
                style={{
                  backgroundColor: tokens.bgSurfaceAlt,
                  borderColor: tokens.borderHairline,
                }}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold disabled:opacity-60"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isSyncingPair ? 'animate-spin' : ''}`} />
                {isSyncingPair ? 'Syncing...' : 'Sync Now'}
              </button>

              <button
                type="button"
                onClick={leaveCouplePair}
                style={{ color: tokens.inkMuted }}
                className="inline-flex cursor-pointer items-center gap-1 px-2 py-1 text-[11px] font-medium hover:underline"
              >
                <Unlink className="h-3 w-3" /> Unpair
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-2.5">
            <button
              type="button"
              disabled={isSyncingPair}
              onClick={() => void createCouplePair()}
              style={{
                backgroundColor: tokens.bgBurgundy,
                color: tokens.inkOnBurgundy,
              }}
              className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold disabled:opacity-60"
            >
              <Link2 className="h-3.5 w-3.5" />
              {isSyncingPair ? 'Creating Shared Nest...' : 'Create Couple Pairing Code & Link'}
            </button>

            <div className="flex gap-2">
              <input
                type="text"
                value={joinInput}
                onChange={(e) => setJoinInput(e.target.value)}
                placeholder="Or paste partner code (NEST-XXXX-XXXX)"
                style={{
                  backgroundColor: tokens.bgSurfaceAlt,
                  borderColor: tokens.borderHairline,
                }}
                className="min-w-0 flex-1 rounded-xl border px-3 py-2 text-xs outline-none"
              />
              <button
                type="button"
                disabled={isSyncingPair || !joinInput.trim()}
                onClick={async () => {
                  const ok = await joinCouplePair(joinInput);
                  if (ok) setJoinInput('');
                }}
                style={{
                  backgroundColor: tokens.bgSurfaceAlt,
                  borderColor: tokens.borderStrong,
                  color: tokens.accentBurgundy,
                }}
                className="shrink-0 cursor-pointer rounded-xl border px-3.5 py-2 text-xs font-semibold disabled:opacity-45"
              >
                Join
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Nest Personalization */}
      <section
        style={{
          backgroundColor: tokens.bgSurface,
          borderColor: tokens.borderHairline,
        }}
        className="space-y-3 rounded-2xl border p-4"
      >
        <h3 className="font-serif-editorial text-xl font-bold">Nest Personalization</h3>
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="mb-1 block text-xs font-semibold">Name 1</label>
            <input
              type="text"
              value={settings.partnerA}
              onChange={(e) => updateSettings({ partnerA: e.target.value })}
              placeholder="Your name"
              style={{ backgroundColor: tokens.bgSurfaceAlt, borderColor: tokens.borderHairline }}
              className="w-full rounded-xl border px-3 py-2 text-xs outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Name 2</label>
            <input
              type="text"
              value={settings.partnerB}
              onChange={(e) => updateSettings({ partnerB: e.target.value })}
              placeholder="Partner name (optional)"
              style={{ backgroundColor: tokens.bgSurfaceAlt, borderColor: tokens.borderHairline }}
              className="w-full rounded-xl border px-3 py-2 text-xs outline-none"
            />
          </div>
        </div>

        <button
          type="button"
          onClick={() =>
            updateSettings({
              themeMode: settings.themeMode === 'parchment' ? 'velvet' : 'parchment',
            })
          }
          style={{ backgroundColor: tokens.bgSurfaceAlt, borderColor: tokens.borderHairline }}
          className="inline-flex cursor-pointer items-center gap-2 rounded-xl border px-4 py-2 text-xs font-semibold"
        >
          {settings.themeMode === 'parchment' ? (
            <>
              <Moon className="h-3.5 w-3.5" /> Switch to Velvet Dark
            </>
          ) : (
            <>
              <Sun className="h-3.5 w-3.5" /> Switch to Cream Parchment
            </>
          )}
        </button>
      </section>

      {/* Penggay & Cloud */}
      <section
        style={{
          backgroundColor: tokens.bgSurface,
          borderColor: tokens.borderHairline,
        }}
        className="space-y-2.5 rounded-2xl border p-4"
      >
        <h3 className="font-serif-editorial text-xl font-bold">Penggay &amp; Cloud</h3>

        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            onClick={() => updateSettings({ penggayVoiceEnabled: !settings.penggayVoiceEnabled })}
            style={{
              backgroundColor: settings.penggayVoiceEnabled
                ? tokens.bgBlushTint
                : tokens.bgSurfaceAlt,
              color: settings.penggayVoiceEnabled ? tokens.accentBurgundy : tokens.inkSecondary,
              borderColor: tokens.borderHairline,
            }}
            className="cursor-pointer rounded-xl border px-1.5 py-2 text-center text-[11px] font-semibold whitespace-nowrap"
          >
            Voice: {settings.penggayVoiceEnabled ? 'On' : 'Off'}
          </button>

          <button
            type="button"
            onClick={() =>
              void speakPenggayText(
                'Hi! I am Penggay! Ready to help you pick a cozy date spot or talk anytime!',
                {
                  pitch: settings.penggayVoicePitch,
                  rate: settings.penggayVoiceRate,
                }
              )
            }
            style={{ borderColor: tokens.borderStrong }}
            className="inline-flex cursor-pointer items-center justify-center gap-1 rounded-xl border px-1.5 py-2 text-[11px] font-semibold whitespace-nowrap"
          >
            <Volume2 className="h-3.5 w-3.5 shrink-0" /> Test Voice
          </button>

          <button
            type="button"
            onClick={() => updateSettings({ cloudRoamingEnabled: !settings.cloudRoamingEnabled })}
            style={{
              backgroundColor: settings.cloudRoamingEnabled
                ? tokens.bgBlushTint
                : tokens.bgSurfaceAlt,
              color: settings.cloudRoamingEnabled ? tokens.accentBurgundy : tokens.inkSecondary,
              borderColor: tokens.borderHairline,
            }}
            className="cursor-pointer rounded-xl border px-1.5 py-2 text-center text-[11px] font-semibold whitespace-nowrap"
          >
            Cloud: {settings.cloudRoamingEnabled ? 'On' : 'Off'}
          </button>
        </div>
      </section>

      {/* Mini House Widget Activity */}
      <section
        style={{
          backgroundColor: tokens.bgSurface,
          borderColor: tokens.borderHairline,
        }}
        className="space-y-3 rounded-2xl border p-4"
      >
        <h3 className="font-serif-editorial text-xl font-bold">
          Mini House Widget Activity
        </h3>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {HOUSE_MOODS.map((m) => {
            const Icon = m.icon;
            const active = settings.widgetHouseMood === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  soundFx.pinTap();
                  updateSettings({ widgetHouseMood: m.id });
                  showToast(`Widget Mini House set to ${m.label}`);
                }}
                style={{
                  backgroundColor: active ? tokens.bgBurgundy : tokens.bgSurfaceAlt,
                  color: active ? tokens.inkOnBurgundy : tokens.inkPrimary,
                  borderColor: tokens.borderHairline,
                }}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-2.5 py-2 text-[11px] font-semibold"
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{m.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Automatic Live App Updates */}
      <section
        style={{
          backgroundColor: tokens.bgSurface,
          borderColor: tokens.borderHairline,
        }}
        className="space-y-3 rounded-2xl border p-4"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <GitBranch className="h-4 w-4 shrink-0" style={{ color: tokens.accentBurgundy }} />
            <h3 className="font-serif-editorial text-xl font-bold">App Updates</h3>
          </div>
          <span
            style={{
              backgroundColor: tokens.bgSurfaceAlt,
              color: tokens.inkSecondary,
            }}
            className="font-stamp rounded-md px-2 py-0.5 text-[10px] font-medium"
          >
            v{installedVer?.runningVersionName || '1.2.0'}
            {installedVer?.isUsingOtaBundle ? ' · OTA' : ''}
          </span>
        </div>

        <div className="flex items-center justify-between gap-3">
          <p style={{ color: tokens.inkSecondary }} className="text-xs leading-relaxed">
            Checks automatically online so new releases load inside Cloudnest without APK
            reinstalls.
          </p>
          <button
            type="button"
            disabled={isCheckingUpdates}
            onClick={() => void handleCheckUpdates()}
            style={{
              backgroundColor: tokens.bgBurgundy,
              color: tokens.inkOnBurgundy,
            }}
            className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold disabled:opacity-45"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isCheckingUpdates ? 'animate-spin' : ''}`} />
            {isCheckingUpdates ? 'Checking...' : 'Check'}
          </button>
        </div>
      </section>
    </div>
  );
};
