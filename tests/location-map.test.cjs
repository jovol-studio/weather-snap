const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
function setup(location) {
  const nodes = Object.fromEntries(['#location-map-section', '#location-map', '#location-map-label', '#location-map-link'].map(id => [id, {}]));
  let requests = 0;
  Object.defineProperty(nodes['#location-map'], 'src', { get() { return this.url; }, set(url) { this.url = url; requests++; } });
  const context = { document: { querySelector: id => nodes[id] }, window: {}, URL, URLSearchParams,
    renderedLocation: location, validLocation: loc => Number.isFinite(loc.latitude) && Number.isFinite(loc.longitude),
    locationLabel: loc => loc.name, translate: text => text,
  };
  vm.runInNewContext(fs.readFileSync('assets/location-map.js', 'utf8'), context);
  return { context, nodes, get requests() { return requests; } };
}
test('map marks selected coordinates and frames the surrounding suburb', () => {
  const a = setup({ latitude: -33.77, longitude: 151.08, name: 'Epping, NSW, Australia' });
  const url = new URL(a.nodes['#location-map'].src);
  assert.equal(url.origin, 'https://www.openstreetmap.org');
  assert.equal(url.searchParams.get('marker'), '-33.77,151.08');
  const [west, south, east, north] = url.searchParams.get('bbox').split(',').map(Number);
  assert.ok(west < 151.08 && east > 151.08 && south < -33.77 && north > -33.77);
  assert.equal(a.nodes['#location-map-label'].textContent, 'Epping, NSW, Australia');
  assert.equal(new URL(a.nodes['#location-map-link'].href).searchParams.get('mlat'), '-33.77');
});
test('changing location updates map, while renaming does not reload it', () => {
  const a = setup({ latitude: 0, longitude: 0, name: 'Coordinates' });
  assert.equal(a.requests, 1);
  a.context.renderedLocation.name = 'Detected suburb';
  a.context.window.renderLocationMap();
  assert.equal(a.requests, 1);
  assert.equal(a.nodes['#location-map'].title, 'Location map: Detected suburb');
  a.context.window.renderLocationMap('loading');
  assert.equal(a.nodes['#location-map-section'].hidden, true);
  a.context.renderedLocation = { latitude: 1.35, longitude: 103.82, name: 'Singapore' };
  a.context.window.renderLocationMap();
  assert.equal(a.requests, 2);
  assert.equal(a.nodes['#location-map-section'].hidden, false);
});
test('no location or failed weather hides the map instead of showing a stale marker', () => {
  const a = setup(null);
  assert.equal(a.requests, 0);
  assert.equal(a.nodes['#location-map-section'].hidden, true);
  a.context.renderedLocation = { latitude: 0, longitude: 0, name: 'Test' };
  a.context.window.renderLocationMap('error');
  assert.equal(a.nodes['#location-map-section'].hidden, true);
});
