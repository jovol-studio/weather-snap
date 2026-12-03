# Weather Snap

A responsive, installable weather dashboard for desktop and mobile. Weather and forecasts come from Open-Meteo, city search uses Open-Meteo geocoding, and detected locations are reverse-geocoded with OpenStreetMap/Nominatim.

The app remembers manually searched cities and refreshes detected locations when opened. Use **Use my location** to switch back to your current location. If location access is unavailable or denied, it uses the last known location or Hong Kong without saving that default as your preference.

Automatic location requires HTTPS (or localhost) and browser location permission. City search works without location permission. Weather loads independently of the optional city-name lookup; connection failures and timeouts are displayed instead of sample readings.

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
