const { test } = require('node:test');
const assert = require('node:assert/strict');
const filters = require('../assets/photo-filters.js');
const pixel = (style, rgb) => [...filters.apply(new Uint8ClampedArray([...rgb, 123]), style)];
test('black and white uses luminance, produces equal channels, and preserves alpha', () => {
  assert.deepEqual(pixel('black-white', [255, 0, 0]), [54, 54, 54, 123]);
  assert.deepEqual(pixel('black-white', [0, 255, 0]), [182, 182, 182, 123]);
});
test('brighter raises channel values by twenty percent and clips highlights', () => {
  assert.deepEqual(pixel('brighter', [100, 150, 250]), [120, 180, 255, 123]);
  assert.deepEqual(pixel('brighter', [0, 0, 0]), [0, 0, 0, 123]);
});
test('sepia uses the color matrix rather than an overlay', () => {
  assert.deepEqual(pixel('sepia', [100, 100, 100]), [135, 120, 94, 123]);
});
test('vivid boosts chroma and contrast while preserving neutral grays', () => {
  const rgb = pixel('vivid', [160, 90, 60]);
  assert.ok(rgb[0] - rgb[2] > 100);
  const gray = pixel('vivid', [100, 100, 100]);
  assert.equal(gray[0], gray[1]); assert.equal(gray[1], gray[2]); assert.equal(gray[3], 123);
});
test('existing overlay styles and invalid keys leave pixels untouched', () => {
  for (const style of ['original', 'dark', 'warm', 'toString', 'unknown']) {
    assert.deepEqual(pixel(style, [100, 150, 200]), [100, 150, 200, 123]);
    assert.equal(filters.css(style), 'none');
  }
});
test('export renders the supplied crop and processes every row in bounded strips', () => {
  const vm = require('node:vm'), fs = require('node:fs');
  const strips = [], writes = []; let draw;
  const canvas = { getContext() { return {
    drawImage(...args) { draw = args; },
    getImageData(x, y, width, height) {
      strips.push([x, y, width, height]);
      const data = new Uint8ClampedArray(width * height * 4);
      for (let i = 0; i < data.length; i += 4) data.set([100, 150, 200, 255], i);
      return { data };
    },
    putImageData(pixels, x, y) { assert.deepEqual([...pixels.data.slice(0, 4)], [120, 180, 240, 255]); writes.push(y); },
  }; }, toDataURL(type) { assert.equal(type, 'image/png'); return 'encoded-photo'; } };
  const context = vm.createContext({ document: {createElement: () => canvas} });
  vm.runInContext(fs.readFileSync('assets/photo-filters.js', 'utf8'), context);
  const image = {};
  assert.equal(context.weatherSnapPhotoFilters.render(image, 'brighter', {x: -20, y: -10, width: 60, height: 600}, 20, 300), 'encoded-photo');
  assert.deepEqual(draw, [image, -20, -10, 60, 600]);
  assert.deepEqual(strips, [[0, 0, 20, 128], [0, 128, 20, 128], [0, 256, 20, 44]]);
  assert.deepEqual(writes, [0, 128, 256]);
  assert.equal(canvas.width, 20); assert.equal(canvas.height, 300);
});
