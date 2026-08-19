/**
 * menuFilter.js — LianStarKiss Hotel F&B Menu Filter
 *
 * Responsibilities:
 *  1. Authoritative JS menu data array (canonical source of truth)
 *  2. Render JS-sourced cards into #menu-grid alongside HTML cards
 *  3. Tab/pill filter system — syncs active state, aria-selected, aria-labelledby
 *  4. Smooth CSS opacity/transform filter transitions (no layout-thrashing)
 *  5. Live count badge per tab
 *  6. "No results" empty state
 *  7. Keyboard arrow-key navigation between tabs (ARIA tablist pattern)
 *  8. URL hash persistence so a shared link lands on the right category
 */

/* ================================================================
   MENU DATA — canonical JS source
   Categories: starter | main | dessert | drinks | snacks
   Venues:     restaurant | rooftop-bar
   ================================================================ */
const MENU_ITEMS = [
  /* ── Victoria Crest Restaurant — Mains ── */
  {
    id:          'tilapia-main',
    name:        'Pan-Seared Lake Victoria Tilapia',
    category:    'main',
    venue:       'restaurant',
    venueLabel:  'Victoria Crest',
    subLabel:    'Main Course',
    price:       1400,
    tag:         'Local Heritage',
    image:       'assets/images/Tilapia-fusion.png',
    imageAlt:    'Pan-seared Lake Victoria tilapia served with Osuga greens and brown ugali',
    description: 'Served wet or dry-fried with traditional Osuga greens and brown Ugali, finished with house tomato sauce.',
  },
  {
    id:          'goat-chops',
    name:        'Kisumu Char-Grilled Goat Chops',
    category:    'main',
    venue:       'restaurant',
    venueLabel:  'Victoria Crest',
    subLabel:    'Main Course',
    price:       1650,
    tag:         'Grill Specialty',
    image:       'assets/images/Tilapia-fusion.png',
    imageAlt:    'Kisumu char-grilled goat chops with garlic potato wedges and seasonal garden salad',
    description: 'Flame-grilled to order, served with crispy garlic potato wedges and a seasonal garden salad.',
  },
  {
    id:          'coconut-curry',
    name:        'Swahili Coconut Chicken Curry',
    category:    'main',
    venue:       'restaurant',
    venueLabel:  'Victoria Crest',
    subLabel:    'Main Course',
    price:       1350,
    tag:         'Coastal Fusion',
    image:       'assets/images/Tilapia-fusion.png',
    imageAlt:    'Swahili coconut chicken curry with basmati rice',
    description: 'Simmered in coconut milk, cardamom, and fresh aromatics — served with basmati rice.',
  },

  /* ── Horizon Lounge — Cocktails & Drinks ── */
  {
    id:          'sunset-fizz',
    name:        'Kisumu Sunset Fizz',
    category:    'drinks',
    venue:       'rooftop-bar',
    venueLabel:  'Horizon Lounge',
    subLabel:    'Signature Cocktail',
    price:       850,
    tag:         'Signature',
    image:       'assets/images/Sunset-fizz.png',
    imageAlt:    'Kisumu Sunset Fizz cocktail at the rooftop bar with airport runway and golden horizon',
    description: 'Vodka, fresh passion fruit purée, lime juice, and soda — best enjoyed facing the lake at dusk.',
  },
  {
    id:          'dunga-breeze',
    name:        'Dunga Breeze Mocktail',
    category:    'drinks',
    venue:       'rooftop-bar',
    venueLabel:  'Horizon Lounge',
    subLabel:    'Mocktail',
    price:       500,
    tag:         'Non-Alcoholic',
    image:       'assets/images/Sunset-fizz.png',
    imageAlt:    'Dunga Breeze mocktail in a tall glass with fresh mint',
    description: 'Fresh pineapple, garden mint, crushed cucumber, and ginger ale — crisp and completely alcohol-free.',
  },

  /* ── Victoria Crest — Desserts ── */
  {
    id:          'mahamri',
    name:        'Swahili Spiced Mahamri',
    category:    'dessert',
    venue:       'restaurant',
    venueLabel:  'Victoria Crest',
    subLabel:    'Dessert',
    price:       450,
    tag:         'Swahili Classic',
    image:       'assets/images/Tilapia-fusion.png',
    imageAlt:    'Swahili spiced Mahamri doughnuts with vanilla bean gelato',
    description: 'Warm coconut-cardamom doughnuts served with house-made vanilla bean gelato.',
  },
];

/* ================================================================
   FILTER CATEGORY MAP
   Maps data-filter button values → data-category card values.
   'all' is handled separately (matches everything).
   ================================================================ */
const FILTER_MAP = {
  all:     null,           // null = show everything
  starter: ['starter'],
  main:    ['main'],
  dessert: ['dessert'],
  drinks:  ['drinks'],
  snacks:  ['snacks'],
};

