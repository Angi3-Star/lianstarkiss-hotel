/**
 * booking.js — LianStarKiss Hotel Reservation Engine
 * Handles: room selection, date validation, cost calculation,
 *          multi-step wizard navigation, confirmation modal.
 */

/* ================================================================
   ROOM INVENTORY
   ================================================================ */
const ROOMS = {
  'deluxe-twin': {
    id:       'deluxe-twin',
    name:     'Deluxe City-View Twin',
    price:    12000,
    capacity: '2 Guests',
    view:     'City Skyline',
    image:    'assets/images/Deluxe-twin.png',
    features: [
      'City Skyline View',
      'Twin Orthopaedic Beds',
      'High-Speed Wi-Fi',
      'Breakfast Included',
    ],
  },
  'executive-suite': {
    id:       'executive-suite',
    name:     'Executive Lake-View Suite',
    price:    22000,
    capacity: '2 Adults + 1 Child',
    view:     'Lake Victoria & Airport Runway',
    image:    'assets/images/Executive-suite.png',
    features: [
      'Lake Victoria & Runway View',
      'King Bed · Private Balcony',
      'Free Airport Shuttle',
      '2 Adults + 1 Child',
    ],
  },
  /* 'executive-suite': {
    id:       'executive-suite',
    name:     'Executive Lake-View Suite',
    price:    22000,
    capacity: '2 Adults + 1 Child',
    view:     'Lake Victoria & Airport Runway',
    image:    'assets/images/Executive-suite.png',
    features: [
      'Lake Victoria & Runway View',
      'King Bed · Private Balcony',
      'Free Airport Shuttle',
      '2 Adults + 1 Child',
    ],
  }, */
};

/* ================================================================
   STATE
   ================================================================ */
const state = {
  currentStep:   1,
  totalSteps:    4,
  selectedRoom:  null,   // room id string
  checkInDate:   null,   // Date object
  checkOutDate:  null,   // Date object
  totalNights:   0,
  totalPrice:    0,
  guestDetails:  {},
};

/* ================================================================
   DOM REFERENCES — gathered once after DOMContentLoaded
   ================================================================ */
let dom = {};

function cacheDom() {
  dom = {
    // Wizard wrapper
    wizard:       document.getElementById('booking-wizard'),

    // Progress steps
    steps:        [1, 2, 3, 4].map(n => document.getElementById(`bw-step-${n}`)),
    connectors:   document.querySelectorAll('.bw-step__connector'),

    // Panels
    panels:       [1, 2, 3, 4].map(n => document.getElementById(`bw-panel-${n}`)),

    // Room selection
    roomCards:    document.querySelectorAll('.bw-room-card'),
    roomRadios:   document.querySelectorAll('.bw-room-card__radio'),
    roomError:    document.getElementById('bw-room-error'),

    // Date inputs
    checkin:      document.getElementById('bw-checkin'),
    checkout:     document.getElementById('bw-checkout'),
    dateError:    document.getElementById('bw-date-error'),

    // Cost preview
    costPlaceholder: document.getElementById('bw-cost-placeholder'),
    costRows:        document.getElementById('bw-cost-rows'),
    costRoom:        document.getElementById('bw-cost-room'),
    costDates:       document.getElementById('bw-cost-dates'),
    costNights:      document.getElementById('bw-cost-nights'),
    costRate:        document.getElementById('bw-cost-rate'),
    costTotal:       document.getElementById('bw-cost-total'),

    // Guest detail inputs
    firstname:    document.getElementById('bw-firstname'),
    lastname:     document.getElementById('bw-lastname'),
    email:        document.getElementById('bw-email'),
    phone:        document.getElementById('bw-phone'),
    nationality:  document.getElementById('bw-nationality'),
    requests:     document.getElementById('bw-requests'),
    firstnameErr: document.getElementById('bw-firstname-error'),
    lastnameErr:  document.getElementById('bw-lastname-error'),
    emailErr:     document.getElementById('bw-email-error'),

    // Summary (step 4)
    summaryRoomStrip: document.getElementById('bw-summary-room-strip'),
    summaryRows:      document.getElementById('bw-summary-rows'),

    // Terms
    terms:       document.getElementById('bw-terms'),
    termsError:  document.getElementById('bw-terms-error'),

    // Navigation buttons
    btnBack:     document.getElementById('bw-back'),
    btnNext:     document.getElementById('bw-next'),
    btnSubmit:   document.getElementById('bw-submit'),

    // Confirmation modal
    confirmModal:   document.getElementById('bw-confirm-modal'),
    confirmRef:     document.getElementById('bw-confirm-ref'),
    confirmSummary: document.getElementById('bw-confirm-summary'),
    confirmEmail:   document.getElementById('bw-confirm-email-notice'),
    confirmWA:      document.getElementById('bw-confirm-whatsapp'),
    confirmClose:   document.getElementById('bw-confirm-close'),

    // "Book Now" buttons on room cards (outside wizard)
    externalBookBtns: document.querySelectorAll('.open-booking-modal'),

    // Hero quick-search
    qsCheckin:    document.getElementById('qs-checkin'),
    qsCheckout:   document.getElementById('qs-checkout'),
    qsRoomType:   document.getElementById('qs-room-type'),
    qsBtn:        document.getElementById('hero-search-btn'),
  };
}

