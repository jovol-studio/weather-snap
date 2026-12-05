(() => {
  const dialog = document.querySelector('#forecast-dialog');
  const body = document.querySelector('#forecast-rows');
  const location = document.querySelector('#forecast-location');
  const status = document.querySelector('#forecast-status');
  const table = document.querySelector('#forecast-table');
  let lastTap = null;
  const value = (number, suffix = '', decimals = 0) => Number.isFinite(number)
    ? `${Number(number.toFixed(decimals))}${suffix}` : '—';

  function renderForecast() {
    body.replaceChildren();
    location.textContent = renderedLocation ? locationLabel(renderedLocation) : '';
    const daily = renderedWeather?.daily;
    // The first date is today in the selected location, not the device's timezone.
    const dates = daily?.time?.slice(1, 8) || [];
    table.hidden = dates.length === 0;
    status.hidden = dates.length === 7;
    status.textContent = translate(dates.length ? 'Some forecast days are unavailable.' : 'Forecast unavailable. Refresh the weather and try again.');
    const locale = window.weatherSnapLanguage === 'zh-Hant' ? 'zh-Hant' : 'en-AU';
    const weekday = new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' });
    const dateFormat = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' });
    dates.forEach((date, offset) => {
      const index = offset + 1;
      const row = document.createElement('tr');
      const day = document.createElement('th');
      day.scope = 'row';
      const time = new Date(`${date}T12:00:00Z`);
      const dayName = document.createElement('strong');
      dayName.textContent = weekday.format(time);
      const dayDate = document.createElement('span');
      dayDate.textContent = dateFormat.format(time);
      day.append(dayName, dayDate);
      const condition = document.createElement('td');
      condition.className = 'forecast-condition';
      const code = daily.weather_code?.[index];
      condition.innerHTML = `<svg viewBox="0 0 100 100" aria-hidden="true">${weatherIconMarkup(weatherIconType(code, 1))}</svg>`;
      const description = document.createElement('span');
      description.textContent = translate(weatherDescription(code, 1));
      condition.append(description);
      const temperatures = document.createElement('td');
      temperatures.className = 'forecast-temperatures';
      const high = document.createElement('strong');
      high.textContent = value(daily.temperature_2m_max?.[index], ' °C');
      const low = document.createElement('span');
      low.textContent = value(daily.temperature_2m_min?.[index], ' °C');
      temperatures.append(high, low);
      const details = document.createElement('td');
      details.className = 'forecast-details';
      for (const [label, reading] of [
        ['Max wind', value(daily.wind_speed_10m_max?.[index], ` ${translate('km/h')}`)],
        ['UV index', value(daily.uv_index_max?.[index], '', 1)],
        ['Precipitation', value(daily.precipitation_sum?.[index], ' mm', 1)],
      ]) {
        const line = document.createElement('span');
        line.textContent = `${translate(label)} ${reading}`;
        details.append(line);
      }
      row.append(day, condition, temperatures, details);
      body.append(row);
    });
    body.querySelectorAll('svg').forEach(centerWeatherIcon);
  }
  function openForecast() {
    if (dialog.open || currentFooter.hidden || savingCard || !renderedWeather) return;
    lastTap = null;
    dialog.showModal();
    renderForecast();
    dialog.scrollTop = 0;
  }
  currentFooter.addEventListener('dblclick', openForecast);
  currentFooter.addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); openForecast(); }
  });
  currentFooter.addEventListener('pointerup', event => {
    if (event.pointerType === 'mouse') return;
    const tap = { time: event.timeStamp, x: event.clientX, y: event.clientY };
    if (lastTap && tap.time - lastTap.time <= 500 && Math.hypot(tap.x - lastTap.x, tap.y - lastTap.y) <= 30) openForecast();
    else lastTap = tap;
  });
  currentFooter.addEventListener('pointercancel', () => { lastTap = null; });
  document.querySelector('#forecast-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => currentFooter.focus({ preventScroll: true }));
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close();
  });
  window.addEventListener('weather-snap-language-change', () => { if (dialog.open) renderForecast(); });
})();
