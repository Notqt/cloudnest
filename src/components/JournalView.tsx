import React, { useState } from 'react';
import {
  BookHeart,
  Edit3,
  HeartHandshake,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { useCloudnest } from '../context/CloudnestContext';
import { JOURNAL_PAPERS, JOURNAL_TEMPLATES } from '../data/templates';
import { soundFx } from '../services/soundEffects';
import { formatTime12h } from '../services/storageService';
import type {
  JournalEntry,
  JournalPaperId,
  JournalSection,
  JournalTemplateId,
} from '../types';

const MOOD_CHIPS = [
  'Soft & Grateful',
  'Kilig & Full',
  'Reflective',
  'Overwhelmed',
  'Calm',
  'Miss Ko Siya',
];

export const JournalView: React.FC = () => {
  const {
    journals,
    tokens,
    addJournalEntry,
    updateJournalEntry,
    deleteJournalEntry,
    openPenggayWithPrompt,
    showToast,
  } = useCloudnest();

  const [editingEntry, setEditingEntry] = useState<JournalEntry | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);

  const [templateId, setTemplateId] = useState<JournalTemplateId>('coquette-ribbon');
  const [paperId, setPaperId] = useState<JournalPaperId>('lace-diary');
  const [title, setTitle] = useState('');
  const [mood, setMood] = useState('Soft & Grateful');
  const [sections, setSections] = useState<JournalSection[]>([]);
  const [body, setBody] = useState('');

  const startFromTemplate = (id: JournalTemplateId) => {
    const tmpl = JOURNAL_TEMPLATES.find((t) => t.id === id) || JOURNAL_TEMPLATES[0];
    setEditingEntry(null);
    setTemplateId(tmpl.id);
    setPaperId(tmpl.defaultPaper);
    setMood(tmpl.defaultMood);
    setTitle('');
    setSections(tmpl.prompts.map((prompt) => ({ prompt, answer: '' })));
    setBody('');
    setComposerOpen(true);
    soundFx.openSheet();
  };

  const openExisting = (entry: JournalEntry) => {
    setEditingEntry(entry);
    setTemplateId(entry.templateId);
    setPaperId(entry.paperId);
    setMood(entry.mood);
    setTitle(entry.title);
    setSections(entry.sections || []);
    setBody(entry.body);
    setComposerOpen(true);
    soundFx.openSheet();
  };

  const handleSave = () => {
    const cleanTitle =
      title.trim() ||
      JOURNAL_TEMPLATES.find((t) => t.id === templateId)?.name ||
      'Journal Entry';
    const hasContent =
      body.trim().length > 0 || sections.some((s) => s.answer.trim().length > 0);
    if (!hasContent) {
      showToast('Write a line or prompt answer first!');
      return;
    }

    if (editingEntry) {
      updateJournalEntry(editingEntry.id, {
        title: cleanTitle,
        templateId,
        paperId,
        mood,
        sections,
        body: body.trim(),
      });
      showToast('Updated journal entry!');
    } else {
      addJournalEntry({
        title: cleanTitle,
        templateId,
        paperId,
        mood,
        date: new Date().toISOString().slice(0, 10),
        time: new Date().toTimeString().slice(0, 5),
        sections,
        body: body.trim(),
        photoIds: [],
      });
      showToast('Saved to Cloudnest Journal!');
    }
    soundFx.celebrate();
    setComposerOpen(false);
  };

  const handleTalkToPenggay = (entry: JournalEntry) => {
    const summary = [
      entry.title,
      ...entry.sections.map((s) => (s.answer ? `${s.prompt}: ${s.answer}` : '')),
      entry.body,
    ]
      .filter(Boolean)
      .join(' | ')
      .slice(0, 600);

    openPenggayWithPrompt(
      `Penggay, let us talk about what I wrote in my journal (${entry.mood}): "${summary}". Please listen and share gentle, warm advice in English.`
    );
  };

  return (
    <div className="space-y-4 pb-28">
      {/* Unboxed Stationery Header + Templates Ribbon */}
      <div
        style={{ borderColor: tokens.borderHairline }}
        className="flex items-center justify-between border-b pb-3"
      >
        <h2 className="font-serif-editorial text-2xl font-bold leading-none">Journal</h2>
        <button
          type="button"
          onClick={() => startFromTemplate('coquette-ribbon')}
          style={{ backgroundColor: tokens.bgBurgundy, color: tokens.inkOnBurgundy }}
          className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
        >
          <Plus className="h-4 w-4" /> Write Page
        </button>
      </div>

      {/* Tactile Paper Template Sheets */}
      <div className="no-scrollbar flex gap-2.5 overflow-x-auto pb-1">
        {JOURNAL_TEMPLATES.map((t) => {
          const p = JOURNAL_PAPERS[t.defaultPaper];
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => startFromTemplate(t.id)}
              style={{
                backgroundColor: p.bg,
                color: p.text,
                borderColor: p.border,
              }}
              className={`w-44 shrink-0 cursor-pointer rounded-xl border p-3 text-left transition-transform duration-150 hover:-translate-y-0.5 ${p.className}`}
            >
              <div className="font-serif-editorial text-lg font-bold leading-tight">
                {t.name}
              </div>
              <div className="mt-1 text-[11px] leading-snug opacity-80">{t.tagline}</div>
            </button>
          );
        })}
      </div>

      {/* Empty State or Saved Pages */}
      {journals.length === 0 ? (
        <div
          style={{
            backgroundColor: tokens.bgSurface,
            borderColor: tokens.borderHairline,
          }}
          className="rounded-2xl border p-7 text-center"
        >
          <div
            style={{
              backgroundColor: tokens.bgBlushTint,
              color: tokens.accentBurgundy,
            }}
            className="mx-auto mb-3 flex size-11 items-center justify-center rounded-xl"
          >
            <BookHeart className="h-5 w-5" />
          </div>
          <h3 className="font-serif-editorial text-xl font-bold">Blank notebook</h3>
          <p style={{ color: tokens.inkSecondary }} className="mt-1 text-xs leading-relaxed">
            Pick any stationery sheet above to write notes, after-date thoughts, or saloobin.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {journals.map((entry) => {
            const paper = JOURNAL_PAPERS[entry.paperId] || JOURNAL_PAPERS.parchment;
            return (
              <article
                key={entry.id}
                style={{
                  backgroundColor: paper.bg,
                  color: paper.text,
                  borderColor: paper.border,
                }}
                className={`rounded-2xl border p-4 sm:p-5 ${paper.className}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        style={{
                          backgroundColor:
                            entry.paperId === 'burgundy-letter'
                              ? 'rgba(255,255,255,0.16)'
                              : 'rgba(107, 29, 47, 0.09)',
                        }}
                        className="rounded-md px-2 py-0.5 text-[10px] font-semibold"
                      >
                        {entry.mood}
                      </span>
                      <span className="font-stamp text-[10px] opacity-75">
                        {entry.date} · {formatTime12h(entry.time)}
                      </span>
                    </div>
                    <h3 className="font-serif-editorial mt-1.5 text-2xl font-bold leading-tight">
                      {entry.title}
                    </h3>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label="Edit journal entry"
                      onClick={() => openExisting(entry)}
                      className="cursor-pointer rounded-lg p-2 opacity-80 hover:opacity-100"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      aria-label="Delete journal entry"
                      onClick={() => {
                        deleteJournalEntry(entry.id);
                        showToast('Journal note removed');
                      }}
                      className="cursor-pointer rounded-lg p-2 opacity-75 hover:opacity-100"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {entry.sections.length > 0 && (
                  <div className="mt-3 space-y-2 border-t border-current/12 pt-3">
                    {entry.sections
                      .filter((s) => s.answer.trim())
                      .map((s, idx) => (
                        <div key={idx}>
                          <div className="text-[11px] font-semibold opacity-75">{s.prompt}</div>
                          <div className="mt-0.5 text-sm leading-relaxed">{s.answer}</div>
                        </div>
                      ))}
                  </div>
                )}

                {entry.body && (
                  <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed opacity-95">
                    {entry.body}
                  </p>
                )}

                <div className="mt-4 flex items-center justify-between border-t border-current/15 pt-2.5">
                  <span className="inline-flex items-center gap-1.5 text-[11px] opacity-75">
                    <BookHeart className="h-3.5 w-3.5" />
                    {JOURNAL_TEMPLATES.find((t) => t.id === entry.templateId)?.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleTalkToPenggay(entry)}
                    style={{
                      backgroundColor:
                        entry.paperId === 'burgundy-letter' ? '#FAF4EC' : '#6B1D2F',
                      color: entry.paperId === 'burgundy-letter' ? '#591626' : '#FFF9F3',
                    }}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold"
                  >
                    <HeartHandshake className="h-3.5 w-3.5" /> Reflect with Penggay
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Journal Composer Modal */}
      {composerOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 sm:items-center sm:p-4">
          <div
            style={{
              backgroundColor: JOURNAL_PAPERS[paperId].bg,
              color: JOURNAL_PAPERS[paperId].text,
              borderColor: JOURNAL_PAPERS[paperId].border,
            }}
            className={`animate-gentle-pop flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border sm:rounded-2xl ${JOURNAL_PAPERS[paperId].className}`}
          >
            <div className="flex items-center justify-between border-b border-current/15 px-5 py-3.5">
              <div>
                <h3 className="font-serif-editorial text-xl font-bold">
                  {editingEntry ? 'Edit Journal Page' : 'New Stationery Entry'}
                </h3>
                <p className="text-[11px] opacity-75">
                  {JOURNAL_TEMPLATES.find((t) => t.id === templateId)?.name}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close journal modal"
                onClick={() => setComposerOpen(false)}
                className="cursor-pointer rounded-lg p-1.5"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-3.5 overflow-y-auto p-5">
              <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
                {(Object.keys(JOURNAL_PAPERS) as JournalPaperId[]).map((pid) => (
                  <button
                    key={pid}
                    type="button"
                    onClick={() => setPaperId(pid)}
                    style={{
                      backgroundColor: JOURNAL_PAPERS[pid].bg,
                      color: JOURNAL_PAPERS[pid].text,
                      borderColor:
                        paperId === pid ? '#6B1D2F' : JOURNAL_PAPERS[pid].border,
                    }}
                    className={`shrink-0 cursor-pointer rounded-lg border-2 px-3 py-1 text-[11px] font-semibold ${
                      paperId === pid ? 'ring-1 ring-[#6B1D2F]' : ''
                    }`}
                  >
                    {JOURNAL_PAPERS[pid].name}
                  </button>
                ))}
              </div>

              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Page title (e.g. Late night thoughts...)"
                className="font-serif-editorial w-full border-b border-current/25 bg-transparent pb-1.5 text-2xl font-bold outline-none"
              />

              <div className="flex flex-wrap gap-1.5">
                {MOOD_CHIPS.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMood(m)}
                    className={`cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
                      mood === m
                        ? 'border-current bg-current/15'
                        : 'border-current/25 opacity-75'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>

              {sections.map((sec, idx) => (
                <div key={idx} className="space-y-1">
                  <label className="block text-xs font-semibold opacity-85">{sec.prompt}</label>
                  <textarea
                    rows={2}
                    value={sec.answer}
                    onChange={(e) =>
                      setSections((prev) =>
                        prev.map((s, i) => (i === idx ? { ...s, answer: e.target.value } : s))
                      )
                    }
                    placeholder="Write gently here..."
                    className="w-full rounded-xl border border-current/20 bg-white/55 px-3 py-2 text-sm text-[#241014] outline-none"
                  />
                </div>
              ))}

              <div>
                <label className="mb-1 block text-xs font-semibold opacity-85">
                  Free Notes / Saloobin
                </label>
                <textarea
                  rows={5}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder="Pour your heart out — anything at all..."
                  className="w-full rounded-xl border border-current/20 bg-white/60 px-3 py-2 text-sm leading-relaxed text-[#241014] outline-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-current/15 px-5 py-3.5">
              <button
                type="button"
                onClick={() => {
                  const previewSummary = `${title}: ${body}`.trim();
                  setComposerOpen(false);
                  openPenggayWithPrompt(
                    previewSummary
                      ? `Penggay, I wrote this in my journal (${mood}): "${previewSummary}". Can we talk about it gently in English?`
                      : 'Penggay, I have something on my heart today. Can we talk?'
                  );
                }}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-current/30 px-3.5 py-2 text-xs font-semibold"
              >
                <HeartHandshake className="h-3.5 w-3.5" /> Talk w/ Penggay
              </button>
              <button
                type="button"
                onClick={handleSave}
                style={{ backgroundColor: '#6B1D2F', color: '#FFF9F3' }}
                className="cursor-pointer rounded-xl px-5 py-2 text-xs font-semibold"
              >
                Save Page
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
