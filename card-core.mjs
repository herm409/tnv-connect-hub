// Pure business logic for Connect Hub (Field Card Edition 1 backed by Personal Links getAffiliate).
// Shared by index.html (browser ES module) and tests/connect-hub.test.mjs (Node tests).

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

export function smsHref(raw, firstName) {
  const s = String(raw || '').trim();
  if (!s) return '';
  const digits = s.replace(/[^\d+]/g, '');
  if (!digits) return '';
  const body = firstName
    ? 'Hi ' + firstName + ', great connecting with you!'
    : 'Hi, great connecting with you!';
  return 'sms:' + digits + '?&body=' + encodeURIComponent(body);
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

// 18 built-in LegalShield resource doors from Field Card Edition 1,
// backed by https://{corporateUsername}.legalshieldassociate.com
export const DOORS = {
  'the-opportunity': {
    id: 'the-opportunity',
    label: 'The Opportunity',
    sublabel: 'Learn about working with LegalShield',
    icon: 'opportunity',
    path: '/',
  },
  'small-business': {
    id: 'small-business',
    label: 'Small Business Needs Check',
    sublabel: 'Five quick steps to a matching plan',
    icon: 'small-business',
    path: '/smb',
  },
  'identity-protection': {
    id: 'identity-protection',
    label: 'Breach Check',
    sublabel: 'Check if your email was exposed',
    icon: 'breach',
    path: '/identity',
  },
  ids: {
    id: 'ids',
    label: 'IDShield',
    sublabel: 'Identity monitoring and restoration',
    icon: 'ids',
    path: '/identity',
  },
  reputation: {
    id: 'reputation',
    label: 'Reputation',
    sublabel: 'Clean up what shows up on your name',
    icon: 'reputation',
    path: '/identity',
  },
  advantage: {
    id: 'advantage',
    label: 'Legal Advantage',
    sublabel: 'A lawyer on call before costs add up',
    icon: 'advantage',
    path: '/',
  },
  'make-your-will': {
    id: 'make-your-will',
    label: 'Make Your Will',
    sublabel: 'Start your will online',
    icon: 'will',
    path: '/estate-planning',
  },
  legacy: {
    id: 'legacy',
    label: 'Legacy & Estate',
    sublabel: 'Keep what you built in the right hands',
    icon: 'legacy',
    path: '/estate-planning',
  },
  parents: {
    id: 'parents',
    label: 'For Parents',
    sublabel: 'Cover your student before problems hit',
    icon: 'parents',
    path: '/',
  },
  'home-business': {
    id: 'home-business',
    label: '1099 & Home Business',
    sublabel: 'For 1099 contractors and home businesses',
    icon: 'home-business',
    path: '/legal/home-business',
  },
  owners: {
    id: 'owners',
    label: 'Business Owners',
    sublabel: 'Business law firm backup for small shops',
    icon: 'owners',
    path: '/smb',
  },
  ls: {
    id: 'ls',
    label: 'Insurance Agent Partner',
    sublabel: 'For licensed insurance agents',
    icon: 'ls',
    path: '/benefits',
  },
  eb: {
    id: 'eb',
    label: 'Employee Benefits',
    sublabel: 'Voluntary benefits for employers',
    icon: 'eb',
    path: '/benefits',
  },
  realestate: {
    id: 'realestate',
    label: 'Real Estate Partner',
    sublabel: 'For real estate agents and brokers',
    icon: 'realestate',
    path: '/smb',
  },
  financial: {
    id: 'financial',
    label: 'Financial & CPA Partner',
    sublabel: 'For CPAs, RIAs and tax professionals',
    icon: 'financial',
    path: '/benefits',
  },
  student: {
    id: 'student',
    label: 'For Students',
    sublabel: 'Build business skills on your schedule',
    icon: 'student',
    path: '/',
  },
  professional: {
    id: 'professional',
    label: 'For Professionals',
    sublabel: 'Straight answers on a flexible business',
    icon: 'professional',
    path: '/',
  },
  'solutions-app': {
    id: 'solutions-app',
    label: 'Download Our App',
    sublabel: 'Get the LegalShield mobile app',
    icon: 'app',
    path: '/',
  },
};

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

export function doorUrl(door, corporateUsername) {
  const corp = sanitizeCorporateUsername(corporateUsername);
  if (!corp) return 'https://www.legalshield.com';
  return 'https://' + corp + '.legalshieldassociate.com' + door.path;
}

export function buildDoorModel(corporateUsername) {
  const featured = FEATURED_DOOR_IDS.map((id) => ({
    ...DOORS[id],
    href: doorUrl(DOORS[id], corporateUsername),
  }));
  const groups = DOOR_GROUPS.map((g) => ({
    id: g.id,
    label: g.label,
    doors: g.doors.map((id) => ({
      ...DOORS[id],
      href: doorUrl(DOORS[id], corporateUsername),
    })),
  }));
  const moreCount = groups.reduce((sum, g) => sum + g.doors.length, 0);
  return { featured, groups, moreCount, totalCount: featured.length + moreCount };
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
