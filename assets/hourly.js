(() => {
  const section = document.querySelector('#hourly-section');
  const rows = document.querySelector('#hourly-rows');
  const table = document.querySelector('#hourly-table');
  const status = document.querySelector('#hourly-status');
  const subtitle = document.querySelector('#hourly-location');
  const reading = (n, unit = '', decimals = 0) => Number.isFinite(n) ? `${Number(n.toFixed(decimals))}${unit}` : '—';
  const addText = (parent, tag, text) => {
    const node = document.createElement(tag); node.textContent = text; parent.append(node); return node;
  };
  window.renderHourlyWeather = (state = 'ready') => {
    section.hidden = false;
    rows.replaceChildren();
    const hourly = renderedWeather?.hourly;
    const currentHour = renderedWeather?.current?.time?.slice(0, 13) + ':00';
    const currentIndex = hourly?.time?.indexOf(currentHour) ?? -1;
    const available = state === 'ready' && currentIndex >= 0;
    table.hidden = !available;
    status.hidden = available;
    status.textContent = translate(state === 'loading' ? 'Loading hourly weather…' : 'Hourly weather unavailable. Refresh to try again.');
    subtitle.textContent = state === 'ready' && renderedLocation
      ? `${locationLabel(renderedLocation)} · ${formatUtcOffset(renderedWeather.utc_offset_seconds)}` : '';
    if (!available) return;
    const locale = window.weatherSnapLanguage === 'zh-Hant' ? 'zh-Hant' : 'en-AU';
    const dayFormat = new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric', timeZone: 'UTC' });
    const start = Math.max(0, currentIndex - 3);
    const end = Math.min(hourly.time.length, currentIndex + 13);
    for (let i = start; i < end; i++) {
      const row = document.createElement('tr');
      row.className = i < currentIndex ? 'hourly-past' : i === currentIndex ? 'hourly-current' : '';
      const time = document.createElement('th'); time.scope = 'row';
      addText(time, 'strong', formatTime(hourly.time[i]));
      addText(time, 'span', dayFormat.format(new Date(`${hourly.time[i].slice(0, 10)}T12:00:00Z`)));
      addText(time, 'small', translate(i < currentIndex ? 'Past hour' : i === currentIndex ? 'Current hour' : 'Forecast'));
      const condition = document.createElement('td'); condition.className = 'hourly-condition';
      const code = hourly.weather_code?.[i], isDay = hourly.is_day?.[i];
      condition.innerHTML = `<svg viewBox="0 0 100 100" aria-hidden="true">${weatherIconMarkup(weatherIconType(code, isDay))}</svg>`;
      addText(condition, 'span', translate(weatherDescription(code, isDay)));
      const temperature = document.createElement('td');
      addText(temperature, 'strong', reading(hourly.temperature_2m?.[i], ' °C'));
      addText(temperature, 'span', `${translate('Feels like')} ${reading(hourly.apparent_temperature?.[i], ' °C')}`);
      const details = document.createElement('td'); details.className = 'hourly-details';
      addText(details, 'span', `${translate('Wind')} ${reading(hourly.wind_speed_10m?.[i], ` ${translate('km/h')}`)}`);
      addText(details, 'span', `${translate('UV index')} ${reading(hourly.uv_index?.[i], '', 1)}`);
      addText(details, 'span', `${translate('Precipitation')} ${reading(hourly.precipitation?.[i], ' mm', 1)}`);
      row.append(time, condition, temperature, details); rows.append(row);
    }
    rows.querySelectorAll('svg').forEach(centerWeatherIcon);
    if (end - start < 16) {
      status.hidden = false;
      status.textContent = translate('Some hourly data is unavailable.');
    }
  };
  window.renderHourlyWeather(renderedWeather ? 'ready' : 'loading');
})();
