// Netlify Function: GET /api/breach-email?email=...
// Public read-only breach check using XposedOrNot API. Zero HighLevel, zero Neon, zero secrets.

const RATE_WINDOW_MS = 5 * 60 * 1000;
const RATE_MAX = 15;
const ipHits = new Map();

function isRateLimited(ip) {
  const now = Date.now();
  const list = (ipHits.get(ip) || []).filter((ts) => now - ts < RATE_WINDOW_MS);
  if (list.length >= RATE_MAX) {
    ipHits.set(ip, list);
    return true;
  }
  list.push(now);
  ipHits.set(ip, list);
  return false;
}

function json(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

export default async (request, context) => {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204 });
  if (request.method !== 'GET') return json(405, { ok: false, error: 'method_not_allowed' });

  const ip =
    (context && context.ip) ||
    request.headers.get('x-nf-client-connection-ip') ||
    request.headers.get('x-forwarded-for') ||
    'unknown';
  if (isRateLimited(String(ip).split(',')[0].trim())) {
    return json(429, { ok: false, error: 'rate_limited' });
  }

  const url = new URL(request.url);
  const email = String(url.searchParams.get('email') || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return json(400, { ok: false, error: 'invalid_email' });
  }

  try {
    const res = await fetch(
      'https://api.xposedornot.com/v1/breach-analytics?email=' + encodeURIComponent(email),
      { signal: AbortSignal.timeout(10000) }
    );
    if (res.status === 404) {
      return json(200, { ok: true, found: 0, sources: [], fields: [] });
    }
    if (!res.ok) {
      return json(502, { ok: false, error: 'upstream_unavailable' });
    }
    const data = await res.json();
    const details = (data && data.ExposedBreaches && data.ExposedBreaches.breaches_details) || [];
    const sources = details.slice(0, 12).map((b) => ({
      name: String(b.breach || 'Unknown'),
      date: String(b.xposed_date || ''),
    }));
    const fields = [];
    for (const b of details) {
      const raw = String(b.xposed_data || '');
      for (const part of raw.split(';')) {
        const t = part.trim().toLowerCase();
        if (t && !fields.includes(t)) fields.push(t);
      }
    }
    return json(200, { ok: true, found: details.length, sources, fields });
  } catch {
    return json(502, { ok: false, error: 'upstream_unavailable' });
  }
};

export const config = {
  path: '/api/breach-email',
};
