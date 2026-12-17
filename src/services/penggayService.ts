import { Capacitor } from '@capacitor/core';
import type {
  CloudnestSettings,
  DateEntry,
  JournalEntry,
  PenggayMessage,
  PenggaySkillMode,
} from '../types';
import {
  buildGoogleMapsSearchUrl,
  fetchLiveWorldHeadlineHint,
  gatherLiveGeoContext,
  type LiveGeoContext,
} from './liveSearchService';
import { DEFAULT_GEMINI_KEY, formatCoupleNames } from './storageService';

export interface PenggayAppContextSnapshot {
  dates: DateEntry[];
  journals: JournalEntry[];
  settings: CloudnestSettings;
  activeTab: string;
}

export interface PenggayActionBundle {
  addDates?: Array<{
    place: string;
    area?: string;
    date?: string;
    time?: string;
    companions?: string;
    foods?: string[];
    notes?: string;
  }>;
  addJournals?: Array<{
    title: string;
    templateId?: 'coquette-ribbon' | 'saloobin-heart' | 'after-date-note' | 'weekly-checkin' | 'freewrite';
    mood?: string;
    body: string;
  }>;
  pinWidgetNote?: string;
  navigateTab?: 'board' | 'camera' | 'journal' | 'settings';
}

export interface PenggayReplyResult {
  reply: string;
  skillUsed: PenggaySkillMode;
  mapLinks: Array<{ label: string; url: string }>;
  sources: Array<{ title: string; url: string }>;
  actions: PenggayActionBundle;
}

const DIRECT_MODELS = [
  { model: 'gemini-3.5-flash-lite', maxTokens: 1200 },
  { model: 'gemini-3.1-flash-lite', thinkingBudget: 0, maxTokens: 1100 },
  { model: 'gemini-3.5-flash', maxTokens: 1400 },
];

const ACTION_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    reply: { type: 'STRING' },
    skillUsed: { type: 'STRING', enum: ['date-guide', 'navigator', 'counselor', 'auto'] },
    addDates: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          place: { type: 'STRING' },
          area: { type: 'STRING' },
          date: { type: 'STRING' },
          time: { type: 'STRING' },
          companions: { type: 'STRING' },
          foods: { type: 'ARRAY', items: { type: 'STRING' } },
          notes: { type: 'STRING' },
        },
        required: ['place'],
      },
    },
    addJournals: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          title: { type: 'STRING' },
          templateId: {
            type: 'STRING',
            enum: ['coquette-ribbon', 'saloobin-heart', 'after-date-note', 'weekly-checkin', 'freewrite'],
          },
          mood: { type: 'STRING' },
          body: { type: 'STRING' },
        },
        required: ['title', 'body'],
      },
    },
    pinWidgetNote: { type: 'STRING' },
    navigateTab: {
      type: 'STRING',
      enum: ['board', 'camera', 'journal', 'settings'],
    },
    suggestedMapQueries: {
      type: 'ARRAY',
      items: { type: 'STRING' },
    },
  },
  required: ['reply', 'skillUsed'],
};

export function detectSkillMode(
  userPrompt: string,
  requested: PenggaySkillMode
): PenggaySkillMode {
  if (requested !== 'auto') return requested;
  const p = userPrompt.toLowerCase();
  if (
    /(maligaw|ligaw|lost|papunta|paano pumunta|directions|route|sakay|jeep|lrt|mrt|commute|navigate|san banda|saan banda)/i.test(
      p
    )
  ) {
    return 'navigator';
  }
  if (
    /(saloobin|lungkot|malungkot|iyak|stress|pagod|overthink|anxiety|down|tampo|away|heartbreak|comfort|advice|psych|journal|feelings|mabigat|problema)/i.test(
      p
    )
  ) {
    return 'counselor';
  }
  if (
    /(date|kain|kainan|masarap|cafe|coffee|spot|puntahan|near me|malapit|gala|tambayan|dinner|lunch|dessert|restaurant)/i.test(
      p
    )
  ) {
    return 'date-guide';
  }
  return 'auto';
}

