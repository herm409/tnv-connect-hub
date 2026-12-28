import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  sanitizeHandle,
  sanitizeCorporateUsername,
  planAllowsCard,
  safePhotoUrl,
  formatPhone,
  normalizeSocialLinks,
  buildDoorModel,
  buildVCard,
  validateShareInput,
} from '../card-core.mjs';

test('sanitizeHandle accepts Personal Links handles including underscores', () => {
  assert.equal(sanitizeHandle('herman_davis'), 'herman_davis');
  assert.equal(sanitizeHandle('jane_doe-2026'), 'jane_doe-2026');
  assert.equal(sanitizeHandle('  demo.user_1 '), 'demo.user_1');
  assert.equal(sanitizeHandle(''), null);
  assert.equal(sanitizeHandle('bad/path'), 'bad');
  assert.equal(sanitizeHandle('-leading'), null);
});

test('planAllowsCard allows active Pro and Platinum and denies Free, missing, and non-active statuses', () => {
  assert.equal(planAllowsCard({ found: true, status: 'active', plan: 'pro' }), true);
  assert.equal(planAllowsCard({ found: true, status: 'active', plan: 'platinum' }), true);
  assert.equal(planAllowsCard({ found: true, status: 'active', plan: 'PRO' }), true);
  assert.equal(planAllowsCard({ found: true, status: 'active', plan: 'PLATINUM' }), true);

  // Free / Non-TNV / missing plan denied
  assert.equal(planAllowsCard({ found: true, status: 'active', plan: 'free' }), false);
  assert.equal(planAllowsCard({ found: true, status: 'active', plan: '' }), false);
  assert.equal(planAllowsCard({ found: false, status: 'active', plan: 'pro' }), false);

  // Denied statuses MUST stay denied even if plan says pro or platinum
  for (const status of ['PAST_DUE', 'past_due', 'suspended', 'banned', 'archived', 'inactive', 'canceled']) {
    assert.equal(planAllowsCard({ found: true, status, plan: 'pro' }), false);
    assert.equal(planAllowsCard({ found: true, status, plan: 'platinum' }), false);
  }
});

test('safePhotoUrl allows HTTPS photos for both Pro and Platinum only', () => {
  const url = 'https://firebasestorage.googleapis.com/v0/b/example/o/avatar.jpg';
  assert.equal(safePhotoUrl({ found: true, status: 'active', plan: 'pro', photoUrl: url }), url);
  assert.equal(safePhotoUrl({ found: true, status: 'active', plan: 'platinum', photoUrl: url }), url);
  assert.equal(safePhotoUrl({ found: true, status: 'active', plan: 'free', photoUrl: url }), '');
  assert.equal(safePhotoUrl({ found: true, status: 'active', plan: 'pro', photoUrl: 'http://insecure.test/a.jpg' }), '');
});

test('buildDoorModel produces 18 LegalShield resource doors using corporateUsername.legalshieldassociate.com', () => {
  const model = buildDoorModel('HermanDavis');
  assert.equal(model.totalCount, 18);
  assert.equal(model.featured.length, 3);
  assert.equal(model.moreCount, 15);
  const allDoors = [...model.featured, ...model.groups.flatMap((g) => g.doors)];
  assert.equal(allDoors.length, 18);
  for (const d of allDoors) {
    assert.match(d.href, /^https:\/\/hermandavis\.legalshieldassociate\.com\//);
  }
  const fallback = buildDoorModel(null);
  assert.equal(fallback.featured[0].href, 'https://www.legalshield.com');
});

test('normalizeSocialLinks supports Facebook, Instagram, LinkedIn, YouTube, and Website', () => {
  const links = normalizeSocialLinks([
    { kind: 'facebook', label: 'Facebook', url: 'https://facebook.com/test' },
    { kind: 'instagram', label: 'Instagram', url: 'https://instagram.com/test' },
    { kind: 'linkedin', label: 'LinkedIn', url: 'https://linkedin.com/in/test' },
    { kind: 'youtube', label: 'YouTube', url: 'https://youtube.com/@test' },
    { kind: 'website', label: 'Website', url: 'https://example.com' },
    { kind: 'website', label: 'Bad', url: 'javascript:alert(1)' },
  ]);
  assert.equal(links.length, 5);
  assert.deepEqual(
    links.map((l) => l.kind),
    ['facebook', 'instagram', 'linkedin', 'youtube', 'website']
  );
});

test('buildVCard generates valid vCard 3.0 with LegalShield Independent Associate title', () => {
  const vcf = buildVCard(
    { fullName: 'Jordan Taylor', phone: '7135550142', email: 'jordan@example.com' },
    'https://connect.wearetnv.com/?link=jordan_taylor',
    'https://example.com'
  );
  assert.match(vcf, /^BEGIN:VCARD/);
  assert.match(vcf, /FN:Jordan Taylor/);
  assert.match(vcf, /N:Taylor;Jordan;;;/);
  assert.match(vcf, /TITLE:LegalShield Independent Associate/);
  assert.match(vcf, /TEL;TYPE=CELL:7135550142/);
  assert.match(vcf, /EMAIL;TYPE=INTERNET:jordan@example\.com/);
  assert.match(vcf, /END:VCARD/);
});

test('validateShareInput requires handle, name, and phone or email', () => {
  assert.equal(validateShareInput({ handle: 'jane_doe', name: 'Pat Lee', phone: '555-0100' }).ok, true);
  assert.equal(validateShareInput({ handle: 'jane_doe', name: 'Pat Lee', email: 'pat@example.com' }).ok, true);
  assert.equal(validateShareInput({ handle: 'jane_doe', name: 'Pat Lee' }).ok, false);
  assert.equal(validateShareInput({ handle: 'jane_doe', phone: '555-0100' }).ok, false);
  assert.equal(validateShareInput({ handle: 'jane_doe', name: 'Pat Lee', email: 'not-an-email' }).ok, false);
});

test('Public copy has zero banned phrases, zero em/en dashes, zero HighLevel/Neon/portal/Muse/Game Plan/apps.wearetnv.com', () => {
  const files = [
    new URL('../index.html', import.meta.url),
    new URL('../manifest.json', import.meta.url),
    new URL('../card-core.mjs', import.meta.url),
    new URL('../netlify/edge-functions/og-share.js', import.meta.url),
    new URL('../netlify/functions/share-contact.mjs', import.meta.url),
  ];
  const banned = [
    /legal protection/i,
    /extra income/i,
    /recruiting/i,
    /\badvisor\b/i,
    /\u2014/,
    /\u2013/,
    /portal\.betterinhd\.com/i,
    /apps\.wearetnv\.com/i,
    /\bmuse\b/i,
    /game plan/i,
    /plans\/1927814/i,
    /fc:current/i,
  ];
  for (const f of files) {
    const src = fs.readFileSync(f, 'utf8');
    for (const re of banned) {
      assert.doesNotMatch(src, re, 'Banned pattern ' + re + ' found in ' + f.pathname);
    }
  }
});

test('Social and custom links container renders above the LegalShield resource doors in index.html', () => {
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const actionsIdx = html.indexOf('id="quick-actions"');
  const socialsIdx = html.indexOf('id="socials-list"');
  const doorsIdx = html.indexOf('id="doors-section"');
  assert.ok(actionsIdx > 0, 'quick-actions missing');
  assert.ok(socialsIdx > actionsIdx, 'socials-list should come after primary actions');
  assert.ok(doorsIdx > socialsIdx, 'socials-list should render above doors-section');
});