/* ================================================================
   UTILITIES
   ================================================================ */

/** Format a Date as "Mon DD, YYYY" */
function fmtDate(d) {
  if (!d) return '—';
  return d.toLocaleDateString('en-KE', { day: 'numeric', month: 'short', year: 'numeric' });
}

/** Format a number as KES with thousands separator */
function fmtKES(n) {
  return 'KES ' + n.toLocaleString('en-KE');
}

/** Return midnight-normalised Date from a date-input string (YYYY-MM-DD) */
function parseLocalDate(str) {
  if (!str) return null;
  const [y, m, d] = str.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** Return today's date string as YYYY-MM-DD */
function todayStr() {
  const t = new Date();
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
}

/** Generate a reservation reference code */
function generateRef() {
  const alpha = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const letters = Array.from({ length: 3 }, () => alpha[Math.floor(Math.random() * alpha.length)]).join('');
  const digits  = String(Math.floor(1000 + Math.random() * 9000));
  return `LSK-${letters}${digits}`;
}

/** Show/hide an element using hidden attribute */
function show(el) { if (el) { el.hidden = false; el.removeAttribute('hidden'); } }
function hide(el) { if (el) el.hidden = true; }

/** Set validation message on a field */
function setError(el, msg) {
  if (!el) return;
  el.textContent = msg;
  el.classList.toggle('bw-validation-msg--active', !!msg);
}

/* ================================================================
   STEP PROGRESS UI
   ================================================================ */
function updateProgress(step) {
  dom.steps.forEach((stepEl, i) => {
    if (!stepEl) return;
    const n = i + 1;
    stepEl.classList.remove('bw-step--active', 'bw-step--done');
    stepEl.removeAttribute('aria-current');

    if (n < step)  { stepEl.classList.add('bw-step--done');   }
    if (n === step){ stepEl.classList.add('bw-step--active'); stepEl.setAttribute('aria-current', 'step'); }
  });

  // Connectors
  dom.connectors.forEach((c, i) => {
    c.classList.toggle('bw-step__connector--done', i + 1 < step);
  });
}

/* ================================================================
   PANEL NAVIGATION
   ================================================================ */
function showPanel(step) {
  dom.panels.forEach((p, i) => {
    const active = i + 1 === step;
    if (!p) return;
    p.classList.toggle('bw-panel--active', active);
    if (active) { show(p); p.removeAttribute('hidden'); }
    else         { p.hidden = true; }
  });

  // Back button
  step > 1 ? show(dom.btnBack) : hide(dom.btnBack);

  // Next / Submit toggle
  if (step === state.totalSteps) {
    hide(dom.btnNext);
    show(dom.btnSubmit);
  } else {
    show(dom.btnNext);
    hide(dom.btnSubmit);
  }

  // Update nav button labels
  dom.btnNext.textContent = step === 3 ? 'Review Booking' : 'Continue';
  const nextArrow = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>`;
  dom.btnNext.innerHTML = dom.btnNext.textContent + nextArrow;

  updateProgress(step);
  state.currentStep = step;

  // Populate summary on step 4
  if (step === 4) buildSummary();
}

/* ================================================================
   ROOM SELECTION
   ================================================================ */
function initRoomCards() {
  dom.roomCards.forEach(card => {
    card.addEventListener('click', () => {
      const radio = card.querySelector('.bw-room-card__radio');
      if (!radio) return;
      radio.checked = true;
      state.selectedRoom = radio.value;
      dom.roomCards.forEach(c => c.classList.remove('bw-room-card--selected'));
      card.classList.add('bw-room-card--selected');
      setError(dom.roomError, '');
      updateCostPreview();
    });

    // Keyboard: space/enter selects
    card.addEventListener('keydown', e => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        card.click();
      }
    });
  });

  // Sync if radio pre-checked
  dom.roomRadios.forEach(radio => {
    radio.addEventListener('change', () => {
      state.selectedRoom = radio.value;
      dom.roomCards.forEach(c => {
        c.classList.toggle('bw-room-card--selected',
          c.dataset.roomId === radio.value);
      });
      updateCostPreview();
    });
  });
}

/** Pre-select a room by id (called from "Book Now" buttons) */
function selectRoomById(roomId) {
  const radio = document.getElementById(
    roomId === 'executive-suite' ? 'bw-room-executive' : 'bw-room-deluxe'
  );
  if (!radio) return;
  radio.checked = true;
  state.selectedRoom = roomId;
  dom.roomCards.forEach(c => {
    c.classList.toggle('bw-room-card--selected', c.dataset.roomId === roomId);
  });
  updateCostPreview();
}

/* ================================================================
   DATE VALIDATION & CALCULATION
   ================================================================ */
function initDateInputs() {
  // Set min date to today
  const today = todayStr();
  if (dom.checkin)  dom.checkin.min  = today;
  if (dom.checkout) dom.checkout.min = today;

  dom.checkin?.addEventListener('change', onDateChange);
  dom.checkout?.addEventListener('change', onDateChange);
}

function onDateChange() {
  const ci = parseLocalDate(dom.checkin?.value);
  const co = parseLocalDate(dom.checkout?.value);
  const today = new Date(); today.setHours(0, 0, 0, 0);

  setError(dom.dateError, '');

  if (ci && ci < today) {
    setError(dom.dateError, 'Check-in date cannot be in the past.');
    state.checkInDate = null;
    updateCostPreview();
    return;
  }

  if (ci && co) {
    const diffMs = co - ci;
    if (diffMs <= 0) {
      setError(dom.dateError, 'Check-out must be at least 1 night after check-in.');
      state.checkOutDate = null;
      updateCostPreview();
      return;
    }
    state.checkInDate  = ci;
    state.checkOutDate = co;
    state.totalNights  = Math.round(diffMs / (1000 * 60 * 60 * 24));
  } else {
    state.checkInDate  = ci  || null;
    state.checkOutDate = co || null;
    state.totalNights  = 0;
  }

  // Set checkout min to day after checkin
  if (ci && dom.checkout) {
    const nextDay = new Date(ci);
    nextDay.setDate(nextDay.getDate() + 1);
    dom.checkout.min = `${nextDay.getFullYear()}-${String(nextDay.getMonth() + 1).padStart(2, '0')}-${String(nextDay.getDate()).padStart(2, '0')}`;
  }

  updateCostPreview();
}

/* ================================================================
   REAL-TIME COST PREVIEW
   ================================================================ */
function updateCostPreview() {
  const room    = state.selectedRoom ? ROOMS[state.selectedRoom] : null;
  const nights  = state.totalNights;
  const ci      = state.checkInDate;
  const co      = state.checkOutDate;

  if (!room || !ci || !co || nights < 1) {
    hide(dom.costRows);
    show(dom.costPlaceholder);
    state.totalPrice = 0;
    return;
  }

  const total = nights * room.price;
  state.totalPrice = total;

  // Populate rows
  if (dom.costRoom)   dom.costRoom.textContent   = room.name;
  if (dom.costDates)  dom.costDates.textContent  = `${fmtDate(ci)} → ${fmtDate(co)}`;
  if (dom.costNights) dom.costNights.textContent = `${nights} night${nights !== 1 ? 's' : ''}`;
  if (dom.costRate)   dom.costRate.textContent   = `${fmtKES(room.price)} / night`;
  if (dom.costTotal)  dom.costTotal.textContent  = fmtKES(total);

  hide(dom.costPlaceholder);
  show(dom.costRows);
}

/* ================================================================
   FORM VALIDATION (per step)
   ================================================================ */
function validateStep(step) {
  switch (step) {
    case 1: return validateRoomStep();
    case 2: return validateDatesStep();
    case 3: return validateGuestStep();
    case 4: return validateTermsStep();
    default: return true;
  }
}

function validateRoomStep() {
  if (!state.selectedRoom) {
    setError(dom.roomError, 'Please select a room to continue.');
    // Shake the cards
    dom.roomCards.forEach(c => {
      c.classList.add('bw-shake');
      c.addEventListener('animationend', () => c.classList.remove('bw-shake'), { once: true });
    });
    return false;
  }
  setError(dom.roomError, '');
  return true;
}

function validateDatesStep() {
  const ci  = parseLocalDate(dom.checkin?.value);
  const co  = parseLocalDate(dom.checkout?.value);
  const today = new Date(); today.setHours(0, 0, 0, 0);

  if (!ci) { setError(dom.dateError, 'Please select a check-in date.'); return false; }
  if (ci < today) { setError(dom.dateError, 'Check-in cannot be in the past.'); return false; }
  if (!co) { setError(dom.dateError, 'Please select a check-out date.'); return false; }
  if (co <= ci)   { setError(dom.dateError, 'Check-out must be after check-in.'); return false; }

  setError(dom.dateError, '');
  return true;
}

function validateGuestStep() {
  let ok = true;

  if (!dom.firstname?.value.trim()) {
    setError(dom.firstnameErr, 'First name is required.'); ok = false;
  } else { setError(dom.firstnameErr, ''); }

  if (!dom.lastname?.value.trim()) {
    setError(dom.lastnameErr, 'Last name is required.'); ok = false;
  } else { setError(dom.lastnameErr, ''); }

  const emailRx = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!dom.email?.value.trim() || !emailRx.test(dom.email.value)) {
    setError(dom.emailErr, 'A valid email address is required.'); ok = false;
  } else { setError(dom.emailErr, ''); }

  return ok;
}

function validateTermsStep() {
  if (!dom.terms?.checked) {
    setError(dom.termsError, 'Please accept the terms to complete your reservation.');
    return false;
  }
  setError(dom.termsError, '');
  return true;
}

/* ================================================================
   BOOKING SUMMARY (Step 4)
   ================================================================ */
function buildSummary() {
  const room   = ROOMS[state.selectedRoom] || {};
  const ci     = state.checkInDate;
  const co     = state.checkOutDate;
  const nights = state.totalNights;
  const total  = state.totalPrice;
  const guest  = `${dom.firstname?.value.trim() || ''} ${dom.lastname?.value.trim() || ''}`.trim();

  // Room strip
  if (dom.summaryRoomStrip) {
    dom.summaryRoomStrip.innerHTML = `
      <img
        src="${room.image || ''}"
        alt="${room.name || ''}"
        class="bw-summary__room-img"
        loading="lazy"
      />
      <div class="bw-summary__room-info">
        <span class="bw-summary__room-category">Your Selection</span>
        <h4 class="bw-summary__room-name">${room.name || '—'}</h4>
        <span class="bw-summary__room-capacity">${room.capacity || ''} · ${room.view || ''}</span>
      </div>
    `;
  }

  // Summary rows
  if (dom.summaryRows) {
    const rows = [
      { label: 'Guest Name',      value: guest || '—' },
      { label: 'Email',           value: dom.email?.value.trim() || '—' },
      { label: 'Phone',           value: dom.phone?.value.trim() || 'Not provided' },
      { label: 'Check-In',        value: fmtDate(ci) },
      { label: 'Check-Out',       value: fmtDate(co) },
      { label: 'Duration',        value: `${nights} night${nights !== 1 ? 's' : ''}` },
      { label: 'Rate per Night',  value: fmtKES(room.price || 0) },
    ];

    if (dom.requests?.value.trim()) {
      rows.push({ label: 'Special Requests', value: dom.requests.value.trim() });
    }

    dom.summaryRows.innerHTML = rows.map(r => `
      <div class="bw-summary__row">
        <span class="bw-summary__row-label">${r.label}</span>
        <span class="bw-summary__row-value">${r.value}</span>
      </div>
    `).join('') + `
      <div class="bw-summary__row bw-summary__row--total">
        <span class="bw-summary__row-label">Estimated Total</span>
        <span class="bw-summary__row-value bw-summary__row-value--total">${fmtKES(total)}</span>
      </div>
    `;
  }
}

/* ================================================================
   WIZARD NAVIGATION
   ================================================================ */
function initWizardNav() {
  dom.btnNext?.addEventListener('click', () => {
    if (!validateStep(state.currentStep)) return;
    if (state.currentStep < state.totalSteps) {
      showPanel(state.currentStep + 1);
      scrollToWizard();
    }
  });

  dom.btnBack?.addEventListener('click', () => {
    if (state.currentStep > 1) {
      showPanel(state.currentStep - 1);
      scrollToWizard();
    }
  });

  dom.btnSubmit?.addEventListener('click', () => {
    if (!validateStep(state.currentStep)) return;
    submitBooking();
  });
}

function scrollToWizard() {
  dom.wizard?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

/* ================================================================
   EXTERNAL "BOOK NOW" TRIGGERS
   ================================================================ */
function initExternalBookButtons() {
  document.querySelectorAll('.open-booking-modal').forEach(btn => {
    btn.addEventListener('click', () => {
      const roomId = btn.dataset.room;

      // Map room card data-room values to ROOMS keys
      const mapped = roomId === 'executive-suite' ? 'executive-suite'
                   : roomId === 'deluxe-twin'     ? 'deluxe-twin'
                   : null;

      if (mapped) selectRoomById(mapped);

      // Go to step 1 (or 2 if room already set)
      showPanel(mapped ? 2 : 1);

      const section = document.getElementById('booking-section');
      section?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });
}

/* ================================================================
   HERO QUICK-SEARCH BRIDGE
   ================================================================ */
function initHeroSearch() {
  dom.qsBtn?.addEventListener('click', () => {
    // Map quick-search values into the wizard state
    const roomVal = dom.qsRoomType?.value;
    const mapped  = roomVal === 'executive-suite' ? 'executive-suite'
                  : roomVal === 'deluxe-twin'     ? 'deluxe-twin'
                  : null;

    // Pre-fill wizard dates
    if (dom.checkin  && dom.qsCheckin?.value)  dom.checkin.value  = dom.qsCheckin.value;
    if (dom.checkout && dom.qsCheckout?.value) dom.checkout.value = dom.qsCheckout.value;

    if (mapped) selectRoomById(mapped);
    if (dom.checkin?.value || dom.checkout?.value) onDateChange();

    // Jump to step 1 (or 2 if room pre-selected)
    showPanel(mapped ? 2 : 1);
    document.getElementById('booking-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
}

/* ================================================================
   SUBMIT & CONFIRMATION MODAL
   ================================================================ */
function submitBooking() {
  const ref  = generateRef();
  const room = ROOMS[state.selectedRoom] || {};
  const ci   = state.checkInDate;
  const co   = state.checkOutDate;
  const email = dom.email?.value.trim() || '';
  const guest = `${dom.firstname?.value.trim() || ''} ${dom.lastname?.value.trim() || ''}`.trim();

  // Populate confirmation modal
  if (dom.confirmRef) dom.confirmRef.textContent = ref;

  if (dom.confirmSummary) {
    dom.confirmSummary.innerHTML = `
      <div class="bw-confirm__summary-row">
        <span>Guest</span>
        <strong>${guest}</strong>
      </div>
      <div class="bw-confirm__summary-row">
        <span>Room</span>
        <strong>${room.name || '—'}</strong>
      </div>
      <div class="bw-confirm__summary-row">
        <span>Check-In</span>
        <strong>${fmtDate(ci)}</strong>
      </div>
      <div class="bw-confirm__summary-row">
        <span>Check-Out</span>
        <strong>${fmtDate(co)}</strong>
      </div>
      <div class="bw-confirm__summary-row">
        <span>Duration</span>
        <strong>${state.totalNights} night${state.totalNights !== 1 ? 's' : ''}</strong>
      </div>
      <div class="bw-confirm__summary-row bw-confirm__summary-row--total">
        <span>Estimated Total</span>
        <strong>${fmtKES(state.totalPrice)}</strong>
      </div>
    `;
  }

  if (dom.confirmEmail) {
    dom.confirmEmail.innerHTML = `
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
        <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/>
        <polyline points="22,6 12,13 2,6"/>
      </svg>
      <span>A confirmation has been sent to <strong>${email || 'your email address'}</strong>. Our reservations team will confirm within <strong>2 hours</strong>.</span>
    `;
  }

  // Wire WhatsApp with pre-filled message
  const waMsg = encodeURIComponent(
    `Hello LianStarKiss Hotel! My reservation reference is ${ref}. ` +
    `I booked the ${room.name} from ${fmtDate(ci)} to ${fmtDate(co)} (${state.totalNights} night${state.totalNights !== 1 ? 's' : ''}). ` +
    `Please confirm. Thank you, ${guest}.`
  );
  if (dom.confirmWA) {
    dom.confirmWA.href = `https://wa.me/254712345678?text=${waMsg}`;
    dom.confirmWA.target = '_blank';
    dom.confirmWA.rel    = 'noopener noreferrer';
  }

  // Show modal
  openConfirmModal();
}

