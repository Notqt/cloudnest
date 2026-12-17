import React, { useMemo, useState } from 'react';
import {
  Camera,
  Clock,
  Edit3,
  LayoutGrid,
  List,
  MapPin,
  Plus,
  Sparkles,
  Star,
  Users,
  Utensils,
  X,
} from 'lucide-react';
import { useCloudnest } from '../context/CloudnestContext';
import { soundFx } from '../services/soundEffects';
import { formatTime12h } from '../services/storageService';
import { PAPER_CARD_STYLES } from '../themes/palettes';
import type { DateEntry } from '../types';
import { DateEditorModal } from './DateEditorModal';
import { PinDecoration } from './PinDecoration';

export const BoardView: React.FC = () => {
  const {
    dates,
    photos,
    settings,
    tokens,
    setActiveTab,
    updateSettings,
    openCameraForDate,
    setEditingPhotoId,
    setWrappedOpen,
  } = useCloudnest();

  const [viewMode, setViewMode] = useState<'board' | 'timeline'>('board');
  const [editingDate, setEditingDate] = useState<DateEntry | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);

  // Monthly Wrapped ONLY surfaces automatically on the 1st day of the month
  const now = new Date();
  const isFirstDayOfMonth = now.getDate() === 1;
  const currentMonthKey = now.toISOString().slice(0, 7);
  const todayKey = now.toISOString().slice(0, 10);
  const showFirstDayWrapped =
    isFirstDayOfMonth && settings.lastWrappedDismissedMonth !== currentMonthKey;

  // Ephemeral random moment flashback (appears occasionally, dismissible)
  const [randomMoment] = useState<{
    place: string;
    date: string;
    note: string;
    thumb?: string;
  } | null>(() => {
    if (settings.lastMomentDismissedDate === todayKey) return null;
    if (dates.length === 0 && photos.length === 0) return null;
    if (Math.random() > 0.35) return null;
    if (photos.length > 0) {
      const pick = photos[Math.floor(Math.random() * photos.length)];
      return {
        place: pick.placeName,
        date: pick.capturedAt.slice(0, 10),
        note: pick.caption || 'Flashback memory',
        thumb: pick.dataUrl,
      };
    }
    const d = dates[Math.floor(Math.random() * dates.length)];
    return {
      place: d.place,
      date: d.date,
      note: d.notes || `${d.area} · ${d.companions}`,
    };
  });
  const [momentVisible, setMomentVisible] = useState(Boolean(randomMoment));

  const sortedDates = useMemo(
    () => [...dates].sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`)),
    [dates]
  );

  // Auto-scaling pinboard density: 1 note = large hero; more notes/pics = compact auto-fit
  const boardCount = sortedDates.length;
  const densityTier: 'hero' | 'medium' | 'compact' | 'mini' =
    boardCount <= 1
      ? 'hero'
      : boardCount <= 3
        ? 'medium'
        : boardCount <= 6
          ? 'compact'
          : 'mini';

  const gridClass =
    viewMode === 'timeline'
      ? 'space-y-3'
      : densityTier === 'hero'
        ? 'mx-auto grid max-w-xl grid-cols-1 gap-5'
        : densityTier === 'medium'
          ? 'grid grid-cols-1 gap-4 sm:grid-cols-2'
          : densityTier === 'compact'
            ? 'grid grid-cols-2 gap-3 sm:grid-cols-3'
            : 'grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4';

  return (
    <div className="space-y-3.5 pb-24">
      {/* 1st-of-the-Month Wrapped Drop */}
      {showFirstDayWrapped && (
        <div
          style={{
            backgroundColor: tokens.bgBurgundy,
            color: tokens.inkOnBurgundy,
            borderColor: tokens.accentBrass,
          }}
          className="animate-gentle-pop flex items-center justify-between gap-3 rounded-2xl border p-3.5"
        >
          <button
            type="button"
            onClick={() => setWrappedOpen(true)}
            className="flex flex-1 cursor-pointer items-center gap-3 text-left"
          >
            <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-white/12">
              <Sparkles className="h-4 w-4 text-[#E8C58E]" />
            </div>
            <div>
              <div className="font-serif-editorial text-lg font-bold leading-tight">
                Your Monthly Cloudnest Wrapped is Ready
              </div>
              <div className="mt-0.5 text-[11px] opacity-85">
                Tap to open this month&apos;s highlights
              </div>
            </div>
          </button>
          <button
            type="button"
            aria-label="Dismiss Wrapped notice"
            onClick={() => updateSettings({ lastWrappedDismissedMonth: currentMonthKey })}
            className="cursor-pointer rounded-lg p-2 hover:bg-white/15"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Occasional Random Memory Flashback */}
      {momentVisible && randomMoment && (
        <div
          style={{
            backgroundColor: tokens.bgSurface,
            borderColor: tokens.borderHairline,
          }}
          className="animate-gentle-pop flex items-center gap-3 rounded-2xl border p-2.5"
        >
          {randomMoment.thumb && (
            <img
              src={randomMoment.thumb}
              alt={randomMoment.place}
              className="h-12 w-12 shrink-0 rounded-xl object-cover"
            />
          )}
          <div className="min-w-0 flex-1">
            <div
              style={{ color: tokens.accentBurgundy }}
              className="font-stamp inline-flex items-center gap-1 text-[10px] font-medium"
            >
              <Sparkles className="h-3 w-3" />
              <span>Flashback · {randomMoment.date}</span>
            </div>
            <div className="truncate text-sm font-semibold">{randomMoment.place}</div>
            <div style={{ color: tokens.inkSecondary }} className="truncate text-xs">
              {randomMoment.note}
            </div>
          </div>
          <button
            type="button"
            aria-label="Dismiss flashback"
            onClick={() => {
              setMomentVisible(false);
              updateSettings({ lastMomentDismissedDate: todayKey });
            }}
            style={{ color: tokens.inkMuted }}
            className="cursor-pointer rounded-lg p-2"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Tactile Corkboard Desk */}
      <section
        className={`min-h-[68dvh] rounded-2xl border p-4 sm:p-5 ${
          tokens.mode === 'velvet' ? 'corkboard-surface-dark' : 'corkboard-surface'
        }`}
        style={{ borderColor: tokens.borderStrong }}
      >
        <div
          style={{ borderColor: tokens.borderHairline }}
          className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b pb-3"
        >
          <h2
            style={{ color: tokens.inkPrimary }}
            className="font-serif-editorial text-[22px] font-bold leading-none whitespace-nowrap sm:text-2xl"
          >
            Date Pinboard
          </h2>

          <div className="flex shrink-0 items-center gap-1.5">
            <div
              style={{ backgroundColor: tokens.bgSurface, borderColor: tokens.borderHairline }}
              className="flex rounded-xl border p-0.5"
            >
              <button
                type="button"
                aria-label="Bulletin Board view"
                onClick={() => setViewMode('board')}
                style={{
                  backgroundColor: viewMode === 'board' ? tokens.bgBurgundy : 'transparent',
                  color: viewMode === 'board' ? tokens.inkOnBurgundy : tokens.inkSecondary,
                }}
                className="cursor-pointer rounded-lg p-1.5 transition-colors duration-150"
              >
                <LayoutGrid className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                aria-label="Timeline list view"
                onClick={() => setViewMode('timeline')}
                style={{
                  backgroundColor: viewMode === 'timeline' ? tokens.bgBurgundy : 'transparent',
                  color: viewMode === 'timeline' ? tokens.inkOnBurgundy : tokens.inkSecondary,
                }}
                className="cursor-pointer rounded-lg p-1.5 transition-colors duration-150"
              >
                <List className="h-3.5 w-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                soundFx.openSheet();
                setShowAddModal(true);
              }}
              style={{ backgroundColor: tokens.bgBurgundy, color: tokens.inkOnBurgundy }}
              className="inline-flex min-h-[34px] shrink-0 cursor-pointer items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold transition-opacity hover:opacity-95 active:scale-95"
            >
              <Plus className="h-3.5 w-3.5" /> Add Date
            </button>
          </div>
        </div>

        {sortedDates.length === 0 ? (
          <div
            style={{
              backgroundColor: tokens.bgSurface,
              borderColor: tokens.borderHairline,
              boxShadow: tokens.shadowCard,
            }}
            className="mx-auto mt-6 max-w-sm rounded-2xl border p-7 text-center"
          >
            <div
              style={{
                backgroundColor: tokens.bgBlushTint,
                color: tokens.accentBurgundy,
              }}
              className="mx-auto mb-3 flex size-12 items-center justify-center rounded-2xl"
            >
              <MapPin className="h-5 w-5" />
            </div>
            <h3 className="font-serif-editorial text-2xl font-bold">Empty pinboard</h3>
            <p style={{ color: tokens.inkSecondary }} className="mt-1.5 text-xs leading-relaxed">
              Pin where you ate, what you ordered, and one favorite shot from the day.
            </p>
            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              style={{ backgroundColor: tokens.bgBurgundy, color: tokens.inkOnBurgundy }}
              className="mt-4 inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl px-5 py-2.5 text-xs font-semibold"
            >
              <Plus className="h-4 w-4" /> Pin First Date
            </button>
          </div>
        ) : (
          <div className={gridClass}>
            {sortedDates.map((entry) => {
              const paper = PAPER_CARD_STYLES[entry.paperStyle] || PAPER_CARD_STYLES['cream-linen'];
              const singlePhoto = entry.photoIds[0]
                ? photos.find((p) => p.id === entry.photoIds[0])
                : undefined;

              const isCompact = densityTier === 'compact' || densityTier === 'mini';
              const photoSizeClass =
                densityTier === 'hero'
                  ? 'h-40 w-36'
                  : densityTier === 'medium'
                    ? 'h-28 w-24'
                    : 'h-18 w-16';

              return (
                <article
                  key={entry.id}
                  style={{
                    backgroundColor: paper.bg,
                    borderColor: paper.border,
                    color: paper.text,
                    transform: viewMode === 'board' ? `rotate(${entry.tiltDeg}deg)` : 'none',
                    boxShadow: '0 6px 16px rgba(36, 16, 20, 0.12)',
                  }}
                  className={`relative rounded-xl border transition-transform duration-150 hover:rotate-0 ${
                    densityTier === 'hero'
                      ? 'p-5 pt-3'
                      : densityTier === 'medium'
                        ? 'p-4 pt-2.5'
                        : 'p-3 pt-2'
                  } ${entry.paperStyle === 'gingham-note' ? 'gingham-pattern' : ''}`}
                >
                  <PinDecoration styleId={entry.pinStyle} />

                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3
                          className={`font-serif-editorial truncate font-bold leading-tight ${
                            densityTier === 'hero'
                              ? 'text-3xl'
                              : densityTier === 'medium'
                                ? 'text-2xl'
                                : 'text-lg'
                          }`}
                        >
                          {entry.place}
                        </h3>
                        <span
                          aria-label={`Rated ${entry.rating} out of 5`}
                          style={{ color: paper.accent }}
                          className="inline-flex items-center gap-0.5"
                        >
                          {Array.from({ length: entry.rating }).map((_, idx) => (
                            <Star key={idx} className="h-2.5 w-2.5 fill-current" />
                          ))}
                        </span>
                      </div>

                      <div
                        className={`mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 opacity-80 ${
                          isCompact ? 'text-[10px]' : 'text-[11px]'
                        }`}
                      >
                        <span className="font-stamp inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" /> {entry.date} · {formatTime12h(entry.time)}
                        </span>
                        {entry.area && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3 w-3" /> {entry.area}
                          </span>
                        )}
                        {!isCompact && entry.companions && (
                          <span className="inline-flex items-center gap-1">
                            <Users className="h-3 w-3" /> {entry.companions}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      {!singlePhoto && (
                        <button
                          type="button"
                          aria-label="Add photo"
                          onClick={() => openCameraForDate(entry.id)}
                          style={{
                            backgroundColor:
                              entry.paperStyle === 'burgundy-card'
                                ? 'rgba(255,255,255,0.14)'
                                : 'rgba(107, 29, 47, 0.08)',
                            color: paper.accent,
                          }}
                          className="cursor-pointer rounded-lg p-1.5"
                        >
                          <Camera className="h-3.5 w-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        aria-label="Edit date"
                        onClick={() => setEditingDate(entry)}
                        style={{
                          backgroundColor:
                            entry.paperStyle === 'burgundy-card'
                              ? 'rgba(255,255,255,0.14)'
                              : 'rgba(107, 29, 47, 0.08)',
                          color: paper.accent,
                        }}
                        className="cursor-pointer rounded-lg p-1.5"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {entry.foods.length > 0 && (
                    <div
                      style={{ borderColor: paper.border }}
                      className="mt-2.5 flex flex-wrap gap-1 border-t pt-2"
                    >
                      {(isCompact ? entry.foods.slice(0, 2) : entry.foods).map((f) => (
                        <span
                          key={f.id}
                          style={{
                            borderColor: paper.border,
                            backgroundColor:
                              entry.paperStyle === 'burgundy-card'
                                ? 'rgba(255,255,255,0.1)'
                                : '#FFFFFFC8',
                          }}
                          className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-medium ${
                            isCompact ? 'text-[9px]' : 'text-[11px]'
                          }`}
                        >
                          <Utensils className="h-2.5 w-2.5 opacity-70" />
                          <span className="max-w-[115px] truncate">{f.name}</span>
                          {!isCompact && f.price && (
                            <span className="font-stamp opacity-70">{f.price}</span>
                          )}
                        </span>
                      ))}
                      {isCompact && entry.foods.length > 2 && (
                        <span className="font-stamp text-[9px] font-semibold opacity-70">
                          +{entry.foods.length - 2}
                        </span>
                      )}
                    </div>
                  )}

                  {entry.notes && (
                    <p
                      className={`font-handwriting mt-2 leading-snug opacity-95 ${
                        densityTier === 'hero'
                          ? 'text-xl'
                          : densityTier === 'medium'
                            ? 'line-clamp-3 text-lg'
                            : 'line-clamp-2 text-sm'
                      }`}
                    >
                      {entry.notes}
                    </p>
                  )}

                  {/* Cleanly centered single print frame OR Pin 1 Pic trigger */}
                  <div className="mt-3 flex justify-center">
                    {singlePhoto ? (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingPhotoId(singlePhoto.id);
                          setActiveTab('camera');
                        }}
                        style={{
                          transform: 'rotate(-1deg)',
                          boxShadow: '0 4px 12px rgba(36, 16, 20, 0.16)',
                        }}
                        className="inline-block cursor-pointer rounded-sm bg-white p-1.5 transition-transform duration-150 hover:scale-[1.03]"
                      >
                        <img
                          src={singlePhoto.dataUrl}
                          alt={singlePhoto.caption || singlePhoto.fileName}
                          className={`${photoSizeClass} object-cover`}
                        />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => openCameraForDate(entry.id)}
                        style={{ borderColor: paper.border, color: paper.accent }}
                        className="mt-1 inline-flex cursor-pointer items-center gap-1 rounded-lg border border-dashed px-3 py-1.5 text-[11px] font-semibold"
                      >
                        <Camera className="h-3.5 w-3.5" /> Pin 1 Pic
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {showAddModal && <DateEditorModal onClose={() => setShowAddModal(false)} />}
      {editingDate && (
        <DateEditorModal existing={editingDate} onClose={() => setEditingDate(null)} />
      )}
    </div>
  );
};
