/**
 * app.js — LianStarKiss Hotel Application Coordinator
 *
 * Modules orchestrated here:
 *  1.  Navbar — scroll-state, hamburger toggle, outside-click close
 *  2.  Nav Spy — IntersectionObserver highlights active section link
 *  3.  Reveal animations — scroll-triggered .reveal elements
 *  4.  Smooth-scroll fallback for older browsers
 *  5.  Contact form validation (email, phone, message length)
 *  6.  Toast notification system
 *  7.  Scroll-to-top button
 *  8.  Keyboard focus management (focus trap helpers exported)
 *  9.  Accessibility audit (runtime a11y checks in development)
 * 10.  Cross-module event bridge (lsk:* events)
 */

/* ================================================================
   CONSTANTS
   ================================================================ */
const PHONE_RX   = /^(?:\+254|0)[17]\d{8}$/;           // +254 or 07/01 XXXXXXXX
const EMAIL_RX   = /^[^\s@]+@[^\s@]{2,}\.[^\s@]{2,}$/;
const NAV_SECTIONS = ['hero', 'rooms', 'booking-section', 'dining', 'amenities', 'location', 'contact'];
const SCROLL_OFFSET = 80;    // navbar height compensation

/* ================================================================
   DOM CACHE
   ================================================================ */
const $ = id => document.getElementById(id);
const $$ = sel => Array.from(document.querySelectorAll(sel));

let dom = {};

function cacheDom() {
  dom = {
    navbar:       $('navbar'),
    navToggle:    $('nav-toggle'),
    navLinks:     $('nav-links'),
    navLinkItems: $$('.nav-link'),
    scrollCue:    $('scroll-cue'),
    scrollTopBtn: $('scroll-top-btn'),

    // Contact form
    contactForm:    $('contact-form'),
    contactName:    $('contact-name'),
    contactEmail:   $('contact-email'),
    contactPhone:   $('contact-phone'),
    contactSubject: $('contact-subject'),
    contactMessage: $('contact-message'),
    contactSubmit:  $('contact-submit'),
    nameError:      $('contact-name-error'),
    emailError:     $('contact-email-error'),
    messageError:   $('contact-message-error'),

    // Toast
    toast:        $('toast'),
    toastMsg:     $('toast-message'),

    // Reveal elements
    reveals:      $$('.reveal'),

    // All sections for nav spy
    sections:     NAV_SECTIONS.map(id => $(id)).filter(Boolean),
  };
}

/* ================================================================
   1. NAVBAR — SCROLL STATE
   ================================================================ */
function initNavbarScroll() {
  let lastScroll = 0;
  let ticking    = false;

  const onScroll = () => {
    if (!ticking) {
      requestAnimationFrame(() => {
        const y = window.scrollY;

        // Solid background once scrolled past hero
        dom.navbar?.classList.toggle('navbar--scrolled', y > 60);

        // Auto-hide on fast downward scroll (> 120px threshold)
        if (y > 400) {
          const goingDown = y > lastScroll + 4;
          const goingUp   = y < lastScroll - 4;
          if (goingDown) dom.navbar?.classList.add('navbar--hidden');
          if (goingUp)   dom.navbar?.classList.remove('navbar--hidden');
        } else {
          dom.navbar?.classList.remove('navbar--hidden');
        }

        lastScroll = y;
        ticking    = false;
      });
      ticking = true;
    }
  };

  window.addEventListener('scroll', onScroll, { passive: true });
}

/* ================================================================
   2. HAMBURGER MENU TOGGLE
   ================================================================ */
let menuOpen = false;

function openMenu() {
  menuOpen = true;
  dom.navLinks?.classList.add('open');
  dom.navToggle?.classList.add('open');
  dom.navToggle?.setAttribute('aria-expanded', 'true');
  dom.navToggle?.setAttribute('aria-label', 'Close navigation menu');
  document.body.style.overflow = 'hidden';

  // Move focus to first nav link
  const firstLink = dom.navLinks?.querySelector('a');
  firstLink?.focus();
}

function closeMenu() {
  menuOpen = false;
  dom.navLinks?.classList.remove('open');
  dom.navToggle?.classList.remove('open');
  dom.navToggle?.setAttribute('aria-expanded', 'false');
  dom.navToggle?.setAttribute('aria-label', 'Open navigation menu');
  document.body.style.overflow = '';
}

function initHamburger() {
  dom.navToggle?.addEventListener('click', () => {
    menuOpen ? closeMenu() : openMenu();
  });

  // Close when any nav link is clicked
  dom.navLinks?.addEventListener('click', e => {
    if (e.target.matches('a')) closeMenu();
  });

  // Close on outside click
  document.addEventListener('click', e => {
    if (!menuOpen) return;
    const clickedInsideNav = dom.navbar?.contains(e.target);
    if (!clickedInsideNav) closeMenu();
  });

  // Close on Escape
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && menuOpen) {
      closeMenu();
      dom.navToggle?.focus();
    }
  });
}

