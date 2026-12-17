import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Compass,
  HeartHandshake,
  MapPin,
  Send,
  Sparkles,
  Trash2,
  Utensils,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useCloudnest } from '../context/CloudnestContext';
import { useDraggableFloating } from '../hooks/useDraggableFloating';
import { askPenggay } from '../services/penggayService';
import { soundFx } from '../services/soundEffects';
import { speakPenggayText, stopPenggaySpeech, warmPenggayVoice } from '../services/speechService';
import type { MascotState, PenggayMessage, PenggaySkillMode } from '../types';
import { Mascot3D } from './Mascot3D';

const SKILL_PILLS: Array<{ id: PenggaySkillMode; label: string; icon: React.ReactNode }> = [
  { id: 'auto', label: 'Smart', icon: <Sparkles className="h-3 w-3" /> },
  { id: 'date-guide', label: 'Date & Food', icon: <Utensils className="h-3 w-3" /> },
  { id: 'navigator', label: 'Navigator', icon: <Compass className="h-3 w-3" /> },
  { id: 'counselor', label: 'Saloobin', icon: <HeartHandshake className="h-3 w-3" /> },
];

const QUICK_PROMPTS = [
  'Suggest a cozy date spot near me today!',
  'What is good to eat around Malinta?',
  'I feel lost — help me navigate safely.',
  'I have feelings on my mind, let us talk.',
];

