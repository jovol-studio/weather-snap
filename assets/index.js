const unitToggle = document.querySelector("#unit-toggle");
const searchForm = document.querySelector("#city-search");
const cityInput = document.querySelector("#city-input");
const currentCity = document.querySelector("#current-city");
const notice = document.querySelector("#app-notice");
const currentDate = document.querySelector(".current-date");
const temperature = document.querySelector(".temperature [data-celsius]");
const apparentTemperature = document.querySelector(".condition [data-celsius]");
const conditionName = document.querySelector(".condition strong");
const humidity = document.querySelector(".humidity-icon").nextElementSibling.nextElementSibling;
const wind = document.querySelector(".wind-icon").nextElementSibling.nextElementSibling;
const visibility = document.querySelector(".visibility-icon").nextElementSibling.nextElementSibling;
const sunset = document.querySelector(".sunrise-icon").nextElementSibling.nextElementSibling;
const currentFooter = document.querySelector(".current-footer");
const forecastCaption = document.querySelector(".forecast-caption");
const forecastFootnote = document.querySelector(".forecast-footnote");
const sampleBadge = document.querySelector(".sample-badge");

const LOCATION_KEY = "weather-snap-location";
const HONG_KONG = {
  name: "Hong Kong",
  latitude: 22.3193,
  longitude: 114.1694,
  country: "Hong Kong",
};

let unit = "C";
let requestId = 0;
const locationButton = document.querySelector("#use-location");
const weatherPanels = document.querySelectorAll(".weather-grid, .forecast-card");

function setStatus(message, badge) {
  notice.textContent = message;
  sampleBadge.textContent = badge;
}

function beginRequest(message) {
  requestId += 1;
  weatherPanels.forEach((panel) => { panel.hidden = true; });
  setStatus(message, "Loading weather");
  return requestId;
}

function showError(error, id) {
  if (id !== requestId) return;
  setStatus(error.message || "Could not load weather. Please try again.", "Weather unavailable");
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

function getWeatherIcon(code) {
  if ([95, 96, 99].includes(code)) return "⛈️";
  if ([71, 73, 75, 77, 85, 86].includes(code)) return "🌨️";
  if (code >= 51 && code <= 82) return "🌧️";
  if ([45, 48].includes(code)) return "🌫️";
  if (code === 3) return "☁️";
  if (code === 2) return "⛅";
  if (code === 0 || code === 1) return "☀️";
  return "—";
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

function formatDate(isoDate) {
  return new Intl.DateTimeFormat(undefined, {
    weekday: "long",
    month: "short",
    day: "numeric",
  }).format(new Date(`${isoDate}T12:00:00`));
}

function renderTemperatures() {
  document.querySelectorAll("[data-celsius]").forEach((element) => {
    const celsius = Number(element.dataset.celsius);
    const rendered = unit === "C" ? Math.round(celsius) : Math.round((celsius * 9) / 5 + 32);
    element.textContent = String(rendered);
  });
  unitToggle.setAttribute("aria-pressed", String(unit === "F"));
  unitToggle.setAttribute("aria-label", `Switch to ${unit === "C" ? "Fahrenheit" : "Celsius"}`);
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
    current: "temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,rain,weather_code,cloud_cover,wind_speed_10m,visibility",
    hourly: "temperature_2m,precipitation_probability,weather_code",
    daily: "weather_code,sunrise,sunset,uv_index_max",
    timezone: "auto",
    forecast_days: "2",
  });

  const weather = await fetchJSON(url);
  if (id !== requestId) return false;
  if (!weather.current || !Number.isFinite(weather.current.temperature_2m) ||
      !weather.hourly?.time?.length || !weather.daily?.sunset?.length) {
    throw new Error("The weather service returned incomplete data. Please try again.");
  }
  currentCity.textContent = locationLabel(location);
  const current = weather.current;
  const currentCode = current.weather_code;
  temperature.dataset.celsius = current.temperature_2m;
  apparentTemperature.dataset.celsius = current.apparent_temperature;
  conditionName.textContent = weatherDescription(currentCode);
  currentDate.textContent = `${formatDate(weather.current.time.slice(0, 10))} · ${formatTime(weather.current.time)}`;
  humidity.textContent = `${Math.round(current.relative_humidity_2m)}%`;
  wind.innerHTML = `${Math.round(current.wind_speed_10m)} <small>km/h</small>`;
  visibility.innerHTML = current.visibility == null ? "—" : `${Math.round(current.visibility / 1000)} <small>km</small>`;
  sunset.innerHTML = `${formatTime(weather.daily.sunset[0]).replace(" AM", "").replace(" PM", "")} <small>${formatTime(weather.daily.sunset[0]).match(/AM|PM/)?.[0] || ""}</small>`;
  currentFooter.innerHTML =
    `<span><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 8h13a2.5 2.5 0 1 0-2.4-3.2M3 12h17a2.5 2.5 0 1 1-2.4 3.2M3 16h8"></path></svg> Wind ${Math.round(current.wind_speed_10m)} km/h</span>` +
    `<span>UV index ${Math.round(weather.daily.uv_index_max[0])}</span>` +
    `<span>${Math.round(current.precipitation)} mm rain</span>`;

  const hours = document.querySelectorAll(".hour");
  const nowIndex = weather.hourly.time.findIndex((time) => time >= weather.current.time.slice(0, 13) + ":00");
  const startIndex = nowIndex >= 0 ? nowIndex : 0;
  hours.forEach((hour, index) => {
    const weatherIndex = startIndex + index;
    const hourlyTime = weather.hourly.time[weatherIndex];
    const hourlyTemperature = weather.hourly.temperature_2m[weatherIndex];
    const hourlyCode = weather.hourly.weather_code[weatherIndex];
    const precipitation = weather.hourly.precipitation_probability[weatherIndex];
    hour.querySelector(".hour-time").textContent = index === 0
      ? "NOW"
      : formatTime(hourlyTime).replace(":00", "");
    hour.querySelector(".weather-symbol").outerHTML =
      `<span class="weather-symbol" aria-label="${weatherDescription(hourlyCode)}">${getWeatherIcon(hourlyCode)}</span>`;
    hour.querySelector("strong").innerHTML =
      `<span data-celsius="${hourlyTemperature}">${unit === "C" ? Math.round(hourlyTemperature) : Math.round((hourlyTemperature * 9) / 5 + 32)}</span>°`;
    hour.querySelector(".rain-chance").textContent = `${Math.round(precipitation)}%`;
  });

  forecastCaption.innerHTML = `${weatherDescription(weather.daily.weather_code[0])} today <span aria-hidden="true">↗</span>`;
  forecastFootnote.textContent = "Forecast data from Open-Meteo.";
  setStatus(`${explanation}Live weather for ${locationLabel(location)}.`, "Live weather");
  renderTemperatures();
  weatherPanels.forEach((panel) => { panel.hidden = false; });
  return true;
}

