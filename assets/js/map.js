/**
 * map.js — LianStarKiss Hotel Airport Distance & Travel Calculator
 *
 * Responsibilities:
 *  1. Transport mode data (shuttle, taxi, boda, walking)
 *  2. Mode selection with animated ETA/cost counter updates
 *  3. Dynamic detail card — route description, landmarks, cost note
 *  4. "Request Airport Pickup" -> pre-fills booking wizard + scrolls
 *  5. Lazy-load the map iframe via IntersectionObserver
 *  6. Animated number ticker for ETA/cost on mode switch
 *  7. Custom event bridge to/from booking.js
 */

/* ================================================================
   TRANSPORT MODE DATA
   ================================================================ */
const TRANSPORT_MODES = {
  shuttle: {
    id:          'shuttle',
    name:        'Hotel Shuttle',
    icon:        '🚌',
    etaMin:      8,
    costDisplay: 'Complimentary',
    costNote:    'Free for Suite guests · KES 500 for Standard rooms',
    costKES:     0,
    badgeText:   'Complimentary for Suites',
    badgeClass:  'loc-badge--teal',
    route:
      'Hotel shuttle departs Kisumu Airport arrivals hall → ' +
      'Kisumu-Busia Highway northbound → Kanyamedha roundabout → ' +
      'past Milimani Estate → LianStarKiss Hotel main entrance.',
    landmarks: [
      { icon: '✈️', name: 'KIS Airport Arrivals',  dist: '0 km' },
      { icon: '🌿', name: 'Kanyamedha Market',      dist: '3.8 km' },
      { icon: '🌊', name: 'Lake Victoria Shore',    dist: '0.8 km from hotel' },
    ],
    tip: 'Pre-book your shuttle via concierge or WhatsApp for a guaranteed meet & greet service.',
    ctaLabel: 'Request Hotel Shuttle',
  },
  taxi: {
    id:          'taxi',
    name:        'Private Taxi',
    icon:        '🚖',
    etaMin:      10,
    costDisplay: 'KES 800',
    costNote:    'Approx. KES 700–900 depending on traffic. Metered or negotiated.',
    costKES:     800,
    badgeText:   'Approx. KES 800',
    badgeClass:  'loc-badge--gold',
    route:
      'Taxi from Kisumu Airport exit → Kisumu-Busia Highway → ' +
      'Kanyamedha Road junction → hotel entrance. Passes Dunga ' +
      'Boardwalk turnoff and the Kanyamedha shopping stretch.',
    landmarks: [
      { icon: '✈️', name: 'KIS Airport Taxi Rank',   dist: '0 km' },
      { icon: '🐊', name: 'Dunga Boardwalk Turnoff',  dist: '2.1 km' },
      { icon: '🌿', name: 'Kanyamedha Junction',      dist: '3.9 km' },
    ],
    tip: 'Agree a fare before departing. Uber & Bolt also operate in Kisumu — check the app for real-time pricing.',
    ctaLabel: 'Arrange Taxi Transfer',
  },
  boda: {
    id:          'boda',
    name:        'Boda Boda',
    icon:        '🏍️',
    etaMin:      12,
    costDisplay: 'KES 150',
    costNote:    'Approx. KES 100–200. Negotiate before riding. Helmets are recommended.',
    costKES:     150,
    badgeText:   'Most Affordable',
    badgeClass:  'loc-badge--accent',
    route:
      'Boda Boda from KIS Airport gate → Kisumu-Busia Highway → ' +
      'weaves through Kanyamedha backstreets → hotel forecourt. ' +
      'Fastest in heavy traffic; scenic Lake Victoria view on left.',
    landmarks: [
      { icon: '✈️', name: 'KIS Airport Gate',      dist: '0 km' },
      { icon: '🌊', name: 'Lake Victoria Glimpse',  dist: '1.5 km' },
      { icon: '🌿', name: 'Kanyamedha Village',     dist: '3.5 km' },
    ],
    tip: 'Riders congregate at the airport gate. Confirm "LianStarKiss Hotel, Kanyamedha" and agree KES 150–200 before setting off.',
    ctaLabel: 'Get Boda Boda Tips',
  },
  walk: {
    id:          'walk',
    name:        'Walking',
    icon:        '🚶',
    etaMin:      50,
    costDisplay: 'Free',
    costNote:    'Scenic 4.2 km route along Kisumu-Busia Highway. Best at dawn or dusk.',
    costKES:     0,
    badgeText:   'Scenic Route',
    badgeClass:  'loc-badge--indigo',
    route:
      'Exit KIS Airport on foot → turn right onto Kisumu-Busia Highway → ' +
      'walk north past Kanyamedha Primary roundabout → continue 800 m → ' +
      'LianStarKiss Hotel signage on left. Paved footpath runs the full length.',
    landmarks: [
      { icon: '✈️', name: 'Kisumu Airport Exit',    dist: '0 km' },
      { icon: '🌿', name: 'Kanyamedha Roundabout',  dist: '3.2 km' },
      { icon: '🦏', name: 'Impala Sanctuary Gate',  dist: '4.8 km alt.' },
    ],
    tip: 'Carry water and sunscreen. The route is flat and safe but avoid midday heat (11 am–3 pm). Best experienced at golden hour.',
    ctaLabel: 'View Walking Route',
  },
};

