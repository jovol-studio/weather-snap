/* Matching CSS previews and export pixel transforms. Only the photo is filtered. */
(function (root) {
  'use strict';
  const cssFilters = {
    'black-white': 'grayscale(1)',
    brighter: 'brightness(1.2)',
    sepia: 'sepia(1)',
    vivid: 'saturate(1.4) contrast(1.08)',
  };
  const clamp = value => Math.max(0, Math.min(255, value));
  function apply(data, style) {
    if (!Object.hasOwn(cssFilters, style)) return data;
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i], g = data[i + 1], b = data[i + 2];
      if (style === 'black-white') {
        const gray = .2126 * r + .7152 * g + .0722 * b;
        data[i] = data[i + 1] = data[i + 2] = gray;
      } else if (style === 'brighter') {
        data[i] = r * 1.2; data[i + 1] = g * 1.2; data[i + 2] = b * 1.2;
      } else if (style === 'sepia') {
        data[i] = .393 * r + .769 * g + .189 * b;
        data[i + 1] = .349 * r + .686 * g + .168 * b;
        data[i + 2] = .272 * r + .534 * g + .131 * b;
      } else {
        // CSS saturate() uses the Filter Effects luminance coefficients.
        const gray = .213 * r + .715 * g + .072 * b;
        for (let c = 0; c < 3; c++) {
          const saturated = clamp(gray + 1.4 * (data[i + c] - gray));
          data[i + c] = (saturated - 127.5) * 1.08 + 127.5;
        }
      }
    }
    return data;
  }
  function render(image, style, crop, width, height) {
    const canvas = document.createElement('canvas');
    canvas.width = width; canvas.height = height;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    context.drawImage(image, crop.x, crop.y, crop.width, crop.height);
    // Process strips to avoid a second full-size RGBA allocation on phones.
    for (let y = 0; y < height; y += 128) {
      const pixels = context.getImageData(0, y, width, Math.min(128, height - y));
      apply(pixels.data, style);
      context.putImageData(pixels, 0, y);
    }
    return canvas.toDataURL('image/png');
  }
  root.weatherSnapPhotoFilters = {
    css: style => Object.hasOwn(cssFilters, style) ? cssFilters[style] : 'none',
    has: style => Object.hasOwn(cssFilters, style), apply, render,
  };
  if (typeof module !== 'undefined') module.exports = root.weatherSnapPhotoFilters;
})(typeof window !== 'undefined' ? window : globalThis);
