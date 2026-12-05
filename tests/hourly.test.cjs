const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
function setup() {
  const node = () => ({ children: [], hidden: false, append(...items) { this.children.push(...items); }, replaceChildren() { this.children = []; }, querySelectorAll() { return []; } });
  const nodes = Object.fromEntries(['#hourly-section', '#hourly-rows', '#hourly-table', '#hourly-status', '#hourly-location'].map(id => [id, node()]));
  const times = Array.from({ length: 16 }, (_, i) => new Date(Date.UTC(2026, 11, 5, 22 + i)).toISOString().slice(0,16));
  const hourly = { time: times };
  for (const key of ['temperature_2m', 'apparent_temperature', 'weather_code', 'is_day', 'wind_speed_10m', 'precipitation', 'uv_index']) hourly[key] = Array(16).fill(0);
  hourly.precipitation[1] = 0.4;
  hourly.uv_index[2] = null;
  const iconPeriods = [];
  const context = { document: { querySelector: id => nodes[id], createElement: node }, window: {},
    renderedWeather: { hourly, current: { time: '2026-12-06T01:15' }, utc_offset_seconds: 28800 }, renderedLocation: {},
    locationLabel: () => 'Singapore', formatUtcOffset: () => 'UTC+8', formatTime: iso => iso.slice(11),
    translate: text => text, weatherIconType: (code, period) => { iconPeriods.push(period); return 'clear-night'; },
    weatherIconMarkup: () => '', weatherDescription: () => 'Clear night', centerWeatherIcon() {}, Intl, Date,
  };
  vm.runInNewContext(fs.readFileSync('assets/hourly.js','utf8'), context);
  return { nodes, context, iconPeriods };
}
test('hourly table includes 3 past hours, current hour and 12 future hours across midnight', () => {
  const a = setup(); const rows = a.nodes['#hourly-rows'].children;
  assert.equal(rows.length, 16);
  assert.equal(rows.filter(row => row.className === 'hourly-past').length, 3);
  assert.equal(rows[3].className, 'hourly-current');
  assert.equal(rows[0].children[0].children[1].textContent, '5 Dec');
  assert.equal(rows[3].children[0].children[1].textContent, '6 Dec');
  assert.equal(rows[15].children[0].children[0].textContent, '13:00');
  assert.equal(rows[1].children[3].children[2].textContent, 'Precipitation 0.4 mm');
  assert.equal(rows[2].children[3].children[1].textContent, 'UV index —');
  assert.equal(rows[0].children[2].children[0].textContent, '0 °C');
  assert.ok(a.iconPeriods.every(period => period === 0));
});
test('loading and missing hourly data clear old rows without hiding current weather', () => {
  const a = setup(); a.context.window.renderHourlyWeather('loading');
  assert.equal(a.nodes['#hourly-rows'].children.length, 0);
  assert.equal(a.nodes['#hourly-table'].hidden, true);
  assert.match(a.nodes['#hourly-status'].textContent, /Loading/);
  a.context.renderedWeather.hourly = {};
  a.context.window.renderHourlyWeather();
  assert.match(a.nodes['#hourly-status'].textContent, /unavailable/);
  assert.equal(a.context.renderedWeather.current.time, '2026-12-06T01:15');
});