unitToggle.addEventListener("click", () => {
  unit = unit === "C" ? "F" : "C";
  renderTemperatures();
});

searchForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const city = cityInput.value.trim();
  if (!city) {
    cityInput.focus();
    return;
  }

  const id = beginRequest(`Searching for ${city}...`);
  try {
    const url = new URL("https://geocoding-api.open-meteo.com/v1/search");
    url.search = new URLSearchParams({ name: city, count: "1", language: "en", format: "json" });
    const data = await fetchJSON(url);
    if (id !== requestId) return;
    if (!data.results?.length) throw new Error("City not found");
    const result = data.results[0];
    const location = {
      name: result.name,
      latitude: result.latitude,
      longitude: result.longitude,
      country: result.country,
      source: "search",
    };
    if (await loadWeather(location, id)) saveLocation(location);
  } catch (error) {
    if (error.message === "City not found") error.message = `Could not find "${city}". Try another city name.`;
    showError(error, id);
  }
});

async function initializeLocation(forceDetect = false) {
  const id = beginRequest("Detecting your location...");
  const saved = getSavedLocation();
  try {
    // Older saved entries may be automatic fallbacks, so detect again once.
    if (!forceDetect && validLocation(saved) && saved.source === "search") {
      await loadWeather(saved, id);
      return;
    }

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
      const reason = error.code === 1 ? "Location access was denied. Allow it in your browser or search for a city."
        : error.code === 3 ? "Location detection timed out."
        : error.code === 2 ? "Your location is currently unavailable."
        : error.message;
      location = validLocation(saved) && saved.source ? saved : HONG_KONG;
      explanation = `${reason} Using ${locationLabel(location)}. `;
    }
    if (id !== requestId) return;
    setStatus(`${explanation}Loading live weather...`, "Loading weather");
    // Fetch the forecast first: city naming must never block weather.
    if (!await loadWeather(location, id, explanation)) return;
    if (location.source === "detected" && !explanation) {
      saveLocation(location);
      const named = await reverseGeocode(location);
      if (id !== requestId) return;
      currentCity.textContent = locationLabel(named);
      notice.textContent = `Live weather for ${locationLabel(named)}.`;
      saveLocation(named);
    }
  } catch (error) {
    showError(error, id);
  }
}

locationButton.addEventListener("click", () => initializeLocation(true));
initializeLocation();
