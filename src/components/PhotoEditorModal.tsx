import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Crop,
  Download,
  FlipHorizontal,
  Heart,
  PenTool,
  RotateCw,
  Sliders,
  Sparkles,
  Sticker,
  Trash2,
  Type,
  Undo2,
  X,
} from 'lucide-react';
import { useCloudnest } from '../context/CloudnestContext';
import {
  POLAROID_FILTERS,
  POLAROID_TEMPLATES,
  STICKER_CATALOG,
} from '../data/templates';
import {
  DEFAULT_ADJUSTMENTS,
  renderEditedPhoto,
} from '../services/photoExportService';
import { downloadPhotoToBrowser } from '../services/driveSyncService';
import { soundFx } from '../services/soundEffects';
import { buildPhotoFileName } from '../services/storageService';
import type {
  DrawStroke,
  PhotoAdjustments,
  PhotoMemory,
  PlacedSticker,
  PolaroidFilterId,
  PolaroidTemplateId,
  StickerKind,
} from '../types';
import { StickerPreview } from './StickerPreview';

interface PhotoEditorModalProps {
  initialRawDataUrl: string;
  initialMode: 'regular' | 'polaroid';
  existingPhoto?: PhotoMemory;
  linkedDateId?: string;
  initialPlaceName?: string;
  initialDateStr?: string;
  initialCaption?: string;
  initialPolaroidTemplate?: PolaroidTemplateId;
  initialPolaroidFilter?: PolaroidFilterId;
  onClose: () => void;
}

type EditorTool = 'adjust' | 'crop' | 'draw' | 'stickers' | 'polaroid' | 'text';

const PEN_COLORS = ['#6B1D2F', '#FFFDF9', '#2A1217', '#D67C8F', '#C49A52'];

