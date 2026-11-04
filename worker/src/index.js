/**
 * Лічильник свічок пам'яті. Один Worker на всі меморіальні сторінки.
 *
 *   GET  /candles/{slug}  → { "count": 1248 }
 *   POST /candles/{slug}  → { "count": 1249 }  (або той самий count, якщо вже запалював сьогодні)
 *
 * KV:
 *   count:{slug}        — поточне значення лічильника
 *   seen:{slug}:{hash}  — відмітка «цей IP уже запалював», TTL = COOLDOWN_HOURS. Сам IP не зберігається.
 */

const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,63}$/;

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const cors = corsHeaders(origin, env);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cors });
    }

    const match = new URL(request.url).pathname.match(/^\/candles\/([^/]+)$/);
    if (!match) return json({ error: 'not found' }, 404, cors);

    const slug = match[1];
    if (!SLUG_RE.test(slug)) return json({ error: 'bad slug' }, 400, cors);

    if (request.method === 'GET') {
      return json({ count: await readCount(env, slug) }, 200, cors);
    }

    if (request.method === 'POST') {
      if (origin && !isAllowed(origin, env)) return json({ error: 'forbidden' }, 403, cors);

      const ip = request.headers.get('CF-Connecting-IP') || '0.0.0.0';
      const seenKey = `seen:${slug}:${await sha256(`${slug}|${ip}`)}`;
      const cooldown = Number(env.COOLDOWN_HOURS || 24) * 3600;

      if (await env.CANDLES.get(seenKey)) {
        return json({ count: await readCount(env, slug), repeated: true }, 200, cors);
      }

      const count = (await readCount(env, slug)) + 1;
      await Promise.all([
        env.CANDLES.put(`count:${slug}`, String(count)),
        env.CANDLES.put(seenKey, '1', { expirationTtl: Math.max(cooldown, 60) }),
      ]);
      return json({ count }, 200, cors);
    }

    return json({ error: 'method not allowed' }, 405, { ...cors, Allow: 'GET, POST, OPTIONS' });
  },
};

async function readCount(env, slug) {
  const raw = await env.CANDLES.get(`count:${slug}`);
  const n = Number.parseInt(raw ?? '0', 10);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

function isAllowed(origin, env) {
  const list = (env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
  return list.includes('*') || list.includes(origin);
}

function corsHeaders(origin, env) {
  const headers = {
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
  if (origin && isAllowed(origin, env)) headers['Access-Control-Allow-Origin'] = origin;
  return headers;
}

function json(body, status, headers) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...headers, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

async function sha256(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
