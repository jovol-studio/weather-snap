# WeatherSnap

![WeatherSnap sharing preview](assets/social/weather-snap-preview.jpg)

Social sharing banner: `assets/social/weather-snap-preview.jpg` (1200 × 630 JPEG). Open Graph and Twitter card tags in `index.html` use `https://jovol-studio.github.io/weather-snap/`; update these absolute URLs when hosting elsewhere.

A responsive, installable current weather card for desktop and mobile. Weather comes from Open-Meteo, and detected locations are reverse-geocoded with OpenStreetMap/Nominatim.

Click the top-right location icon to choose your current location or one of 66 preset cities from a dropdown, grouped by continent and alphabetically ordered. Successful preset selections are remembered for the next visit. Choosing Current location refreshes browser location detection. If location access is unavailable or denied, it uses the last known location or Hong Kong without saving that default as your preference.

Automatic location requires HTTPS (or localhost) and browser location permission. Weather loads independently of the optional city-name lookup. Loading and error messages appear inside the card; the status message disappears after a successful local weather load.

Use the refresh icon to reload weather for your selected location. If a background photo is loaded, a dialog lets you keep it or remove it from the card and its saved copy. Use the photo icon to choose a local background image. The selected photo is kept in this browser and restored when WeatherSnap is reopened; clearing browser site data removes it. Double-click or double-tap the middle of the photo to open framing controls: drag to reposition, pinch with two fingers or use the slider to zoom from 100% to 400%, then Apply. Pinching zooms around the point between your fingers, and lifting one finger lets you continue dragging. The palette button also opens these controls. Choose a Photo style from the 5 × 2 grid of image buttons, each previewing your current photo: Original (no overlay), Dark gradient (the existing default), Soft gradient, Warm glow, Cool tint, Vintage wash, Black & White, Brighter, Sepia, or Vivid. The last four apply color filters to the photo only; exports bake these effects into the photo pixels so weather text and icons retain their original colors. The editor previews the selected overlay; Apply commits it to the card and saves your preference in this browser. Saved images use the same preset. Cancel keeps the previous framing and style; Reset recenters the photo and restores Dark gradient in the preview. Saved images retain the applied framing and original photo resolution. Use the save icon beside it to export a 4096px-wide PNG of the card with its original photo and weather details, regardless of phone or desktop screen size. On phones, a preview offers Save photo to open the native share menu (choose Save Image on iPhone, or an available photo app on Android). A Download PNG fallback is also available. Desktop browsers download the PNG directly. Controls are omitted from the exported image. Photos and exports are processed on your device.

Image export uses the locally bundled html2canvas 1.4.1 (MIT license, included in `assets/vendor/html2canvas.LICENSE`).

Default background colors and weather icons follow Open-Meteo weather codes and the location’s day/night flag. The moon icon represents nighttime, not a measured lunar phase or eclipse.

## Run locally

Serve this folder with any static web server, then open its local URL in a browser. For example:

```sh
python3 -m http.server 8000
```

Open `http://localhost:8000` and use the browser's install or add-to-home-screen option to install the app.

## Checks

Run the location, weather rendering, and failure-handling regression checks with Node.js:

```sh
node --test tests/weather.test.cjs
```
