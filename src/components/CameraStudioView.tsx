import React, { useEffect, useRef, useState } from 'react';
import { Camera, RefreshCw, Sparkles, Timer, Trash2, Upload, X } from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { Camera as CapCamera, CameraResultType, CameraSource } from '@capacitor/camera';
import { useCloudnest } from '../context/CloudnestContext';
import { POLAROID_FILTERS, POLAROID_TEMPLATES } from '../data/templates';
import { soundFx } from '../services/soundEffects';
import type { PolaroidFilterId, PolaroidTemplateId } from '../types';
import { PhotoEditorModal } from './PhotoEditorModal';

const TIMER_STEPS: Array<0 | 3 | 5 | 8> = [0, 3, 5, 8];

export const CameraStudioView: React.FC = () => {
  const {
    dates,
    photos,
    tokens,
    pendingCameraDateId,
    editingPhotoId,
    setEditingPhotoId,
    deletePhotoMemory,
    showToast,
  } = useCloudnest();

  const [cameraMode, setCameraMode] = useState<'regular' | 'polaroid'>('polaroid');
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [timerSec, setTimerSec] = useState<0 | 3 | 5 | 8>(0);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [selectedDateId, setSelectedDateId] = useState<string>(pendingCameraDateId || '');
  const [customCaption, setCustomCaption] = useState('');
  const [previewTemplate, setPreviewTemplate] = useState<PolaroidTemplateId>('coquette-lace');
  const [previewFilter, setPreviewFilter] = useState<PolaroidFilterId>('none');
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [confirmDeletePhotoId, setConfirmDeletePhotoId] = useState<string | null>(null);
  const [capturedForEdit, setCapturedForEdit] = useState<{
    dataUrl: string;
    mode: 'regular' | 'polaroid';
  } | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setSelectedDateId(pendingCameraDateId || '');
    if (pendingCameraDateId) {
      const d = dates.find((item) => item.id === pendingCameraDateId);
      setCustomCaption(d ? `${d.place}${d.area ? ` · ${d.area}` : ''}` : '');
    } else {
      setCustomCaption('');
    }
  }, [dates, pendingCameraDateId]);

  useEffect(() => {
    let active = true;
    const startCamera = async () => {
      setCameraError(null);
      setCameraReady(false);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError('Tap Shutter or Import below');
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode, width: { ideal: 1280 }, height: { ideal: 1280 } },
          audio: false,
        });
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
          setCameraReady(true);
        }
      } catch {
        setCameraError('Tap Shutter for Native Camera or Import Pic');
      }
    };
    void startCamera();

    return () => {
      active = false;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, [facingMode]);

  const linkedDate = dates.find((d) => d.id === selectedDateId);

  const captureFromVideo = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    soundFx.shutter();

    const w = video.videoWidth;
    const h = video.videoHeight;
    const side = cameraMode === 'polaroid' ? Math.min(w, h) : w;
    const outH = cameraMode === 'polaroid' ? Math.min(w, h) : h;

    const canvas = document.createElement('canvas');
    canvas.width = side;
    canvas.height = outH;
    const ctx = canvas.getContext('2d')!;
    if (facingMode === 'user') {
      ctx.translate(side, 0);
      ctx.scale(-1, 1);
    }
    const sx = (w - side) / 2;
    const sy = (h - outH) / 2;
    ctx.drawImage(video, sx, sy, side, outH, 0, 0, side, outH);

    setCapturedForEdit({
      dataUrl: canvas.toDataURL('image/jpeg', 0.94),
      mode: cameraMode,
    });
  };

  const handleNativeCamera = async () => {
    if (Capacitor.isNativePlatform()) {
      try {
        const pic = await CapCamera.getPhoto({
          quality: 92,
          resultType: CameraResultType.DataUrl,
          source: CameraSource.Camera,
        });
        if (pic.dataUrl) {
          soundFx.shutter();
          setCapturedForEdit({ dataUrl: pic.dataUrl, mode: cameraMode });
        }
        return;
      } catch {}
    }
    fileInputRef.current?.click();
  };

  const handleShutterPress = () => {
    if (!cameraReady) {
      void handleNativeCamera();
      return;
    }
    if (timerSec === 0) {
      captureFromVideo();
      return;
    }
    setCountdown(timerSec);
    let left = timerSec;
    const iv = setInterval(() => {
      left -= 1;
      if (left <= 0) {
        clearInterval(iv);
        setCountdown(null);
        captureFromVideo();
      } else {
        setCountdown(left);
      }
    }, 1000);
  };

  const cycleTimer = () => {
    const idx = TIMER_STEPS.indexOf(timerSec);
    setTimerSec(TIMER_STEPS[(idx + 1) % TIMER_STEPS.length]);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCapturedForEdit({ dataUrl: reader.result, mode: cameraMode });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const activeTemplateMeta =
    POLAROID_TEMPLATES.find((t) => t.id === previewTemplate) || POLAROID_TEMPLATES[0];
  const activeFilterMeta =
    POLAROID_FILTERS.find((f) => f.id === previewFilter) || POLAROID_FILTERS[0];
  const existingEditPhoto = editingPhotoId
    ? photos.find((p) => p.id === editingPhotoId)
    : undefined;

  return (
    <div className="space-y-3 pb-24">
      {/* Compact Mode Toggle (+ removable pinned date badge only when launched from a date note) */}
      <div className="flex flex-wrap items-center justify-center gap-2">
        <div
          style={{ backgroundColor: tokens.bgSurface, borderColor: tokens.borderHairline }}
          className="flex rounded-xl border p-0.5"
        >
          <button
            type="button"
            onClick={() => setCameraMode('regular')}
            style={{
              backgroundColor: cameraMode === 'regular' ? tokens.bgBurgundy : 'transparent',
              color: cameraMode === 'regular' ? tokens.inkOnBurgundy : tokens.inkSecondary,
            }}
            className="cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors duration-150"
          >
            Regular
          </button>
          <button
            type="button"
            onClick={() => setCameraMode('polaroid')}
            style={{
              backgroundColor: cameraMode === 'polaroid' ? tokens.bgBurgundy : 'transparent',
              color: cameraMode === 'polaroid' ? tokens.inkOnBurgundy : tokens.inkSecondary,
            }}
            className="cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors duration-150"
          >
            Polaroid
          </button>
        </div>

        {linkedDate && (
          <button
            type="button"
            onClick={() => {
              setSelectedDateId('');
              setCustomCaption('');
            }}
            style={{
              backgroundColor: tokens.bgBlushTint,
              color: tokens.accentBurgundy,
              borderColor: tokens.borderHairline,
            }}
            className="inline-flex cursor-pointer items-center gap-1 rounded-xl border px-3 py-1.5 text-[11px] font-semibold"
          >
            <span>Pinning to: {linkedDate.place}</span>
            <X className="h-3 w-3" />
          </button>
        )}
      </div>

      {/* Centered Analog Viewfinder */}
      <div className="mx-auto flex w-full justify-center">
        <div
          style={
            cameraMode === 'polaroid'
              ? {
                  backgroundColor: activeTemplateMeta.frameBg,
                  borderColor: activeTemplateMeta.accentColor,
                  boxShadow: '0 10px 26px rgba(36, 16, 20, 0.16)',
                }
              : {
                  backgroundColor: '#180A0E',
                  borderColor: tokens.borderStrong,
                  boxShadow: tokens.shadowCard,
                }
          }
          className={`relative mx-auto w-full max-w-[296px] overflow-hidden border transition-all duration-200 ${
            cameraMode === 'polaroid' ? 'rounded-md p-3 pb-4' : 'rounded-2xl p-1.5'
          }`}
        >
          <div
            className={`relative w-full overflow-hidden bg-[#1D0F13] ${
              cameraMode === 'polaroid' ? 'aspect-square rounded-xs' : 'aspect-[4/4.4] rounded-xl'
            }`}
          >
            <video
              ref={videoRef}
              playsInline
              muted
              style={{
                transform: facingMode === 'user' ? 'scaleX(-1)' : 'none',
                filter:
                  cameraMode === 'polaroid' && activeFilterMeta.cssFilter !== 'none'
                    ? activeFilterMeta.cssFilter
                    : 'none',
              }}
              className="h-full w-full object-cover"
            />
            {!cameraReady && (
              <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center text-[#FAF4EC]">
                <Camera className="mb-1.5 h-7 w-7 opacity-75" />
                <p className="text-[11px] opacity-85">{cameraError || 'Starting camera...'}</p>
              </div>
            )}
            {countdown !== null && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/40">
                <span className="font-serif-editorial text-6xl font-bold text-white tabular-nums">
                  {countdown}
                </span>
              </div>
            )}
          </div>

          {cameraMode === 'polaroid' && (
            <div className="mt-2">
              <input
                type="text"
                value={customCaption}
                onChange={(e) => setCustomCaption(e.target.value)}
                placeholder="Write Polaroid caption..."
                style={{ color: activeTemplateMeta.captionColor }}
                className="font-handwriting w-full bg-transparent text-center text-lg font-semibold leading-none outline-none placeholder:opacity-55"
              />
            </div>
          )}
        </div>
      </div>

      {/* Hardware-Inspired Shutter & 3s/5s/8s Timer Controls */}
      <div className="flex items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          style={{
            backgroundColor: tokens.bgSurface,
            color: tokens.inkPrimary,
            borderColor: tokens.borderHairline,
          }}
          className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold"
        >
          <Upload className="h-4 w-4" /> Import
        </button>

        <button
          type="button"
          onClick={handleShutterPress}
          aria-label="Capture photo"
          style={{
            backgroundColor: tokens.bgBurgundy,
            borderColor: tokens.accentBrass,
          }}
          className="flex h-14 w-14 shrink-0 cursor-pointer items-center justify-center rounded-full border-[3px] text-white shadow-md active:scale-95 transition-transform"
        >
          <Camera className="h-6 w-6" />
        </button>

        <button
          type="button"
          aria-label="Flip camera"
          onClick={() =>
            setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'))
          }
          style={{
            backgroundColor: tokens.bgSurface,
            borderColor: tokens.borderHairline,
          }}
          className="flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-xl border"
        >
          <RefreshCw className="h-4 w-4" />
        </button>

        <button
          type="button"
          aria-label="Cycle timer 3s 5s 8s"
          onClick={cycleTimer}
          style={{
            backgroundColor: timerSec > 0 ? tokens.bgBurgundy : tokens.bgSurface,
            color: timerSec > 0 ? tokens.inkOnBurgundy : tokens.inkPrimary,
            borderColor: tokens.borderHairline,
          }}
          className="font-stamp inline-flex min-h-[44px] cursor-pointer items-center gap-1 rounded-xl border px-3 py-2 text-xs font-semibold"
        >
          <Timer className="h-4 w-4" /> {timerSec > 0 ? `${timerSec}s` : 'Off'}
        </button>
      </div>

      {/* Polaroid Paper & Film Tone Strips */}
      {cameraMode === 'polaroid' && (
        <div
          style={{ borderColor: tokens.borderHairline }}
          className="min-w-0 max-w-full space-y-2 border-t pt-2.5"
        >
          <div className="no-scrollbar flex max-w-full gap-1.5 overflow-x-auto pb-0.5">
            {POLAROID_TEMPLATES.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setPreviewTemplate(t.id)}
                style={{
                  backgroundColor: t.frameBg,
                  color: t.captionColor,
                  borderColor: previewTemplate === t.id ? tokens.accentBurgundy : t.accentColor,
                }}
                className={`shrink-0 cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
                  previewTemplate === t.id ? 'ring-1 ring-[#6B1D2F]' : ''
                }`}
              >
                {t.name}
              </button>
            ))}
          </div>
          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
            <Sparkles className="h-3.5 w-3.5 shrink-0 opacity-65" />
            {POLAROID_FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setPreviewFilter(f.id)}
                style={{
                  backgroundColor:
                    previewFilter === f.id ? tokens.bgBurgundy : tokens.bgSurface,
                  color: previewFilter === f.id ? tokens.inkOnBurgundy : tokens.inkSecondary,
                  borderColor: tokens.borderHairline,
                }}
                className="shrink-0 cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] font-medium"
              >
                {f.name}
              </button>
            ))}
          </div>
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileUpload}
        className="hidden"
      />

      {/* Saved Shots */}
      {photos.length > 0 && (
        <div style={{ borderColor: tokens.borderHairline }} className="border-t pt-3">
          <h3 className="font-serif-editorial mb-2 text-lg font-semibold">
            Saved Shots ({photos.length})
          </h3>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {photos.map((p) => {
              const confirming = confirmDeletePhotoId === p.id;
              return (
                <div
                  key={p.id}
                  style={{ backgroundColor: tokens.bgSurface, borderColor: tokens.borderHairline }}
                  className="relative overflow-hidden rounded-xl border"
                >
                  <button
                    type="button"
                    onClick={() => setEditingPhotoId(p.id)}
                    className="block w-full cursor-pointer text-left"
                  >
                    <img
                      src={p.dataUrl}
                      alt={p.fileName}
                      className="aspect-square w-full object-cover"
                    />
                  </button>
                  <div className="flex items-center justify-between gap-1 px-2 py-1">
                    <span className="font-stamp min-w-0 truncate text-[9px] font-medium">
                      {p.fileName}
                    </span>
                    <button
                      type="button"
                      aria-label={`Delete ${p.fileName}`}
                      onClick={() => setConfirmDeletePhotoId(confirming ? null : p.id)}
                      style={{ color: tokens.inkMuted }}
                      className="shrink-0 cursor-pointer rounded-md p-1 hover:text-[#9E1C32]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {confirming && (
                    <div
                      style={{
                        backgroundColor: tokens.bgSurface,
                        borderColor: tokens.borderStrong,
                      }}
                      className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 border p-2 text-center"
                    >
                      <span className="text-[11px] font-semibold">Delete photo?</span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            soundFx.pinTap();
                            deletePhotoMemory(p.id);
                            setConfirmDeletePhotoId(null);
                            showToast(`Removed ${p.fileName}`);
                          }}
                          className="cursor-pointer rounded-lg bg-[#9E1C32] px-2.5 py-1 text-[11px] font-semibold text-white"
                        >
                          Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeletePhotoId(null)}
                          style={{
                            backgroundColor: tokens.bgSurfaceAlt,
                            color: tokens.inkPrimary,
                          }}
                          className="cursor-pointer rounded-lg px-2 py-1 text-[11px] font-semibold"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {capturedForEdit && (
        <PhotoEditorModal
          initialRawDataUrl={capturedForEdit.dataUrl}
          initialMode={capturedForEdit.mode}
          linkedDateId={selectedDateId || undefined}
          initialPlaceName={linkedDate?.place || customCaption.trim() || 'CloudnestSnap'}
          initialDateStr={linkedDate?.date}
          initialCaption={customCaption}
          initialPolaroidTemplate={previewTemplate}
          initialPolaroidFilter={previewFilter}
          onClose={() => setCapturedForEdit(null)}
        />
      )}

      {existingEditPhoto && (
        <PhotoEditorModal
          initialRawDataUrl={existingEditPhoto.rawDataUrl || existingEditPhoto.dataUrl}
          initialMode={existingEditPhoto.mode}
          existingPhoto={existingEditPhoto}
          onClose={() => setEditingPhotoId(null)}
        />
      )}
    </div>
  );
};
