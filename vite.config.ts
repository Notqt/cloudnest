import { readFileSync } from 'fs';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import type { IncomingMessage, ServerResponse } from 'http';

const pkgMeta = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));

const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
const PENGGAY_MODELS: Array<{ model: string; thinkingBudget?: number; maxTokens: number }> = [
  { model: 'gemini-3.5-flash-lite', maxTokens: 1200 },
  { model: 'gemini-3.1-flash-lite', thinkingBudget: 0, maxTokens: 1100 },
  { model: 'gemini-3.5-flash', maxTokens: 1400 },
  { model: 'gemini-3.8-flash', maxTokens: 1400 },
];

async function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
}

function sendJson(res: ServerResponse, status: number, payload: unknown): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(payload));
}

function penggayLocalApiPlugin(envKey: string): Plugin {
  const attachMiddleware = (middlewares: {
    use: (path: string, fn: (req: IncomingMessage, res: ServerResponse) => void) => void;
  }) => {
    middlewares.use('/api/penggay', async (req, res) => {
      if (req.method === 'OPTIONS') {
        res.statusCode = 200;
        res.end();
        return;
      }
      if (req.method !== 'POST') {
        sendJson(res, 405, { error: 'Method Not Allowed' });
        return;
      }

      let body: Record<string, unknown> = {};
      try {
        body = await readJsonBody(req);
      } catch {
        sendJson(res, 400, { error: 'Invalid JSON' });
        return;
      }

      const {
        prompt,
        systemInstruction,
        history,
        responseSchema,
        apiKey: clientKey,
        useSearch,
      } = body as {
        prompt?: string;
        systemInstruction?: string;
        history?: unknown[];
        responseSchema?: unknown;
        apiKey?: string;
        useSearch?: boolean;
      };

      const key =
        (typeof clientKey === 'string' && clientKey.trim()) ||
        envKey ||
        process.env.GEMINI_API_KEY ||
        process.env.VITE_GEMINI_API_KEY ||
        '';

      if (!key) {
        sendJson(res, 401, { error: 'Missing Gemini API key.' });
        return;
      }

      const contents = [
        ...(Array.isArray(history) ? history : []),
        ...(prompt ? [{ role: 'user', parts: [{ text: String(prompt) }] }] : []),
      ];

      // Attempt with Google Search grounding first if requested (only when no strict JSON schema)
      const searchPass: boolean[] = useSearch && !responseSchema ? [true, false] : [false];

      for (const withSearch of searchPass) {
        for (const cfg of PENGGAY_MODELS) {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 14000);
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
            if (withSearch) {
              payload.tools = [{ google_search: {} }];
            }
            const upstream = await fetch(`${GEMINI_BASE}/${cfg.model}:generateContent`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'x-goog-api-key': key.trim(),
              },
              body: JSON.stringify(payload),
              signal: controller.signal,
            });
            const data: any = await upstream.json().catch(() => ({}));
            if (!upstream.ok) continue;
            const text = (data?.candidates?.[0]?.content?.parts || [])
              .filter((p: any) => typeof p?.text === 'string')
              .map((p: any) => p.text)
              .join('')
              .trim();
            const groundingChunks =
              data?.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
            if (text) {
              sendJson(res, 200, { text, model: cfg.model, grounded: withSearch, groundingChunks });
              return;
            }
          } catch {
          } finally {
            clearTimeout(timer);
          }
        }
      }

      sendJson(res, 502, { error: 'Penggay could not reach Gemini right now.' });
    });
  };

  return {
    name: 'cloudnest-penggay-api',
    configureServer(server) {
      attachMiddleware(server.middlewares);
    },
    configurePreviewServer(server) {
      attachMiddleware(server.middlewares);
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const apiKey = env.GEMINI_API_KEY || env.VITE_GEMINI_API_KEY || '';
  const buildId =
    (env.CLOUDNEST_BUILD_ID || process.env.CLOUDNEST_BUILD_ID || '').trim() || pkgMeta.version;
  return {
    base: './',
    define: {
      __CLOUDNEST_APP_VERSION__: JSON.stringify(pkgMeta.version),
      __CLOUDNEST_BUILD_ID__: JSON.stringify(buildId),
      __CLOUDNEST_BUILD_TIME__: JSON.stringify(Date.now()),
    },
    plugins: [tailwindcss(), react(), penggayLocalApiPlugin(apiKey)],
  };
});
