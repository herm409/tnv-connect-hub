// Pure business logic for Connect Hub (Field Card Edition 1 + 18 door sub-pages, backed by getAffiliate).
// Shared by index.html, door-page.mjs, share-contact.mjs, and tests/connect-hub.test.mjs.

export const GET_AFFILIATE_URL =
  'https://us-central1-activitytracker-e2b7a.cloudfunctions.net/getAffiliate';

export const ALLOWED_PLANS = new Set(['pro', 'platinum']);
export const DENIED_STATUSES = new Set([
  'past_due',
  'suspended',
  'banned',
  'archived',
  'inactive',
  'canceled',
  'cancelled',
]);

export const ALL_DOOR_SLUGS = [
  '1099',
  'advantage',
  'breach-check',
  'culture',
  'eb',
  'financial',
  'ids',
  'legacy',
  'ls',
  'owners',
  'parents',
  'professional',
  'realestate',
  'reputation',
  'sb',
  'solutions',
  'student',
  'will',
];

export function sanitizeHandle(raw) {
  if (!raw) return null;
  const clean = String(raw)
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\.legalshieldassociate\.com.*$/i, '')
    .replace(/\/.*$/, '')
    .replace(/\s+/g, '');
  if (!clean || !/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}$/.test(clean)) return null;
  return clean;
}

export function sanitizeCorporateUsername(raw) {
  if (!raw) return null;
  const clean = String(raw)
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//i, '')
    .replace(/\.legalshieldassociate\.com.*$/i, '')
    .replace(/\/.*$/, '')
    .replace(/[^a-z0-9-]/g, '');
  if (!clean || !/^[a-z0-9][a-z0-9-]{0,62}$/.test(clean)) return null;
  return clean;
}

export function planAllowsCard(data) {
  if (!data || !data.found) return false;
  const status = String(data.status || '').trim().toLowerCase();
  if (!status || status !== 'active' || DENIED_STATUSES.has(status)) return false;
  const plan = String(data.plan || '').trim().toLowerCase();
  return ALLOWED_PLANS.has(plan);
}

export function safePhotoUrl(data) {
  if (!planAllowsCard(data)) return '';
  const url = String(data.photoUrl || '').trim();
  return /^https:\/\//i.test(url) && url.length <= 2048 ? url : '';
}

export function formatPhone(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  const digits = s.replace(/\D/g, '');
  const ten = digits.length === 11 && digits.startsWith('1') ? digits.slice(1) : digits;
  return ten.length === 10
    ? '+1 (' + ten.slice(0, 3) + ') ' + ten.slice(3, 6) + '-' + ten.slice(6)
    : s;
}

export function telHref(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  const digits = s.replace(/[^\d+]/g, '');
  return digits ? 'tel:' + digits : '';
}

export function smsHref(raw, firstName, customBody) {
  const s = String(raw || '').trim();
  if (!s) return '';
  const digits = s.replace(/[^\d+]/g, '');
  if (!digits) return '';
  const body =
    customBody ||
    (firstName
      ? 'Hi ' + firstName + ', great connecting with you!'
      : 'Hi, great connecting with you!');
  return 'sms:' + digits + '?&body=' + encodeURIComponent(body);
}

export function mailtoHref(rawEmail, subject, body) {
  const em = String(rawEmail || '').trim();
  if (!em || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) return '';
  const params = [];
  if (subject) params.push('subject=' + encodeURIComponent(subject));
  if (body) params.push('body=' + encodeURIComponent(body));
  return 'mailto:' + encodeURIComponent(em) + (params.length ? '?' + params.join('&') : '');
}

export function initials(name) {
  const letters = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');
  return letters || '?';
}

export function firstNameOf(fullName) {
  const parts = String(fullName || '').trim().split(/\s+/).filter(Boolean);
  return parts[0] || '';
}

export function safeHttpsUrl(raw) {
  const s = String(raw || '').trim();
  if (!s || s.length > 2048) return '';
  try {
    const u = new URL(s);
    if (u.protocol !== 'https:' || !u.hostname || u.hostname === 'localhost') return '';
    return u.toString();
  } catch {
    return '';
  }
}

export const SOCIAL_KINDS = [
  'facebook',
  'instagram',
  'linkedin',
  'youtube',
  'website',
  'tiktok',
  'x',
  'other',
];

const SOCIAL_KIND_SET = new Set(SOCIAL_KINDS);

export const SOCIAL_LABELS = {
  facebook: 'Facebook',
  instagram: 'Instagram',
  linkedin: 'LinkedIn',
  youtube: 'YouTube',
  website: 'Website',
  tiktok: 'TikTok',
  x: 'X',
  other: 'Link',
};

