const unitToggle = document.querySelector("#unit-toggle");
const searchForm = document.querySelector("#city-search");
const cityInput = document.querySelector("#city-input");
const currentCity = document.querySelector("#current-city");
const notice = document.querySelector("#app-notice");

let unit = "C";

function renderTemperatures() {
  document.querySelectorAll("[data-celsius]").forEach((element) => {
    const celsius = Number(element.dataset.celsius);
    const temperature = unit === "C" ? celsius : Math.round((celsius * 9) / 5 + 32);
    element.textContent = String(temperature);
  });
  unitToggle.setAttribute("aria-pressed", String(unit === "F"));
  unitToggle.setAttribute("aria-label", `Switch to ${unit === "C" ? "Fahrenheit" : "Celsius"}`);
}

unitToggle.addEventListener("click", () => {
  unit = unit === "C" ? "F" : "C";
  renderTemperatures();
});

searchForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const city = cityInput.value.trim();

  if (!city) {
    cityInput.focus();
    return;
  }

  notice.textContent = `Live weather lookup is not connected yet. Showing sample weather for ${city}.`;
  currentCity.textContent = city;
});

renderTemperatures();
