// Shared lightweight runtime for all 18 Connect Hub door sub-pages (/1099/, /will/, /sb/, etc.).
// Powered by getAffiliate; supports Pro (1927813) and Platinum (1927814); zero HighLevel or Neon.

import {
  GET_AFFILIATE_URL,
  sanitizeHandle,
  planAllowsCard,
  safePhotoUrl,
  formatPhone,
  telHref,
  initials,
  firstNameOf,
  legalShieldUrl,
  buildDoorContactLinks,
} from './card-core.mjs';

const esc = (s) =>
  String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function currentSlug() {
  const attr = document.body && document.body.getAttribute('data-door-slug');
  if (attr) return attr.trim();
  const parts = window.location.pathname.split('/').filter(Boolean);
  return parts[0] || '';
}

function showReferralRequired() {
  document.title = 'Referral Required | LegalShield Independent Associate';
  document.body.className = '';
  document.body.innerHTML =
    '<div class="ch-fallback-wrap">' +
      '<main class="ch-fallback-card">' +
        '<div class="ch-fallback-badge">Referral Required</div>' +
        '<h1>Personal Link Required</h1>' +
        '<p>This page requires a personal link from a LegalShield Independent Associate.</p>' +
        '<p style="font-size:13px;color:#5b6475">Reach back out to the person who shared this with you and ask for their personal link.</p>' +
        '<footer class="ch-fallback-footer">' +
          '<p style="font-weight:700;color:#3d4a63;margin:0 0 4px">LegalShield Independent Associate</p>' +
          '<p style="margin:0">Not a corporate LegalShield page. Individual results vary.</p>' +
        '</footer>' +
      '</main>' +
    '</div>';
}

