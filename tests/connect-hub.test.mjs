import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ALL_DOOR_SLUGS,
  DOORS,
  DOORS_BY_SLUG,
  sanitizeHandle,
  sanitizeCorporateUsername,
  planAllowsCard,
  safePhotoUrl,
  formatPhone,
  normalizeSocialLinks,
  buildDoorModel,
  buildDoorContactLinks,
  doorPageUrl,
  legalShieldUrl,
  buildVCard,
  validateShareInput,
} from '../card-core.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

test('All 18 /<slug>/index.html door sub-pages exist and match DOORS registry', () => {
  assert.equal(ALL_DOOR_SLUGS.length, 18);
  assert.equal(Object.keys(DOORS_BY_SLUG).length, 18);
  for (const slug of ALL_DOOR_SLUGS) {
    assert.ok(DOORS_BY_SLUG[slug], 'Missing door definition for slug ' + slug);
    const full = path.join(ROOT, slug, 'index.html');
    assert.ok(fs.existsSync(full), 'Missing ported sub-page ' + slug + '/index.html');
  }
});

test('sanitizeHandle accepts Personal Links handles including underscores', () => {
  assert.equal(sanitizeHandle('jane_doe_2026'), 'jane_doe_2026');
  assert.equal(sanitizeHandle('  demo.user_1 '), 'demo.user_1');
  assert.equal(sanitizeHandle(''), null);
  assert.equal(sanitizeHandle('-leading'), null);
});

test('planAllowsCard allows active Pro (1927813) and Platinum (1927814) and denies Free and non-active statuses', () => {
  assert.equal(planAllowsCard({ found: true, status: 'active', plan: 'pro' }), true);
  assert.equal(planAllowsCard({ found: true, status: 'active', plan: 'platinum' }), true);
  assert.equal(planAllowsCard({ found: true, status: 'active', plan: 'free' }), false);
  assert.equal(planAllowsCard({ found: true, status: 'active', plan: '' }), false);
  assert.equal(planAllowsCard({ found: false, status: 'active', plan: 'pro' }), false);

  for (const status of ['PAST_DUE', 'past_due', 'suspended', 'banned', 'archived', 'inactive', 'canceled']) {
    assert.equal(planAllowsCard({ found: true, status, plan: 'pro' }), false);
    assert.equal(planAllowsCard({ found: true, status, plan: 'platinum' }), false);
  }
});

test('buildDoorModel points all 18 doors to /<slug>/?link=<handle> preserving underscores', () => {
  const model = buildDoorModel('JordanTaylor', 'jordan_taylor_pro');
  assert.equal(model.totalCount, 18);
  assert.equal(model.featured.length, 3);
  assert.equal(model.moreCount, 15);
  const allDoors = [...model.featured, ...model.groups.flatMap((g) => g.doors)];
  assert.equal(allDoors.length, 18);
  const slugsSeen = new Set();
  for (const d of allDoors) {
    slugsSeen.add(d.slug);
    assert.equal(d.href, '/' + d.slug + '/?link=jordan_taylor_pro');
    assert.match(d.lsHref, /^https:\/\/jordantaylor\.legalshieldassociate\.com\//);
  }
  assert.equal(slugsSeen.size, 18);
});

test('buildDoorContactLinks generates pre-filled sms:, mailto:, and LegalShield URL, hiding missing fields', () => {
  const full = buildDoorContactLinks(
    { fullName: 'Jordan Taylor', phone: '7135550142', email: 'jordan@example.com', corporateUsername: 'jordantaylor' },
    'breach-check',
    'jordan_taylor'
  );
  assert.match(full.sms, /^sms:7135550142\?&body=/);
  assert.match(full.mailto, /^mailto:jordan%40example\.com\?subject=/);
  assert.equal(full.lsUrl, 'https://jordantaylor.legalshieldassociate.com/identity');
  assert.equal(full.backHref, '/?link=jordan_taylor');

  const noPhoneOrCorp = buildDoorContactLinks(
    { fullName: 'Jordan Taylor', phone: '', email: 'jordan@example.com', corporateUsername: null },
    'will',
    'jordan_taylor'
  );
  assert.equal(noPhoneOrCorp.sms, '');
  assert.ok(noPhoneOrCorp.mailto.startsWith('mailto:'));
  assert.equal(noPhoneOrCorp.lsUrl, '');

  const noEmail = buildDoorContactLinks(
    { fullName: 'Jordan Taylor', phone: '7135550142', email: '', corporateUsername: 'jordantaylor' },
    'sb',
    'jordan_taylor'
  );
  assert.ok(noEmail.sms.startsWith('sms:'));
  assert.equal(noEmail.mailto, '');
  assert.equal(noEmail.lsUrl, 'https://jordantaylor.legalshieldassociate.com/smb');
});

test('Social and custom links container renders above the LegalShield resource doors in index.html', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const actionsIdx = html.indexOf('id="quick-actions"');
  const socialsIdx = html.indexOf('id="socials-list"');
  const doorsIdx = html.indexOf('id="doors-section"');
  assert.ok(actionsIdx > 0, 'quick-actions missing');
  assert.ok(socialsIdx > actionsIdx, 'socials-list should come after primary actions');
  assert.ok(doorsIdx > socialsIdx, 'socials-list should render above doors-section');
});