/* ================================================================
   STATE
   ================================================================ */
let activeMode = 'shuttle';

/* ================================================================
   DOM CACHE
   ================================================================ */
let dom = {};

function cacheDom() {
  dom = {
    modeLabels:      Array.from(document.querySelectorAll('.loc-mode-btn')),
    modeRadios:      Array.from(document.querySelectorAll('.loc-mode-btn__radio')),
    etaValue:        document.getElementById('loc-eta-value'),
    costValue:       document.getElementById('loc-cost-value'),
    costUnit:        document.getElementById('loc-cost-unit'),
    detailCard:      document.getElementById('loc-detail'),
    detailIcon:      document.getElementById('loc-detail-icon'),
    detailName:      document.getElementById('loc-detail-name'),
    detailBadge:     document.getElementById('loc-detail-badge'),
    detailRoute:     document.getElementById('loc-detail-route'),
    detailLandmarks: document.getElementById('loc-detail-landmarks'),
    detailTip:       document.getElementById('loc-detail-tip'),
    detailCostNote:  document.getElementById('loc-detail-cost-note'),
    ctaPickup:       document.getElementById('loc-cta-pickup'),
    mapWrap:         document.querySelector('.loc-map-wrap'),
    mapIframe:       document.querySelector('.loc-map-wrap iframe'),
    bookingSection:  document.getElementById('booking-section'),
    bwCheckin:       document.getElementById('bw-checkin'),
    bwRequests:      document.getElementById('bw-requests'),
  };
}

/* ================================================================
   ANIMATED NUMBER TICKER
   ================================================================ */
function animateNumber(el, from, to, durationMs) {
  if (!el) return;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced) { el.textContent = to; return; }

  const startTime = performance.now();
  const range     = to - from;

  function tick(now) {
    const elapsed  = now - startTime;
    const progress = Math.min(elapsed / durationMs, 1);
    const eased    = 1 - Math.pow(1 - progress, 3);   // ease-out cubic
    el.textContent = Math.round(from + range * eased);
    if (progress < 1) requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

/* Text-swap with fade for non-numeric values */
function swapText(el, newText) {
  if (!el) return;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced) { el.textContent = newText; return; }
  el.classList.add('loc-value--exit');
  setTimeout(() => {
    el.textContent = newText;
    el.classList.remove('loc-value--exit');
    el.classList.add('loc-value--enter');
    el.addEventListener('animationend', () => el.classList.remove('loc-value--enter'), { once: true });
  }, 160);
}

/* ================================================================
   DISPLAY UPDATE — called on every mode change
   ================================================================ */
