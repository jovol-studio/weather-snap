const currentCity = document.querySelector("#current-city");
const notice = document.querySelector("#app-notice");
const currentDate = document.querySelector(".current-date");
const temperature = document.querySelector(".temperature [data-celsius]");
const apparentTemperature = document.querySelector(".condition [data-celsius]");
const conditionName = document.querySelector(".condition strong");
const currentFooter = document.querySelector(".current-footer");

const infoButton = document.querySelector("#info-button");
const infoDialog = document.querySelector("#info-dialog");
infoButton.addEventListener("click", () => infoDialog.showModal());
document.querySelector("#info-close").addEventListener("click", () => infoDialog.close());
infoDialog.addEventListener("close", () => infoButton.focus());

const LOCATION_KEY = "weather-snap-location";
const HONG_KONG = {
  name: "Hong Kong",
  latitude: 22.3193,
  longitude: 114.1694,
  country: "Hong Kong",
};

const PRESET_LOCATIONS = {
  sydney: { name: "Sydney", country: "Australia", latitude: -33.8688, longitude: 151.2093 },
  melbourne: { name: "Melbourne", country: "Australia", latitude: -37.8136, longitude: 144.9631 },
  brisbane: { name: "Brisbane", country: "Australia", latitude: -27.4698, longitude: 153.0251 },
  perth: { name: "Perth", country: "Australia", latitude: -31.9505, longitude: 115.8605 },
  adelaide: { name: "Adelaide", country: "Australia", latitude: -34.9285, longitude: 138.6007 },
  hongkong: HONG_KONG,
  singapore: { name: "Singapore", country: "Singapore", latitude: 1.3521, longitude: 103.8198 },
  london: { name: "London", country: "United Kingdom", latitude: 51.5074, longitude: -0.1278 },
  newyork: { name: "New York", country: "United States", latitude: 40.7128, longitude: -74.0060 },
  tokyo: { name: "Tokyo", country: "Japan", latitude: 35.6762, longitude: 139.6503 },
};
const SELECTION_KEY = "weather-snap-selection";
const locationButton = document.querySelector("#location-button");
const locationDialog = document.querySelector("#location-dialog");
const locationSelect = document.querySelector("#location-select");
const locationForm = document.querySelector("#location-form");
const presetOptions = document.querySelector("#preset-locations");
let selectedLocation = "current";
try {
  const savedSelection = localStorage.getItem(SELECTION_KEY);
  if (Object.hasOwn(PRESET_LOCATIONS, savedSelection)) selectedLocation = savedSelection;
} catch { /* Browser storage is optional. */ }

for (const [key, location] of Object.entries(PRESET_LOCATIONS)) {
  const option = document.createElement("option");
  option.value = key;
  option.textContent = locationLabel(location);
  presetOptions.append(option);
}

function saveSelection(selection) {
  selectedLocation = selection;
  try { localStorage.setItem(SELECTION_KEY, selection); } catch { /* Storage is optional. */ }
}

locationButton.addEventListener("click", () => {
  locationSelect.value = selectedLocation;
  locationDialog.showModal();
});
document.querySelector("#location-cancel").addEventListener("click", () => locationDialog.close());
locationDialog.addEventListener("close", () => locationButton.focus());
locationForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const selection = locationSelect.value;
  if (selection !== "current" && !Object.hasOwn(PRESET_LOCATIONS, selection)) return;
  locationDialog.close();
  if (selection === "current") {
    saveSelection("current");
    await initializeLocation();
  } else {
    await selectPreset(selection);
  }
});

async function selectPreset(selection) {
  const location = { ...PRESET_LOCATIONS[selection], source: "preset" };
  const id = beginRequest(`Loading weather for ${location.name}...`);
  try {
    if (await loadWeather(location, id)) {
      saveSelection(selection);
      saveLocation(location);
    }
  } catch (error) {
    showError(error, id);
  }
}

let requestId = 0;
const weatherPanels = document.querySelectorAll(".current-conditions, .current-footer");

function setStatus(message) {
  notice.textContent = message;
  notice.hidden = !message;
}

function beginRequest(message) {
  requestId += 1;
  currentDate.textContent = "";
  weatherPanels.forEach((panel) => { panel.hidden = true; });
  setStatus(message);
  return requestId;
}

function showError(error, id) {
  if (id !== requestId) return;
  currentCity.textContent = "Weather unavailable";
  setStatus(error.message || "Could not load weather. Please try again.");
}

