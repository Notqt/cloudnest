import React, { useState } from 'react';
import { Camera, Plus, Trash2, X } from 'lucide-react';
import { useCloudnest } from '../context/CloudnestContext';
import { PIN_STYLE_META } from '../data/templates';
import { soundFx } from '../services/soundEffects';
import { formatCoupleNames } from '../services/storageService';
import { PAPER_CARD_STYLES } from '../themes/palettes';
import type { DateEntry, FoodItem, PaperStyle, PinStyle } from '../types';

interface DateEditorModalProps {
  existing?: DateEntry;
  onClose: () => void;
}

const PAPER_OPTIONS = Object.entries(PAPER_CARD_STYLES) as Array<
  [PaperStyle, (typeof PAPER_CARD_STYLES)[PaperStyle]]
>;
const PIN_OPTIONS = Object.entries(PIN_STYLE_META) as Array<
  [PinStyle, (typeof PIN_STYLE_META)[PinStyle]]
>;

export const DateEditorModal: React.FC<DateEditorModalProps> = ({ existing, onClose }) => {
  const {
    settings,
    tokens,
    photos,
    addDateEntry,
    updateDateEntry,
    deleteDateEntry,
    openCameraForDate,
    showToast,
  } = useCloudnest();

  const [place, setPlace] = useState(existing?.place || '');
  const [area, setArea] = useState(existing?.area || '');
  const [date, setDate] = useState(existing?.date || new Date().toISOString().slice(0, 10));
  const [time, setTime] = useState(existing?.time || '20:00');
  const defaultCompanion =
    settings.partnerA.trim() || settings.partnerB.trim()
      ? formatCoupleNames(settings.partnerA, settings.partnerB)
      : '';
  const [companions, setCompanions] = useState(existing?.companions ?? defaultCompanion);
  const [notes, setNotes] = useState(existing?.notes || '');
  const [mood, setMood] = useState(existing?.mood || 'Kilig & Cozy');
  const [rating, setRating] = useState(existing?.rating || 5);
  const [foods, setFoods] = useState<FoodItem[]>(
    existing?.foods?.length ? existing.foods : [{ id: `f_${Date.now()}`, name: '' }]
  );
  const [paperStyle, setPaperStyle] = useState<PaperStyle>(existing?.paperStyle || 'cream-linen');
  const [pinStyle, setPinStyle] = useState<PinStyle>(existing?.pinStyle || 'burgundy-wax');
  const [tiltDeg, setTiltDeg] = useState<number>(existing?.tiltDeg ?? -1.2);
  const [photoIds, setPhotoIds] = useState<string[]>(
    existing?.photoIds?.[0] ? [existing.photoIds[0]] : []
  );
  const [confirmDelete, setConfirmDelete] = useState(false);

  const handleSave = (openCameraAfter = false) => {
    if (!place.trim()) {
      showToast('Please enter where you ate or went!');
      return;
    }
    const cleanFoods = foods
      .map((f) => ({ ...f, name: f.name.trim() }))
      .filter((f) => f.name.length > 0);

    let targetId = existing?.id;
    if (existing) {
      updateDateEntry(existing.id, {
        place: place.trim(),
        area: area.trim(),
        date,
        time,
        companions: companions.trim(),
        foods: cleanFoods,
        notes: notes.trim(),
        mood: mood.trim(),
        rating,
        photoIds,
        paperStyle,
        pinStyle,
        tiltDeg,
      });
      showToast('Updated date note!');
    } else {
      const created = addDateEntry({
        place: place.trim(),
        area: area.trim(),
        date,
        time,
        companions: companions.trim(),
        foods: cleanFoods,
        notes: notes.trim(),
        mood: mood.trim(),
        rating,
        photoIds,
        paperStyle,
        pinStyle,
        tiltDeg,
      });
      targetId = created.id;
      showToast(`Pinned "${created.place}" to Bulletin Board!`);
    }
    soundFx.celebrate();
    onClose();
    if (openCameraAfter && targetId) {
      openCameraForDate(targetId);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4">
      <div
        style={{
          backgroundColor: tokens.bgSurface,
          color: tokens.inkPrimary,
          borderColor: tokens.borderStrong,
        }}
        className="animate-gentle-pop flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border sm:rounded-3xl"
      >
        <div
          style={{ backgroundColor: tokens.bgBurgundy, color: tokens.inkOnBurgundy }}
          className="flex items-center justify-between px-5 py-3.5"
        >
          <div>
            <h3 className="font-serif-editorial text-xl font-semibold">
              {existing ? 'Customize Date & Note' : 'Pin a New Date Memory'}
            </h3>
            <p className="text-[11px] opacity-85">
              Place, time, what you ate &amp; bulletin card style
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close date editor"
            className="rounded-full p-1.5 hover:bg-white/15"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">Where we ate / went *</label>
              <input
                type="text"
                value={place}
                onChange={(e) => setPlace(e.target.value)}
                placeholder="Where did you go?"
                style={{
                  backgroundColor: tokens.bgSurfaceAlt,
                  borderColor: tokens.borderHairline,
                }}
                className="w-full rounded-xl border px-3 py-2 text-sm outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Location / Area</label>
              <input
                type="text"
                value={area}
                onChange={(e) => setArea(e.target.value)}
                placeholder="Area or neighborhood"
                style={{
                  backgroundColor: tokens.bgSurfaceAlt,
                  borderColor: tokens.borderHairline,
                }}
                className="w-full rounded-xl border px-3 py-2 text-sm outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">Date</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                style={{
                  backgroundColor: tokens.bgSurfaceAlt,
                  borderColor: tokens.borderHairline,
                }}
                className="w-full rounded-xl border px-3 py-2 text-sm outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Time</label>
              <input
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                style={{
                  backgroundColor: tokens.bgSurfaceAlt,
                  borderColor: tokens.borderHairline,
                }}
                className="w-full rounded-xl border px-3 py-2 text-sm outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">With</label>
              <input
                type="text"
                value={companions}
                onChange={(e) => setCompanions(e.target.value)}
                placeholder="Who are you with?"
                style={{
                  backgroundColor: tokens.bgSurfaceAlt,
                  borderColor: tokens.borderHairline,
                }}
                className="w-full rounded-xl border px-3 py-2 text-sm outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Mood / Rating ({rating}/5)</label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={mood}
                  onChange={(e) => setMood(e.target.value)}
                  style={{
                    backgroundColor: tokens.bgSurfaceAlt,
                    borderColor: tokens.borderHairline,
                  }}
                  className="w-full rounded-xl border px-3 py-2 text-sm outline-none"
                />
                <div className="flex shrink-0 gap-0.5">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setRating(n)}
                      className="text-lg leading-none"
                      style={{ color: n <= rating ? tokens.accentBrass : tokens.borderStrong }}
                    >
                      ★
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Food List */}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-xs font-semibold">Ano kinain namin</label>
              <button
                type="button"
                onClick={() =>
                  setFoods((prev) => [...prev, { id: `f_${Date.now()}`, name: '', price: '' }])
                }
                style={{ color: tokens.accentBurgundy }}
                className="inline-flex items-center gap-1 text-xs font-semibold"
              >
                <Plus className="h-3.5 w-3.5" /> Add Dish
              </button>
            </div>
            <div className="space-y-2">
              {foods.map((f, idx) => (
                <div key={f.id} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={f.name}
                    onChange={(e) =>
                      setFoods((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, name: e.target.value } : item))
                      )
                    }
                    placeholder="e.g. Pork Chao Fan / Halo-Halo"
                    style={{
                      backgroundColor: tokens.bgSurfaceAlt,
                      borderColor: tokens.borderHairline,
                    }}
                    className="flex-1 rounded-xl border px-3 py-1.5 text-sm outline-none"
                  />
                  <input
                    type="text"
                    value={f.price || ''}
                    onChange={(e) =>
                      setFoods((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, price: e.target.value } : item))
                      )
                    }
                    placeholder="₱"
                    style={{
                      backgroundColor: tokens.bgSurfaceAlt,
                      borderColor: tokens.borderHairline,
                    }}
                    className="w-20 rounded-xl border px-2.5 py-1.5 text-sm outline-none"
                  />
                  {foods.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setFoods((prev) => prev.filter((_, i) => i !== idx))}
                      style={{ color: tokens.inkMuted }}
                      className="p-1"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className="mb-1 block text-xs font-semibold">Memory Note</label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Write sweet details about this date..."
              style={{
                backgroundColor: tokens.bgSurfaceAlt,
                borderColor: tokens.borderHairline,
              }}
              className="w-full rounded-xl border px-3 py-2 text-sm outline-none"
            />
          </div>

          {/* Attached Photo selector (strictly pics taken for THIS date entry, max 1) */}
          {(() => {
            const datePhotos = existing
              ? photos.filter((p) => p.dateEntryId === existing.id || photoIds.includes(p.id))
              : [];
            if (datePhotos.length === 0) return null;
            return (
              <div>
                <label className="mb-1.5 block text-xs font-semibold">
                  Pinned Pic for this Date
                </label>
                <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
                  {datePhotos.map((p) => {
                    const selected = photoIds[0] === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setPhotoIds(selected ? [] : [p.id])}
                        style={{
                          borderColor: selected ? tokens.accentBurgundy : tokens.borderHairline,
                        }}
                        className={`relative h-16 w-14 shrink-0 overflow-hidden rounded-lg border-2 ${
                          selected ? 'ring-2 ring-[#6B1D2F]/40' : 'opacity-70'
                        }`}
                      >
                        <img
                          src={p.dataUrl}
                          alt={p.fileName}
                          className="h-full w-full object-cover"
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          {/* Customizable Stationery Paper & Pushpin Style */}
          <div
            style={{
              backgroundColor: tokens.bgSurfaceAlt,
              borderColor: tokens.borderHairline,
            }}
            className="space-y-3 rounded-2xl border p-3.5"
          >
            <div>
              <label className="mb-1.5 block text-xs font-semibold">Card Paper Style</label>
              <div className="flex flex-wrap gap-1.5">
                {PAPER_OPTIONS.map(([id, meta]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setPaperStyle(id)}
                    style={{
                      backgroundColor: meta.bg,
                      color: meta.text,
                      borderColor: paperStyle === id ? tokens.accentBurgundy : meta.border,
                    }}
                    className={`rounded-full border-2 px-3 py-1 text-xs font-medium ${
                      paperStyle === id ? 'ring-2 ring-[#6B1D2F]/35' : ''
                    }`}
                  >
                    {meta.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold">Pin / Tape Style</label>
              <div className="flex flex-wrap gap-1.5">
                {PIN_OPTIONS.map(([id, meta]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setPinStyle(id)}
                    style={{
                      backgroundColor: pinStyle === id ? tokens.bgBurgundy : tokens.bgSurface,
                      color: pinStyle === id ? tokens.inkOnBurgundy : tokens.inkPrimary,
                      borderColor: tokens.borderHairline,
                    }}
                    className="rounded-full border px-2.5 py-1 text-xs font-medium"
                  >
                    {meta.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1 flex justify-between text-xs font-semibold">
                <span>Board Tilt Angle</span>
                <span className="font-stamp">{tiltDeg.toFixed(1)}°</span>
              </label>
              <input
                type="range"
                min={-4}
                max={4}
                step={0.5}
                value={tiltDeg}
                onChange={(e) => setTiltDeg(Number(e.target.value))}
                className="w-full accent-[#6B1D2F]"
              />
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div
          style={{ borderColor: tokens.borderHairline, backgroundColor: tokens.bgSurface }}
          className="flex flex-wrap items-center justify-between gap-2 border-t px-5 py-3.5"
        >
          {existing ? (
            confirmDelete ? (
              <button
                type="button"
                onClick={() => {
                  deleteDateEntry(existing.id);
                  showToast('Date note removed');
                  onClose();
                }}
                className="rounded-full bg-[#9E1C32] px-3.5 py-2 text-xs font-semibold text-white"
              >
                Confirm Delete
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="rounded-full border border-[#9E1C32]/30 px-3 py-2 text-xs font-semibold text-[#9E1C32]"
              >
                Delete
              </button>
            )
          ) : (
            <div />
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleSave(true)}
              style={{
                backgroundColor: tokens.bgBlushTint,
                color: tokens.accentBurgundy,
                borderColor: tokens.borderStrong,
              }}
              className="inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold"
            >
              <Camera className="h-3.5 w-3.5" /> Save &amp; Add Pic
            </button>
            <button
              type="button"
              onClick={() => handleSave(false)}
              style={{
                backgroundColor: tokens.bgBurgundy,
                color: tokens.inkOnBurgundy,
              }}
              className="rounded-full px-4 py-2 text-xs font-semibold shadow-sm"
            >
              Save Memory
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