function updateDisplay(modeId, animate = true) {
  const prev = TRANSPORT_MODES[activeMode];
  const mode = TRANSPORT_MODES[modeId];
  if (!mode) return;
  activeMode = modeId;

  /* ETA counter */
  if (animate) {
    animateNumber(dom.etaValue, prev ? prev.etaMin : mode.etaMin, mode.etaMin, 560);
  } else {
    if (dom.etaValue) dom.etaValue.textContent = mode.etaMin;
  }

  /* Cost display */
  if (mode.costKES === 0) {
    if (animate) {
      swapText(dom.costValue, mode.costDisplay);
    } else {
      if (dom.costValue) dom.costValue.textContent = mode.costDisplay;
    }
    if (dom.costUnit) dom.costUnit.textContent = '';
  } else {
    if (animate) {
      const prevCost = prev?.costKES || 0;
      animateNumber(dom.costValue, prevCost, mode.costKES, 480);
    } else {
      if (dom.costValue) dom.costValue.textContent = mode.costKES;
    }
    if (dom.costUnit) dom.costUnit.textContent = 'KES';
  }

  /* Detail card */
  updateDetailCard(mode, animate);

  /* Pickup CTA label */
  updateCtaLabel(mode);
}

/* ================================================================
   DETAIL CARD
   ================================================================ */
function updateDetailCard(mode, animate = true) {
  const card = dom.detailCard;
  if (!card) return;

  const populate = () => {
    if (dom.detailIcon)  dom.detailIcon.textContent  = mode.icon;
    if (dom.detailName)  dom.detailName.textContent  = mode.name;

    if (dom.detailBadge) {
      dom.detailBadge.textContent = mode.badgeText;
      dom.detailBadge.className   = `loc-detail__badge ${mode.badgeClass}`;
    }

    if (dom.detailRoute) dom.detailRoute.textContent = mode.route;

    if (dom.detailCostNote) dom.detailCostNote.textContent = mode.costNote;

    if (dom.detailLandmarks) {
      dom.detailLandmarks.innerHTML = mode.landmarks.map(lm => `
        <span class="loc-landmark">
          <span class="loc-landmark__icon" aria-hidden="true">${lm.icon}</span>
          <span class="loc-landmark__text">${lm.name}</span>
          <span class="loc-landmark__dist">${lm.dist}</span>
        </span>
      `).join('');
    }

    if (dom.detailTip) dom.detailTip.textContent = mode.tip;
  };

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!animate || reduced) { populate(); return; }

  card.classList.add('loc-detail--exit');
  card.addEventListener('animationend', () => {
    card.classList.remove('loc-detail--exit');
    populate();
    card.classList.add('loc-detail--enter');
    card.addEventListener('animationend', () =>
      card.classList.remove('loc-detail--enter'), { once: true });
  }, { once: true });
}

/* ================================================================
   UPDATE CTA LABEL
   ================================================================ */
function updateCtaLabel(mode) {
  if (!dom.ctaPickup) return;
  // Update text node while keeping the SVG child intact
  dom.ctaPickup.childNodes.forEach(node => {
    if (node.nodeType === Node.TEXT_NODE && node.textContent.trim()) {
      node.nodeValue = ' ' + mode.ctaLabel;
    }
  });
}

/* ================================================================
   MODE BUTTON SYNC
   ================================================================ */
function syncButtons(modeId) {
  dom.modeLabels.forEach(label => {
    const radio  = label.querySelector('.loc-mode-btn__radio');
    const active = radio?.value === modeId;
    label.classList.toggle('loc-mode-btn--active', active);
    if (radio) radio.checked = active;
  });
}

/* ================================================================
   EVENT WIRING — mode selector
   ================================================================ */
function initModeSelector() {
  dom.modeLabels.forEach(label => {
    // Click on the label card
    label.addEventListener('click', () => {
      const radio  = label.querySelector('.loc-mode-btn__radio');
      const modeId = radio?.value;
      if (!modeId || modeId === activeMode) return;
      syncButtons(modeId);
      updateDisplay(modeId, true);
    });

    // Keyboard activation
    label.addEventListener('keydown', e => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        label.click();
      }
    });
  });

  // Sync on native radio change (arrow keys in fieldset)
  dom.modeRadios.forEach(radio => {
    radio.addEventListener('change', () => {
      if (radio.checked && radio.value !== activeMode) {
        syncButtons(radio.value);
        updateDisplay(radio.value, true);
      }
    });
  });
}

