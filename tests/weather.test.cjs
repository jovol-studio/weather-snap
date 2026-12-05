const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const source = fs.readFileSync('assets/index.js', 'utf8');
const weather = {
  timezone: "Australia/Sydney",
  utc_offset_seconds: 39600,
  current: { time: '2026-12-03T15:15', temperature_2m: 24.6, apparent_temperature: 25,
    weather_code: 2, relative_humidity_2m: 50, wind_speed_10m: 10, visibility: 16000, precipitation: 0 },
  daily: { sunset: ['2026-12-03T20:00'], uv_index_max: [5], weather_code: [2] },
};
function element() {
  const children = new Map();
  return { textContent: '', innerHTML: '', dataset: {}, hidden: true, value: '', listeners: {},
    open: false, append() {}, showModal() { this.open = true; }, close() { this.open = false; this.listeners.close?.(); },
    setAttribute() {}, focus() {}, addEventListener(type, fn) { this.listeners[type] = fn; },
    querySelector(selector) { if (!children.has(selector)) children.set(selector, element()); return children.get(selector); },
  };
}
function app(options = {}) {
  const nodes = new Map();
  const node = (selector) => {
    if (!['#info-button', '#info-dialog', '#info-close', '#location-button', '#location-dialog', '#location-select', '#location-form', '#location-cancel', '#preset-locations', '#current-city', '#app-notice', '.current-date', '.temperature [data-celsius]', '.condition [data-celsius]', '.condition strong', '.current-footer'].includes(selector)) return null;
    if (!nodes.has(selector)) nodes.set(selector, element());
    return nodes.get(selector);
  };
  const panels = [element(), element()];
  const requests = [], saved = [];
  let detections = 0;
  const context = vm.createContext({ URL, URLSearchParams, Intl, Date, AbortController, setTimeout, clearTimeout,
    window: { isSecureContext: options.secure !== false },
    document: { createElement: element, querySelector: node, querySelectorAll: (s) => s === '[data-celsius]' ? [node('.temperature [data-celsius]'), node('.condition [data-celsius]')] : panels },
    localStorage: { getItem() { return arguments[0] === "weather-snap-selection" ? options.selection || null : JSON.stringify(options.saved || null); }, setItem(k, v) {
      if (options.storageBlocked) throw new Error('Storage blocked'); if (k === "weather-snap-location") saved.push(JSON.parse(v));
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
  assert.match(a.node('.current-date').textContent, /2026/);
  assert.match(a.node('.current-date').textContent, /3:15 PM · UTC\+11$/);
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

test('location button opens selection dialog and cancel makes no requests', async () => {
  const a = app(); await settle();
  const count = a.requests.length;
  a.node('#location-button').listeners.click();
  assert.equal(a.node('#location-dialog').open, true);
  assert.equal(a.node('#location-select').value, 'current');
  a.node('#location-select').value = 'tokyo';
  a.node('#location-cancel').listeners.click();
  assert.equal(a.node('#location-dialog').open, false);
  assert.equal(a.requests.length, count);
  a.node('#location-button').listeners.click();
  assert.equal(a.node('#location-select').value, 'current');
});
test('preset selection updates weather and can switch back to detected location', async () => {
  const a = app(); await settle();
  a.node('#location-select').value = 'sydney';
  await a.node('#location-form').listeners.submit({ preventDefault() {} });
  assert.equal(a.node('#current-city').textContent, 'Sydney, Australia');
  assert.equal(a.saved.at(-1).source, 'preset');
  assert.equal(a.detections, 1);
  a.node('#location-button').listeners.click();
  assert.equal(a.node('#location-select').value, 'sydney');
  a.node('#location-select').value = 'current';
  await a.node('#location-form').listeners.submit({ preventDefault() {} });
  assert.equal(a.detections, 2);
  assert.equal(a.node('#current-city').textContent, 'Detected City, Country');
});
test('remembered preset loads without requesting geolocation', async () => {
  const a = app({ selection: 'tokyo' }); await settle();
  assert.equal(a.detections, 0);
  assert.equal(a.node('#current-city').textContent, 'Tokyo, Japan');
});
test('failed preset request does not save the new selection', async () => {
  const a = app(); await settle();
  a.context.fetch = async () => ({ ok: false, status: 503 });
  a.node('#location-select').value = 'tokyo';
  await a.node('#location-form').listeners.submit({ preventDefault() {} });
  assert.match(a.node('#app-notice').textContent, /503/);
  a.node('#location-button').listeners.click();
  assert.equal(a.node('#location-select').value, 'current');
});
test('late location detection response cannot replace selected preset', async () => {
  let completeFirst;
  let calls = 0;
  const a = app({ fetch: async () => {
    if (++calls === 1) return new Promise(resolve => { completeFirst = resolve; });
    return { ok: true, json: async () => weather };
  } });
  await settle();
  a.node('#location-select').value = 'london';
  await a.node('#location-form').listeners.submit({ preventDefault() {} });
  completeFirst({ ok: true, json: async () => weather }); await settle();
  assert.equal(a.node('#current-city').textContent, 'London, United Kingdom');
  assert.equal(a.saved.length, 1);
});

test('UTC labels support negative, zero and fractional offsets', async () => {
  const a = app(); await settle();
  for (const [seconds, expected] of [[-18000, 'UTC-5'], [0, 'UTC+0'], [19800, 'UTC+5:30'], [20700, 'UTC+5:45'], [-12600, 'UTC-3:30']]) {
    assert.equal(vm.runInContext(`formatUtcOffset(${seconds})`, a.context), expected);
  }
  assert.equal(vm.runInContext('formatUtcOffset(undefined)', a.context), '');
});
