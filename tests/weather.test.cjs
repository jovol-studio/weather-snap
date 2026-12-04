const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const source = fs.readFileSync('assets/index.js', 'utf8');
const weather = {
  current: { time: '2026-12-03T15:15', temperature_2m: 24.6, apparent_temperature: 25,
    weather_code: 2, relative_humidity_2m: 50, wind_speed_10m: 10, visibility: 16000, precipitation: 0 },
  daily: { sunset: ['2026-12-03T20:00'], uv_index_max: [5], weather_code: [2] },
};
function element() {
  const children = new Map();
  return { textContent: '', innerHTML: '', dataset: {}, hidden: true, value: '', listeners: {},
    setAttribute() {}, focus() {}, addEventListener(type, fn) { this.listeners[type] = fn; },
    querySelector(selector) { if (!children.has(selector)) children.set(selector, element()); return children.get(selector); },
  };
}
function app(options = {}) {
  const nodes = new Map();
  const node = (selector) => {
    if (!['#current-city', '#app-notice', '.current-date', '.temperature [data-celsius]', '.condition [data-celsius]', '.condition strong', '.current-footer'].includes(selector)) return null;
    if (!nodes.has(selector)) nodes.set(selector, element());
    return nodes.get(selector);
  };
  const panels = [element(), element()];
  const requests = [], saved = [];
  let detections = 0;
  const context = vm.createContext({ URL, URLSearchParams, Intl, Date, AbortController, setTimeout, clearTimeout,
    window: { isSecureContext: options.secure !== false },
    document: { querySelector: node, querySelectorAll: (s) => s === '[data-celsius]' ? [node('.temperature [data-celsius]'), node('.condition [data-celsius]')] : panels },
    localStorage: { getItem() { return JSON.stringify(options.saved || null); }, setItem(k, v) {
      if (options.storageBlocked) throw new Error('Storage blocked'); saved.push(JSON.parse(v));
    } },
    navigator: { geolocation: { getCurrentPosition(ok, fail) {
      detections++;
      if (options.geoError) fail(options.geoError);
      else ok({ coords: { latitude: 0, longitude: 0 } });
    } } },
    fetch: async (url, init) => {
      requests.push(new URL(url));
      if (options.fetch) return options.fetch(url, init);
      return { ok: true, json: async () => String(url).includes('/reverse') ?
        { address: { city: 'Detected City', country: 'Country' } } :
        String(url).includes('/search') ? { results: [{ name: 'Sydney', latitude: -33.8, longitude: 151.2 }] } : weather };
    },
  });
  vm.runInContext(`"use strict";\n${source}`, context);
  return { node, panels, requests, saved, context, get detections() { return detections; } };
}
const settle = () => new Promise((resolve) => setImmediate(resolve));

test('detected zero coordinates load and render current weather', async () => {
  const a = app(); await settle();
  assert.equal(a.node('#current-city').textContent, 'Detected City, Country');
  assert.equal(a.node('.temperature [data-celsius]').textContent, '25');
  assert.equal(a.node('#app-notice').hidden, true);
  assert.equal(a.panels[0].hidden, false);
  assert.equal(a.requests[0].hostname, 'api.open-meteo.com');
  assert.equal(a.requests[0].searchParams.get('latitude'), '0');
});
test('blocked storage cannot prevent weather loading', async () => {
  const a = app({ storageBlocked: true }); await settle();
  assert.equal(a.node('#app-notice').hidden, true);
});
test('denial shows explicit fallback without saving Hong Kong', async () => {
  const a = app({ geoError: { code: 1 } }); await settle();
  assert.match(a.node('#app-notice').textContent, /denied.*Hong Kong/);
  assert.equal(a.saved.length, 0);
});
test('legacy fallback does not suppress location detection', async () => {
  const a = app({ saved: { name: 'Hong Kong', latitude: 22.3193, longitude: 114.1694 } }); await settle();
  assert.equal(a.detections, 1);
  assert.equal(a.node('#current-city').textContent, 'Detected City, Country');
});
test('weather failure in geolocation flow is handled and samples stay hidden', async () => {
  const a = app({ fetch: async () => ({ ok: false, status: 429 }) }); await settle();
  assert.match(a.node('#app-notice').textContent, /busy/);
  assert.equal(a.node('#app-notice').hidden, false);
  assert.ok(a.panels.every(p => p.hidden));
});
test('pending reverse lookup does not delay visible weather', async () => {
  const a = app({ fetch: async (url) => String(url).includes('/reverse') ? new Promise(() => {}) :
    { ok: true, json: async () => weather } }); await settle();
  assert.equal(a.panels[0].hidden, false);
  assert.equal(a.node('#current-city').textContent, '0.00, 0.00');
});
test('insecure origins explain why location is unavailable', async () => {
  const a = app({ secure: false }); await settle();
  assert.equal(a.detections, 0);
  assert.match(a.node('#app-notice').textContent, /HTTPS or localhost/);
});
test('request timeout produces a useful error and clears loading state', async () => {
  const a = app(); await settle();
  a.context.fetch = (url, { signal }) => new Promise((resolve, reject) => {
    signal.addEventListener('abort', () => reject(Object.assign(new Error('Aborted'), { name: 'AbortError' })));
  });
  await assert.rejects(vm.runInContext('fetchJSON("https://example.test", 5)', a.context), /timed out/);
});
test('reverse lookup failure keeps weather available with coordinates', async () => {
  const a = app({ fetch: async url => String(url).includes('/reverse') ? { ok: false, status: 503 } :
    { ok: true, json: async () => weather } }); await settle();
  assert.equal(a.node('#current-city').textContent, '0.00, 0.00');
  assert.equal(a.node('#app-notice').hidden, true);
  assert.equal(a.panels[0].hidden, false);
});