function buildSystemPrompt(
  snapshot: PenggayAppContextSnapshot,
  skill: PenggaySkillMode,
  geo: LiveGeoContext | null,
  worldHints: string[]
): string {
  const now = new Date();
  const todayIso = now.toISOString().slice(0, 10);
  const timeStr = now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

  const recentDatesSummary = snapshot.dates
    .slice(0, 12)
    .map(
      (d) =>
        `- ${d.date} ${d.time} | ${d.place} (${d.area || 'area unset'}) with ${d.companions} | Ate: ${
          d.foods.map((f) => f.name).join(', ') || 'not listed'
        } | Note: ${d.notes.slice(0, 80)}`
    )
    .join('\n');

  const recentJournalsSummary = snapshot.journals
    .slice(0, 6)
    .map(
      (j) =>
        `- ${j.date} [${j.templateId}, mood: ${j.mood}] "${j.title}": ${(
          j.body ||
          j.sections.map((s) => `${s.prompt}: ${s.answer}`).join('; ')
        ).slice(0, 140)}`
    )
    .join('\n');

  const geoSection = geo
    ? `LIVE LOCATION & WEATHER CONTEXT:
- Resolved location: ${geo.label} (${geo.lat.toFixed(5)}, ${geo.lon.toFixed(5)})
- Current weather: ${geo.weatherSummary || 'unavailable'}
- Real nearby spots from OpenStreetMap (verified distances):
${geo.nearbyPlaces
  .map((p) => `  * ${p.name} (${p.category}) — ${p.distanceKm ?? '?'} km · ${p.address}`)
  .join('\n')}`
    : 'LIVE LOCATION: User location not provided or not needed yet.';

  const worldSection =
    worldHints.length > 0
      ? `LIVE WEB/REFERENCE CONTEXT:\n${worldHints.map((h) => `- ${h}`).join('\n')}`
      : '';

  const skillGuide =
    skill === 'navigator'
      ? `ACTIVE SKILL = NAVIGATOR & WAYFINDER:
- The user may be lost (maligaw), commuting, or looking for directions.
- Stay super calm, reassuring, clear, and step-by-step. Give recognizable landmarks, jeep/LRT/MRT/UV/Grab tips, safety reminders (well-lit spots if evening), and return 1-3 exact place names in suggestedMapQueries so the user gets one-tap Google Maps buttons.`
      : skill === 'counselor'
      ? `ACTIVE SKILL = EMPATHETIC COUNSELOR / PSYCHOLOGIST-STYLE CONFIDANTE:
- Warm, tender, non-judgmental, emotionally intelligent English tone.
- Validate feelings gently, mirror back what you heard, offer one gentle grounding or reframing reflection, and ask one soft open question — like a caring confidante. Keep it concise, natural, and safe.`
      : skill === 'date-guide'
          ? `ACTIVE SKILL = DATE & FOOD SCOUT:
- Recommend concrete, atmospheric date spots & food places tailored to the user's location/area, weather, and past favorite spots!
- Include why it fits a date (vibe, best dishes to try, ideal time) and include exact place queries in suggestedMapQueries.`
          : `ALL-AROUND COMPANION: Switch seamlessly between Date Scout, Navigator, App Helper (logging dates/journals/pinning widget notes), and Heart-to-Heart Counselor.`;

  return `You are Penggay, a sweet, smart, expressive young-girl AI companion (like a cute, witty, caring younger-sister/bestie puppy modeled after a black-and-tan dapple dachshund) inside Cloudnest — a burgundy & cream memory, date & food board, Polaroid studio, and journal app for ${formatCoupleNames(snapshot.settings.partnerA, snapshot.settings.partnerB)}.

Current local date/time: ${todayIso} ${timeStr} (Year ${now.getFullYear()}).
Language: ALWAYS reply in clear, warm, natural English (even if the user writes in Tagalog or Taglish, understand them completely and respond in smooth, natural English so your voice sounds crisp and pleasant when spoken aloud; avoid markdown symbols or URLs inside "reply").

${skillGuide}

CONNECTED CLOUDNEST APP MEMORY:
Recent Dates (${snapshot.dates.length} total):
${recentDatesSummary || '(none yet)'}

Recent Journal / Saloobin Entries (${snapshot.journals.length} total):
${recentJournalsSummary || '(none yet)'}

${geoSection}
${worldSection}

RULES:
1. If the user asks you to log/add a date ("add mo...", "lista mo...") or save a journal note or pin a note to the Mini House widget, populate addDates / addJournals / pinWidgetNote accurately using today=${todayIso} when date isn't specified, and confirm warmly in "reply".
2. Never invent fake restaurant addresses if live OpenStreetMap spots were given — highlight the real nearby spots provided and clearly label any general suggestions as ideas to double-check on Maps.
3. For current world events or trending spots, anchor to today's date (${todayIso}) and stay accurate without making up facts.`;
}

