const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const source = fs.readFileSync('assets/index.js', 'utf8');
const weather = {
  timezone: "Australia/Sydney",
  utc_offset_seconds: 39600,
  current: { time: '2026-12-03T15:15', temperature_2m: 24.6, apparent_temperature: 25,
    weather_code: 2, is_day: 1, relative_humidity_2m: 50, wind_speed_10m: 10, visibility: 16000, precipitation: 0 },
  daily: { sunset: ['2026-12-03T20:00'], uv_index_max: [5], weather_code: [2] },
};
function element() {
  const children = new Map();
  return { textContent: '', innerHTML: '', dataset: {}, style: {}, hidden: true, value: '', listeners: {},
    classList: { add() {}, remove() {} }, click() { this.clicked = true; }, open: false, childNodes: [], append(...nodes) { this.childNodes.push(...nodes); }, showModal() { this.open = true; }, close() { this.open = false; this.listeners.close?.(); },
    getBoundingClientRect() { return { width: 404, height: 404 }; },
    removeAttribute(name) { delete this[name]; }, setAttribute(name, value) { (this.attributes ||= {})[name] = value; }, focus() {}, addEventListener(type, fn) { this.listeners[type] = fn; },
    querySelectorAll() { return []; },
    querySelector(selector) { if (!children.has(selector)) children.set(selector, element()); return children.get(selector); },
  };
}
function memoryPhotoDatabase() {
  const records = new Map();
  function request(transaction, operation) {
    const result = {};
    queueMicrotask(() => {
      result.result = operation();
      result.onsuccess?.();
      transaction.oncomplete?.();
    });
    return result;
  }
  return {
    records,
    indexedDB: {
      open() {
        const opening = {};
        queueMicrotask(() => {
          opening.result = {
            objectStoreNames: { contains() { return true; } },
            transaction() {
              const transaction = {};
              transaction.objectStore = () => ({
                get(key) { return request(transaction, () => records.get(key)); },
                put(value, key) { return request(transaction, () => { records.set(key, value); }); },
                delete(key) { return request(transaction, () => { records.delete(key); }); },
              });
              return transaction;
            },
            close() {},
          };
          opening.onsuccess?.();
        });
        return opening;
      },
    },
  };
}
function app(options = {}) {
  const nodes = new Map();
  const node = (selector) => {
    if (selector.startsWith('#photo-style-choice-') || ['#share-app-button', '#share-app-label', '#share-app-status', '#share-app-link'].includes(selector)) {
      if (!nodes.has(selector)) nodes.set(selector, element());
      return nodes.get(selector);
    }
    if (!['#photo-style', '#photo-style-button', '#weather-legend', '#save-progress', '#photo-editor', '#photo-edit-trigger', '#photo-frame', '#photo-editor-image', '#photo-zoom', '#photo-zoom-value', '#photo-reset', '#photo-cancel', '#photo-apply', '#save-dialog', '#save-preview', '#share-photo', '#save-help', '#download-photo', '#save-close', '#condition-icon', '#refresh-button', '#refresh-photo-dialog', '#keep-photo-button', '#clear-photo-button', '#save-button', '#image-button', '#image-input', '#card-photo', '.current-card', '#info-button', '#info-dialog', '#info-close', '#location-button', '#location-dialog', '#location-select', '#location-form', '#location-cancel', '#current-city', '#app-notice', '.current-date', '.temperature [data-celsius]', '.condition [data-celsius]', '.condition strong', '.current-footer'].includes(selector)) return null;
    if (!nodes.has(selector)) nodes.set(selector, element());
    return nodes.get(selector);
  };
  const panels = [element(), element()];
  const requests = [], saved = [], alerts = [];
  const localRecords = options.localRecords || new Map();
  let detections = 0;
  const context = vm.createContext({ URL: options.URL || URL, URLSearchParams, Intl, Date, AbortController, setTimeout, clearTimeout,
    Blob, atob,
    FileReader: options.FileReader,
    Image: options.Image || class { naturalWidth = 100; naturalHeight = 100; async decode() {} },
    indexedDB: options.indexedDB,
    window: {
      isSecureContext: options.secure !== false,
      alert(message) { alerts.push(message); },
    },
    document: { createElement: element, querySelector: node, querySelectorAll: (s) => s === '[data-celsius]' ? [node('.temperature [data-celsius]'), node('.condition [data-celsius]')] : panels },
    localStorage: { removeItem(k) { if (options.storageBlocked) throw new Error('Storage blocked'); localRecords.delete(k); }, getItem() { if (["weather-snap-photo-fallback", "weather-snap-photo-style"].includes(arguments[0])) return localRecords.get(arguments[0]) || null; return arguments[0] === "weather-snap-selection" ? options.selection || null : JSON.stringify(options.saved || null); }, setItem(k, v) {
      if (options.storageBlocked) throw new Error('Storage blocked'); if (options.localQuota && v.length > options.localQuota) throw Object.assign(new Error('Full'), { name: 'QuotaExceededError' }); localRecords.set(k, v); if (k === "weather-snap-location") saved.push(JSON.parse(v));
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
  vm.runInContext(fs.readFileSync("assets/export-logo.js", "utf8"), context);
  vm.runInContext(fs.readFileSync("assets/photo-filters.js", "utf8"), context);
  vm.runInContext(`"use strict";\n${source}`, context);
  return { node, panels, requests, saved, alerts, context, get detections() { return detections; } };
}
const settle = () => new Promise((resolve) => setImmediate(resolve));

test('app sharing copies on desktop and restores the button after one second', async () => {
  const a = app(); await settle();
  a.context.location = { href: 'https://example.test/weather-snap/' };
  a.context.navigator.userAgent = 'Macintosh';
  let copied, reset, delay;
  a.context.navigator.clipboard = { async writeText(url) { copied = url; } };
  a.context.navigator.share = async () => { assert.fail('Desktop should copy'); };
  a.context.setTimeout = (callback, ms) => { reset = callback; delay = ms; };
  await a.node('#share-app-button').listeners.click();
  assert.equal(copied, a.context.location.href);
  assert.equal(a.node('#share-app-label').textContent, 'Link Copied');
  assert.equal(delay, 1000);
  reset();
  assert.equal(a.node('#share-app-label').textContent, 'Share this app');
  assert.equal(a.node('#share-app-button').disabled, false);
});

test('app sharing uses the iPhone share sheet and cancellation does not copy', async () => {
  const a = app(); await settle();
  a.context.location = { href: 'https://example.test/weather-snap/' };
  a.context.navigator.userAgent = 'iPhone';
  a.context.navigator.clipboard = { async writeText() { assert.fail('Should not copy'); } };
  let shared;
  a.context.navigator.share = async data => { shared = data; };
  await a.node('#share-app-button').listeners.click();
  assert.equal(shared.url, a.context.location.href);
  assert.equal(shared.title, 'WeatherSnap');
  a.context.navigator.share = async () => { throw { name: 'AbortError' }; };
  await a.node('#share-app-button').listeners.click();
  assert.equal(a.node('#share-app-label').textContent, 'Share this app');
  assert.equal(a.node('#share-app-button').disabled, false);
});

test('detected zero coordinates load and render current weather', async () => {
  const a = app(); await settle();
  assert.equal(a.node('#current-city').textContent, 'Detected City, Country');
  assert.equal(a.node('.temperature [data-celsius]').textContent, '25');
  assert.match(a.node('.current-date').textContent, /2026/);
  assert.match(a.node('.current-date').textContent, /3:15 PM UTC\+11$/);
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

test('background photo picker applies and replaces images, retaining the last photo on failure', async () => {
  const a = app(); await settle();
  const revoked = [];
  let sequence = 0;
  let fail = false;
  a.context.URL = class extends URL {
    static createObjectURL() { return `blob:photo-${++sequence}`; }
    static revokeObjectURL(url) { revoked.push(url); }
  };
  a.context.Image = class { async decode() { if (fail) throw new Error('Invalid image'); } };
  let alertMessage;
  a.context.window.alert = message => { alertMessage = message; };
  a.node('#image-button').listeners.click();
  assert.equal(a.node('#image-input').clicked, true);
  a.node('#image-input').files = [{}];
  await a.node('#image-input').listeners.change();
  assert.equal(a.node('#card-photo').src, 'blob:photo-1');
  assert.equal(a.node('#card-photo').hidden, false);
  await a.node('#image-input').listeners.change();
  assert.equal(a.node('#card-photo').src, 'blob:photo-2');
  assert.deepEqual(revoked, ['blob:photo-1']);
  fail = true;
  await a.node('#image-input').listeners.change();
  assert.equal(a.node('#card-photo').src, 'blob:photo-2');
  assert.match(alertMessage, /Could not open/);
  assert.deepEqual(revoked, ['blob:photo-1', 'blob:photo-3']);
  a.node('#image-input').files = [];
  await a.node('#image-input').listeners.change();
  assert.equal(a.node('#card-photo').src, 'blob:photo-2');
});

test('save exports a PNG, starts a named download and restores controls', async () => {
  const a = app({ selection: 'sydney' });
  a.context.window.weatherSnapTranslate = message => message === 'Sydney, Australia' ? '悉尼，澳洲' : message;
  await settle();
  assert.equal(a.node('#current-city').textContent, '悉尼，澳洲');
  a.context.document.fonts = { ready: Promise.resolve() };
  let download;
  a.context.document.body = { append(link) { download = link; } };
  a.context.document.createElement = () => ({ click() { this.clicked = true; }, remove() {} });
  a.context.URL = class extends URL {
    static createObjectURL() { return 'blob:export'; }
    static revokeObjectURL() {}
  };
  a.context.setTimeout = (callback, ms) => { assert.equal(ms, 60000); };
  let renderOptions;
  a.context.window.html2canvas = async (card, options) => {
    assert.equal(card, a.node('.current-card'));
    renderOptions = options;
    return { toBlob(callback, type) { assert.equal(type, 'image/png'); callback({}); } };
  };
  await a.node('#save-button').listeners.click();
  assert.equal(renderOptions.scale, 4096 / 404);
  assert.equal(renderOptions.canvas.width, 4096);
  assert.equal(renderOptions.canvas.height, 4096);
  assert.equal(download.href, 'blob:export');
  assert.match(download.download, /^weather-snap-sydney-australia-\d{17}\.png$/);
  assert.equal(download.clicked, true);
  assert.equal(a.node('#image-button').disabled, false);
  assert.equal(a.node('#location-button').disabled, false);
});

test('save failures show an error and release controls', async () => {
  const a = app(); await settle();
  let message;
  a.context.window.alert = value => { message = value; };
  await a.node('#save-button').listeners.click();
  assert.match(a.node('#save-help').textContent, /Could not save.*unavailable/);
  assert.equal(a.node('#save-progress').hidden, true);
  assert.equal(a.node('#save-dialog').open, true);
  assert.equal(a.node('#image-button').disabled, false);
  assert.equal(a.node('#location-button').disabled, false);
});

test('refresh clears the photo and reloads the selected preset without cached weather', async () => {
  const a = app({ selection: 'sydney' }); await settle();
  const revoked = [];
  a.context.URL = class extends URL {
    static createObjectURL() { return 'blob:background'; }
    static revokeObjectURL(url) { revoked.push(url); }
  };
  a.context.Image = class { async decode() {} };
  a.node('#image-input').files = [{}];
  await a.node('#image-input').listeners.change();
  let cache;
  a.context.fetch = async (url, options) => {
    cache = options.cache;
    assert.equal(new URL(url).searchParams.get('latitude'), '-33.8688');
    return { ok: true, json: async () => weather };
  };
  await a.node('#refresh-button').listeners.click();
  assert.equal(a.node('#refresh-photo-dialog').open, true);
  assert.equal(cache, undefined);
  await a.node('#clear-photo-button').listeners.click();
  assert.equal(a.node('#refresh-photo-dialog').open, false);
  assert.equal(cache, 'no-store');
  assert.equal(a.node('#card-photo').hidden, true);
  assert.equal(a.node('#card-photo').src, undefined);
  assert.deepEqual(revoked, ['blob:background']);
  assert.equal(a.node('#current-city').textContent, 'Sydney, Australia');
  assert.equal(a.detections, 0);
  assert.equal(a.node('#refresh-button').disabled, false);
});

test('refresh keeps the photo and saved copy when clearing is declined', async () => {
  const storage = memoryPhotoDatabase();
  const a = app({ indexedDB: storage.indexedDB, selection: 'sydney' }); await settle();
  await loadEditorPhoto(a);
  const requestsBeforeRefresh = a.requests.length;
  await a.node('#refresh-button').listeners.click();

  assert.equal(a.node('#refresh-photo-dialog').open, true);
  assert.equal(a.requests.length, requestsBeforeRefresh);
  await a.node('#keep-photo-button').listeners.click();
  assert.equal(a.node('#refresh-photo-dialog').open, false);
  assert.equal(a.requests.length, requestsBeforeRefresh + 1);
  assert.equal(a.node('#card-photo').hidden, false);
  assert.equal(a.node('#card-photo').src, 'blob:editor-photo');
  assert.equal(a.node('#photo-edit-trigger').hidden, false);
  assert.equal(storage.records.get('selected').name, 'photo.png');
});

test('refresh retries current location and rejects a pending photo', async () => {
  const a = app(); await settle();
  let finishDecode;
  a.context.Image = class { decode() { return new Promise(resolve => { finishDecode = resolve; }); } };
  const revoked = [];
  a.context.URL = class extends URL {
    static createObjectURL() { return 'blob:pending'; }
    static revokeObjectURL(url) { revoked.push(url); }
  };
  a.node('#image-input').files = [{}];
  const pending = a.node('#image-input').listeners.change();
  let maximumAge;
  a.context.navigator.geolocation.getCurrentPosition = (resolve, reject, options) => {
    maximumAge = options.maximumAge;
    resolve({ coords: { latitude: 0, longitude: 0 } });
  };
  await a.node('#refresh-button').listeners.click();
  finishDecode(); await pending;
  assert.equal(a.node('#refresh-photo-dialog').open, false);
  assert.equal(maximumAge, 0);
  assert.equal(a.node('#card-photo').hidden, true);
  assert.deepEqual(revoked, ['blob:pending']);
  assert.equal(a.node('#refresh-button').disabled, false);
});

test('city dropdown renders alphabetical continent groups and preserves every preset', async () => {
  const a = app(); await settle();
  const groups = a.node('#location-select').childNodes;
  assert.deepEqual(groups.map(group => group.label), ['Africa', 'Asia', 'Europe', 'North America', 'Oceania', 'South America']);
  const values = [];
  for (const group of groups) {
    const labels = group.childNodes.map(option => option.textContent);
    assert.deepEqual(labels, [...labels].sort((a, b) => a.localeCompare(b, 'en')));
    values.push(...group.childNodes.map(option => option.value));
  }
  assert.equal(values.length, 66);
  assert.equal(new Set(values).size, 66);
  for (const key of ['sydney', 'melbourne', 'brisbane', 'perth', 'adelaide', 'hongkong', 'singapore', 'london', 'newyork', 'tokyo']) {
    assert.ok(values.includes(key));
  }
});

test('weather icons follow condition codes and day/night, including safe unknown states', async () => {
  const a = app(); await settle();
  assert.ok(a.requests[0].searchParams.get('current').split(',').includes('is_day'));
  assert.equal(a.node('#condition-icon').dataset.weather, 'partly-cloudy-day');
  assert.equal(a.node('.current-card').dataset.weather, 'partly-cloudy-day');
  assert.equal(a.node('.current-card').dataset.period, 'day');
  const cases = [
    [0, 1, 'sunny'], [0, 0, 'clear-night'], [1, 1, 'partly-cloudy-day'], [1, 0, 'partly-cloudy-night'],
    [2, 1, 'partly-cloudy-day'], [2, 0, 'partly-cloudy-night'], [3, 0, 'cloudy'],
    [45, 1, 'fog'], [48, 0, 'fog'], [51, 1, 'drizzle'], [53, 1, 'drizzle'], [55, 0, 'drizzle'],
    [56, 1, 'freezing-rain'], [57, 0, 'freezing-rain'], [61, 1, 'light-rain'], [63, 0, 'rain'],
    [65, 1, 'heavy-rain'], [66, 0, 'freezing-rain'], [67, 1, 'freezing-rain'],
    [71, 1, 'snow'], [73, 0, 'snow'], [75, 1, 'snow'], [77, 1, 'snow'],
    [80, 0, 'light-rain'], [81, 1, 'rain'], [82, 0, 'heavy-rain'], [85, 1, 'snow'], [86, 0, 'snow'],
    [95, 0, 'thunderstorm'], [96, 1, 'thunderstorm-hail'], [97, 1, 'thunderstorm'], [99, 0, 'thunderstorm-hail'],
    [999, 1, 'unknown'], [null, 0, 'unknown'], [0, null, 'unknown'],
  ];
  for (const [code, isDay, expected] of cases) {
    vm.runInContext(`renderWeatherIcon(${code}, ${isDay})`, a.context);
    assert.equal(a.node('#condition-icon').dataset.weather, expected);
    assert.match(a.node('#condition-icon').innerHTML, /<(path|g|circle)/);
    assert.ok(!a.node('#condition-icon').innerHTML.includes('undefined'));
  }
  assert.equal(vm.runInContext('weatherDescription(0, 0)', a.context), 'Clear night');
  assert.equal(vm.runInContext('weatherDescription(65, 1)', a.context), 'Heavy rain');
});

test('nighttime weather response renders a moon instead of the daytime sun', async () => {
  const a = app({ selection: 'sydney', fetch: async () => ({ ok: true, json: async () => ({
    ...weather, current: { ...weather.current, weather_code: 0, is_day: 0 },
  }) }) }); await settle();
  assert.equal(a.node('#condition-icon').dataset.weather, 'clear-night');
  assert.equal(a.node('.condition strong').textContent, 'Clear night');
  assert.equal(a.node('.current-card').dataset.weather, 'clear-night');
  assert.equal(a.node('.current-card').dataset.period, 'night');
});

test('location lookup and displayed dates default to English', async () => {
  const a = app(); await settle();
  const lookup = a.requests.find(url => url.hostname === 'nominatim.openstreetmap.org');
  assert.equal(lookup.searchParams.get('accept-language'), 'en');
  assert.match(a.node('.current-date').textContent, /Thursday/);
  assert.match(a.node('.current-date').textContent, /Dec/);
});

function enableMobileExport(a) {
  a.context.window.matchMedia = () => ({ matches: true });
  a.context.File = class { constructor(parts, name, options) { this.name = name; this.type = options.type; } };
  const revoked = [];
  a.context.URL = class extends URL {
    static createObjectURL() { return 'blob:photo-preview'; }
    static revokeObjectURL(url) { revoked.push(url); }
  };
  return revoked;
}

test('mobile export prepares a photo and shares only after the Save photo tap', async () => {
  const a = app(); await settle();
  const revoked = enableMobileExport(a);
  let shared;
  a.context.navigator.canShare = ({ files }) => files[0].type === 'image/png';
  a.context.navigator.share = async data => { shared = data; };
  vm.runInContext('presentExport({}, "weather-snap-sydney-20261206012800000.png")', a.context);
  assert.equal(a.node('#save-dialog').open, true);
  assert.equal(a.node('#share-photo').hidden, false);
  assert.equal(a.node('#save-preview').src, 'blob:photo-preview');
  assert.equal(shared, undefined);
  await a.node('#share-photo').listeners.click();
  assert.equal(shared.files[0].name, 'weather-snap-sydney-20261206012800000.png');
  assert.equal(shared.files[0].type, 'image/png');
  assert.equal(a.node('#save-dialog').open, false);
  assert.deepEqual(revoked, ['blob:photo-preview']);
});

test('canceling the phone share menu keeps the preview without downloading', async () => {
  const a = app(); await settle(); enableMobileExport(a);
  a.context.navigator.canShare = () => true;
  a.context.navigator.share = async () => { throw Object.assign(new Error('Canceled'), { name: 'AbortError' }); };
  vm.runInContext('presentExport({}, "weather.png")', a.context);
  const instructions = a.node('#save-help').textContent;
  await a.node('#share-photo').listeners.click();
  assert.equal(a.node('#save-dialog').open, true);
  assert.equal(a.node('#save-help').textContent, instructions);
  assert.equal(a.node('#share-photo').disabled, false);
});

test('phones without file sharing show an image preview and manual-save instructions', async () => {
  const a = app(); await settle(); enableMobileExport(a);
  vm.runInContext('presentExport({}, "weather.png")', a.context);
  assert.equal(a.node('#save-dialog').open, true);
  assert.equal(a.node('#share-photo').hidden, true);
  assert.match(a.node('#save-help').textContent, /Touch and hold/);
});

test('export logo is embedded PNG data matching the app icon', async () => {
  const a = app(); await settle();
  assert.match(a.context.window.weatherSnapExportLogo, /^data:image\/png;base64,/);
  const png = Buffer.from(a.context.window.weatherSnapExportLogo.split(',')[1], 'base64');
  assert.deepEqual(png, fs.readFileSync('assets/icons/android-chrome-192x192.png'));
});

for (const orientation of ['none', 'landscape', 'portrait', 'square', 'framed', 'black-white', 'brighter', 'sepia', 'vivid']) {
  const withPhoto = orientation !== 'none';
  test(`export preserves embedded photo resolution and crop (${orientation})`, async () => {
    const a = app(); await settle();
    a.context.document.fonts = { ready: Promise.resolve() };
    a.context.document.body = { append() {} };
    a.context.document.createElement = () => ({ click() {}, remove() {} });
    a.context.URL = class extends URL {
      static createObjectURL() { return 'blob:local-image'; }
      static revokeObjectURL() {}
    };
    a.context.setTimeout = () => {};
    const photoData = a.context.window.weatherSnapExportLogo;
    if (withPhoto) {
      a.context.Image = class { async decode() {} };
      a.node('#image-input').files = [{ name: 'photo.png' }];
      await a.node('#image-input').listeners.change();
      a.node('#card-photo').decode = async () => {};
      a.context.FileReader = class {
        readAsDataURL(file) {
          assert.equal(file.name, 'photo.png');
          this.result = photoData;
          this.onload();
        }
      };
    }
    vm.runInContext(`photoStyle = '${{none: 'dark', landscape: 'original', portrait: 'vintage', square: 'cool', framed: 'warm', 'black-white': 'black-white', brighter: 'brighter', sepia: 'sepia', vivid: 'vivid'}[orientation]}'; weatherCard.dataset.photoStyle = photoStyle;`, a.context);
    if (orientation === 'framed') vm.runInContext('photoFraming = { zoom: 2, x: .25, y: .75 }', a.context);
    const filtered = ['black-white', 'brighter', 'sepia', 'vivid'].includes(orientation);
    let filterRendered = false;
    if (filtered) a.context.window.weatherSnapPhotoFilters.render = (image, style, crop, width, height) => {
      assert.equal(image.src, photoData);
      assert.equal(style, orientation);
      assert.equal(width, 4096); assert.equal(height, 4096);
      assert.deepEqual(JSON.parse(JSON.stringify(crop)), {x: 0, y: 0, width: 4096, height: 4096});
      filterRendered = true;
      return 'data:image/png;base64,filtered';
    };
    let exportFinished = false;
    a.context.window.html2canvas = async (card, options) => {
      const actions = { replaceChildren(brand) { this.brand = brand; } };
      const photo = {
        hidden: !withPhoto, src: 'blob:local-image', style: {},
        naturalWidth: orientation === "portrait" ? 2000 : 4000, naturalHeight: orientation === "landscape" ? 2000 : 4000,
        getBoundingClientRect: () => ({ width: 404, height: 404 }), async decode() {},
      };
      const clone = {
        style: {}, dataset: {}, classList: { add() {} }, querySelectorAll: () => [],
        querySelector: selector => selector === '.card-actions' ? actions : photo,
      };
      await options.onclone({
        querySelector: () => clone,
        createElement: () => ({ style: {}, children: [], append(...children) { this.children.push(...children); }, async decode() {} }),
      });
      assert.equal(actions.brand.children[0].src, a.context.window.weatherSnapExportLogo);
      assert.equal(clone.dataset.photoStyle, a.node('.current-card').dataset.photoStyle);
      if (withPhoto) {
        assert.equal(photo.src, filtered ? 'data:image/png;base64,filtered' : photoData);
        if (filtered) assert.equal(photo.style.filter, 'none');
        assert.equal(photo.naturalWidth, orientation === 'portrait' ? 2000 : 4000);
        assert.equal(photo.style.width, ['landscape', 'framed'].includes(orientation) ? '808px' : '404px');
        assert.equal(photo.style.height, ['portrait', 'framed'].includes(orientation) ? '808px' : '404px');
        assert.equal(photo.style.left, orientation === 'framed' ? '-101px' : orientation === 'landscape' ? '-202px' : '0px');
        assert.equal(photo.style.top, orientation === 'framed' ? '-303px' : orientation === 'portrait' ? '-202px' : '0px');
        assert.equal(photo.style.backgroundImage, undefined);
      }
      return { toBlob(callback) { exportFinished = true; callback({}); } };
    };
    await a.node('#save-button').listeners.click();
    assert.equal(exportFinished, true);
    assert.equal(filterRendered, filtered);
  });
}

async function loadEditorPhoto(a) {
  a.context.Image = class { naturalWidth = 4000; naturalHeight = 2000; async decode() {} };
  a.context.URL = class extends URL {
    static createObjectURL() { return 'blob:editor-photo'; }
    static revokeObjectURL() {}
  };
  a.node('#image-input').files = [{ name: 'photo.png' }];
  await a.node('#image-input').listeners.change();
}

test('background photo is restored after reopening and refresh removes its saved copy', async () => {
  const storage = memoryPhotoDatabase();
  const a = app({ indexedDB: storage.indexedDB }); await settle();
  await loadEditorPhoto(a);
  assert.equal(storage.records.get('selected').name, 'photo.png');

  const b = app({
    indexedDB: storage.indexedDB,
    URL: class extends URL {
      static createObjectURL() { return 'blob:restored-photo'; }
      static revokeObjectURL() {}
    },
  });
  await settle();
  assert.equal(b.node('#card-photo').src, 'blob:restored-photo');
  assert.equal(b.node('#photo-edit-trigger').hidden, false);

  await b.node('#refresh-button').listeners.click();
  await b.node('#clear-photo-button').listeners.click();
  assert.equal(storage.records.has('selected'), false);

  const c = app({ indexedDB: storage.indexedDB }); await settle();
  assert.equal(c.node('#card-photo').hidden, true);
});

test('photo framing opens only for a photo and applies, cancels and resets edits', async () => {
  const a = app(); await settle();
  a.node('#photo-edit-trigger').listeners.dblclick();
  assert.equal(a.node('#photo-editor').open, false);
  await loadEditorPhoto(a);
  assert.equal(a.node('#photo-edit-trigger').hidden, false);
  a.node('#photo-edit-trigger').listeners.dblclick();
  assert.equal(a.node('#photo-editor').open, true);
  a.node('#photo-zoom').value = '2';
  a.node('#photo-zoom').listeners.input();
  assert.equal(a.node('#photo-editor-image').style.transform, 'scale(2)');
  assert.equal(a.node('#card-photo').style.transform, 'scale(1)');
  a.node('#photo-apply').listeners.click();
  assert.equal(a.node('#card-photo').style.transform, 'scale(2)');
  assert.equal(a.node('#photo-editor').open, false);
  a.node('#photo-edit-trigger').listeners.dblclick();
  a.node('#photo-reset').listeners.click();
  a.node('#photo-cancel').listeners.click();
  assert.equal(a.node('#card-photo').style.transform, 'scale(2)');
  a.node('#photo-edit-trigger').listeners.dblclick();
  assert.equal(a.node('#photo-zoom').value, '2');
  a.node('#photo-reset').listeners.click();
  a.node('#photo-apply').listeners.click();
  assert.equal(a.node('#card-photo').style.transform, 'scale(1)');
  assert.equal(a.node('#card-photo').style.objectPosition, '50% 50%');
});

test('mobile double tap opens framing; dragging clamps the photo to the frame', async () => {
  const a = app(); await settle(); await loadEditorPhoto(a);
  const trigger = a.node('#photo-edit-trigger');
  trigger.listeners.pointerup({ pointerType: 'touch', timeStamp: 1000, clientX: 100, clientY: 100 });
  assert.equal(a.node('#photo-editor').open, false);
  trigger.listeners.pointerup({ pointerType: 'touch', timeStamp: 1550, clientX: 132, clientY: 120 });
  assert.equal(a.node('#photo-editor').open, true);
  const frame = a.node('#photo-frame');
  frame.setPointerCapture = () => {};
  frame.listeners.pointerdown({ button: 0, pointerId: 1, clientX: 0, clientY: 0 });
  frame.listeners.pointermove({ pointerId: 1, clientX: 1000, clientY: 1000 });
  assert.equal(a.node('#photo-editor-image').style.objectPosition, '0% 50%');
  frame.listeners.pointermove({ pointerId: 1, clientX: -1000, clientY: -1000 });
  assert.equal(a.node('#photo-editor-image').style.objectPosition, '100% 50%');
  frame.listeners.pointerup({ pointerId: 1 });
  a.node('#photo-apply').listeners.click();
  assert.equal(a.node('#card-photo').style.objectPosition, '100% 50%');
  await a.node('#refresh-button').listeners.click();
  await a.node('#clear-photo-button').listeners.click();
  assert.equal(trigger.hidden, true);
  assert.equal(a.node('#card-photo').style.objectPosition, '50% 50%');
});

test('mobile double-click detail also opens photo framing', async () => {
  const a = app(); await settle(); await loadEditorPhoto(a);
  const trigger = a.node('#photo-edit-trigger');
  trigger.listeners.click({ detail: 1 });
  assert.equal(a.node('#photo-editor').open, false);
  trigger.listeners.click({ detail: 2 });
  assert.equal(a.node('#photo-editor').open, true);
});

test('language toggle translates content, updates its label and persists the selection', () => {
  const title = { dataset: { i18n: 'About WeatherSnap' }, textContent: 'About WeatherSnap' };
  const attributes = {};
  const events = [];
  const toggle = {
    listeners: {},
    setAttribute(name, value) { attributes[name] = value; },
    addEventListener(type, listener) { this.listeners[type] = listener; },
  };
  let storedLanguage = null;
  const context = vm.createContext({
    Event,
    document: {
      documentElement: {},
      querySelector(selector) { return selector === '#language-toggle' ? toggle : null; },
      querySelectorAll(selector) { return selector === '[data-i18n]' ? [title] : []; },
    },
    localStorage: {
      getItem() { return storedLanguage; },
      setItem(key, value) { storedLanguage = value; },
    },
    window: { dispatchEvent(event) { events.push(event.type); } },
  });
  vm.runInContext(fs.readFileSync('assets/i18n.js', 'utf8'), context);

  assert.equal(title.textContent, 'About WeatherSnap');
  toggle.listeners.click();
  assert.equal(context.window.weatherSnapLanguage, 'zh-Hant');
  assert.equal(title.textContent, '關於 WeatherSnap');
  assert.equal(attributes['aria-label'], '切換至英文');
  assert.equal(context.window.weatherSnapTranslate('Loading weather for Accra...'), '正在載入阿克拉的天氣…');
  assert.equal(storedLanguage, 'zh-Hant');
  assert.deepEqual(events, ['weather-snap-language-change']);

  toggle.listeners.click();
  assert.equal(context.window.weatherSnapLanguage, 'en');
  assert.equal(title.textContent, 'About WeatherSnap');
  assert.equal(attributes['aria-label'], 'Switch to Traditional Chinese');
  assert.equal(storedLanguage, 'en');
});

for (const cancel of [false, true]) {
  test(`save opens immediately and ${cancel ? 'closing cancels delivery' : 'shows preview after rendering'}`, async () => {
    const a = app(); await settle(); enableMobileExport(a);
    a.context.document.fonts = { ready: Promise.resolve() };
    a.node('.current-footer').hidden = false;
    const frames = [];
    a.context.window.requestAnimationFrame = callback => frames.push(callback);
    let finishRender;
    a.context.window.html2canvas = () => new Promise(resolve => { finishRender = resolve; });
    const saving = a.node('#save-button').listeners.click();
    assert.equal(a.node('#save-dialog').open, true);
    assert.equal(a.node('#save-progress').hidden, false);
    assert.equal(a.node('#save-preview').hidden, true);
    assert.equal(a.node('#download-photo').hidden, true);
    assert.equal(a.node('#share-photo').hidden, true);
    assert.equal(finishRender, undefined);
    frames.shift()();
    frames.shift()();
    await settle();
    if (cancel) a.node('#save-dialog').close();
    finishRender({ toBlob(callback) { callback({}); } });
    await saving;
    assert.equal(a.node('#save-progress').hidden, true);
    assert.equal(a.node('#save-dialog').open, !cancel);
    assert.equal(a.node('#save-preview').hidden, cancel);
    assert.equal(a.node('#save-button').disabled, false);
  });
}

test('icon centering uses the complete artwork bounds on both axes', () => {
  const a = app();
  let transform;
  a.context.testIcon = { firstElementChild: {
    removeAttribute() {},
    getBBox() { return { x: 8, y: -5, width: 88, height: 71 }; },
    setAttribute(name, value) { if (name === 'transform') transform = value; },
  } };
  vm.runInContext('centerWeatherIcon(testIcon)', a.context);
  assert.equal(transform, 'translate(-2,19.5)');
});

for (const suburb of ['Eastwood', 'Epping']) {
  test(`current location prefers ${suburb} over Sydney without changing forecast coordinates`, async () => {
    const a = app({ fetch: async url => ({ ok: true, json: async () => String(url).includes('/reverse')
      ? { address: { suburb, neighbourhood: 'Smaller neighbourhood', city: 'Sydney', country: 'Australia' } }
      : weather }) });
    await settle();
    assert.equal(a.node('#current-city').textContent, `${suburb}, Australia`);
    const lookup = a.requests.find(url => url.pathname === '/reverse');
    assert.equal(lookup.searchParams.get('zoom'), '14');
    assert.equal(lookup.searchParams.get('layer'), 'address');
    assert.equal(lookup.searchParams.get('accept-language'), 'en');
    assert.equal(a.requests[0].searchParams.get('latitude'), '0');
    assert.equal(a.requests[0].searchParams.get('longitude'), '0');
  });
}
test('current location falls back to a neighbourhood when no suburb is available', async () => {
  const a = app({ fetch: async url => ({ ok: true, json: async () => String(url).includes('/reverse')
    ? { address: { neighbourhood: 'Local neighbourhood', city: 'City', country: 'Country' } }
    : weather }) });
  await settle();
  assert.equal(a.node('#current-city').textContent, 'Local neighbourhood, Country');
});

test('unreadable saved photo silently keeps the default background', async () => {
  const storage = memoryPhotoDatabase();
  storage.records.set('selected', { name: 'unreadable.png' });
  const revoked = [];
  const a = app({ indexedDB: storage.indexedDB,
    Image: class { async decode() { throw new Error('Unreadable photo'); } },
    URL: class extends URL {
      static createObjectURL() { return 'blob:unreadable'; }
      static revokeObjectURL(url) { revoked.push(url); }
    },
  });
  await settle();
  assert.equal(a.node('#card-photo').hidden, true);
  assert.equal(a.node('#photo-edit-trigger').hidden, true);
  assert.deepEqual(a.alerts, []);
  assert.deepEqual(revoked, ['blob:unreadable']);
});

for (const [address, expected] of [
  [{ state: 'New South Wales' }, 'NSW'],
  [{ state: 'Victoria' }, 'VIC'],
  [{ 'ISO3166-2-lvl4': 'AU-NSW' }, 'NSW'],
]) {
  test(`detected Epping includes its Australian state (${JSON.stringify(address)})`, async () => {
    const a = app({ fetch: async url => ({ ok: true, json: async () => String(url).includes('/reverse')
      ? { address: { suburb: 'Epping', country: 'Australia', country_code: 'au', ...address } }
      : weather }) });
    await settle();
    assert.equal(a.node('#current-city').textContent, `Epping, ${expected}, Australia`);
    assert.equal(a.saved.at(-1).state, expected);
  });
}

test('photo storage failure keeps the selected photo without an alert', async () => {
  const a = app({ indexedDB: { open() { throw new Error('Storage unavailable'); } } });
  await settle();
  await loadEditorPhoto(a);
  assert.equal(a.node('#card-photo').hidden, false);
  assert.equal(a.node('#photo-edit-trigger').hidden, false);
  assert.deepEqual(a.alerts, []);
});

function failingPhotoDatabase() {
  return { open() { throw Object.assign(new Error('The operation failed for reasons unrelated to the database itself'), { name: 'UnknownError' }); } };
}
class PhotoFileReader {
  readAsDataURL(file) {
    file.arrayBuffer().then(bytes => {
      this.result = `data:${file.type};base64,${Buffer.from(bytes).toString('base64')}`;
      this.onload();
    });
  }
}
async function chooseBlob(a, contents = 'original full resolution bytes') {
  a.node('#image-input').files = [new Blob([contents], { type: 'image/png' })];
  await a.node('#image-input').listeners.change();
}
test('Firefox UnknownError falls back to original photo bytes and restores across reopen', async () => {
  const localRecords = new Map();
  const captured = [];
  const options = { localRecords, indexedDB: failingPhotoDatabase(), FileReader: PhotoFileReader,
    URL: class extends URL {
      static createObjectURL(blob) { captured.push(blob); return 'blob:fallback'; }
      static revokeObjectURL() {}
    },
  };
  const a = app(options); await settle();
  await chooseBlob(a);
  assert.equal(a.node('#card-photo').hidden, false);
  assert.ok(localRecords.get('weather-snap-photo-fallback').includes('data:image/png;base64,'));
  const b = app(options); await settle();
  assert.equal(b.node('#card-photo').hidden, false);
  assert.equal(await captured.at(-1).text(), 'original full resolution bytes');
  assert.deepEqual(b.alerts, []);
  await b.node('#refresh-button').listeners.click();
  await b.node('#clear-photo-button').listeners.click();
  const c = app(options); await settle();
  assert.equal(c.node('#card-photo').hidden, true);
  assert.deepEqual(b.alerts, []);
});
test('healthy database replaces an older fallback and remains compatible with original records', async () => {
  const storage = memoryPhotoDatabase();
  const localRecords = new Map([['weather-snap-photo-fallback', JSON.stringify({ dataURL: 'data:image/png;base64,b2xk' })]]);
  const a = app({ indexedDB: storage.indexedDB, localRecords }); await settle();
  await chooseBlob(a, 'new photo');
  assert.equal(await storage.records.get('selected').text(), 'new photo');
  assert.equal(localRecords.has('weather-snap-photo-fallback'), false);
});
test('full fallback storage stays silent and does not restore an older photo', async () => {
  const localRecords = new Map([['weather-snap-photo-fallback', JSON.stringify({ dataURL: 'data:image/png;base64,b2xk' })]]);
  const options = { indexedDB: failingPhotoDatabase(), localRecords, localQuota: 40, FileReader: PhotoFileReader };
  const a = app(options); await settle();
  await chooseBlob(a, 'a new photo that exceeds the simulated fallback quota');
  assert.equal(a.node('#card-photo').hidden, false);
  assert.deepEqual(a.alerts, []);
  const b = app(options); await settle();
  assert.equal(b.node('#card-photo').hidden, true);
  assert.deepEqual(b.alerts, []);
});

for (const preset of ['original', 'dark', 'soft', 'warm', 'cool', 'vintage', 'black-white', 'brighter', 'sepia', 'vivid']) {
  test(`photo style ${preset} previews, applies and persists`, async () => {
    const localRecords = new Map();
    const a = app({ localRecords }); await settle(); await loadEditorPhoto(a);
    assert.equal(a.node('#photo-style-button').disabled, false);
    a.node('#photo-style-button').listeners.click();
    assert.equal(a.node('#photo-editor').open, true);
    a.node(`#photo-style-choice-${preset}`).listeners.click();
    for (const style of ['original', 'dark', 'soft', 'warm', 'cool', 'vintage', 'black-white', 'brighter', 'sepia', 'vivid']) {
      assert.equal(a.node(`#photo-style-choice-${style}`).attributes['aria-pressed'], String(style === preset));
      assert.equal(a.node(`#photo-style-choice-${style}`).querySelector('img').src, 'blob:editor-photo');
      assert.equal(a.node(`#photo-style-choice-${style}`).querySelector('img').style.filter, a.context.window.weatherSnapPhotoFilters.css(style));
    }
    assert.equal(a.node('#photo-frame').dataset.photoStyle, preset);
    assert.equal(a.node('#photo-editor-image').style.filter, a.context.window.weatherSnapPhotoFilters.css(preset));
    assert.equal(a.node('.current-card').dataset.photoStyle, 'dark');
    a.node('#photo-apply').listeners.click();
    assert.equal(a.node('.current-card').dataset.photoStyle, preset);
    assert.equal(a.node('#card-photo').style.filter, a.context.window.weatherSnapPhotoFilters.css(preset));
    assert.equal(localRecords.get('weather-snap-photo-style'), preset);
    const b = app({ localRecords }); await settle();
    assert.equal(b.node('.current-card').dataset.photoStyle, preset);
  });
}
test('photo style cancellation and reset leave committed settings intact until Apply', async () => {
  const localRecords = new Map([['weather-snap-photo-style', 'warm']]);
  const a = app({ localRecords }); await settle(); await loadEditorPhoto(a);
  a.node('#photo-style-button').listeners.click();
  a.node('#photo-style-choice-original').listeners.click();
  a.node('#photo-cancel').listeners.click();
  assert.equal(a.node('.current-card').dataset.photoStyle, 'warm');
  a.node('#photo-style-button').listeners.click();
  assert.equal(a.node('#photo-style-choice-warm').attributes['aria-pressed'], 'true');
  a.node('#photo-reset').listeners.click();
  assert.equal(a.node('#photo-frame').dataset.photoStyle, 'dark');
  assert.equal(localRecords.get('weather-snap-photo-style'), 'warm');
  a.node('#photo-apply').listeners.click();
  assert.equal(a.node('.current-card').dataset.photoStyle, 'dark');
});
test('unknown stored photo styles fall back; blocked storage still allows Apply', async () => {
  const a = app({ storageBlocked: true, localRecords: new Map([['weather-snap-photo-style', 'invalid']]) });
  await settle(); await loadEditorPhoto(a);
  assert.equal(a.node('.current-card').dataset.photoStyle, 'dark');
  a.node('#photo-style-button').listeners.click();
  a.node('#photo-style-choice-original').listeners.click();
  a.node('#photo-apply').listeners.click();
  assert.equal(a.node('.current-card').dataset.photoStyle, 'original');
});

async function pinchEditor() {
  const a = app(); await settle(); await loadEditorPhoto(a);
  a.node('#photo-style-button').listeners.click();
  const frame = a.node('#photo-frame');
  frame.setPointerCapture = () => {};
  const point = (type, id, x, y = 202) => frame.listeners[type]({ button: 0, pointerType: 'touch', pointerId: id, clientX: x, clientY: y });
  const framing = () => JSON.parse(vm.runInContext('JSON.stringify(draftFraming)', a.context));
  return { a, frame, point, framing };
}
test('pinch zoom anchors between the fingers and synchronizes slider without committing until Apply', async () => {
  const { a, point, framing } = await pinchEditor();
  point('pointerdown', 1, 152); point('pointerdown', 2, 252);
  point('pointermove', 1, 52); point('pointermove', 2, 352);
  const result = framing();
  assert.ok(Math.abs(result.zoom - 3) < 1e-10);
  assert.ok(Math.abs(result.x - .5) < 1e-10);
  assert.ok(Math.abs(result.y - .5) < 1e-10);
  assert.equal(Number(a.node('#photo-zoom').value), 3);
  assert.equal(a.node('#photo-zoom-value').textContent, '300%');
  assert.equal(a.node('#card-photo').style.transform, 'scale(1)');
  a.node('#photo-apply').listeners.click();
  assert.equal(a.node('#card-photo').style.transform, 'scale(3)');
});
test('pinch respects zoom limits and immediately responds when direction reverses', async () => {
  const { point, framing } = await pinchEditor();
  point('pointerdown', 1, 152); point('pointerdown', 2, 252);
  point('pointermove', 2, 2000); assert.equal(framing().zoom, 4);
  point('pointermove', 2, 1800); assert.ok(framing().zoom < 4);
  point('pointermove', 2, 160); assert.equal(framing().zoom, 1);
  for (const value of Object.values(framing())) assert.ok(Number.isFinite(value));
});
test('pinch can transition to one-finger dragging without a jump and ignores a third finger', async () => {
  const { point, framing } = await pinchEditor();
  point('pointerdown', 1, 152); point('pointerdown', 2, 252);
  point('pointermove', 2, 352);
  const before = framing();
  point('pointerdown', 3, 400); point('pointermove', 3, 800); point('pointerup', 3, 800);
  assert.deepEqual(framing(), before);
  point('pointerup', 2, 352); point('pointermove', 1, 152);
  assert.deepEqual(framing(), before);
  point('pointermove', 1, 172);
  assert.equal(framing().zoom, before.zoom);
  assert.ok(framing().x < before.x);
});
test('Cancel, Reset, and slider changes clear pinch state; coincident fingers remain safe', async () => {
  const { a, point, framing } = await pinchEditor();
  point('pointerdown', 1, 152); point('pointerdown', 2, 152);
  point('pointermove', 2, 152);
  assert.equal(framing().zoom, 1);
  point('pointermove', 2, 252); point('pointermove', 2, 352);
  a.node('#photo-cancel').listeners.click();
  a.node('#photo-style-button').listeners.click();
  point('pointermove', 2, 1000);
  assert.equal(framing().zoom, 1);
  point('pointerdown', 1, 152); point('pointerdown', 2, 252);
  point('pointermove', 2, 352);
  a.node('#photo-reset').listeners.click();
  point('pointermove', 2, 1000); assert.equal(framing().zoom, 1);
  point('pointerdown', 1, 152); point('pointerdown', 2, 252);
  a.node('#photo-zoom').value = '1.5'; a.node('#photo-zoom').listeners.input();
  point('pointermove', 2, 1000); assert.equal(framing().zoom, 1.5);
});
for (const ending of ['pointercancel', 'lostpointercapture']) {
  test(`${ending} removes stale touch pointers`, async () => {
    const { point, framing } = await pinchEditor();
    point('pointerdown', 1, 152); point('pointerdown', 2, 252);
    point(ending, 2, 252);
    const before = framing(); point('pointermove', 2, 1000);
    assert.deepEqual(framing(), before);
    point('pointermove', 1, 172);
    assert.equal(framing().zoom, 1);
    assert.ok(framing().x < before.x);
  });
}