export const FloatingPenggayAssistant: React.FC = () => {
  const {
    dates,
    journals,
    settings,
    tokens,
    activeTab,
    setActiveTab,
    chatMessages,
    setChatMessages,
    addDateEntry,
    addJournalEntry,
    updateSettings,
    penggayOpenSignal,
    showToast,
  } = useCloudnest();

  const [isOpen, setIsOpen] = useState(false);
  const [skillMode, setSkillMode] = useState<PenggaySkillMode>('auto');
  const [status, setStatus] = useState<MascotState>('isIdle');
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const sendPromptRef = useRef<(text: string, overrideSkill?: PenggaySkillMode) => void>(() => {});

  const toggleChat = () => {
    setIsOpen((prev) => {
      const next = !prev;
      if (next) {
        soundFx.openSheet();
      } else {
        soundFx.closeSheet();
        stopPenggaySpeech();
      }
      return next;
    });
  };

  const floating = useDraggableFloating({
    storageKey: 'cloudnest_penggay_pos_v1',
    defaultPosition: () => ({
      x: Math.max(12, typeof window !== 'undefined' ? window.innerWidth - 102 : 276),
      y: Math.max(88, typeof window !== 'undefined' ? window.innerHeight - 196 : 460),
    }),
    margin: 10,
    onPickup: () => soundFx.pickupPet(),
    onDrop: () => soundFx.dropPet(),
    onTap: toggleChat,
  });

  useEffect(() => {
    warmPenggayVoice();
    return () => stopPenggaySpeech();
  }, []);

  useEffect(() => {
    if (isOpen) {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatMessages, isOpen]);

  // Tap any random space outside Penggay's floating mascot or chat sheet to close smoothly
  useEffect(() => {
    if (!isOpen) return;
    const onOutsidePointer = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (panelRef.current?.contains(target)) return;
      if (floating.containerRef.current?.contains(target)) return;
      soundFx.closeSheet();
      setIsOpen(false);
    };
    document.addEventListener('pointerdown', onOutsidePointer);
    return () => document.removeEventListener('pointerdown', onOutsidePointer);
  }, [floating.containerRef, isOpen]);

  // Trigger from Journal ("Talk to Penggay") or Board
  useEffect(() => {
    if (!penggayOpenSignal) return;
    setIsOpen(true);
    soundFx.openSheet();
    if (penggayOpenSignal.prompt) {
      setSkillMode('counselor');
      sendPromptRef.current(penggayOpenSignal.prompt, 'counselor');
    }
  }, [penggayOpenSignal]);

  const speakReply = (text: string) => {
    if (!settings.penggayVoiceEnabled) return;
    void speakPenggayText(text, {
      pitch: settings.penggayVoicePitch,
      rate: settings.penggayVoiceRate,
      onStart: () => setStatus('isSpeaking'),
      onEnd: () => setStatus('isIdle'),
    });
  };

  const handleSend = async (rawText: string, overrideSkill?: PenggaySkillMode) => {
    const text = rawText.trim();
    if (!text || isSending) return;

    setInput('');
    setIsSending(true);
    setStatus('isThinking');
    stopPenggaySpeech();

    const userMsg: PenggayMessage = {
      id: `u_${Date.now()}`,
      sender: 'user',
      text,
      timestamp: Date.now(),
    };
    setChatMessages((prev) => [...prev, userMsg]);

    try {
      const res = await askPenggay(
        text,
        [...chatMessages, userMsg],
        { dates, journals, settings, activeTab },
        overrideSkill || skillMode
      );

      const actionLogs: string[] = [];
      for (const d of res.actions.addDates || []) {
        if (!d.place) continue;
        const created = addDateEntry({
          place: d.place,
          area: d.area || '',
          date: d.date || new Date().toISOString().slice(0, 10),
          time: d.time || '20:00',
          companions: d.companions || `${settings.partnerA} with ${settings.partnerB}`,
          foods: (d.foods || []).map((f, idx) => ({ id: `pf_${Date.now()}_${idx}`, name: f })),
          notes: d.notes || 'Logged with Penggay.',
          mood: 'Cozy',
          rating: 5,
          photoIds: [],
          paperStyle: 'cream-linen',
          pinStyle: 'burgundy-wax',
          tiltDeg: -1,
        });
        actionLogs.push(`Added date: ${created.place}`);
      }

      for (const j of res.actions.addJournals || []) {
        if (!j.body) continue;
        addJournalEntry({
          title: j.title || 'Note with Penggay',
          templateId: j.templateId || 'saloobin-heart',
          paperId: 'lace-diary',
          mood: j.mood || 'Reflective',
          date: new Date().toISOString().slice(0, 10),
          time: new Date().toTimeString().slice(0, 5),
          sections: [],
          body: j.body,
          photoIds: [],
          penggayShared: true,
        });
        actionLogs.push(`Saved journal: ${j.title}`);
      }

      if (res.actions.pinWidgetNote) {
        updateSettings({ widgetPinnedNote: res.actions.pinWidgetNote });
        actionLogs.push('Updated Mini House widget note');
      }

      if (res.actions.navigateTab) {
        setActiveTab(res.actions.navigateTab);
        actionLogs.push(`Opened ${res.actions.navigateTab}`);
      }

      if (actionLogs.length > 0) {
        showToast(actionLogs.join(' · '));
      }

      const replyMsg: PenggayMessage = {
        id: `p_${Date.now()}`,
        sender: 'penggay',
        text: res.reply,
        timestamp: Date.now(),
        skillUsed: res.skillUsed,
        mapLinks: res.mapLinks,
        sources: res.sources,
        actionsSummary: actionLogs,
      };
      setChatMessages((prev) => [...prev, replyMsg]);
      setStatus('isHappy');
      speakReply(res.reply);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not reach Penggay right now.';
      setChatMessages((prev) => [
        ...prev,
        {
          id: `err_${Date.now()}`,
          sender: 'penggay',
          text: msg,
          timestamp: Date.now(),
          isError: true,
        },
      ]);
      setStatus('isIdle');
    } finally {
      setIsSending(false);
    }
  };

  sendPromptRef.current = handleSend;

  return (
    <>
      {/* Draggable Floating 3D Penggay Model ONLY (no circle, no label on screen) */}
      <div
        ref={floating.containerRef}
        role="button"
        tabIndex={0}
        aria-label="Open Penggay AI Assistant"
        onPointerDown={floating.onPointerDown}
        onPointerMove={floating.onPointerMove}
        onPointerUp={floating.onPointerUp}
        onPointerCancel={floating.onPointerUp}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            toggleChat();
          }
        }}
        style={{
          transform: `translate3d(${Math.round(floating.pos.x)}px, ${Math.round(floating.pos.y)}px, 0)`,
        }}
        className="fixed left-0 top-0 z-40 cursor-pointer select-none touch-none"
      >
        <div
          className={`transition-transform duration-150 ${
            floating.isDragging ? 'scale-110' : 'hover:scale-105'
          }`}
        >
          <Mascot3D
            character="penggay"
            status={isSending ? 'isThinking' : status}
            isPickedUp={floating.isDragging}
            interactive={false}
            size={88}
          />
        </div>
      </div>

      {/* Floating Chat Sheet (closes on tap outside anywhere!) */}
      {isOpen && (
        <div
          ref={panelRef}
          style={{
            backgroundColor: tokens.bgSurface,
            borderColor: tokens.borderStrong,
            color: tokens.inkPrimary,
            boxShadow: '0 20px 45px rgba(34, 8, 14, 0.28)',
          }}
          className="animate-gentle-pop fixed inset-x-3 bottom-20 z-50 mx-auto flex max-h-[72dvh] max-w-md flex-col overflow-hidden rounded-3xl border"
        >
          {/* Header */}
          <div
            style={{
              backgroundColor: tokens.bgBurgundy,
              color: tokens.inkOnBurgundy,
            }}
            className="flex items-center justify-between px-4 py-3"
          >
            <div className="flex items-center gap-2">
              <Mascot3D character="penggay" status={status} interactive={false} size={42} />
              <div>
                <h3 className="font-serif-editorial text-lg font-semibold leading-tight">
                  Penggay
                </h3>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label={settings.penggayVoiceEnabled ? 'Mute Penggay voice' : 'Unmute Penggay voice'}
                onClick={() => {
                  const next = !settings.penggayVoiceEnabled;
                  updateSettings({ penggayVoiceEnabled: next });
                  if (!next) stopPenggaySpeech();
                }}
                className="rounded-full p-1.5 hover:bg-white/15"
              >
                {settings.penggayVoiceEnabled ? (
                  <Volume2 className="h-4 w-4" />
                ) : (
                  <VolumeX className="h-4 w-4" />
                )}
              </button>
              <button
                type="button"
                aria-label="Clear chat"
                onClick={() =>
                  setChatMessages([
                    {
                      id: 'penggay_reset',
                      sender: 'penggay',
                      text: `Fresh start! Where should we eat, head next, or what is on your mind today?`,
                      timestamp: Date.now(),
                    },
                  ])
                }
                className="rounded-full p-1.5 hover:bg-white/15"
              >
                <Trash2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Close Penggay chat"
                onClick={() => {
                  soundFx.closeSheet();
                  setIsOpen(false);
                  stopPenggaySpeech();
                }}
                className="rounded-full p-1.5 hover:bg-white/15"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Skill Switcher */}
          <div
            style={{ borderColor: tokens.borderHairline, backgroundColor: tokens.bgSurfaceAlt }}
            className="flex flex-wrap items-center gap-1.5 border-b px-3 py-2"
          >
            {SKILL_PILLS.map((s) => {
              const active = skillMode === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    soundFx.pinTap();
                    setSkillMode(s.id);
                  }}
                  style={{
                    backgroundColor: active ? tokens.bgBurgundy : tokens.bgSurface,
                    color: active ? tokens.inkOnBurgundy : tokens.inkSecondary,
                    borderColor: tokens.borderHairline,
                  }}
                  className="flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium"
                >
                  {s.icon}
                  <span>{s.label}</span>
                </button>
              );
            })}
          </div>

          {/* Messages */}
          <div className="flex-1 space-y-3 overflow-y-auto px-3.5 py-3">
            {chatMessages.map((m) => {
              const isUser = m.sender === 'user';
              return (
                <div key={m.id} className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
                  <div
                    style={{
                      backgroundColor: isUser
                        ? tokens.bgBurgundy
                        : m.isError
                          ? '#FCE8EA'
                          : tokens.bgSurfaceAlt,
                      color: isUser ? tokens.inkOnBurgundy : m.isError ? '#7A192B' : tokens.inkPrimary,
                      borderColor: tokens.borderHairline,
                    }}
                    className={`max-w-[88%] rounded-2xl border px-3.5 py-2.5 text-[13px] leading-relaxed whitespace-pre-wrap ${
                      isUser ? 'rounded-br-sm' : 'rounded-bl-sm'
                    }`}
                  >
                    {m.text}
                    {m.actionsSummary && m.actionsSummary.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {m.actionsSummary.map((a, idx) => (
                          <span
                            key={idx}
                            style={{
                              backgroundColor: tokens.bgBlushTint,
                              color: tokens.accentBurgundy,
                            }}
                            className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold"
                          >
                            <Check className="h-3 w-3" /> {a}
                          </span>
                        ))}
                      </div>
                    )}
                    {m.mapLinks && m.mapLinks.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {m.mapLinks.map((ml, idx) => (
                          <a
                            key={idx}
                            href={ml.url}
                            target="_blank"
                            rel="noreferrer"
                            style={{
                              backgroundColor: tokens.bgSurface,
                              color: tokens.accentBurgundy,
                              borderColor: tokens.borderStrong,
                            }}
                            className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold"
                          >
                            <MapPin className="h-3 w-3" />
                            <span>{ml.label}</span>
                          </a>
                        ))}
                      </div>
                    )}
                    {m.sources && m.sources.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {m.sources.map((src, idx) => (
                          <a
                            key={idx}
                            href={src.url}
                            target="_blank"
                            rel="noreferrer"
                            className="text-[10px] underline opacity-80"
                          >
                            {src.title}
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                  {!isUser && !m.isError && (
                    <button
                      type="button"
                      onClick={() => speakReply(m.text)}
                      style={{ color: tokens.inkMuted }}
                      className="mt-1 inline-flex items-center gap-1 px-1 text-[10px]"
                    >
                      <Volume2 className="h-3 w-3" />
                      <span>Replay voice</span>
                    </button>
                  )}
                </div>
              );
            })}
            {isSending && (
              <div
                style={{ color: tokens.inkMuted }}
                className="px-2 text-xs italic"
              >
                Penggay is checking live spots &amp; thinking...
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Quick Starter Chips */}
          <div
            style={{ borderColor: tokens.borderHairline }}
            className="no-scrollbar flex gap-1.5 overflow-x-auto border-t px-3 py-1.5"
          >
            {QUICK_PROMPTS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => handleSend(q)}
                style={{
                  backgroundColor: tokens.bgBlushTint,
                  color: tokens.accentBurgundy,
                }}
                className="shrink-0 rounded-full px-2.5 py-1 text-[11px] font-medium"
              >
                {q}
              </button>
            ))}
          </div>

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleSend(input);
            }}
            style={{ borderColor: tokens.borderHairline }}
            className="flex items-center gap-2 border-t px-3 py-2.5"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask Penggay about dates, directions, or saloobin..."
              style={{
                backgroundColor: tokens.bgSurfaceAlt,
                color: tokens.inkPrimary,
                borderColor: tokens.borderHairline,
              }}
              className="flex-1 rounded-full border px-3.5 py-2 text-sm outline-none focus:ring-1 focus:ring-[#6B1D2F]"
            />
            <button
              type="submit"
              disabled={!input.trim() || isSending}
              aria-label="Send message to Penggay"
              style={{
                backgroundColor: tokens.bgBurgundy,
                color: tokens.inkOnBurgundy,
              }}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full disabled:opacity-45"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      )}
    </>
  );
};
