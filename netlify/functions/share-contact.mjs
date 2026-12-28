// Netlify Function: POST /api/share-contact
// Emails a submitted "Share yours" contact directly to the associate's email from getAffiliate.
// Zero HighLevel, zero Neon, zero client-supplied recipient email (no open relay).

import {
  GET_AFFILIATE_URL,
  planAllowsCard,
  validateShareInput,
} from '../../card-core.mjs';

const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX = 8;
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

function jsonResponse(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

export default async (request, context) => {
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204 });
  }
  if (request.method !== 'POST') {
    return jsonResponse(405, { ok: false, error: 'method_not_allowed' });
  }

  const ip =
    (context && context.ip) ||
    request.headers.get('x-nf-client-connection-ip') ||
    request.headers.get('x-forwarded-for') ||
    'unknown';

  if (isRateLimited(String(ip).split(',')[0].trim())) {
    return jsonResponse(429, { ok: false, error: 'rate_limited' });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse(400, { ok: false, error: 'invalid_json' });
  }

  // Honeypot field: silently pretend success to bots
  if (body && typeof body.company_url === 'string' && body.company_url.trim()) {
    return jsonResponse(200, { ok: true, sent: false });
  }

  const parsed = validateShareInput(body);
  if (!parsed.ok) {
    return jsonResponse(400, { ok: false, error: 'invalid_input', details: parsed.details });
  }

  const { handle, name, phone, email, note } = parsed.value;

  // Server-side lookup via getAffiliate so recipient email can never be forged by the client
  let affiliate;
  try {
    const res = await fetch(
      GET_AFFILIATE_URL + '?username=' + encodeURIComponent(handle),
      { signal: AbortSignal.timeout(7000) }
    );
    affiliate = res.ok ? await res.json() : null;
  } catch (err) {
    console.error('[share-contact] getAffiliate error:', err && err.message);
    return jsonResponse(502, { ok: false, error: 'lookup_failed' });
  }

  if (!planAllowsCard(affiliate)) {
    return jsonResponse(404, { ok: false, error: 'card_not_available' });
  }

  const toEmail = String(affiliate.email || '').trim();
  if (!toEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(toEmail)) {
    return jsonResponse(422, { ok: false, error: 'associate_email_missing' });
  }

  const apiKey = process.env.RESEND_API_KEY;
  const fromEmail = process.env.CONNECT_HUB_FROM_EMAIL || process.env.RESEND_FROM_EMAIL;
  const apiUrl = process.env.RESEND_API_URL || 'https://api.resend.com';

  if (!apiKey || !fromEmail) {
    return jsonResponse(503, { ok: false, error: 'email_not_configured' });
  }

  const lines = [
    name + ' shared their contact info from your personal business card.',
    '',
    'Name: ' + name,
    phone ? 'Phone: ' + phone : '',
    email ? 'Email: ' + email : '',
    note ? 'Note: ' + note : '',
    '',
    'Personal link handle: ' + handle,
  ].filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''));

  const payload = {
    from: fromEmail,
    to: [toEmail],
    subject: 'New contact from your business card: ' + name,
    text: lines.join('\n'),
  };
  if (email) payload.reply_to = email;

  try {
    const sendRes = await fetch(apiUrl + '/emails', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(8000),
    });
    if (!sendRes.ok) {
      console.error('[share-contact] Resend error status:', sendRes.status);
      return jsonResponse(502, { ok: false, error: 'email_delivery_failed' });
    }
    return jsonResponse(200, { ok: true, sent: true });
  } catch (err) {
    console.error('[share-contact] Resend fetch failed:', err && err.message);
    return jsonResponse(502, { ok: false, error: 'email_delivery_failed' });
  }
};

export const config = {
  path: '/api/share-contact',
};
