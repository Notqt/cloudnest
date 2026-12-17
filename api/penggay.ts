import type { IncomingMessage, ServerResponse } from 'http';

const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
const PENGGAY_MODELS: Array<{ model: string; thinkingBudget?: number; maxTokens: number }> = [
  { model: 'gemini-3.5-flash-lite', maxTokens: 1200 },
  { model: 'gemini-3.1-flash-lite', thinkingBudget: 0, maxTokens: 1100 },
  { model: 'gemini-3.5-flash', maxTokens: 1400 },
];

export default async function handler(req: IncomingMessage & { body?: any }, res: ServerResponse) {
  if (req.method === 'OPTIONS') {
    res.statusCode = 200;
    res.end();
    return;
  }
  if (req.method !== 'POST') {
    res.statusCode = 405;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: 'Method Not Allowed' }));
    return;
  }

  let body = req.body;
  if (!body) {
    const chunks: Buffer[] = [];
    for await (const chunk of req) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    try {
      body = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
    } catch {
      res.statusCode = 400;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ error: 'Invalid JSON' }));
      return;
    }
  }

  const { prompt, systemInstruction, history, responseSchema, apiKey, useSearch } = body || {};
  const key =
    (typeof apiKey === 'string' && apiKey.trim()) ||
    process.env.GEMINI_API_KEY ||
    process.env.VITE_GEMINI_API_KEY ||
    '';

  if (!key) {
    res.statusCode = 401;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: 'Missing Gemini API key.' }));
    return;
  }

  const contents = [
    ...(Array.isArray(history) ? history : []),
    ...(prompt ? [{ role: 'user', parts: [{ text: String(prompt) }] }] : []),
  ];

  const passes = useSearch && !responseSchema ? [true, false] : [false];
  for (const withSearch of passes) {
    for (const cfg of PENGGAY_MODELS) {
      try {
        const generationConfig: Record<string, unknown> = {
          temperature: responseSchema ? 0.25 : 0.65,
          maxOutputTokens: cfg.maxTokens,
        };
        if (typeof cfg.thinkingBudget === 'number') {
          generationConfig.thinkingConfig = { thinkingBudget: cfg.thinkingBudget };
        }
        if (responseSchema) {
          generationConfig.responseMimeType = 'application/json';
          generationConfig.responseSchema = responseSchema;
        }
        const payload: Record<string, unknown> = {
          contents,
          systemInstruction: systemInstruction
            ? { parts: [{ text: String(systemInstruction) }] }
            : undefined,
          generationConfig,
        };
        if (withSearch) payload.tools = [{ google_search: {} }];

        const upstream = await fetch(`${GEMINI_BASE}/${cfg.model}:generateContent`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': key.trim(),
          },
          body: JSON.stringify(payload),
        });
        const data: any = await upstream.json().catch(() => ({}));
        if (!upstream.ok) continue;
        const text = (data?.candidates?.[0]?.content?.parts || [])
          .filter((p: any) => typeof p?.text === 'string')
          .map((p: any) => p.text)
          .join('')
          .trim();
        if (text) {
          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/json');
          res.end(
            JSON.stringify({
              text,
              groundingChunks: data?.candidates?.[0]?.groundingMetadata?.groundingChunks || [],
            })
          );
          return;
        }
      } catch {}
    }
  }

  res.statusCode = 502;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify({ error: 'Penggay could not reach Gemini right now.' }));
}
