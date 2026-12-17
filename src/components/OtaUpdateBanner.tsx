import React, { useState } from 'react';
import { ArrowDownToLine, ExternalLink, RefreshCw, X } from 'lucide-react';
import { useCloudnest } from '../context/CloudnestContext';

export const OtaUpdateBanner: React.FC = () => {
  const {
    availableUpdate,
    availableUpdateKind,
    isApplyingUpdate,
    applyAvailableUpdate,
    dismissAvailableUpdate,
    tokens,
  } = useCloudnest();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!availableUpdate) return null;

  const isApk = availableUpdateKind === 'apk-required';

  const handleInstall = async () => {
    setErrorMsg(null);
    if (isApk && availableUpdate.apkUrl) {
      window.open(availableUpdate.apkUrl, '_blank', 'noopener,noreferrer');
      return;
    }
    const res = await applyAvailableUpdate();
    if (!res.ok && res.error) {
      setErrorMsg(res.error);
    }
  };

  return (
    <div
      role="dialog"
      aria-label="New Cloudnest update available"
      style={{
        backgroundColor: tokens.bgSurface,
        borderColor: tokens.borderStrong,
        color: tokens.inkPrimary,
        boxShadow: '0 16px 36px rgba(42, 18, 23, 0.24)',
      }}
      className="animate-gentle-pop fixed inset-x-3 top-[calc(env(safe-area-inset-top,0px)+14px)] z-50 mx-auto max-w-md rounded-2xl border p-4"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-2.5">
          <div
            style={{
              backgroundColor: tokens.bgBlushTint,
              color: tokens.accentBurgundy,
            }}
            className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl"
          >
            {isApplyingUpdate ? (
              <RefreshCw className="h-4 w-4 animate-spin" />
            ) : (
              <ArrowDownToLine className="h-4 w-4" />
            )}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-serif-editorial text-lg font-semibold leading-tight">
                New Update Available
              </h3>
              <span
                style={{
                  backgroundColor: tokens.bgBurgundy,
                  color: tokens.inkOnBurgundy,
                }}
                className="font-stamp rounded-md px-1.5 py-0.5 text-[10px] font-medium tabular-nums"
              >
                v{availableUpdate.versionName}
              </span>
            </div>
            <p style={{ color: tokens.inkSecondary }} className="mt-1 text-xs leading-relaxed">
              {availableUpdate.notes ||
                'Fresh polish and improvements are ready to load directly inside Cloudnest.'}
            </p>
            {errorMsg && (
              <p className="mt-1 text-[11px] font-medium text-[#9E1C32]">{errorMsg}</p>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={dismissAvailableUpdate}
          aria-label="Dismiss update notice"
          style={{ color: tokens.inkMuted }}
          className="cursor-pointer rounded-lg p-1.5 hover:bg-black/5"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-3 flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={dismissAvailableUpdate}
          style={{
            borderColor: tokens.borderHairline,
            color: tokens.inkSecondary,
          }}
          className="cursor-pointer rounded-xl border px-3 py-2 text-xs font-semibold"
        >
          Later
        </button>
        <button
          type="button"
          disabled={isApplyingUpdate}
          onClick={() => void handleInstall()}
          style={{
            backgroundColor: tokens.bgBurgundy,
            color: tokens.inkOnBurgundy,
          }}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold disabled:opacity-60"
        >
          {isApplyingUpdate ? (
            <>
              <RefreshCw className="h-3.5 w-3.5 animate-spin" />
              Updating...
            </>
          ) : isApk ? (
            <>
              <ExternalLink className="h-3.5 w-3.5" />
              Get APK
            </>
          ) : (
            <>
              <ArrowDownToLine className="h-3.5 w-3.5" />
              Update Now
            </>
          )}
        </button>
      </div>
    </div>
  );
};