/* ================================================================
   VENUE COLOUR MAP — badge tints per venue
   ================================================================ */
const VENUE_BADGE_CLASS = {
  restaurant:  'badge--gold',
  'rooftop-bar': 'badge--teal',
};

/* ================================================================
   STATE
   ================================================================ */
let activeFilter  = 'all';
let filterInFlight = false;      // prevents animation overlap

/* ================================================================
   DOM CACHE
   ================================================================ */
let grid, tabs, tabPanel, countBadges, emptyState;

function cacheDom() {
  grid      = document.getElementById('menu-grid');
  tabPanel  = grid;
  tabs      = Array.from(document.querySelectorAll('.menu-tab'));
  emptyState = document.getElementById('menu-empty-state');
}

/* ================================================================
   CARD RENDERING — JS data → DOM article nodes
   ================================================================ */

/** Format KES price with thousands separator */
function fmtPrice(n) {
  return 'KES ' + n.toLocaleString('en-KE');
}

/** Build one menu card DOM node from a MENU_ITEMS entry */
function buildCard(item) {
  const article = document.createElement('article');
  article.className = 'menu-item menu-item--js reveal';
  article.dataset.category = item.category;
  article.dataset.venue    = item.venue;
  article.dataset.id       = item.id;
  article.setAttribute('aria-label', item.name);

  const badgeClass = VENUE_BADGE_CLASS[item.venue] || 'badge--indigo';
  const venueStr   = `${item.venueLabel} · ${item.subLabel}`;

  article.innerHTML = `
    <div class="menu-item__image-wrap">
      <img
        src="${item.image}"
        alt="${item.imageAlt}"
        class="menu-item__image"
        loading="lazy"
        width="400"
        height="300"
        onerror="this.closest('.menu-item__image-wrap').classList.add('menu-item__image-wrap--fallback')"
      />
      <span class="menu-item__venue-badge badge ${badgeClass}">${item.venueLabel}</span>
    </div>
    <div class="menu-item__body">
      <p class="menu-item__category">${venueStr}</p>
      <h3 class="menu-item__name">${item.name}</h3>
      <p class="menu-item__desc">${item.description}</p>
      <div class="menu-item__footer">
        <span class="menu-item__price">${fmtPrice(item.price)}</span>
        <span class="menu-item__tag">${item.tag}</span>
      </div>
    </div>
  `;

  return article;
}

/** Inject all JS cards into the grid (once, at init) */
function injectJsCards() {
  const fragment = document.createDocumentFragment();
  MENU_ITEMS.forEach(item => fragment.appendChild(buildCard(item)));
  grid.appendChild(fragment);
}

/* ================================================================
   DEDUPLICATION — prevent duplicate cards if HTML already has them
   (We check by item name to avoid showing the same dish twice)
   ================================================================ */
function deduplicateGrid() {
  const seen  = new Set();
  const cards = Array.from(grid.querySelectorAll('.menu-item'));

  cards.forEach(card => {
    const nameEl = card.querySelector('.menu-item__name');
    if (!nameEl) return;
    const key = nameEl.textContent.trim().toLowerCase();
    if (seen.has(key)) {
      card.remove();
    } else {
      seen.add(key);
    }
  });
}

/* ================================================================
   COUNT BADGES — show how many items per tab
   ================================================================ */
function injectCountBadges() {
  const allCards = Array.from(grid.querySelectorAll('.menu-item'));

  tabs.forEach(tab => {
    const filter = tab.dataset.filter;
    if (!filter) return;

    let count;
    if (filter === 'all') {
      count = allCards.length;
    } else {
      const cats = FILTER_MAP[filter] || [filter];
      count = allCards.filter(c => cats.includes(c.dataset.category)).length;
    }

    // Only show badge if > 0
    if (count > 0) {
      const badge = document.createElement('span');
      badge.className      = 'menu-tab__count';
      badge.setAttribute('aria-hidden', 'true');
      badge.textContent    = count;
      tab.appendChild(badge);
    }
  });
}

/* ================================================================
   FILTER ENGINE
   Two-phase: fade-out hiding items → collapse → fade-in visible.
   Uses CSS classes + transitionend listener for buttery smoothness.
   ================================================================ */