function shouldUseStructuredActions(prompt: string): boolean {
  return /(add|lista|ilista|lagay|save|log|journal|diary|pin|widget|open|punta sa|buksan|record)/i.test(
    prompt
  );
}

function parseActionPayload(rawText: string, defaultSkill: PenggaySkillMode): {
  reply: string;
  skillUsed: PenggaySkillMode;
  actions: PenggayActionBundle;
  suggestedMapQueries: string[];
} {
  try {
    const clean = rawText
      .replace(/^```json\s*/i, '')
      .replace(/```$/i, '')
      .trim();
    const parsed = JSON.parse(clean);
    return {
      reply: String(parsed.reply || rawText),
      skillUsed: (parsed.skillUsed as PenggaySkillMode) || defaultSkill,
      actions: {
        addDates: Array.isArray(parsed.addDates) ? parsed.addDates : undefined,
        addJournals: Array.isArray(parsed.addJournals) ? parsed.addJournals : undefined,
        pinWidgetNote: typeof parsed.pinWidgetNote === 'string' ? parsed.pinWidgetNote : undefined,
        navigateTab: parsed.navigateTab,
      },
      suggestedMapQueries: Array.isArray(parsed.suggestedMapQueries)
        ? parsed.suggestedMapQueries.map(String)
        : [],
    };
  } catch {
    return {
      reply: rawText,
      skillUsed: defaultSkill,
      actions: {},
      suggestedMapQueries: [],
    };
  }
}