function replaceTextPlaceholders(fullName, firstName) {
  document.title = document.title
    .replace(/Your Associate/g, fullName)
    .replace(/your associate's/gi, firstName + "'s")
    .replace(/your associate/gi, firstName);

  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      const tag = node.parentNode && node.parentNode.nodeName;
      if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'NOSCRIPT' || tag === 'TEXTAREA') {
        return NodeFilter.FILTER_REJECT;
      }
      return /your associate/i.test(node.nodeValue || '')
        ? NodeFilter.FILTER_ACCEPT
        : NodeFilter.FILTER_SKIP;
    },
  });
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  for (const n of nodes) {
    n.nodeValue = String(n.nodeValue || '')
      .replace(/Your Associate/g, fullName)
      .replace(/your associate's/gi, firstName + "'s")
      .replace(/your associate/gi, firstName);
  }

  ['aria-label', 'alt', 'title', 'placeholder'].forEach((attr) => {
    document.querySelectorAll('[' + attr + ']').forEach((el) => {
      const val = el.getAttribute(attr);
      if (val && /your associate/i.test(val)) {
        el.setAttribute(
          attr,
          val
            .replace(/Your Associate/g, fullName)
            .replace(/your associate's/gi, firstName + "'s")
            .replace(/your associate/gi, firstName)
        );
      }
    });
  });

  document.querySelectorAll('.fc-assoc-name, .partner-name-step').forEach((el) => {
    el.textContent = fullName;
  });
}

function applyAffiliateToDoor(affiliate, handle, slug) {
  const fullName = String(affiliate.fullName || handle).trim();
  const firstName = firstNameOf(fullName) || fullName;
  const init = initials(fullName);
  const photo = safePhotoUrl(affiliate);
  const tel = telHref(affiliate.phone);
  const contacts = buildDoorContactLinks(affiliate, slug, handle);

  replaceTextPlaceholders(fullName, firstName);

  // Avatars & photos
  document.querySelectorAll('.hl-topbar-avatar span, .avatar span').forEach((el) => {
    if (el.textContent.trim() === '--' || el.textContent.trim() === '') {
      el.textContent = init;
    }
  });
  document.querySelectorAll('img[data-assoc-photo]').forEach((img) => {
    if (photo) {
      img.src = photo;
      img.alt = fullName;
      img.addEventListener('error', () => {
        const parent = img.parentElement;
        if (parent) {
          parent.innerHTML = '<span>' + esc(init) + '</span>';
        }
      });
    } else {
      const parent = img.parentElement;
      if (parent) {
        parent.innerHTML = '<span>' + esc(init) + '</span>';
      }
    }
  });

  // Back-to-card links
  document.querySelectorAll('a[data-hl-back], a.back-card').forEach((a) => {
    a.setAttribute('href', contacts.backHref);
  });

  // Direct phone links
  document.querySelectorAll('a[data-assoc-tel]').forEach((a) => {
    if (tel) {
      a.setAttribute('href', tel);
      if (a.textContent.trim() === '' || /call/i.test(a.textContent)) {
        a.setAttribute('aria-label', 'Call ' + fullName + ' at ' + formatPhone(affiliate.phone));
      }
    } else {
      a.style.display = 'none';
    }
  });

  // LegalShield enrollment / get-started / sign-up links
  document.querySelectorAll('a[data-ls-path], a[data-download-cta], a[data-will-cta]').forEach((a) => {
    const p = a.getAttribute('data-ls-path') || document.body.getAttribute('data-ls-default-path') || '/';
    const url = legalShieldUrl(affiliate.corporateUsername, p);
    if (url) {
      a.setAttribute('href', url);
      a.setAttribute('target', '_blank');
      a.setAttribute('rel', 'noopener noreferrer');
      a.removeAttribute('aria-disabled');
    } else {
      a.style.display = 'none';
    }
  });

  // Ensure the contact CTA section always sits cleanly above the footer
  const formSection = document.getElementById('hl-form-section');
  const footers = document.querySelectorAll('footer');
  const mainFooter = footers.length ? footers[footers.length - 1] : null;
  if (formSection && mainFooter && mainFooter.parentNode && (mainFooter.compareDocumentPosition(formSection) & Node.DOCUMENT_POSITION_FOLLOWING)) {
    mainFooter.parentNode.insertBefore(formSection, mainFooter);
  }

  // Replace #doorForm with clean pre-filled Text (sms:) and Email (mailto:) buttons + optional LegalShield CTA
  const formSlot = document.getElementById('doorForm');
  if (formSlot) {
    const btns = [];
    if (contacts.sms) {
      btns.push(
        '<a class="ch-btn-sms" href="' + esc(contacts.sms) + '">Text ' + esc(firstName) + '</a>'
      );
    }
    if (contacts.mailto) {
      btns.push(
        '<a class="ch-btn-email" href="' + esc(contacts.mailto) + '">Email ' + esc(firstName) + '</a>'
      );
    }

    let html = '';
    if (btns.length) {
      html +=
        '<div class="ch-contact-actions' + (btns.length === 1 ? ' single-col' : '') + '">' +
          btns.join('') +
        '</div>';
    } else {
      html +=
        '<p style="color:#525c6e;font-size:14px;margin:10px 0">Return to ' + esc(firstName) + "'s card to view contact details.</p>";
    }
    if (contacts.lsUrl) {
      html +=
        '<a class="ch-btn-ls" href="' + esc(contacts.lsUrl) + '" target="_blank" rel="noopener noreferrer">' +
          'Explore Plans on ' + esc(firstName) + "'s LegalShield Site" +
        '</a>';
    }
    formSlot.innerHTML = html;
  }

  // Provide clean event hook for any interactive page script
  window.__CONNECT_AFFILIATE__ = { affiliate, handle, slug, contacts };
  window.dispatchEvent(
    new CustomEvent('connect:affiliate-ready', {
      detail: { affiliate, handle, slug, contacts },
    })
  );
}

// Keep compatibility no-op so interactive tools (like /sb/ or /breach-check/) that call updateHlDoorFormParams never throw
window.updateHlDoorFormParams = function () {};

async function init() {
  const params = new URLSearchParams(window.location.search);
  const handle = sanitizeHandle(
    params.get('link') || params.get('ref') || params.get('affiliate')
  );
  if (!handle) {
    showReferralRequired();
    return;
  }
  const slug = currentSlug();
  try {
    const res = await fetch(
      GET_AFFILIATE_URL + '?username=' + encodeURIComponent(handle)
    );
    const data = res.ok ? await res.json() : null;
    if (!planAllowsCard(data)) {
      showReferralRequired();
      return;
    }
    applyAffiliateToDoor(data, handle, slug);
  } catch {
    showReferralRequired();
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