function applyFilter(filter, animate = true) {
  if (filterInFlight && animate) return;
  activeFilter = filter;

  const allCards = Array.from(grid.querySelectorAll('.menu-item'));
  const cats     = FILTER_MAP[filter];   // null = all

  // Split into show/hide sets
  const toShow = allCards.filter(c => !cats || cats.includes(c.dataset.category));
  const toHide = allCards.filter(c =>  cats && !cats.includes(c.dataset.category));

  if (!animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    // Instant swap — no transition
    toHide.forEach(c => {
      c.classList.add('menu-item--hidden');
      c.setAttribute('aria-hidden', 'true');
      c.setAttribute('hidden', '');
    });
    toShow.forEach(c => {
      c.classList.remove('menu-item--hidden', 'menu-item--exiting');
      c.removeAttribute('aria-hidden');
      c.removeAttribute('hidden');
    });
    updateEmptyState(toShow.length);
    return;
  }

  filterInFlight = true;

  // Phase 1 — fade-out items that are going away
  toHide.forEach(c => {
    c.classList.add('menu-item--exiting');
  });

  // Phase 2 — after fade-out duration, hide them and reveal the new set
  const FADE_MS = 220;
  setTimeout(() => {
    toHide.forEach(c => {
      c.classList.remove('menu-item--exiting');
      c.classList.add('menu-item--hidden');
      c.setAttribute('aria-hidden', 'true');
      c.setAttribute('hidden', '');
    });

    // Stagger the incoming cards for a cascading reveal
    toShow.forEach((c, i) => {
      c.classList.remove('menu-item--hidden');
      c.removeAttribute('aria-hidden');
      c.removeAttribute('hidden');

      // Reset so animation re-fires
      c.classList.remove('menu-item--entering');
      void c.offsetWidth; // force reflow

      c.style.transitionDelay = `${i * 45}ms`;
      c.classList.add('menu-item--entering');

      // Clean up delay after animation
      c.addEventListener('transitionend', () => {
        c.style.transitionDelay = '';
        c.classList.remove('menu-item--entering');
      }, { once: true });
    });

    updateEmptyState(toShow.length);
    filterInFlight = false;
  }, FADE_MS);
}

/* ================================================================
   EMPTY STATE
   ================================================================ */
function updateEmptyState(visibleCount) {
  if (!emptyState) return;
  if (visibleCount === 0) {
    emptyState.removeAttribute('hidden');
    emptyState.classList.add('menu-empty--visible');
  } else {
    emptyState.setAttribute('hidden', '');
    emptyState.classList.remove('menu-empty--visible');
  }
}

/* ================================================================
   TAB / BUTTON SYSTEM
   ================================================================ */
function syncTabState(activeTab) {
  tabs.forEach(tab => {
    const isActive = tab === activeTab;
    tab.classList.toggle('active', isActive);
    tab.setAttribute('aria-selected', isActive ? 'true' : 'false');
    tab.setAttribute('tabindex', isActive ? '0' : '-1');
  });

  // Update aria-labelledby on the tabpanel
  if (tabPanel && activeTab?.id) {
    tabPanel.setAttribute('aria-labelledby', activeTab.id);
  }
}

function initTabs() {
  tabs.forEach((tab, idx) => {
    tab.setAttribute('tabindex', idx === 0 ? '0' : '-1');

    tab.addEventListener('click', () => {
      const filter = tab.dataset.filter || 'all';
      syncTabState(tab);
      applyFilter(filter);
      persistHash(filter);
    });

    // ARIA tablist: arrow key navigation
    tab.addEventListener('keydown', e => {
      let targetIdx = null;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        targetIdx = (idx + 1) % tabs.length;
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        targetIdx = (idx - 1 + tabs.length) % tabs.length;
      } else if (e.key === 'Home') {
        targetIdx = 0;
      } else if (e.key === 'End') {
        targetIdx = tabs.length - 1;
      }

      if (targetIdx !== null) {
        e.preventDefault();
        tabs[targetIdx].focus();
        tabs[targetIdx].click();
      }
    });
  });
}

/* ================================================================
   URL HASH PERSISTENCE
   ================================================================ */
const HASH_PREFIX = 'menu-';

function persistHash(filter) {
  if (history.replaceState) {
    const hash = filter === 'all' ? '' : `#${HASH_PREFIX}${filter}`;
    history.replaceState(null, '', window.location.pathname + window.location.search + hash);
  }
}

function readHashFilter() {
  const hash = window.location.hash.replace('#', '');
  if (hash.startsWith(HASH_PREFIX)) {
    const filter = hash.slice(HASH_PREFIX.length);
    return FILTER_MAP.hasOwnProperty(filter) ? filter : 'all';
  }
  return 'all';
}

function applyHashFilter() {
  const filter = readHashFilter();
  if (filter !== 'all') {
    const matchTab = tabs.find(t => t.dataset.filter === filter);
    if (matchTab) {
      syncTabState(matchTab);
      applyFilter(filter, false);  // no animation on initial load
    }
  }
}

/* ================================================================
   VENUE SPLIT LABEL — inject a venue heading above first card
   of each venue block when "All" is active (visual grouping)
   ================================================================ */
function removeVenueLabels() {
  document.querySelectorAll('.menu-venue-label').forEach(el => el.remove());
}