/* ================================================================
   3. NAV SPY — IntersectionObserver active link highlight
   ================================================================ */
function initNavSpy() {
  if (!dom.sections.length || !dom.navLinkItems.length) return;

  // Map section id → nav link element
  const linkMap = new Map();
  dom.navLinkItems.forEach(link => {
    const href = link.getAttribute('href')?.replace('#', '');
    if (href) linkMap.set(href, link);
  });

  const setActive = id => {
    dom.navLinkItems.forEach(link => {
      const isActive = link.getAttribute('href') === `#${id}`;
      link.classList.toggle('active', isActive);
      link.setAttribute('aria-current', isActive ? 'page' : 'false');
    });
  };

  const observer = new IntersectionObserver(
    entries => {
      // Find topmost intersecting section
      const visible = entries
        .filter(e => e.isIntersecting)
        .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);

      if (visible.length) setActive(visible[0].target.id);
    },
    {
      rootMargin: `-${SCROLL_OFFSET}px 0px -40% 0px`,
      threshold:  0,
    }
  );

  dom.sections.forEach(s => observer.observe(s));
}

/* ================================================================
   4. SCROLL-REVEAL — .reveal elements fade in on entry
   ================================================================ */
function initReveal() {
  if (!dom.reveals.length) return;

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (reduced) {
    dom.reveals.forEach(el => el.classList.add('visible'));
    return;
  }

  const observer = new IntersectionObserver(
    entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.08, rootMargin: '0px 0px -40px 0px' }
  );

  dom.reveals.forEach(el => observer.observe(el));
}

/* ================================================================
   5. SMOOTH-SCROLL FALLBACK
   Native scroll-behavior: smooth covers most browsers,
   but this catches anchor clicks for browsers that don't.
   ================================================================ */
