# Weather Snap

A responsive, installable current weather card for desktop and mobile. Weather comes from Open-Meteo, and detected locations are reverse-geocoded with OpenStreetMap/Nominatim.

Click the top-right location icon to choose your current location or a preset city from a dropdown. Successful preset selections are remembered for the next visit. Choosing Current location refreshes browser location detection. If location access is unavailable or denied, it uses the last known location or Hong Kong without saving that default as your preference.

Automatic location requires HTTPS (or localhost) and browser location permission. Weather loads independently of the optional city-name lookup. Loading and error messages appear inside the card; the status message disappears after a successful local weather load.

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
