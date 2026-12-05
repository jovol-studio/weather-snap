(() => {
  const temperature = document.querySelector('.temperature');
  const dialog = document.querySelector('#temperature-style-dialog');
  const grid = document.querySelector('#temperature-style-grid');
  const storageKey = 'weather-snap-temperature-style';
  const styles = [
    ['classic', 'Classic'], ['bold', 'Bold'], ['light', 'Light'],
    ['serif', 'Serif'], ['editorial', 'Editorial'], ['mono', 'Mono'],
    ['condensed', 'Condensed'], ['rounded', 'Rounded'], ['italic', 'Italic'],
  ];
  const translate = message => window.weatherSnapTranslate?.(message) ?? message;
  let selected = 'classic';
  let lastTap = null;
  try {
    const stored = localStorage.getItem(storageKey);
    if (styles.some(([id]) => id === stored)) selected = stored;
  } catch { /* Styles still work when storage is unavailable. */ }
  temperature.dataset.temperatureStyle = selected;

  // Measure glyph bottoms, not line boxes: fonts such as Georgia have descending numerals.
  function inkBottom(element, context) {
    const text = element.textContent;
    const font = window.getComputedStyle(element);
    context.font = `${font.fontStyle} ${font.fontWeight} ${font.fontSize} ${font.fontFamily}`;
    if ('fontStretch' in context) context.fontStretch = font.fontStretch;
    const descent = context.measureText(text).actualBoundingBoxDescent;
    if (!Number.isFinite(descent)) return null;
    const marker = document.createElement('span');
    marker.setAttribute('aria-hidden', 'true');
    marker.style.cssText = 'display:inline-block;width:0;height:0;padding:0;margin:0;border:0;vertical-align:baseline;';
    element.append(marker);
    const baseline = marker.getBoundingClientRect().top;
    marker.remove();
    return baseline + descent;
  }
  function alignTemperature() {
    if (!window.getComputedStyle || !temperature.getClientRects().length) return;
    const context = document.createElement('canvas').getContext('2d');
    if (!context) return;
    const number = temperature.querySelector('[data-celsius]');
    const unit = temperature.querySelector('.degree');
    const details = document.querySelector('.condition div > span');
    if (!details || !details.getClientRects().length) return;
    const previousTop = temperature.style.top;
    const previousUnitTop = unit.style.top;
    temperature.style.top = '0em';
    unit.style.top = '0em';
    const target = inkBottom(details, context);
    const numberBottom = inkBottom(number, context);
    const unitBottom = inkBottom(unit, context);
    if ([target, numberBottom, unitBottom].some(value => value === null)) {
      temperature.style.top = previousTop;
      unit.style.top = previousUnitTop;
      return;
    }
    // em offsets survive the export clone and its higher-resolution rendering.
    temperature.style.top = `${(target - numberBottom) / parseFloat(window.getComputedStyle(temperature).fontSize)}em`;
    unit.style.top = `${(numberBottom - unitBottom) / parseFloat(window.getComputedStyle(unit).fontSize)}em`;
  }
  window.weatherSnapAlignTemperature = alignTemperature;
  if (window.ResizeObserver) {
    const observer = new window.ResizeObserver(alignTemperature);
    observer.observe(temperature);
    observer.observe(document.querySelector('.condition'));
  }
  if (window.MutationObserver) {
    new window.MutationObserver(alignTemperature).observe(temperature.querySelector('[data-celsius]'), {
      attributes: true, attributeFilter: ['data-celsius'],
    });
  }
  document.fonts?.ready.then(alignTemperature);
  alignTemperature();

  function renderChoices() {
    grid.replaceChildren();
    const value = temperature.querySelector('[data-celsius]').textContent;
    for (const [id, label] of styles) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'temperature-style-option';
      button.setAttribute('aria-pressed', String(id === selected));
      button.setAttribute('aria-label', translate(label));
      const preview = document.createElement('span');
      preview.className = 'temperature-style-preview';
      preview.dataset.temperatureStyle = id;
      preview.setAttribute('aria-hidden', 'true');
      const number = document.createElement('span');
      number.textContent = value;
      const unit = document.createElement('span');
      unit.className = 'degree';
      unit.textContent = '°C';
      preview.append(number, unit);
      const name = document.createElement('span');
      name.className = 'temperature-style-name';
      name.textContent = translate(label);
      button.append(preview, name);
      button.addEventListener('click', () => {
        selected = id;
        temperature.dataset.temperatureStyle = id;
        alignTemperature();
        try { localStorage.setItem(storageKey, id); } catch { /* Optional storage. */ }
        dialog.close();
      });
      grid.append(button);
    }
  }
  function openStyles() {
    if (dialog.open || document.querySelector('#save-button').disabled) return;
    lastTap = null;
    renderChoices();
    dialog.showModal();
    dialog.scrollTop = 0;
  }
  temperature.addEventListener('dblclick', openStyles);
  temperature.addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      openStyles();
    }
  });
  temperature.addEventListener('pointerup', event => {
    if (event.pointerType === 'mouse') return;
    const tap = { time: event.timeStamp, x: event.clientX, y: event.clientY };
    if (lastTap && tap.time - lastTap.time <= 500 &&
        Math.hypot(tap.x - lastTap.x, tap.y - lastTap.y) <= 30) openStyles();
    else lastTap = tap;
  });
  temperature.addEventListener('pointercancel', () => { lastTap = null; });
  document.querySelector('#temperature-style-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => temperature.focus({ preventScroll: true }));
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right ||
        event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
  });
  window.addEventListener('weather-snap-language-change', () => {
    if (dialog.open) renderChoices();
    alignTemperature();
  });
})();