export const PhotoEditorModal: React.FC<PhotoEditorModalProps> = ({
  initialRawDataUrl,
  initialMode,
  existingPhoto,
  linkedDateId,
  initialPlaceName,
  initialDateStr,
  initialCaption,
  initialPolaroidTemplate,
  initialPolaroidFilter,
  onClose,
}) => {
  const {
    dates,
    photos,
    tokens,
    savePhotoMemory,
    updatePhotoMemory,
    deletePhotoMemory,
    setIsModalOpen,
    showToast,
  } = useCloudnest();

  const linkedDate = existingPhoto?.dateEntryId
    ? dates.find((d) => d.id === existingPhoto.dateEntryId)
    : linkedDateId
      ? dates.find((d) => d.id === linkedDateId)
      : undefined;

  const [mode, setMode] = useState<'regular' | 'polaroid'>(existingPhoto?.mode || initialMode);
  const [placeName, setPlaceName] = useState(
    existingPhoto?.placeName || initialPlaceName || linkedDate?.place || 'CloudnestSnap'
  );
  const [dateStr, setDateStr] = useState(
    (existingPhoto?.capturedAt || initialDateStr || linkedDate?.date || new Date().toISOString()).slice(
      0,
      10
    )
  );
  const [caption, setCaption] = useState(
    existingPhoto?.caption ??
      initialCaption ??
      (linkedDate ? `${linkedDate.place}${linkedDate.area ? ` · ${linkedDate.area}` : ''}` : '')
  );

  const [adjustments, setAdjustments] = useState<PhotoAdjustments>(
    existingPhoto?.adjustments || DEFAULT_ADJUSTMENTS
  );
  const [polaroidTemplate, setPolaroidTemplate] = useState<PolaroidTemplateId>(
    existingPhoto?.polaroidTemplate || initialPolaroidTemplate || 'classic-cream'
  );
  // Regular mode NEVER applies a filter; Polaroid mode defaults to 'none' (Natural) and offers optional retro filters
  const [polaroidFilter, setPolaroidFilter] = useState<PolaroidFilterId>(
    existingPhoto?.polaroidFilter || initialPolaroidFilter || 'none'
  );
  const [stickers, setStickers] = useState<PlacedSticker[]>(existingPhoto?.stickers || []);
  const [selectedStickerId, setSelectedStickerId] = useState<string | null>(null);
  const [strokes, setStrokes] = useState<DrawStroke[]>([]);
  const [penColor, setPenColor] = useState('#6B1D2F');
  const [textOverlay, setTextOverlay] = useState('');
  const [textOverlayColor, setTextOverlayColor] = useState('#FFFDF9');

  const [activeTool, setActiveTool] = useState<EditorTool>(
    (existingPhoto?.mode || initialMode) === 'polaroid' ? 'polaroid' : 'adjust'
  );
  const [previewUrl, setPreviewUrl] = useState<string>(initialRawDataUrl);
  const [isSaving, setIsSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const stageRef = useRef<HTMLDivElement>(null);
  const draggingStickerRef = useRef<{ id: string; startX: number; startY: number; ox: number; oy: number } | null>(
    null
  );
  const drawingRef = useRef<boolean>(false);

  useEffect(() => {
    setIsModalOpen(true);
    return () => setIsModalOpen(false);
  }, [setIsModalOpen]);

  // Live canvas preview (excluding stickers while dragging so sticker handles stay super responsive!)
  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(() => {
      void renderEditedPhoto({
        rawDataUrl: initialRawDataUrl,
        mode,
        adjustments,
        polaroidTemplate,
        polaroidFilter: mode === 'polaroid' ? polaroidFilter : 'none',
        caption,
        dateStamp: dateStr,
        strokes,
        stickers: [],
        textOverlay: textOverlay ? { text: textOverlay, color: textOverlayColor } : undefined,
        maxOutputDim: 780,
      }).then((url) => {
        if (!cancelled) setPreviewUrl(url);
      });
    }, 35);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [
    adjustments,
    caption,
    dateStr,
    initialRawDataUrl,
    mode,
    polaroidFilter,
    polaroidTemplate,
    strokes,
    textOverlay,
    textOverlayColor,
  ]);

  const addSticker = useCallback((kind: StickerKind) => {
    soundFx.pinTap();
    const id = `st_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const next: PlacedSticker = {
      id,
      kind,
      x: 0.25 + Math.random() * 0.5,
      y: 0.22 + Math.random() * 0.45,
      scale: 1,
      rotationDeg: Math.round((Math.random() - 0.5) * 18),
    };
    setStickers((prev) => [...prev, next]);
    setSelectedStickerId(id);
  }, []);

  const selectedSticker = stickers.find((s) => s.id === selectedStickerId);

  const getNormStagePos = (clientX: number, clientY: number) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return { x: 0.5, y: 0.5 };
    return {
      x: Math.min(0.96, Math.max(0.04, (clientX - rect.left) / rect.width)),
      y: Math.min(0.96, Math.max(0.04, (clientY - rect.top) / rect.height)),
    };
  };

  const handleStagePointerDown = (e: React.PointerEvent) => {
    if (activeTool !== 'draw') {
      if ((e.target as HTMLElement)?.dataset?.stickerBox !== 'true') {
        setSelectedStickerId(null);
      }
      return;
    }
    const pt = getNormStagePos(e.clientX, e.clientY);
    drawingRef.current = true;
    setStrokes((prev) => [...prev, { color: penColor, width: 4, points: [pt] }]);
  };

  const handleStagePointerMove = (e: React.PointerEvent) => {
    if (draggingStickerRef.current) {
      const rect = stageRef.current?.getBoundingClientRect();
      if (!rect) return;
      const dx = (e.clientX - draggingStickerRef.current.startX) / rect.width;
      const dy = (e.clientY - draggingStickerRef.current.startY) / rect.height;
      const nx = Math.min(0.96, Math.max(0.04, draggingStickerRef.current.ox + dx));
      const ny = Math.min(0.96, Math.max(0.04, draggingStickerRef.current.oy + dy));
      const targetId = draggingStickerRef.current.id;
      setStickers((prev) => prev.map((s) => (s.id === targetId ? { ...s, x: nx, y: ny } : s)));
      return;
    }
    if (activeTool === 'draw' && drawingRef.current) {
      const pt = getNormStagePos(e.clientX, e.clientY);
      setStrokes((prev) => {
        if (prev.length === 0) return prev;
        const next = [...prev];
        const last = next[next.length - 1];
        next[next.length - 1] = { ...last, points: [...last.points, pt] };
        return next;
      });
    }
  };

  const handleStagePointerUp = () => {
    draggingStickerRef.current = null;
    drawingRef.current = false;
  };

  const targetFileName = existingPhoto?.fileName
    ? existingPhoto.fileName
    : buildPhotoFileName(
        placeName,
        dateStr,
        photos.map((p) => p.fileName)
      );

  const handleSave = async () => {
    if (isSaving) return;
    setIsSaving(true);
    try {
      const finalDataUrl = await renderEditedPhoto({
        rawDataUrl: initialRawDataUrl,
        mode,
        adjustments,
        polaroidTemplate,
        polaroidFilter: mode === 'polaroid' ? polaroidFilter : 'none',
        caption,
        dateStamp: dateStr,
        strokes,
        stickers,
        textOverlay: textOverlay ? { text: textOverlay, color: textOverlayColor } : undefined,
        maxOutputDim: 1280,
      });

      if (existingPhoto) {
        await updatePhotoMemory(existingPhoto.id, {
          mode,
          dataUrl: finalDataUrl,
          placeName,
          caption,
          polaroidTemplate: mode === 'polaroid' ? polaroidTemplate : undefined,
          polaroidFilter: mode === 'polaroid' ? polaroidFilter : 'none',
          stickers,
          adjustments,
        });
        showToast(`Updated ${existingPhoto.fileName}!`);
      } else {
        await savePhotoMemory({
          dateEntryId: linkedDateId || undefined,
          mode,
          dataUrl: finalDataUrl,
          rawDataUrl: initialRawDataUrl,
          fileName: targetFileName,
          placeName: placeName.trim() || 'CloudnestDate',
          capturedAt: `${dateStr}T${new Date().toTimeString().slice(0, 8)}`,
          caption: caption.trim(),
          polaroidTemplate: mode === 'polaroid' ? polaroidTemplate : undefined,
          polaroidFilter: mode === 'polaroid' ? polaroidFilter : 'none',
          stickers,
          adjustments,
          pinTilt: Number(((Math.random() - 0.5) * 4).toFixed(1)),
        });
      }
      soundFx.celebrate();
      onClose();
    } catch {
      showToast('Could not render photo — please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      style={{ backgroundColor: tokens.bgCanvas, color: tokens.inkPrimary }}
      className="fixed inset-0 z-50 flex flex-col"
    >
      {/* Top Bar */}
      <div
        style={{ borderColor: tokens.borderHairline, backgroundColor: tokens.bgSurface }}
        className="flex items-center justify-between border-b px-3 py-2.5"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Cancel editing"
          className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold"
        >
          <X className="h-4 w-4" /> Cancel
        </button>

        {/* Regular vs Polaroid Switcher */}
        <div
          style={{ backgroundColor: tokens.bgSurfaceAlt, borderColor: tokens.borderHairline }}
          className="flex rounded-full border p-0.5"
        >
          {(['regular', 'polaroid'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => {
                setMode(m);
                if (m === 'polaroid') setActiveTool('polaroid');
                else if (activeTool === 'polaroid') setActiveTool('adjust');
              }}
              style={{
                backgroundColor: mode === m ? tokens.bgBurgundy : 'transparent',
                color: mode === m ? tokens.inkOnBurgundy : tokens.inkSecondary,
              }}
              className="rounded-full px-3 py-1 text-xs font-semibold capitalize"
            >
              {m === 'polaroid' ? 'Polaroid' : 'Regular'}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          {existingPhoto && (
            confirmDelete ? (
              <button
                type="button"
                onClick={() => {
                  soundFx.pinTap();
                  deletePhotoMemory(existingPhoto.id);
                  showToast(`Removed ${existingPhoto.fileName}`);
                  onClose();
                }}
                className="cursor-pointer rounded-full bg-[#9E1C32] px-3 py-1.5 text-xs font-semibold text-white"
              >
                Delete
              </button>
            ) : (
              <button
                type="button"
                aria-label="Delete photo"
                onClick={() => setConfirmDelete(true)}
                style={{ borderColor: tokens.borderHairline, color: '#9E1C32' }}
                className="cursor-pointer rounded-full border p-2"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )
          )}
          <button
            type="button"
            aria-label="Download image"
            onClick={() =>
              downloadPhotoToBrowser({
                id: 'dl',
                mode,
                dataUrl: previewUrl,
                fileName: targetFileName,
                placeName,
                capturedAt: dateStr,
                caption,
              })
            }
            style={{ borderColor: tokens.borderHairline }}
            className="rounded-full border p-2"
          >
            <Download className="h-4 w-4" />
          </button>
          <button
            type="button"
            disabled={isSaving}
            onClick={handleSave}
            style={{ backgroundColor: tokens.bgBurgundy, color: tokens.inkOnBurgundy }}
            className="inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 text-xs font-semibold disabled:opacity-50"
          >
            <Check className="h-3.5 w-3.5" /> {isSaving ? 'Saving...' : 'Save'}
          </button>
        </div>
      </div>

      {/* Phone Filename Info Bar */}
      <div
        style={{ backgroundColor: tokens.bgBlushTint, color: tokens.accentBurgundy }}
        className="flex items-center justify-between px-4 py-1 text-[11px] font-medium"
      >
        <span className="truncate font-stamp">Pictures/Cloudnest/{targetFileName}</span>
        <span>{mode === 'regular' ? 'Natural (No Filter)' : 'Polaroid Studio'}</span>
      </div>

      {/* Interactive Preview Stage */}
      <div className="relative flex flex-1 items-center justify-center overflow-hidden p-4">
        <div
          ref={stageRef}
          onPointerDown={handleStagePointerDown}
          onPointerMove={handleStagePointerMove}
          onPointerUp={handleStagePointerUp}
          onPointerLeave={handleStagePointerUp}
          className="relative max-h-full max-w-full select-none touch-none shadow-2xl"
        >
          <img
            src={previewUrl}
            alt="Edited preview"
            draggable={false}
            className="block max-h-[48dvh] w-auto rounded-sm object-contain"
          />
          {/* Draggable Stickers Layer */}
          {stickers.map((st) => {
            const selected = st.id === selectedStickerId;
            return (
              <div
                key={st.id}
                data-sticker-box="true"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  setSelectedStickerId(st.id);
                  draggingStickerRef.current = {
                    id: st.id,
                    startX: e.clientX,
                    startY: e.clientY,
                    ox: st.x,
                    oy: st.y,
                  };
                }}
                style={{
                  left: `${st.x * 100}%`,
                  top: `${st.y * 100}%`,
                  transform: `translate(-50%, -50%) scale(${st.scale}) rotate(${st.rotationDeg}deg)`,
                }}
                className={`absolute cursor-move touch-none ${
                  selected ? 'rounded-xl ring-2 ring-[#6B1D2F] ring-offset-1' : ''
                }`}
              >
                <StickerPreview kind={st.kind} size={46} />
              </div>
            );
          })}
        </div>

        {/* Selected Sticker Quick Controls */}
        {selectedSticker && (
          <div
            style={{
              backgroundColor: tokens.bgSurface,
              borderColor: tokens.borderStrong,
            }}
            className="absolute bottom-2 left-1/2 flex -translate-x-1/2 items-center gap-3 rounded-full border px-3.5 py-1.5 shadow-lg"
          >
            <label className="flex items-center gap-1.5 text-[11px]">
              Size
              <input
                type="range"
                min={0.5}
                max={2.0}
                step={0.1}
                value={selectedSticker.scale}
                onChange={(e) => {
                  const scale = Number(e.target.value);
                  setStickers((prev) =>
                    prev.map((s) => (s.id === selectedSticker.id ? { ...s, scale } : s))
                  );
                }}
                className="w-16 accent-[#6B1D2F]"
              />
            </label>
            <label className="flex items-center gap-1.5 text-[11px]">
              Tilt
              <input
                type="range"
                min={-45}
                max={45}
                step={2}
                value={selectedSticker.rotationDeg}
                onChange={(e) => {
                  const rotationDeg = Number(e.target.value);
                  setStickers((prev) =>
                    prev.map((s) => (s.id === selectedSticker.id ? { ...s, rotationDeg } : s))
                  );
                }}
                className="w-16 accent-[#6B1D2F]"
              />
            </label>
            <button
              type="button"
              onClick={() => {
                setStickers((prev) => prev.filter((s) => s.id !== selectedSticker.id));
                setSelectedStickerId(null);
              }}
              className="text-xs font-semibold text-[#9E1C32]"
            >
              Remove
            </button>
          </div>
        )}
      </div>

      {/* Tool Tabs */}
      <div
        style={{ borderColor: tokens.borderHairline, backgroundColor: tokens.bgSurface }}
        className="border-t px-3 pb-[calc(env(safe-area-inset-bottom,0px)+10px)] pt-2"
      >
        <div className="no-scrollbar mb-2.5 flex items-center gap-1.5 overflow-x-auto">
          {(
            [
              ...(mode === 'polaroid'
                ? [{ id: 'polaroid', label: 'Polaroid', icon: <Heart className="h-3.5 w-3.5" /> }]
                : []),
              { id: 'stickers', label: 'Stickers', icon: <Sticker className="h-3.5 w-3.5" /> },
              { id: 'adjust', label: 'Adjust', icon: <Sliders className="h-3.5 w-3.5" /> },
              { id: 'crop', label: 'Crop & Flip', icon: <Crop className="h-3.5 w-3.5" /> },
              { id: 'draw', label: 'Draw', icon: <PenTool className="h-3.5 w-3.5" /> },
              { id: 'text', label: 'Caption & Name', icon: <Type className="h-3.5 w-3.5" /> },
            ] as Array<{ id: EditorTool; label: string; icon: React.ReactNode }>
          ).map((tool) => {
            const active = activeTool === tool.id;
            return (
              <button
                key={tool.id}
                type="button"
                onClick={() => setActiveTool(tool.id)}
                style={{
                  backgroundColor: active ? tokens.bgBurgundy : tokens.bgSurfaceAlt,
                  color: active ? tokens.inkOnBurgundy : tokens.inkSecondary,
                  borderColor: tokens.borderHairline,
                }}
                className="flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold"
              >
                {tool.icon}
                <span>{tool.label}</span>
              </button>
            );
          })}
        </div>

        {/* Active Tool Controls */}
        <div className="max-h-[26dvh] overflow-y-auto pb-1">
          {activeTool === 'polaroid' && mode === 'polaroid' && (
            <div className="space-y-3">
              <div>
                <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider opacity-75">
                  Polaroid Paper Template
                </p>
                <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
                  {POLAROID_TEMPLATES.map((t) => {
                    const active = polaroidTemplate === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setPolaroidTemplate(t.id)}
                        style={{
                          backgroundColor: t.frameBg,
                          color: t.captionColor,
                          borderColor: active ? tokens.accentBurgundy : t.accentColor,
                        }}
                        className={`shrink-0 rounded-xl border-2 px-3 py-2 text-left ${
                          active ? 'ring-2 ring-[#6B1D2F]/40' : ''
                        }`}
                      >
                        <div className="text-xs font-semibold">{t.name}</div>
                        <div className="text-[10px] opacity-75">{t.subtitle}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <p className="mb-1 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider opacity-75">
                  <Sparkles className="h-3 w-3" /> Polaroid Film Choice (Optional)
                </p>
                <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
                  {POLAROID_FILTERS.map((f) => {
                    const active = polaroidFilter === f.id;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setPolaroidFilter(f.id)}
                        style={{
                          backgroundColor: active ? tokens.bgBurgundy : tokens.bgSurfaceAlt,
                          color: active ? tokens.inkOnBurgundy : tokens.inkPrimary,
                          borderColor: tokens.borderHairline,
                        }}
                        className="shrink-0 rounded-xl border px-3 py-1.5 text-left"
                      >
                        <div className="text-xs font-semibold">{f.name}</div>
                        <div className="text-[10px] opacity-75">{f.description}</div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {activeTool === 'stickers' && (
            <div className="grid grid-cols-5 gap-2 sm:grid-cols-7">
              {STICKER_CATALOG.map((item) => (
                <button
                  key={item.kind}
                  type="button"
                  onClick={() => addSticker(item.kind)}
                  style={{
                    backgroundColor: tokens.bgSurfaceAlt,
                    borderColor: tokens.borderHairline,
                  }}
                  className="flex flex-col items-center rounded-xl border p-1.5 text-center hover:scale-105"
                >
                  <StickerPreview kind={item.kind} size={36} />
                  <span className="mt-0.5 truncate text-[10px] font-medium">{item.label}</span>
                </button>
              ))}
            </div>
          )}

          {activeTool === 'adjust' && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium opacity-80">
                  Manual photo adjustments (no auto filter applied)
                </span>
                <button
                  type="button"
                  onClick={() => setAdjustments(DEFAULT_ADJUSTMENTS)}
                  style={{ color: tokens.accentBurgundy }}
                  className="text-xs font-semibold"
                >
                  Reset
                </button>
              </div>
              <div className="grid grid-cols-1 gap-x-4 gap-y-2 sm:grid-cols-2">
                {(
                  [
                    ['brightness', 'Brightness', -40, 40],
                    ['contrast', 'Contrast', -40, 40],
                    ['exposure', 'Exposure', -40, 40],
                    ['warmth', 'Warmth', -40, 40],
                    ['saturation', 'Vibrance / Sat', -40, 40],
                  ] as const
                ).map(([key, label, min, max]) => (
                  <label key={key} className="flex items-center gap-2 text-xs">
                    <span className="w-24 shrink-0">{label}</span>
                    <input
                      type="range"
                      min={min}
                      max={max}
                      value={adjustments[key]}
                      onChange={(e) =>
                        setAdjustments((prev) => ({ ...prev, [key]: Number(e.target.value) }))
                      }
                      className="flex-1 accent-[#6B1D2F]"
                    />
                    <span className="font-stamp w-8 text-right text-[11px]">
                      {adjustments[key]}
                    </span>
                  </label>
                ))}
              </div>
            </div>
          )}

          {activeTool === 'crop' && (
            <div className="flex flex-wrap items-center gap-2">
              {(['original', '1:1', '4:3', '3:4', '16:9'] as const).map((ratio) => (
                <button
                  key={ratio}
                  type="button"
                  onClick={() => setAdjustments((prev) => ({ ...prev, aspectRatio: ratio }))}
                  style={{
                    backgroundColor:
                      adjustments.aspectRatio === ratio ? tokens.bgBurgundy : tokens.bgSurfaceAlt,
                    color:
                      adjustments.aspectRatio === ratio ? tokens.inkOnBurgundy : tokens.inkPrimary,
                    borderColor: tokens.borderHairline,
                  }}
                  className="rounded-full border px-3 py-1.5 text-xs font-semibold"
                >
                  {ratio}
                </button>
              ))}
              <button
                type="button"
                onClick={() =>
                  setAdjustments((prev) => ({
                    ...prev,
                    rotationDeg: (prev.rotationDeg + 90) % 360,
                  }))
                }
                style={{ backgroundColor: tokens.bgSurfaceAlt, borderColor: tokens.borderHairline }}
                className="inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-semibold"
              >
                <RotateCw className="h-3.5 w-3.5" /> Rotate 90°
              </button>
              <button
                type="button"
                onClick={() => setAdjustments((prev) => ({ ...prev, flipH: !prev.flipH }))}
                style={{ backgroundColor: tokens.bgSurfaceAlt, borderColor: tokens.borderHairline }}
                className="inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-semibold"
              >
                <FlipHorizontal className="h-3.5 w-3.5" /> Flip
              </button>
            </div>
          )}

          {activeTool === 'draw' && (
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {PEN_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setPenColor(c)}
                    style={{ backgroundColor: c }}
                    className={`h-7 w-7 rounded-full border-2 ${
                      penColor === c ? 'scale-110 border-[#B58947]' : 'border-white/50'
                    }`}
                  />
                ))}
                <span className="text-xs opacity-75">Drag on photo to doodle</span>
              </div>
              <button
                type="button"
                onClick={() => setStrokes((prev) => prev.slice(0, -1))}
                disabled={strokes.length === 0}
                style={{ borderColor: tokens.borderHairline }}
                className="inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-semibold disabled:opacity-40"
              >
                <Undo2 className="h-3.5 w-3.5" /> Undo
              </button>
            </div>
          )}

          {activeTool === 'text' && (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <input
                type="text"
                value={placeName}
                onChange={(e) => setPlaceName(e.target.value)}
                placeholder="Where we ate (for photo filename)"
                style={{ backgroundColor: tokens.bgSurfaceAlt, borderColor: tokens.borderHairline }}
                className="rounded-xl border px-3 py-1.5 text-xs outline-none"
              />
              <input
                type="date"
                value={dateStr}
                onChange={(e) => setDateStr(e.target.value)}
                style={{ backgroundColor: tokens.bgSurfaceAlt, borderColor: tokens.borderHairline }}
                className="rounded-xl border px-3 py-1.5 text-xs outline-none"
              />
              <input
                type="text"
                value={mode === 'polaroid' ? caption : textOverlay}
                onChange={(e) =>
                  mode === 'polaroid' ? setCaption(e.target.value) : setTextOverlay(e.target.value)
                }
                placeholder={
                  mode === 'polaroid' ? 'Handwritten Polaroid caption...' : 'Optional photo text...'
                }
                style={{ backgroundColor: tokens.bgSurfaceAlt, borderColor: tokens.borderHairline }}
                className="rounded-xl border px-3 py-1.5 text-xs outline-none"
              />
              {mode === 'regular' && textOverlay && (
                <div className="flex items-center gap-2 sm:col-span-3">
                  <span className="text-[11px]">Text Ink:</span>
                  {PEN_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setTextOverlayColor(c)}
                      style={{ backgroundColor: c }}
                      className={`h-5 w-5 rounded-full border ${
                        textOverlayColor === c ? 'ring-2 ring-[#6B1D2F]' : ''
                      }`}
                    />
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