test('normalizeSocialLinks, buildVCard, validateShareInput, safePhotoUrl work cleanly', () => {
  const links = normalizeSocialLinks([
    { kind: 'facebook', label: 'Facebook', url: 'https://facebook.com/test' },
    { kind: 'instagram', label: 'Instagram', url: 'https://instagram.com/test' },
    { kind: 'linkedin', label: 'LinkedIn', url: 'https://linkedin.com/in/test' },
    { kind: 'youtube', label: 'YouTube', url: 'https://youtube.com/@test' },
    { kind: 'website', label: 'Website', url: 'https://example.com' },
    { kind: 'website', label: 'Bad', url: 'javascript:alert(1)' },
  ]);
  assert.equal(links.length, 5);
  const vcf = buildVCard({ fullName: 'Jordan Taylor', phone: '7135550142', email: 'jordan@example.com' }, 'https://connect.wearetnv.com/?link=jordan_taylor', '');
  assert.match(vcf, /TITLE:LegalShield Independent Associate/);
  assert.equal(validateShareInput({ handle: 'jane_doe', name: 'Pat Lee', phone: '555-0100' }).ok, true);
  assert.equal(validateShareInput({ handle: 'jane_doe', name: 'Pat Lee' }).ok, false);
  assert.equal(safePhotoUrl({ found: true, status: 'active', plan: 'pro', photoUrl: 'https://example.com/a.jpg' }), 'https://example.com/a.jpg');
  assert.equal(safePhotoUrl({ found: true, status: 'active', plan: 'free', photoUrl: 'https://example.com/a.jpg' }), '');
});

test('Automated scanner: ZERO HighLevel, ZERO hardcoded personal info, ZERO banned copy across main card + all 18 sub-pages', () => {
  const files = [
    path.join(ROOT, 'index.html'),
    path.join(ROOT, 'manifest.json'),
    path.join(ROOT, 'card-core.mjs'),
    path.join(ROOT, 'door-page.mjs'),
    path.join(ROOT, 'netlify/edge-functions/og-share.js'),
    path.join(ROOT, 'netlify/functions/share-contact.mjs'),
    path.join(ROOT, 'netlify/functions/breach-email.mjs'),
    ...ALL_DOOR_SLUGS.map((s) => path.join(ROOT, s, 'index.html')),
  ];

  const forbidden = [
    /leadconnectorhq/i,
    /msgsndr/i,
    /form_embed/i,
    /hl-config/i,
    /hl-door\.js/i,
    /hl-track/i,
    /card-profiles/i,
    /herman/i,
    /rontunya/i,
    /hdavisiii/i,
    /a_thousand_words/i,
    /freedombychoice/i,
    /cardhl\.betterinhd/i,
    /409239/i,
    /2398665/i,
    /legal protection/i,
    /extra income/i,
    /recruiting/i,
    /\brecruit\b/i,
    /\bquit\b/i,
    /\badvisor\b/i,
    /911 membership/i,
    /\bguarantee\b/i,
    /\u2014/,
    /\u2013/,
    /&mdash;/i,
    /&ndash;/i,
    /\bmuse\b/i,
    /game plan/i,
    /\bmighty\b/i,
    /apps\.wearetnv\.com/i,
    /portal\.betterinhd\.com/i,
    /plans\/1927814/i,
    /fc:current/i,
  ];

  for (const f of files) {
    const src = fs.readFileSync(f, 'utf8');
    for (const re of forbidden) {
      assert.doesNotMatch(src, re, 'Forbidden pattern ' + re + ' found in ' + path.relative(ROOT, f));
    }
  }
});

test('Contact CTA section (#hl-form-section) appears cleanly above the footer on all 18 sub-pages', () => {
  for (const slug of ALL_DOOR_SLUGS) {
    const html = fs.readFileSync(path.join(ROOT, slug, 'index.html'), 'utf8');
    const formIdx = html.indexOf('id="hl-form-section"');
    const footerIdx = html.lastIndexOf('<footer');
    assert.ok(formIdx > 0, 'Missing #hl-form-section on ' + slug);
    assert.ok(footerIdx > 0, 'Missing <footer> on ' + slug);
    assert.ok(formIdx < footerIdx, '#hl-form-section must appear before <footer> on ' + slug);
  }
});

test('Top 3 featured doors match featured order and navy/orange styling', () => {
  const model = buildDoorModel('glendahamilton', 'ghforeman');
  assert.deepEqual(
    model.featured.map((d) => d.slug),
    ['solutions', 'sb', 'breach-check']
  );
  assert.equal(model.featured[0].label, 'Download Our App');
  assert.equal(model.featured[0].sublabel, 'Create a free account today');
  assert.equal(model.featured[1].label, 'Small Business Needs Check');
  assert.equal(model.featured[2].label, 'Breach Check');

  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.match(html, /\.door\{[^}]*background:#10244a/i);
  assert.match(html, /\.door\{[^}]*color:#f7f2e9/i);
  assert.match(html, /\.door-icon\{[^}]*rgba\(224,123,42,\.14\)/i);
  assert.match(html, /\.door::after\{[^}]*#e07b2a/i);
});

test('More resources uses exact 4-category 15-door accordion order', () => {
  const model = buildDoorModel('glendahamilton', 'ghforeman');
  assert.equal(model.moreCount, 15);
  assert.equal(model.totalCount, 18);
  assert.deepEqual(
    model.groups.map((g) => g.id),
    ['identity-privacy', 'family-legal', 'business', 'opportunity']
  );
  assert.deepEqual(
    model.groups.map((g) => g.doors.map((d) => d.slug)),
    [
      ['ids', 'reputation'],
      ['advantage', 'will', 'legacy', 'parents'],
      ['1099', 'owners', 'ls', 'eb', 'realestate', 'financial'],
      ['culture', 'student', 'professional'],
    ]
  );
});
