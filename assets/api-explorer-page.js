/**
 * api-explorer-page.js — KYE Protocol™ Interactive API Explorer
 *
 * Manages the three-tab Redoc experience backed by:
 *   /openapi/core.openapi.yaml        — v3 entity CRUD + relationships
 *   /openapi/state.openapi.yaml       — state machines + events + registry
 *   /openapi/state-library.openapi.yaml — state library catalogue
 *
 * Redoc is loaded from CDN (redoc.standalone.js) and mounted lazily:
 * only the active panel loads on first visit; other panels mount when
 * the user first clicks their tab.
 *
 * No build step required.
 */

const SPECS = {
  core: {
    url: '/openapi/core.openapi.yaml',
    containerId: 'redoc-core',
    loadingId: 'loading-core',
  },
  state: {
    url: '/openapi/state.openapi.yaml',
    containerId: 'redoc-state',
    loadingId: 'loading-state',
  },
  library: {
    url: '/openapi/state-library.openapi.yaml',
    containerId: 'redoc-library',
    loadingId: 'loading-library',
  },
};

/** Track which specs have been mounted to avoid double-mounting. */
const mounted = new Set();

/** Shared Redoc options. */
const REDOC_OPTIONS = {
  hideDownloadButton: false,
  noAutoAuth: false,
  pathInMiddlePanel: false,
  scrollYOffset: 64,          // clearance for the fixed top-bar
  theme: {
    colors: {
      primary: { main: '#1A73E8' },
    },
    typography: {
      fontSize: '15px',
      fontFamily: 'system-ui, -apple-system, Segoe UI, Roboto, sans-serif',
    },
    sidebar: {
      width: '260px',
      backgroundColor: '#f8fafc',
    },
    rightPanel: {
      backgroundColor: '#1e293b',
    },
  },
};

/**
 * Mount a Redoc instance into a container div.
 * Waits for the global `Redoc` object (loaded from CDN) to be available.
 */
async function mountSpec(key) {
  if (mounted.has(key)) return;
  mounted.add(key);

  const spec = SPECS[key];
  if (!spec) return;

  const container = document.getElementById(spec.containerId);
  const loading   = document.getElementById(spec.loadingId);
  if (!container) return;

  // Wait for Redoc CDN script to load (it's deferred)
  await waitForRedoc();

  try {
    await Redoc.init(spec.url, REDOC_OPTIONS, container);
  } catch (err) {
    console.error(`[api-explorer] Failed to load spec "${key}":`, err);
    if (loading) {
      loading.textContent = `Failed to load API documentation. Please refresh.`;
      loading.style.color = '#ef4444';
      return;
    }
  }

  // Hide loading indicator
  if (loading) {
    loading.style.display = 'none';
  }
}

/**
 * Wait until `window.Redoc` is defined (CDN script load).
 */
function waitForRedoc() {
  return new Promise((resolve) => {
    if (typeof window !== 'undefined' && typeof window.Redoc !== 'undefined') {
      resolve();
      return;
    }
    const interval = setInterval(() => {
      if (typeof window !== 'undefined' && typeof window.Redoc !== 'undefined') {
        clearInterval(interval);
        resolve();
      }
    }, 50);
  });
}

/**
 * Activate a tab and its panel.
 */
function activateTab(key) {
  const tabBar = document.getElementById('spec-tab-bar');
  if (!tabBar) return;

  // Update tab button states
  tabBar.querySelectorAll('.spec-tab').forEach((btn) => {
    const isActive = btn.dataset.spec === key;
    btn.classList.toggle('active', isActive);
    btn.setAttribute('aria-selected', String(isActive));
  });

  // Update panel visibility
  Object.keys(SPECS).forEach((k) => {
    const panel = document.getElementById(`panel-${k}`);
    if (!panel) return;
    const isActive = k === key;
    panel.classList.toggle('active', isActive);
    if (isActive) {
      panel.removeAttribute('hidden');
    } else {
      panel.setAttribute('hidden', '');
    }
  });

  // Lazy-mount the spec
  mountSpec(key);

  // Update URL hash without scroll jump
  history.replaceState(null, '', `#${key}`);
}

/**
 * Initialise the explorer when the DOM is ready.
 */
function init() {
  const tabBar = document.getElementById('spec-tab-bar');
  if (!tabBar) return;

  // Wire tab click handlers
  tabBar.querySelectorAll('.spec-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      activateTab(btn.dataset.spec);
    });

    // Keyboard navigation (arrow keys within tablist)
    btn.addEventListener('keydown', (e) => {
      const tabs = [...tabBar.querySelectorAll('.spec-tab')];
      const idx  = tabs.indexOf(btn);
      if (e.key === 'ArrowRight' && idx < tabs.length - 1) {
        tabs[idx + 1].focus();
        activateTab(tabs[idx + 1].dataset.spec);
      } else if (e.key === 'ArrowLeft' && idx > 0) {
        tabs[idx - 1].focus();
        activateTab(tabs[idx - 1].dataset.spec);
      }
    });
  });

  // Honour hash on load (e.g. direct link to /api-explorer.html#state)
  const hash = window.location.hash.slice(1);
  const initialKey = SPECS[hash] ? hash : 'core';
  activateTab(initialKey);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
