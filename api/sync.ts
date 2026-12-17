import type { IncomingMessage, ServerResponse } from 'http';
import { get, put } from '@vercel/blob';

function setCors(res: ServerResponse): void {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
}

function sendJson(res: ServerResponse, status: number, data: unknown): void {
  setCors(res);
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(data));
}

function safeRoom(raw: unknown): string {
  const s = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  return /^[a-f0-9]{12,64}$/.test(s) ? s : '';
}

function safePhotoId(raw: unknown): string {
  const s = typeof raw === 'string' ? raw.trim() : '';
  return /^[a-zA-Z0-9_-]{3,80}$/.test(s) ? s : '';
}

function blobPathFor(room: string, kind: string, photoId?: string): string | null {
  if (kind === 'photo') {
    if (!photoId) return null;
    return `cloudnest/rooms/${room}/photos/${photoId}.txt`;
  }
  return `cloudnest/rooms/${room}/manifest.txt`;
}

async function readStreamText(stream: ReadableStream<Uint8Array>): Promise<string> {
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      chunks.push(value);
      total += value.byteLength;
    }
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    merged.set(c, offset);
    offset += c.byteLength;
  }
  return new TextDecoder().decode(merged);
}

export default async function handler(req: IncomingMessage & { body?: any; query?: Record<string, string> }, res: ServerResponse) {
  if (req.method === 'OPTIONS') {
    setCors(res);
    res.statusCode = 204;
    res.end();
    return;
  }

  try {
    if (req.method === 'GET') {
      const url = new URL(req.url || '/', 'https://cloudnest-nest.vercel.app');
      const room = safeRoom(url.searchParams.get('room') || req.query?.room);
      const kind = url.searchParams.get('kind') || req.query?.kind || 'manifest';
      const photoId = safePhotoId(url.searchParams.get('photoId') || req.query?.photoId);

      if (!room) {
        sendJson(res, 400, { ok: false, error: 'Invalid room key' });
        return;
      }

      const path = blobPathFor(room, kind, photoId);
      if (!path) {
        sendJson(res, 400, { ok: false, error: 'Invalid photoId' });
        return;
      }

      const result = await get(path, { access: 'private', useCache: false }).catch((err: any) => {
        if (err?.name === 'BlobNotFoundError' || /not found/i.test(String(err?.message || ''))) {
          return null;
        }
        throw err;
      });

      if (!result || result.statusCode !== 200 || !result.stream) {
        sendJson(res, 200, { ok: true, found: false, payload: null });
        return;
      }

      const payload = (await readStreamText(result.stream)).trim();
      sendJson(res, 200, { ok: true, found: Boolean(payload), payload: payload || null });
      return;
    }

    if (req.method === 'POST') {
      let body = req.body;
      if (!body || typeof body === 'string') {
        if (typeof body === 'string') {
          body = JSON.parse(body || '{}');
        } else {
          const chunks: Buffer[] = [];
          for await (const chunk of req) {
            chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
          }
          body = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
        }
      }

      const room = safeRoom(body?.room);
      const kind = typeof body?.kind === 'string' ? body.kind : 'manifest';
      const photoId = safePhotoId(body?.photoId);
      const payload = typeof body?.payload === 'string' ? body.payload : '';

      if (!room || !payload) {
        sendJson(res, 400, { ok: false, error: 'Missing room or payload' });
        return;
      }

      const path = blobPathFor(room, kind, photoId);
      if (!path) {
        sendJson(res, 400, { ok: false, error: 'Invalid photoId' });
        return;
      }

      await put(path, payload, {
        access: 'private',
        allowOverwrite: true,
        addRandomSuffix: false,
        contentType: 'text/plain; charset=utf-8',
      });

      sendJson(res, 200, { ok: true });
      return;
    }

    sendJson(res, 405, { ok: false, error: 'Method Not Allowed' });
  } catch (err: any) {
    sendJson(res, 500, {
      ok: false,
      error: err?.message ? String(err.message) : 'Sync relay error',
    });
  }
}