function initSmoothScroll() {
  document.addEventListener('click', e => {
    const anchor = e.target.closest('a[href^="#"]');
    if (!anchor) return;

    const targetId = anchor.getAttribute('href').slice(1);
    const target   = document.getElementById(targetId);
    if (!target) return;

    // Let browser handle smooth-scroll if supported
    if ('scrollBehavior' in document.documentElement.style) return;

    e.preventDefault();
    const top = target.getBoundingClientRect().top + window.scrollY - SCROLL_OFFSET;
    window.scrollTo({ top, behavior: 'smooth' });
  });

  // Scroll-cue button → next section after hero
  dom.scrollCue?.addEventListener('click', () => {
    const rooms = $('rooms');
    rooms?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
}

/* ================================================================
   6. SCROLL-TO-TOP BUTTON
   ================================================================ */
function initScrollTop() {
  // Inject button if not in HTML
  if (!$('scroll-top-btn')) {
    const btn = document.createElement('button');
    btn.id        = 'scroll-top-btn';
    btn.className = 'scroll-top-btn';
    btn.type      = 'button';
    btn.setAttribute('aria-label', 'Scroll back to top');
    btn.innerHTML = `
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none"
        stroke="currentColor" stroke-width="2.5" aria-hidden="true">
        <polyline points="18 15 12 9 6 15"/>
      </svg>`;
    document.body.appendChild(btn);
    dom.scrollTopBtn = btn;
  }

  dom.scrollTopBtn?.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  window.addEventListener('scroll', () => {
    dom.scrollTopBtn?.classList.toggle('scroll-top-btn--visible', window.scrollY > 500);
  }, { passive: true });
}

/* ================================================================
   7. TOAST NOTIFICATION
   ================================================================ */
let toastTimer;

function showToast(message, duration = 3500, type = 'success') {
  if (!dom.toast || !dom.toastMsg) return;

  clearTimeout(toastTimer);
  dom.toastMsg.textContent = message;
  dom.toast.dataset.type   = type;
  dom.toast.classList.add('show');

  toastTimer = setTimeout(() => {
    dom.toast.classList.remove('show');
  }, duration);
}

/* ================================================================
   8. CONTACT FORM VALIDATION
   ================================================================ */
function setFieldError(inputEl, errorEl, message) {
  if (!inputEl || !errorEl) return;
  errorEl.textContent = message;
  const hasError = !!message;
  errorEl.classList.toggle('form-error--active', hasError);
  inputEl.classList.toggle('form-input--error', hasError);
  inputEl.setAttribute('aria-invalid', hasError ? 'true' : 'false');
}

function clearFieldError(inputEl, errorEl) {
  setFieldError(inputEl, errorEl, '');
}

function validateContactForm() {
  let valid = true;

  /* Name */
  const name = dom.contactName?.value.trim() || '';
  if (!name || name.length < 2) {
    setFieldError(dom.contactName, dom.nameError, 'Please enter your full name (at least 2 characters).');
    valid = false;
  } else {
    clearFieldError(dom.contactName, dom.nameError);
  }

  /* Email */
  const email = dom.contactEmail?.value.trim() || '';
  if (!email) {
    setFieldError(dom.contactEmail, dom.emailError, 'Email address is required.');
    valid = false;
  } else if (!EMAIL_RX.test(email)) {
    setFieldError(dom.contactEmail, dom.emailError, 'Please enter a valid email (e.g. you@example.com).');
    valid = false;
  } else {
    clearFieldError(dom.contactEmail, dom.emailError);
  }

  /* Phone (optional — validate only if filled) */
  const phone = dom.contactPhone?.value.trim() || '';
  const phoneErrorEl = $('contact-phone-error');
  if (phone && !PHONE_RX.test(phone.replace(/[\s-]/g, ''))) {
    setFieldError(dom.contactPhone, phoneErrorEl,
      'Enter a valid Kenyan number: +254XXXXXXXXX or 07XXXXXXXX.');
    valid = false;
  } else if (dom.contactPhone) {
    clearFieldError(dom.contactPhone, phoneErrorEl);
  }

  /* Message */
  const message = dom.contactMessage?.value.trim() || '';
  if (!message || message.length < 10) {
    setFieldError(dom.contactMessage, dom.messageError,
      'Please write a message of at least 10 characters.');
    valid = false;
  } else {
    clearFieldError(dom.contactMessage, dom.messageError);
  }

  return valid;
}

function initContactForm() {
  if (!dom.contactForm) return;

  /* Live validation on blur */
  [dom.contactName, dom.contactEmail, dom.contactPhone, dom.contactMessage].forEach(field => {
    if (!field) return;
    field.addEventListener('blur', () => validateContactForm());
    field.addEventListener('input', () => {
      // Clear error as user types (optimistic UX)
      const errId = field.getAttribute('aria-describedby');
      const errEl = errId ? $(errId) : null;
      if (errEl && errEl.textContent) clearFieldError(field, errEl);
    });
  });

  /* Submit */
  dom.contactForm.addEventListener('submit', e => {
    e.preventDefault();
    if (!validateContactForm()) {
      // Focus first invalid field
      const firstInvalid = dom.contactForm.querySelector('[aria-invalid="true"]');
      firstInvalid?.focus();
      return;
    }

    // Simulate submission (replace with real fetch in production)
    const submitBtn = dom.contactSubmit;
    if (submitBtn) {
      submitBtn.disabled    = true;
      submitBtn.textContent = 'Sending…';
    }

    setTimeout(() => {
      dom.contactForm.reset();
      if (submitBtn) {
        submitBtn.disabled    = false;
        submitBtn.textContent = 'Send Message';
      }
      showToast('✓ Message sent! We\'ll reply within 2 hours.', 4500, 'success');
    }, 1200);
  });
}

/* ================================================================
   9. KEYBOARD & FOCUS UTILITIES
   ================================================================ */

/** Trap focus inside a container (used by modals) */
function trapFocus(containerEl) {
  const focusable = containerEl.querySelectorAll(
    'a[href], button:not([disabled]), input:not([disabled]), ' +
    'select:not([disabled]), textarea:not([disabled]), ' +
    '[tabindex]:not([tabindex="-1"])'
  );
  const first = focusable[0];
  const last  = focusable[focusable.length - 1];

  const handler = e => {
    if (e.key !== 'Tab') return;
    if (e.shiftKey) {
      if (document.activeElement === first) { e.preventDefault(); last?.focus(); }
    } else {
      if (document.activeElement === last)  { e.preventDefault(); first?.focus(); }
    }
  };

  containerEl.addEventListener('keydown', handler);
  return () => containerEl.removeEventListener('keydown', handler); // cleanup fn
}

/* ================================================================
   10. CROSS-MODULE EVENT BRIDGE
   Centralises inter-module communication via custom DOM events.
   ================================================================ */
function initEventBridge() {
  // lsk:requestPickup (from map.js) → advance booking wizard to step 1
  document.addEventListener('lsk:requestPickup', e => {
    const { modeData } = e.detail || {};
    // If booking.js is loaded, nudge wizard to step 1 and pre-select shuttle
    document.dispatchEvent(new CustomEvent('lsk:bookingPreset', {
      detail: { scrollTo: 'booking-section', step: 1 }
    }));
    if (modeData?.name) {
      showToast(`🚌 ${modeData.name} noted in your booking request.`, 3000);
    }
  });

  // booking.js confirmation → fire analytics-style event (stub)
  document.addEventListener('lsk:bookingConfirmed', e => {
    const { ref } = e.detail || {};
    showToast(`Booking confirmed! Reference: ${ref}`, 5000, 'success');
  });
}

/* ================================================================
   11. FOOTER YEAR (safety net — also set inline in HTML)
   ================================================================ */
function setFooterYear() {
  const el = $('footer-year');
  if (el && !el.textContent) el.textContent = new Date().getFullYear();
}

/* ================================================================
   12. RUNTIME A11Y AUDIT (development helper — logs to console)
   ================================================================ */
function runA11yAudit() {
  // Only runs in non-production environments
  if (window.location.hostname !== 'localhost' &&
      !window.location.hostname.includes('127.0.0') &&
      !window.location.search.includes('a11y=1')) return;

  const issues = [];

  /* Images missing alt */
  $$('img:not([alt])').forEach(img => {
    issues.push({ type: 'missing-alt', el: img, msg: 'Image missing alt attribute' });
  });

  $$('img[alt=""]').forEach(img => {
    if (!img.getAttribute('role') && !img.closest('[aria-hidden="true"]')) {
      issues.push({ type: 'empty-alt', el: img, msg: 'Image has empty alt — mark role="presentation" if decorative' });
    }
  });

  /* Inputs without labels */
  $$('input, textarea, select').forEach(input => {
    const id      = input.id;
    const hasLabel = id && document.querySelector(`label[for="${id}"]`);
    const hasAria  = input.getAttribute('aria-label') || input.getAttribute('aria-labelledby');
    if (!hasLabel && !hasAria) {
      issues.push({ type: 'missing-label', el: input, msg: `Input #${id || '(no id)'} has no label` });
    }
  });

  /* Buttons without accessible names */
  $$('button').forEach(btn => {
    const hasText  = btn.textContent.trim().length > 0;
    const hasAria  = btn.getAttribute('aria-label') || btn.getAttribute('aria-labelledby');
    if (!hasText && !hasAria) {
      issues.push({ type: 'missing-btn-label', el: btn, msg: 'Button has no accessible name' });
    }
  });

  /* Links with generic text */
  $$('a').forEach(a => {
    const text = a.textContent.trim().toLowerCase();
    if (['click here', 'read more', 'here', 'more'].includes(text)) {
      issues.push({ type: 'generic-link', el: a, msg: `Generic link text: "${text}"` });
    }
  });

  if (issues.length) {
    console.group(`%c♿ A11y Audit — ${issues.length} issue(s)`, 'color:#B59410;font-weight:bold;');
    issues.forEach(({ type, el, msg }) => {
      console.warn(`[${type}]`, msg, el);
    });
    console.groupEnd();
  } else {
    console.info('%c♿ A11y Audit — No issues found ✓', 'color:#2DD4BF;font-weight:bold;');
  }
}

/* ================================================================
   13. PERFORMANCE — preload critical images
   ================================================================ */
function preloadCriticalImages() {
  const heroImg = 'assets/images/hero-pool.png';
  const link    = document.createElement('link');
  link.rel       = 'preload';
  link.as        = 'image';
  link.href      = heroImg;
  link.fetchPriority = 'high';
  document.head.appendChild(link);
}

/* ================================================================
   14. EXTERNAL LINK SAFETY — add rel="noopener noreferrer"
   ================================================================ */
function secureExternalLinks() {
  $$('a[target="_blank"]').forEach(a => {
    const rel = a.getAttribute('rel') || '';
    if (!rel.includes('noopener')) {
      a.setAttribute('rel', (rel + ' noopener noreferrer').trim());
    }
  });
}

/* ================================================================
   BOOT — initialise all modules in dependency order
   ================================================================ */
function init() {
  cacheDom();
  setFooterYear();
  initNavbarScroll();
  initHamburger();
  initNavSpy();
  initReveal();
  initSmoothScroll();
  initScrollTop();
  initContactForm();
  initEventBridge();
  secureExternalLinks();

  // Deferred non-critical
  requestIdleCallback(() => {
    runA11yAudit();
    preloadCriticalImages();
  }, { timeout: 2000 });
}

// requestIdleCallback polyfill for Safari < 18
if (!window.requestIdleCallback) {
  window.requestIdleCallback = fn => setTimeout(fn, 1);
}

document.addEventListener('DOMContentLoaded', init);

/* ================================================================
   EXPORTS — available to other ES modules
   ================================================================ */
export { showToast, trapFocus, PHONE_RX, EMAIL_RX };
