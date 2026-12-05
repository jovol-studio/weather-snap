const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
function setup(stored, blocked = false) {
  function node() {
    return { dataset: {}, attrs: {}, children: [], listeners: {}, open: false,
      textContent: '23', disabled: false,
      setAttribute(key, value) { this.attrs[key] = value; },
      append(...items) { this.children.push(...items); },
      replaceChildren() { this.children = []; },
      addEventListener(key, fn) { this.listeners[key] = fn; },
      showModal() { this.open = true; },
      close() { this.open = false; this.listeners.close?.(); },
      focus() {}, querySelector() { return { textContent: '23' }; },
    };
  }
  const nodes = Object.fromEntries(['.temperature', '#temperature-style-dialog', '#temperature-style-grid', '#temperature-style-close', '#save-button'].map(id => [id, node()]));
  const saved = [];
  const browserWindow = { addEventListener() {} };
  const document = { querySelector: id => nodes[id], createElement: node };
  vm.runInNewContext(fs.readFileSync('assets/temperature-styles.js', 'utf8'), {
    document,
    window: browserWindow,
    localStorage: { getItem() { if (blocked) throw Error(); return stored; }, setItem(...args) { if (blocked) throw Error(); saved.push(args); } },
  });
  return { document, browserWindow, nodes, saved, temp: nodes['.temperature'], dialog: nodes['#temperature-style-dialog'], grid: nodes['#temperature-style-grid'] };
}
test('picker has nine styles, uses live value, and persists chosen style', () => {
  const a = setup('serif');
  assert.equal(a.temp.dataset.temperatureStyle, 'serif');
  a.temp.listeners.dblclick();
  assert.equal(a.dialog.open, true);
  assert.equal(a.grid.children.length, 9);
  assert.equal(a.grid.children[3].attrs['aria-pressed'], 'true');
  assert.equal(a.grid.children[0].children[0].children[0].textContent, '23');
  a.grid.children[1].listeners.click();
  assert.equal(a.temp.dataset.temperatureStyle, 'bold');
  assert.equal(a.dialog.open, false);
  assert.deepEqual(a.saved, [['weather-snap-temperature-style', 'bold']]);
});
test('double tap opens picker but one tap or separated taps do not', () => {
  const a = setup();
  const tap = timeStamp => a.temp.listeners.pointerup({ pointerType: 'touch', timeStamp, clientX: 20, clientY: 20 });
  tap(100); assert.equal(a.dialog.open, false);
  tap(900); assert.equal(a.dialog.open, false);
  tap(1100); assert.equal(a.dialog.open, true);
});
test('keyboard works with blocked storage and export prevents opening', () => {
  const a = setup(null, true);
  assert.equal(a.temp.dataset.temperatureStyle, 'classic');
  a.nodes['#save-button'].disabled = true;
  a.temp.listeners.dblclick(); assert.equal(a.dialog.open, false);
  a.nodes['#save-button'].disabled = false;
  a.temp.listeners.keydown({ key: 'Enter', preventDefault() {} });
  assert.equal(a.dialog.open, true);
  a.grid.children[8].listeners.click();
  assert.equal(a.temp.dataset.temperatureStyle, 'italic');
});

test('glyph alignment compensates for font descenders and unit baseline independently', () => {
  const a = setup();
  const textNode = (textContent, baseline, fontSize) => ({
    textContent, style: {}, fontSize,
    getClientRects: () => [1],
    append(marker) { marker.getBoundingClientRect = () => ({ top: baseline }); },
  });
  const number = textNode('25', 100, '82px');
  const unit = textNode('°C', 100, '26.24px');
  const details = textNode('Feels like 27 °C', 94, '14px');
  a.nodes['.condition div > span'] = details;
  a.temp.style = {};
  a.temp.fontSize = '82px';
  a.temp.getClientRects = () => [1];
  a.temp.querySelector = selector => selector === '.degree' ? unit : number;
  a.browserWindow.getComputedStyle = node => ({ fontStyle: 'normal', fontWeight: '400', fontSize: node.fontSize, fontFamily: 'test' });
  for (const descent of [0, 1, 2, 12, 14, 3, 4, 5, 6]) {
    a.document.createElement = tag => tag === 'canvas' ? {
      getContext: () => ({ measureText: text => ({ actualBoundingBoxDescent: text === '25' ? descent : 2 }) }),
    } : { style: {}, setAttribute() {}, remove() {} };
    a.browserWindow.weatherSnapAlignTemperature();
    const shift = parseFloat(a.temp.style.top) * 82;
    const unitShift = parseFloat(unit.style.top) * 26.24;
    assert.ok(Math.abs(100 + descent + shift - 96) < .001);
    assert.ok(Math.abs(100 + 2 + shift + unitShift - 96) < .001);
  }
});