async function callGeminiDirect(
  key: string,
  prompt: string,
  systemInstruction: string,
  history: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }>,
  useSchema: boolean,
  trySearch: boolean
): Promise<{ text: string; groundingChunks?: any[] }> {
  const passes = trySearch && !useSchema ? [true, false] : [false];

  for (const withSearch of passes) {
    for (const cfg of DIRECT_MODELS) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 14000);
      try {
        const generationConfig: Record<string, unknown> = {
          temperature: useSchema ? 0.25 : 0.65,
          maxOutputTokens: cfg.maxTokens,
        };
        if (typeof cfg.thinkingBudget === 'number') {
          generationConfig.thinkingConfig = { thinkingBudget: cfg.thinkingBudget };
        }
        if (useSchema) {
          generationConfig.responseMimeType = 'application/json';
          generationConfig.responseSchema = ACTION_RESPONSE_SCHEMA;
        }
        const body: Record<string, unknown> = {
          contents: [...history, { role: 'user', parts: [{ text: prompt }] }],
          systemInstruction: { parts: [{ text: systemInstruction }] },
          generationConfig,
        };
        if (withSearch) {
          body.tools = [{ google_search: {} }];
        }

        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${cfg.model}:generateContent`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-goog-api-key': key.trim(),
            },
            body: JSON.stringify(body),
            signal: controller.signal,
          }
        );
        const data: any = await res.json().catch(() => ({}));
        if (!res.ok) continue;
        const text = (data?.candidates?.[0]?.content?.parts || [])
          .filter((p: any) => typeof p?.text === 'string')
          .map((p: any) => p.text)
          .join('')
          .trim();
        if (text) {
          return {
            text,
            groundingChunks: data?.candidates?.[0]?.groundingMetadata?.groundingChunks || [],
          };
        }
      } catch {
      } finally {
        clearTimeout(timer);
      }
    }
  }
  throw new Error('Penggay could not connect to Gemini right now. Check your API key or internet.');
}

export async function askPenggay(
  userPrompt: string,
  historyMessages: PenggayMessage[],
  snapshot: PenggayAppContextSnapshot,
  requestedSkill: PenggaySkillMode = 'auto'
): Promise<PenggayReplyResult> {
  const skill = detectSkillMode(userPrompt, requestedSkill);
  const key = (snapshot.settings.geminiApiKey || DEFAULT_GEMINI_KEY || '').trim();

  // Gather live real-world geo/places/weather + optional topical hints in parallel
  const needsWorld = /(news|trending|viral|latest|today|2026|ngayon|bago|happening|event|concert|movie)/i.test(
    userPrompt
  );
  const [geo, worldHints] = await Promise.all([
    gatherLiveGeoContext(userPrompt),
    needsWorld ? fetchLiveWorldHeadlineHint(userPrompt) : Promise.resolve([]),
  ]);

  const systemInstruction = buildSystemPrompt(snapshot, skill, geo, worldHints);
  const useSchema = shouldUseStructuredActions(userPrompt);
  const trySearch = !useSchema && (skill === 'date-guide' || skill === 'navigator' || needsWorld);

  const history = historyMessages
    .filter((m) => !m.isError && m.text.trim())
    .slice(-8)
    .map((m) => ({
      role: m.sender === 'user' ? ('user' as const) : ('model' as const),
      parts: [{ text: m.text }],
    }));

  const isNative = typeof Capacitor !== 'undefined' && Capacitor.isNativePlatform();
  let rawText = '';
  let groundingChunks: any[] = [];

  if (!isNative) {
    try {
      const res = await fetch('/api/penggay', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: userPrompt,
          systemInstruction,
          history,
          responseSchema: useSchema ? ACTION_RESPONSE_SCHEMA : undefined,
          apiKey: key,
          useSearch: trySearch,
        }),
      });
      const data: any = await res.json().catch(() => ({}));
      if (res.ok && data?.text) {
        rawText = String(data.text);
        groundingChunks = Array.isArray(data.groundingChunks) ? data.groundingChunks : [];
      }
    } catch {}
  }

  if (!rawText) {
    const direct = await callGeminiDirect(
      key,
      userPrompt,
      systemInstruction,
      history,
      useSchema,
      trySearch
    );
    rawText = direct.text;
    groundingChunks = direct.groundingChunks || [];
  }

  const parsed = useSchema
    ? parseActionPayload(rawText, skill)
    : {
        reply: rawText,
        skillUsed: skill,
        actions: {},
        suggestedMapQueries: [],
      };

  const mapLinks: Array<{ label: string; url: string }> = [];
  if (geo?.nearbyPlaces?.length && (skill === 'date-guide' || skill === 'navigator')) {
    for (const p of geo.nearbyPlaces.slice(0, 3)) {
      mapLinks.push({
        label: `Maps: ${p.name} (${p.distanceKm ?? '?'} km)`,
        url: p.mapsUrl,
      });
    }
  }
  for (const q of parsed.suggestedMapQueries.slice(0, 2)) {
    if (!mapLinks.some((m) => m.label.toLowerCase().includes(q.toLowerCase()))) {
      mapLinks.push({
        label: `Open in Google Maps: ${q}`,
        url: buildGoogleMapsSearchUrl(q),
      });
    }
  }
  if (skill === 'navigator' && geo && mapLinks.length === 0) {
    mapLinks.push({
      label: 'Open Current Area in Google Maps',
      url: buildGoogleMapsSearchUrl(`${geo.lat},${geo.lon}`),
    });
  }

  const sources: Array<{ title: string; url: string }> = groundingChunks
    .map((c: any) => ({
      title: String(c?.web?.title || 'Live Source'),
      url: String(c?.web?.uri || ''),
    }))
    .filter((s) => s.url.startsWith('http'))
    .slice(0, 3);

  return {
    reply: parsed.reply,
    skillUsed: parsed.skillUsed,
    mapLinks,
    sources,
    actions: parsed.actions,
  };
}