/* ================================================================
   "REQUEST AIRPORT PICKUP" CTA
   Pre-fills booking wizard and scrolls to it
   ================================================================ */
function initPickupCta() {
  if (!dom.ctaPickup) return;

  dom.ctaPickup.addEventListener('click', () => {
    const mode = TRANSPORT_MODES[activeMode];

    // Inject transfer note into Special Requests
    if (dom.bwRequests) {
      const note     = `Airport transfer: ${mode.name} from Kisumu International Airport (KIS).`;
      const existing = dom.bwRequests.value.trim();
      dom.bwRequests.value = existing ? `${existing}\n${note}` : note;
    }

    // Pre-set check-in to tomorrow if blank
    if (dom.bwCheckin && !dom.bwCheckin.value) {
      const t = new Date();
      t.setDate(t.getDate() + 1);
      const y = t.getFullYear();
      const m = String(t.getMonth() + 1).padStart(2, '0');
      const d = String(t.getDate()).padStart(2, '0');
      dom.bwCheckin.value = `${y}-${m}-${d}`;
      dom.bwCheckin.dispatchEvent(new Event('change', { bubbles: true }));
    }

    // Smooth scroll to booking section
    dom.bookingSection?.scrollIntoView({ behavior: 'smooth', block: 'start' });

    // Fire cross-module event for booking.js to handle
    setTimeout(() => {
      document.dispatchEvent(new CustomEvent('lsk:requestPickup', {
        detail: { mode: activeMode, modeData: mode }
      }));
    }, 500);
  });
}

/* ================================================================
   MAP IFRAME — LAZY LOAD
   Stores real src in data-src; loads on IntersectionObserver hit
   ================================================================ */
function initLazyMap() {
  const iframe = dom.mapIframe;
  if (!iframe || !('IntersectionObserver' in window)) return;

  const realSrc = iframe.getAttribute('src');
  if (!realSrc) return;

  iframe.removeAttribute('src');
  iframe.dataset.mapSrc = realSrc;

  const obs = new IntersectionObserver(
    (entries, observer) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          iframe.src = iframe.dataset.mapSrc;
          observer.disconnect();
        }
      });
    },
    { rootMargin: '300px 0px' }
  );

  obs.observe(dom.mapWrap || iframe);
}

/* ================================================================
   LANDMARK STRIP ENTRANCE ANIMATION
   ================================================================ */
function initLandmarkStrip() {
  const cards = document.querySelectorAll('.loc-landmark-card');
  if (!cards.length || !('IntersectionObserver' in window)) return;

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const obs = new IntersectionObserver(
    entries => {
      entries.forEach((entry, i) => {
        if (entry.isIntersecting) {
          if (!reduced) entry.target.style.transitionDelay = `${i * 55}ms`;
          entry.target.classList.add('loc-landmark-card--visible');
          obs.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.15 }
  );

  cards.forEach(c => obs.observe(c));
}

/* ================================================================
   BOOKING.JS EVENT BRIDGE
   booking.js can dispatch 'lsk:bookingModeSync' to highlight a mode
   ================================================================ */
function listenForBookingSync() {
  document.addEventListener('lsk:bookingModeSync', e => {
    const { mode } = e.detail || {};
    if (mode && TRANSPORT_MODES[mode] && mode !== activeMode) {
      syncButtons(mode);
      updateDisplay(mode, true);
    }
  });
}

/* ================================================================
   BOOT
   ================================================================ */
function init() {
  cacheDom();
  initModeSelector();
  initPickupCta();
  initLazyMap();
  initLandmarkStrip();
  listenForBookingSync();

  // Initialise with shuttle selected, no animation
  syncButtons('shuttle');
  updateDisplay('shuttle', false);
}

document.addEventListener('DOMContentLoaded', init);

export { updateDisplay, activeMode, TRANSPORT_MODES };