export function normalizeSocialLinks(rawLinks) {
  if (!Array.isArray(rawLinks)) return [];
  const out = [];
  const seen = new Set();
  for (const item of rawLinks) {
    if (!item || typeof item !== 'object') continue;
    const url = safeHttpsUrl(item.url);
    if (!url) continue;
    const key = url.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const kind = SOCIAL_KIND_SET.has(item.kind) ? item.kind : 'website';
    const label =
      String(item.label || SOCIAL_LABELS[kind] || 'Link')
        .replace(/[<>]/g, '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 40) || SOCIAL_LABELS[kind];
    out.push({ kind, label, url });
    if (out.length >= 8) break;
  }
  return out;
}

// 18 built-in LegalShield resource doors with exact /<slug>/ sub-page routes and corporate LegalShield paths
export const DOORS = {
  'the-opportunity': {
    id: 'the-opportunity',
    slug: 'culture',
    label: 'The Opportunity',
    sublabel: 'Learn about working with LegalShield',
    icon: 'opportunity',
    path: '/',
    topic: 'LegalShield Opportunity Overview',
  },
  'small-business': {
    id: 'small-business',
    slug: 'sb',
    label: 'Small Business Needs Check',
    sublabel: 'Five quick steps to a matching plan',
    icon: 'small-business',
    path: '/smb',
    topic: 'Small Business Legal Plan Options',
  },
  'identity-protection': {
    id: 'identity-protection',
    slug: 'breach-check',
    label: 'Breach Check',
    sublabel: 'Check if your email was exposed',
    icon: 'breach',
    path: '/identity',
    topic: 'Breach Check and IDShield Options',
  },
  ids: {
    id: 'ids',
    slug: 'ids',
    label: 'IDShield',
    sublabel: 'Identity monitoring and restoration',
    icon: 'ids',
    path: '/identity',
    topic: 'IDShield Identity Monitoring Options',
  },
  reputation: {
    id: 'reputation',
    slug: 'reputation',
    label: 'Reputation',
    sublabel: 'Clean up what shows up on your name',
    icon: 'reputation',
    path: '/identity',
    topic: 'IDShield Reputation Options',
  },
  advantage: {
    id: 'advantage',
    slug: 'advantage',
    label: 'Legal Advantage',
    sublabel: 'A lawyer on call before costs add up',
    icon: 'advantage',
    path: '/',
    topic: 'Personal and Family Legal Plan Details',
  },
  'make-your-will': {
    id: 'make-your-will',
    slug: 'will',
    label: 'Make Your Will',
    sublabel: 'Start your will online',
    icon: 'will',
    path: '/estate-planning',
    topic: 'Starting My Will Online',
  },
  legacy: {
    id: 'legacy',
    slug: 'legacy',
    label: 'Legacy & Estate',
    sublabel: 'Keep what you built in the right hands',
    icon: 'legacy',
    path: '/estate-planning',
    topic: 'Will and Legacy Plan Details',
  },
  parents: {
    id: 'parents',
    slug: 'parents',
    label: 'For Parents',
    sublabel: 'Cover your student before problems hit',
    icon: 'parents',
    path: '/',
    topic: 'Parent Walkthrough Request',
  },
  'home-business': {
    id: 'home-business',
    slug: '1099',
    label: '1099 & Home Business',
    sublabel: 'For 1099 contractors and home businesses',
    icon: 'home-business',
    path: '/legal/home-business',
    topic: '1099 and Home Business Plan Options',
  },
  owners: {
    id: 'owners',
    slug: 'owners',
    label: 'Business Owners',
    sublabel: 'Business law firm backup for small shops',
    icon: 'owners',
    path: '/smb',
    topic: 'Business Owner Legal Plan Options',
  },
  ls: {
    id: 'ls',
    slug: 'ls',
    label: 'Insurance Agent Partner',
    sublabel: 'For licensed insurance agents',
    icon: 'ls',
    path: '/benefits',
    topic: 'Insurance Agent Partner Info',
  },
  eb: {
    id: 'eb',
    slug: 'eb',
    label: 'Employee Benefits',
    sublabel: 'Voluntary benefits for employers',
    icon: 'eb',
    path: '/benefits',
    topic: 'Voluntary Employer Benefits Info',
  },
  realestate: {
    id: 'realestate',
    slug: 'realestate',
    label: 'Real Estate Partner',
    sublabel: 'For real estate agents and brokers',
    icon: 'realestate',
    path: '/smb',
    topic: 'Real Estate Partner Info',
  },
  financial: {
    id: 'financial',
    slug: 'financial',
    label: 'Financial & CPA Partner',
    sublabel: 'For CPAs, RIAs and tax professionals',
    icon: 'financial',
    path: '/benefits',
    topic: 'Financial and CPA Partner Info',
  },
  student: {
    id: 'student',
    slug: 'student',
    label: 'For Students',
    sublabel: 'Build business skills on your schedule',
    icon: 'student',
    path: '/',
    topic: 'Student Opportunity Info',
  },
  professional: {
    id: 'professional',
    slug: 'professional',
    label: 'For Professionals',
    sublabel: 'Straight answers on a flexible business',
    icon: 'professional',
    path: '/',
    topic: 'Flexible Business Overview',
  },
  'solutions-app': {
    id: 'solutions-app',
    slug: 'solutions',
    label: 'Download Our App',
    sublabel: 'Get the LegalShield mobile app',
    icon: 'app',
    path: '/',
    topic: 'LegalShield Mobile App Question',
  },
};

export const DOORS_BY_SLUG = Object.fromEntries(
  Object.values(DOORS).map((d) => [d.slug, d])
);

export const FEATURED_DOOR_IDS = [
  'the-opportunity',
  'small-business',
  'identity-protection',
];

export const DOOR_GROUPS = [
  {
    id: 'identity-privacy',
    label: 'Identity & Privacy',
    doors: ['ids', 'reputation'],
  },
  {
    id: 'family-legal',
    label: 'Family & Legal',
    doors: ['advantage', 'make-your-will', 'legacy', 'parents'],
  },
  {
    id: 'business',
    label: 'Business & B2B',
    doors: ['home-business', 'owners', 'ls', 'eb', 'realestate', 'financial'],
  },
  {
    id: 'opportunity',
    label: 'Opportunity',
    doors: ['student', 'professional'],
  },
  {
    id: 'tools',
    label: 'Tools',
    doors: ['solutions-app'],
  },
];

export function legalShieldUrl(corporateUsername, subPath = '/') {
  const corp = sanitizeCorporateUsername(corporateUsername);
  if (!corp) return '';
  const cleanPath = String(subPath || '/').startsWith('/') ? String(subPath || '/') : '/' + String(subPath || '');
  return 'https://' + corp + '.legalshieldassociate.com' + cleanPath;
}

export function doorUrl(door, corporateUsername) {
  return legalShieldUrl(corporateUsername, door.path) || 'https://www.legalshield.com';
}

export function doorPageUrl(door, handle) {
  const clean = sanitizeHandle(handle);
  if (!clean) return '/' + door.slug + '/';
  return '/' + door.slug + '/?link=' + encodeURIComponent(clean);
}

export function buildDoorModel(corporateUsername, handle) {
  const featured = FEATURED_DOOR_IDS.map((id) => ({
    ...DOORS[id],
    href: handle ? doorPageUrl(DOORS[id], handle) : doorUrl(DOORS[id], corporateUsername),
    lsHref: legalShieldUrl(corporateUsername, DOORS[id].path),
  }));
  const groups = DOOR_GROUPS.map((g) => ({
    id: g.id,
    label: g.label,
    doors: g.doors.map((id) => ({
      ...DOORS[id],
      href: handle ? doorPageUrl(DOORS[id], handle) : doorUrl(DOORS[id], corporateUsername),
      lsHref: legalShieldUrl(corporateUsername, DOORS[id].path),
    })),
  }));
  const moreCount = groups.reduce((sum, g) => sum + g.doors.length, 0);
  return { featured, groups, moreCount, totalCount: featured.length + moreCount };
}

export function buildDoorContactLinks(affiliate, slug, handle) {
  const door = DOORS_BY_SLUG[slug] || { topic: 'LegalShield Info', path: '/' };
  const first = firstNameOf(affiliate && affiliate.fullName);
  const greeting = first ? 'Hi ' + first + ', ' : 'Hi, ';
  const body = greeting + 'I just checked out your ' + door.topic + ' page and would like to connect.';
  return {
    sms: smsHref(affiliate && affiliate.phone, first, body),
    mailto: mailtoHref(affiliate && affiliate.email, door.topic, body),
    lsUrl: legalShieldUrl(affiliate && affiliate.corporateUsername, door.path),
    backHref: handle ? '/?link=' + encodeURIComponent(handle) : '/',
    topic: door.topic,
  };
}

function vEsc(s) {
  return String(s || '')
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

export function buildVCard(affiliate, cardUrl, websiteUrl) {
  const fullName = String(affiliate.fullName || '').trim() || 'LegalShield Associate';
  const parts = fullName.split(/\s+/).filter(Boolean);
  const first = parts[0] || fullName;
  const last = parts.length > 1 ? parts.slice(1).join(' ') : '';
  const lines = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    'FN:' + vEsc(fullName),
    'N:' + vEsc(last) + ';' + vEsc(first) + ';;;',
    'TITLE:LegalShield Independent Associate',
    affiliate.phone ? 'TEL;TYPE=CELL:' + String(affiliate.phone).trim() : '',
    affiliate.email ? 'EMAIL;TYPE=INTERNET:' + String(affiliate.email).trim() : '',
    cardUrl ? 'URL:' + cardUrl : '',
    websiteUrl && websiteUrl !== cardUrl ? 'URL:' + websiteUrl : '',
    'END:VCARD',
  ];
  return lines.filter(Boolean).join('\r\n') + '\r\n';
}

export function validateShareInput(body) {
  const details = [];
  const handle = sanitizeHandle(body && body.handle);
  if (!handle) details.push('handle is required');
  const name = String((body && body.name) || '').trim();
  if (!name) details.push('name is required');
  else if (name.length > 120) details.push('name is too long');

  const phone = String((body && body.phone) || '').trim();
  const email = String((body && body.email) || '').trim();
  const note = String((body && body.note) || '').trim();

  if (!phone && !email) details.push('phone or email is required');
  if (phone && phone.length > 40) details.push('phone is too long');
  if (email && (email.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
    details.push('email is invalid');
  }
  if (note && note.length > 500) details.push('note is too long');

  if (details.length) return { ok: false, details };
  return { ok: true, value: { handle, name, phone, email, note } };
}
