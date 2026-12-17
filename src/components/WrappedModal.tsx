import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, Heart, X } from 'lucide-react';
import { useCloudnest } from '../context/CloudnestContext';
import { formatCoupleNames } from '../services/storageService';

export const WrappedModal: React.FC = () => {
  const { wrappedOpen, setWrappedOpen, dates, photos, journals, settings, showToast } =
    useCloudnest();
  const [slideIdx, setSlideIdx] = useState(0);

  const now = new Date();
  const prevMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const targetPrefix = prevMonth.toISOString().slice(0, 7);
  const periodLabel = prevMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  const stats = useMemo(() => {
    const fDates = dates.filter((d) => d.date.startsWith(targetPrefix));
    const fPhotos = photos.filter((p) => p.capturedAt.startsWith(targetPrefix));
    const fJournals = journals.filter((j) => j.date.startsWith(targetPrefix));
    const placeFreq = new Map<string, number>();
    const foodFreq = new Map<string, number>();

    for (const d of fDates) {
      if (d.place) placeFreq.set(d.place, (placeFreq.get(d.place) || 0) + 1);
      for (const f of d.foods) {
        if (f.name) foodFreq.set(f.name, (foodFreq.get(f.name) || 0) + 1);
      }
    }
    const topPlace =
      Array.from(placeFreq.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] || 'Our Cozy Spots';
    const topFoods = Array.from(foodFreq.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([name]) => name);

    return {
      datesCount: fDates.length,
      photosCount: fPhotos.length,
      journalsCount: fJournals.length,
      topPlace,
      topFoods,
      samplePhotos: fPhotos.slice(0, 4),
    };
  }, [dates, journals, photos, targetPrefix]);

  if (!wrappedOpen) return null;

  const ownerLabel = formatCoupleNames(settings.partnerA, settings.partnerB);
  const slides = [
    {
      label: periodLabel,
      title: `${ownerLabel}’s Month`,
      body: `${stats.datesCount} date memories, ${stats.photosCount} photos, and ${stats.journalsCount} journal pages.`,
    },
    {
      label: 'Top Spot',
      title: stats.topPlace,
      body:
        stats.topFoods.length > 0
          ? `Favorite bites: ${stats.topFoods.join(' · ')}.`
          : 'Every shared meal is pinned safely inside Cloudnest.',
    },
    {
      label: 'From Penggay & Cloud',
      title: 'Happy New Month',
      body: `Here is to another month of food trips, Polaroids, and cozy moments together.`,
    },
  ];

  const exportCard = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1350;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#4E1122';
    ctx.fillRect(0, 0, 1080, 1350);
    ctx.strokeStyle = '#D7AD68';
    ctx.lineWidth = 6;
    ctx.strokeRect(44, 44, 992, 1262);
    ctx.fillStyle = '#FAF4EC';
    ctx.textAlign = 'center';
    ctx.font = 'italic 600 66px Georgia, serif';
    ctx.fillText('Cloudnest Wrapped', 540, 200);
    ctx.fillStyle = '#E5BE7C';
    ctx.font = '600 32px sans-serif';
    ctx.fillText(periodLabel.toUpperCase(), 540, 260);
    ctx.fillStyle = '#FFF9F3';
    ctx.font = '600 40px Georgia, serif';
    ctx.fillText(`${stats.datesCount} Dates · ${stats.photosCount} Pics`, 540, 480);
    ctx.fillText(`Top Spot: ${stats.topPlace}`, 540, 620);
    const link = document.createElement('a');
    link.href = canvas.toDataURL('image/png');
    link.download = `Cloudnest_Wrapped_${targetPrefix}.png`;
    link.click();
    showToast('Saved Wrapped card!');
  };

  const slideBgs = ['#4B101E', '#6B1D2F', '#38121B'];

  return (
    <div
      style={{ backgroundColor: slideBgs[slideIdx] || '#4B101E' }}
      className="fixed inset-0 z-50 flex flex-col justify-between p-6 text-[#FFF9F3]"
    >
      <div>
        <div className="mb-4 flex gap-1.5">
          {slides.map((_, idx) => (
            <div
              key={idx}
              className={`h-1 flex-1 rounded-full ${
                idx <= slideIdx ? 'bg-[#E5BE7C]' : 'bg-white/25'
              }`}
            />
          ))}
        </div>
        <div className="flex items-center justify-between">
          <span className="font-stamp text-xs text-[#E5BE7C]">{slides[slideIdx]?.label}</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={exportCard}
              aria-label="Download Wrapped card"
              className="cursor-pointer rounded-xl bg-white/15 p-2"
            >
              <Download className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="Close Wrapped"
              onClick={() => setWrappedOpen(false)}
              className="cursor-pointer rounded-xl bg-white/15 p-2"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      <div className="my-auto space-y-4 text-center">
        {slideIdx === 2 && (
          <Heart className="mx-auto h-8 w-8 text-[#E5BE7C]" />
        )}
        <h2 className="font-serif-editorial text-4xl font-bold leading-tight">
          {slides[slideIdx]?.title}
        </h2>
        <p className="mx-auto max-w-md text-sm leading-relaxed opacity-90">
          {slides[slideIdx]?.body}
        </p>
        {slideIdx === 2 && stats.samplePhotos.length > 0 && (
          <div className="mx-auto flex max-w-sm justify-center gap-2 pt-2">
            {stats.samplePhotos.map((p) => (
              <img
                key={p.id}
                src={p.dataUrl}
                alt={p.caption}
                className="h-20 w-20 rounded-xl border-2 border-[#E5BE7C] object-cover shadow-lg"
              />
            ))}
          </div>
        )}
      </div>

      <div className="flex items-center justify-between">
        <button
          type="button"
          disabled={slideIdx === 0}
          onClick={() => setSlideIdx((i) => Math.max(0, i - 1))}
          className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-white/15 px-4 py-2 text-xs font-semibold disabled:opacity-30"
        >
          <ChevronLeft className="h-4 w-4" /> Prev
        </button>
        <button
          type="button"
          onClick={() =>
            slideIdx < slides.length - 1 ? setSlideIdx((i) => i + 1) : setWrappedOpen(false)
          }
          className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-[#E5BE7C] px-5 py-2 text-xs font-bold text-[#3B0D18]"
        >
          {slideIdx < slides.length - 1 ? (
            <>
              Next <ChevronRight className="h-4 w-4" />
            </>
          ) : (
            'Done'
          )}
        </button>
      </div>
    </div>
  );
};