function injectVenueLabels() {
  removeVenueLabels();
  if (activeFilter !== 'all') return;

  const cards       = Array.from(grid.querySelectorAll('.menu-item:not([hidden])'));
  const seenVenues  = new Set();

  cards.forEach(card => {
    const venue = card.dataset.venue;
    if (!seenVenues.has(venue)) {
      seenVenues.add(venue);
      const label = document.createElement('div');
      label.className = 'menu-venue-label';
      label.setAttribute('aria-hidden', 'true');
      label.innerHTML = venue === 'restaurant'
        ? `<span class="menu-venue-label__icon">&#127860;</span> Victoria Crest Restaurant`
        : `<span class="menu-venue-label__icon">&#127775;</span> Horizon Lounge &amp; Sunset Bar`;
      grid.insertBefore(label, card);
    }
  });
}

/* ================================================================
   SEARCH / LIVE FILTER (bonus — ties to a search input if present)
   ================================================================ */
function initSearch() {
  const searchInput = document.getElementById('menu-search');
  if (!searchInput) return;

  let debounceTimer;
  searchInput.addEventListener('input', () => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      const query = searchInput.value.trim().toLowerCase();
      const allCards = Array.from(grid.querySelectorAll('.menu-item'));

      allCards.forEach(card => {
        const name = card.querySelector('.menu-item__name')?.textContent.toLowerCase() || '';
        const desc = card.querySelector('.menu-item__desc')?.textContent.toLowerCase() || '';
        const matches = !query || name.includes(query) || desc.includes(query);

        if (matches) {
          card.classList.remove('menu-item--hidden');
          card.removeAttribute('hidden');
          card.removeAttribute('aria-hidden');
        } else {
          card.classList.add('menu-item--hidden');
          card.setAttribute('hidden', '');
          card.setAttribute('aria-hidden', 'true');
        }
      });

      const visible = allCards.filter(c => !c.hasAttribute('hidden')).length;
      updateEmptyState(visible);
    }, 180);
  });
}

/* ================================================================
   INJECT EMPTY STATE NODE (if not already in HTML)
   ================================================================ */
function ensureEmptyState() {
  if (document.getElementById('menu-empty-state')) return;

  const el = document.createElement('div');
  el.id        = 'menu-empty-state';
  el.className = 'menu-empty';
  el.setAttribute('hidden', '');
  el.setAttribute('aria-live', 'polite');
  el.innerHTML = `
    <div class="menu-empty__icon" aria-hidden="true">&#127859;</div>
    <h4 class="menu-empty__title">No items in this category</h4>
    <p class="menu-empty__sub">Try a different filter or explore all our offerings.</p>
    <button type="button" class="btn btn-outline menu-empty__reset" id="menu-empty-reset">
      View All Items
    </button>
  `;
  grid.insertAdjacentElement('afterend', el);
  emptyState = el;

  el.querySelector('#menu-empty-reset')?.addEventListener('click', () => {
    const allTab = tabs.find(t => t.dataset.filter === 'all');
    if (allTab) { allTab.click(); allTab.focus(); }
  });
}

/* ================================================================
   BOOT
   ================================================================ */
function init() {
  cacheDom();
  if (!grid) return;

  // 1. Inject JS-sourced cards (appended after existing HTML cards)
  injectJsCards();

  // 2. Deduplicate — remove any HTML cards that duplicate a JS card name
  deduplicateGrid();

  // 3. Empty state fallback
  ensureEmptyState();

  // 4. Wire tabs
  initTabs();

  // 5. Count badges
  injectCountBadges();

  // 6. Search (if input exists)
  initSearch();

  // 7. Apply hash-based filter (no animation)
  applyHashFilter();

  // 8. Sort cards: restaurant first, then rooftop-bar, within each: starter→main→dessert→drinks→snacks
  sortGrid();
}

/* ================================================================
   GRID SORT — restaurant food-order logic
   ================================================================ */
const CATEGORY_ORDER = ['starter', 'main', 'dessert', 'drinks', 'snacks'];
const VENUE_ORDER    = ['restaurant', 'rooftop-bar'];

function sortGrid() {
  const cards = Array.from(grid.querySelectorAll('.menu-item'));
  cards.sort((a, b) => {
    const vi = VENUE_ORDER.indexOf(a.dataset.venue) - VENUE_ORDER.indexOf(b.dataset.venue);
    if (vi !== 0) return vi;
    return CATEGORY_ORDER.indexOf(a.dataset.category) - CATEGORY_ORDER.indexOf(b.dataset.category);
  });
  const frag = document.createDocumentFragment();
  cards.forEach(c => frag.appendChild(c));
  grid.appendChild(frag);
}

document.addEventListener('DOMContentLoaded', init);

/* ================================================================
   EXPORTS (for use by app.js if needed)
   ================================================================ */
export { applyFilter, activeFilter, MENU_ITEMS };
