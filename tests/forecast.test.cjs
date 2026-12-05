const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
function setup(missing = false) {
  const node = () => ({ children: [], listeners: {}, hidden: false, open: false,
    append(...children) { this.children.push(...children); }, replaceChildren() { this.children = []; },
    querySelectorAll() { return []; }, addEventListener(type, fn) { this.listeners[type] = fn; },
    showModal() { this.open = true; }, close() { this.open = false; this.listeners.close?.(); }, focus() {},
  });
  const nodes = Object.fromEntries(['#forecast-dialog', '#forecast-rows', '#forecast-location', '#forecast-status', '#forecast-table', '#forecast-close'].map(id => [id, node()]));
  const footer = node();
  const daily = { time: Array.from({ length: 8 }, (_, i) => `2026-12-${String(i + 6).padStart(2, '0')}`) };
  for (const key of ['weather_code', 'temperature_2m_max', 'temperature_2m_min', 'wind_speed_10m_max', 'uv_index_max', 'precipitation_sum']) daily[key] = Array.from({ length: 8 }, (_, i) => i);
  daily.precipitation_sum[1] = 0.4;
  daily.uv_index_max[2] = null;
  const context = { document: { querySelector: id => nodes[id], createElement: node },
    window: { addEventListener() {} }, currentFooter: footer, savingCard: false,
    renderedWeather: { daily: missing ? {} : daily }, renderedLocation: {},
    locationLabel: () => 'Sydney, Australia', translate: text => text,
    weatherIconMarkup: () => '', weatherIconType: () => 'rain', weatherDescription: () => 'Rain', centerWeatherIcon() {},
    Intl, Date,
  };
  vm.runInNewContext(fs.readFileSync('assets/forecast.js', 'utf8'), context);
  return { nodes, footer, context };
}
test('seven forecast rows start tomorrow and preserve zero, decimals and unavailable values', () => {
  const a = setup(); a.footer.listeners.dblclick();
  const rows = a.nodes['#forecast-rows'].children;
  assert.equal(a.nodes['#forecast-dialog'].open, true);
  assert.equal(rows.length, 7);
  assert.equal(rows[0].children[0].children[1].textContent, '7 Dec');
  assert.equal(rows[6].children[0].children[1].textContent, '13 Dec');
  assert.equal(rows[0].children[2].children[0].textContent, '1 °C');
  assert.equal(rows[0].children[3].children[2].textContent, 'Precipitation 0.4 mm');
  assert.equal(rows[1].children[3].children[1].textContent, 'UV index —');
});
test('mobile double tap opens forecast and keyboard works after closing', () => {
  const a = setup();
  const tap = timeStamp => a.footer.listeners.pointerup({ pointerType: 'touch', timeStamp, clientX: 10, clientY: 10 });
  tap(100); assert.equal(a.nodes['#forecast-dialog'].open, false);
  tap(300); assert.equal(a.nodes['#forecast-dialog'].open, true);
  a.nodes['#forecast-close'].listeners.click();
  assert.equal(a.nodes['#forecast-dialog'].open, false);
  a.footer.listeners.keydown({ key: 'Enter', preventDefault() {} });
  assert.equal(a.nodes['#forecast-dialog'].open, true);
});
test('missing forecast shows a recovery message rather than fabricated rows', () => {
  const a = setup(true); a.footer.listeners.dblclick();
  assert.equal(a.nodes['#forecast-table'].hidden, true);
  assert.equal(a.nodes['#forecast-status'].hidden, false);
  assert.match(a.nodes['#forecast-status'].textContent, /Refresh/);
});
