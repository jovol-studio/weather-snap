(() => {
  const section = document.querySelector('#location-map-section');
  const frame = document.querySelector('#location-map');
  let lastCoordinates = '';

  window.renderLocationMap = (state = 'ready') => {
    if (state !== 'ready' || !renderedLocation || !validLocation(renderedLocation)) {
      section.hidden = true;
      return;
    }
    const { latitude, longitude } = renderedLocation;
    section.hidden = false;
    frame.title = translate('Location map');
    const coordinates = `${latitude},${longitude}`;
    // Language changes should not reload the map.
    if (coordinates === lastCoordinates) return;
    lastCoordinates = coordinates;
    const lat = Math.max(-85, Math.min(85, latitude));
    const halfHeight = .018;
    const halfWidth = halfHeight * (16 / 9) / Math.cos(lat * Math.PI / 180);
    const bounds = [Math.max(-180, longitude - halfWidth), Math.max(-85.05, lat - halfHeight),
      Math.min(180, longitude + halfWidth), Math.min(85.05, lat + halfHeight)];
    const url = new URL('https://www.openstreetmap.org/export/embed.html');
    url.search = new URLSearchParams({ bbox: bounds.join(','), layer: 'mapnik', marker: coordinates });
    frame.src = url.href;
  };
  window.renderLocationMap();
})();