async function fetchJSON(url, timeout = 12000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) {
      throw new Error(response.status === 429
        ? "Weather service is busy. Please try again shortly."
        : `Could not load data (HTTP ${response.status}). Please try again.`);
    }
    return await response.json();
  } catch (error) {
    if (error.name === "AbortError") throw new Error("The request timed out. Please try again.");
    if (error instanceof TypeError) throw new Error("Could not reach the weather service. Check your connection and try again.");
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

function validLocation(location) {
  return Number.isFinite(location?.latitude) && Math.abs(location.latitude) <= 90 &&
    Number.isFinite(location?.longitude) && Math.abs(location.longitude) <= 180;
}

function weatherDescription(code) {
  if (code === 0) return "Clear sky";
  if (code === 1) return "Mostly clear";
  if (code === 2) return "Partly cloudy";
  if (code === 3) return "Overcast";
  if ([45, 48].includes(code)) return "Foggy";
  if ([51, 53, 55, 56, 57].includes(code)) return "Drizzle";
  if ([61, 63, 65, 66, 67].includes(code)) return "Rain";
  if ([71, 73, 75, 77].includes(code)) return "Snow";
  if ([80, 81, 82].includes(code)) return "Rain showers";
  if ([85, 86].includes(code)) return "Snow showers";
  if ([95, 96, 99].includes(code)) return "Thunderstorms";
  return "Unknown conditions";
}

function formatTime(isoTime) {
  if (!isoTime) return "--";
  const match = isoTime.match(/T(\d{2}):(\d{2})/);
  if (!match) return isoTime;
  const hour = Number(match[1]);
  const minute = match[2];
  const period = hour >= 12 ? "PM" : "AM";
  return `${hour % 12 || 12}:${minute} ${period}`;
}

function formatUtcOffset(seconds) {
  if (!Number.isFinite(seconds)) return "";
  const minutes = Math.round(Math.abs(seconds) / 60);
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return `UTC${seconds < 0 ? "-" : "+"}${hours}${remainder ? `:${String(remainder).padStart(2, "0")}` : ""}`;
}

function formatDate(isoDate) {
  return new Intl.DateTimeFormat(undefined, {
    weekday: "long",
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(new Date(`${isoDate}T12:00:00`));
}

function renderTemperatures() {
  document.querySelectorAll("[data-celsius]").forEach((element) => {
    const celsius = Number(element.dataset.celsius);
    const rendered = Math.round(celsius);
    element.textContent = String(rendered);
  });
}

function saveLocation(location) {
  try {
    localStorage.setItem(LOCATION_KEY, JSON.stringify(location));
  } catch {
    // Weather still works when browser storage is disabled or full.
  }
}

function getSavedLocation() {
  try {
    return JSON.parse(localStorage.getItem(LOCATION_KEY));
  } catch {
    return null;
  }
}

function locationLabel(location) {
  if (location.country && location.country !== location.name) {
    return `${location.name}, ${location.country}`;
  }
  return location.name || `${location.latitude.toFixed(2)}, ${location.longitude.toFixed(2)}`;
}

async function reverseGeocode(location) {
  try {
    const url = new URL("https://nominatim.openstreetmap.org/reverse");
    url.search = new URLSearchParams({
      lat: String(location.latitude),
      lon: String(location.longitude),
      format: "jsonv2",
      zoom: "10",
    });
    const data = await fetchJSON(url, 4000);
    const address = data.address || {};
    const name = address.city || address.town || address.village || address.county || data.name;
    const country = address.country;
    return name ? { ...location, name, country } : location;
  } catch {
    return { ...location, name: `${location.latitude.toFixed(2)}, ${location.longitude.toFixed(2)}` };
  }
}

async function loadWeather(location, id, explanation = "") {
  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.search = new URLSearchParams({
    latitude: String(location.latitude),
    longitude: String(location.longitude),
    current: "temperature_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m",
    daily: "uv_index_max",
    timezone: "auto",
    forecast_days: "1",
  });

  const weather = await fetchJSON(url);
  if (id !== requestId) return false;
  if (!weather.current || !Number.isFinite(weather.current.temperature_2m) ||
      !weather.daily?.uv_index_max?.length) {
    throw new Error("The weather service returned incomplete data. Please try again.");
  }
  currentCity.textContent = locationLabel(location);
  const current = weather.current;
  const currentCode = current.weather_code;
  temperature.dataset.celsius = current.temperature_2m;
  apparentTemperature.dataset.celsius = current.apparent_temperature;
  conditionName.textContent = weatherDescription(currentCode);
  const utcOffset = formatUtcOffset(weather.utc_offset_seconds);
  currentDate.textContent = `${formatDate(weather.current.time.slice(0, 10))} · ${formatTime(weather.current.time)}${utcOffset ? ` · ${utcOffset}` : ""}`;
  currentFooter.innerHTML =
    `<span><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 8h13a2.5 2.5 0 1 0-2.4-3.2M3 12h17a2.5 2.5 0 1 1-2.4 3.2M3 16h8"></path></svg> Wind ${Math.round(current.wind_speed_10m)} km/h</span>` +
    `<span>UV index ${Math.round(weather.daily.uv_index_max[0])}</span>` +
    `<span>${Math.round(current.precipitation)} mm rain</span>`;

  setStatus(explanation);
  renderTemperatures();
  weatherPanels.forEach((panel) => { panel.hidden = false; });
  return true;
}

async function initializeLocation() {
  const id = beginRequest("Detecting your location...");
  const saved = getSavedLocation();
  try {
    let location;
    let explanation = "";
    try {
      if (!window.isSecureContext) throw new Error("Location requires HTTPS or localhost.");
      if (!navigator.geolocation) throw new Error("This browser does not support location detection.");
      const position = await new Promise((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject,
          { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 });
      });
      location = { latitude: position.coords.latitude, longitude: position.coords.longitude, source: "detected" };
    } catch (error) {
      const reason = error.code === 1 ? "Location access was denied. Allow it in your browser settings and reload."
        : error.code === 3 ? "Location detection timed out."
        : error.code === 2 ? "Your location is currently unavailable."
        : error.message;
      location = validLocation(saved) && saved.source ? saved : HONG_KONG;
      explanation = `${reason} Using ${locationLabel(location)}. `;
    }
    if (id !== requestId) return;
    setStatus(`${explanation}Loading live weather...`);
    // Fetch the forecast first: city naming must never block weather.
    if (!await loadWeather(location, id, explanation)) return;
    if (location.source === "detected" && !explanation) {
      saveLocation(location);
      const named = await reverseGeocode(location);
      if (id !== requestId) return;
      currentCity.textContent = locationLabel(named);
      saveLocation(named);
    }
  } catch (error) {
    showError(error, id);
  }
}

if (selectedLocation === "current") initializeLocation();
else selectPreset(selectedLocation);