function openConfirmModal() {
  const modal = dom.confirmModal;
  if (!modal) return;
  modal.hidden = false;
  modal.removeAttribute('hidden');

  // Allow paint, then trigger entrance animation
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      modal.classList.add('bw-confirm-backdrop--open');
    });
  });

  // Trap focus
  dom.confirmClose?.focus();
  document.body.style.overflow = 'hidden';

  // Draw the animated checkmark
  setTimeout(() => {
    modal.querySelector('.bw-confirm__check-draw')?.classList.add('bw-confirm__check-draw--animate');
  }, 350);
}

function closeConfirmModal() {
  const modal = dom.confirmModal;
  if (!modal) return;
  modal.classList.remove('bw-confirm-backdrop--open');
  document.body.style.overflow = '';

  modal.addEventListener('transitionend', () => {
    modal.hidden = true;
  }, { once: true });
}

function initConfirmModal() {
  dom.confirmClose?.addEventListener('click', closeConfirmModal);

  // Close on backdrop click
  dom.confirmModal?.addEventListener('click', e => {
    if (e.target === dom.confirmModal) closeConfirmModal();
  });

  // Close on Escape
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !dom.confirmModal?.hidden) closeConfirmModal();
  });
}

/* ================================================================
   BOOT
   ================================================================ */
function init() {
  cacheDom();

  // Initialise all subsystems
  initRoomCards();
  initDateInputs();
  initWizardNav();
  initExternalBookButtons();
  initHeroSearch();
  initConfirmModal();

  // Start on step 1
  showPanel(1);
}

document.addEventListener('DOMContentLoaded', init);
