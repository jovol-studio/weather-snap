const currentCity = document.querySelector("#current-city");
const notice = document.querySelector("#app-notice");
const currentDate = document.querySelector(".current-date");
const temperature = document.querySelector(".temperature [data-celsius]");
const apparentTemperature = document.querySelector(".condition [data-celsius]");
const conditionIcon = document.querySelector("#condition-icon");
const conditionName = document.querySelector(".condition strong");
const currentFooter = document.querySelector(".current-footer");
const translate = (message, values) => window.weatherSnapTranslate?.(message, values) ?? message;
let currentStatusMessage = "";
let currentCityMessage = "Detecting location…";
let renderedLocation = null;
let renderedWeather = null;

const infoButton = document.querySelector("#info-button");
const infoDialog = document.querySelector("#info-dialog");
let shareAppResetTimer;
function setShareAppLabel(message) {
  const label = document.querySelector("#share-app-label");
  label.dataset.i18n = message;
  label.textContent = translate(message);
}
function resetShareAppLabel() {
  clearTimeout(shareAppResetTimer);
  setShareAppLabel("Share this app");
}
infoButton.addEventListener("click", () => {
  resetShareAppLabel();
  document.querySelector("#share-app-status").textContent = "";
  document.querySelector("#share-app-link").hidden = true;
  infoDialog.showModal();
  renderWeatherLegend();
  infoDialog.scrollTop = 0;
});
document.querySelector("#share-app-button").addEventListener("click", async () => {
  const button = document.querySelector("#share-app-button");
  const status = document.querySelector("#share-app-status");
  const link = document.querySelector("#share-app-link");
  const url = location.href;
  resetShareAppLabel();
  button.disabled = true;
  status.textContent = "";
  link.hidden = true;
  try {
    const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)
      || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    if (isMobile && navigator.share) {
      try {
        await navigator.share({ title: "WeatherSnap", url });
        return;
      } catch (error) {
        if (error.name === "AbortError") return;
      }
    }
    await navigator.clipboard.writeText(url);
    setShareAppLabel("Link Copied");
    shareAppResetTimer = setTimeout(resetShareAppLabel, 1000);
  } catch {
    status.textContent = translate("Please copy the link below.");
    link.value = url;
    link.hidden = false;
    link.focus();
    link.select();
  } finally {
    button.disabled = false;
  }
});
document.querySelector("#info-close").addEventListener("click", () => infoDialog.close());
infoDialog.addEventListener("close", () => infoButton.focus());
infoDialog.addEventListener("click", (event) => {
  if (event.target !== infoDialog) return;
  const bounds = infoDialog.getBoundingClientRect();
  const outside = event.clientX < bounds.left || event.clientX > bounds.right ||
    event.clientY < bounds.top || event.clientY > bounds.bottom;
  if (outside) infoDialog.close();
});

const imageButton = document.querySelector("#image-button");
const imageInput = document.querySelector("#image-input");
const cardPhoto = document.querySelector("#card-photo");
const weatherCard = document.querySelector(".current-card");
let photoUrl = null;
let photoFile = null;
let photoRequest = 0;
const PHOTO_DATABASE_NAME = "weather-snap";
const PHOTO_STORE_NAME = "background-photo";
const PHOTO_STORAGE_KEY = "selected";
const PHOTO_FALLBACK_KEY = "weather-snap-photo-fallback";
let photoStorageQueue = Promise.resolve();

function openPhotoDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(PHOTO_DATABASE_NAME, 1);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(PHOTO_STORE_NAME)) database.createObjectStore(PHOTO_STORE_NAME);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("Could not open photo storage."));
  });
}

function runPhotoTransaction(mode, operation) {
  return new Promise((resolve, reject) => {
    let database;
    let transaction;
    let result;
    let settled = false;
    const fail = error => {
      if (settled) return;
      settled = true;
      database?.close();
      reject(error || new Error("Could not update photo storage."));
    };
    openPhotoDatabase().then(openedDatabase => {
      database = openedDatabase;
      try {
        transaction = database.transaction(PHOTO_STORE_NAME, mode);
        const request = operation(transaction.objectStore(PHOTO_STORE_NAME));
        if (request) {
          request.onsuccess = () => { result = request.result; };
          request.onerror = () => fail(request.error);
        }
        transaction.oncomplete = () => {
          if (settled) return;
          settled = true;
          database.close();
          resolve(result);
        };
        transaction.onerror = () => fail(transaction.error);
        transaction.onabort = () => fail(transaction.error);
      } catch (error) {
        fail(error);
      }
    }).catch(fail);
  });
}

function queuePhotoStorage(operation) {
  const task = photoStorageQueue.then(operation);
  photoStorageQueue = task.catch(() => {});
  return task;
}

// localStorage provides an independent fallback when Firefox cannot open IndexedDB.
// Keep the original bytes: never downsample the photo to fit a storage quota.
function photoDataURL(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error || new Error("Could not read photo bytes."));
    reader.readAsDataURL(file);
  });
}

function photoFromDataURL(dataURL) {
  const match = /^data:([^;,]*);base64,([A-Za-z0-9+/=\r\n]+)$/.exec(dataURL);
  if (!match) throw new Error("Invalid saved photo data.");
  const binary = atob(match[2]);
  const bytes = Uint8Array.from(binary, character => character.charCodeAt(0));
  return new Blob([bytes], { type: match[1] || "application/octet-stream" });
}

function readPersistedPhoto() {
  return queuePhotoStorage(async () => {
    try {
      const stored = localStorage.getItem(PHOTO_FALLBACK_KEY);
      if (stored) {
        const fallback = JSON.parse(stored);
        // A clear marker prevents an old database photo returning after a failed deletion.
        if (fallback?.cleared) return null;
        if (fallback?.dataURL) return photoFromDataURL(fallback.dataURL);
      }
    } catch (error) {
      console.warn("WeatherSnap: fallback photo read failed", error?.name, error?.message);
    }
    if (typeof indexedDB === "undefined") return null;
    return runPhotoTransaction("readonly", store => store.get(PHOTO_STORAGE_KEY));
  });
}

function persistPhoto(file) {
  return queuePhotoStorage(async () => {
    try {
      await runPhotoTransaction("readwrite", store => store.put(file, PHOTO_STORAGE_KEY));
    } catch (databaseError) {
      try {
        const dataURL = await photoDataURL(file);
        localStorage.setItem(PHOTO_FALLBACK_KEY, JSON.stringify({ dataURL }));
      } catch (fallbackError) {
        // Do not restore an older photo when remembering the newly selected one fails.
        try { localStorage.setItem(PHOTO_FALLBACK_KEY, JSON.stringify({ cleared: true })); } catch { /* Storage may be entirely blocked. */ }
        console.warn("WeatherSnap: primary photo storage failed", databaseError?.name, databaseError?.message);
        throw fallbackError;
      }
      return;
    }
    // A successful database write supersedes the fallback. Restricted localStorage
    // must not turn a successful primary save into a failure.
    try { localStorage.removeItem(PHOTO_FALLBACK_KEY); } catch { /* Optional backend. */ }
  });
}

function removePersistedPhoto() {
  return queuePhotoStorage(async () => {
    let markedCleared = false;
    try {
      localStorage.setItem(PHOTO_FALLBACK_KEY, JSON.stringify({ cleared: true }));
      markedCleared = true;
    } catch { /* Clearing IndexedDB may still work. */ }
    try {
      await runPhotoTransaction("readwrite", store => store.delete(PHOTO_STORAGE_KEY));
      // Leave the tiny marker in place to suppress any stale fallback photo.
    } catch (error) {
      if (!markedCleared) throw error;
    }
  });
}

function displayPhoto(file, url, preview) {
  const previousUrl = photoUrl;
  cardPhoto.src = url;
  cardPhoto.hidden = false;
  cardPhoto.style.filter = window.weatherSnapPhotoFilters.css(photoStyle);
  weatherCard.classList.add("has-photo");
  photoUrl = url;
  photoFile = file;
  photoDimensions = { width: preview.naturalWidth, height: preview.naturalHeight };
  photoFraming = { zoom: 1, x: .5, y: .5 };
  applyPhotoFraming(cardPhoto, photoFraming);
  photoEditTrigger.hidden = false;
  photoStyleButton.disabled = false;
  if (previousUrl && previousUrl !== url) URL.revokeObjectURL(previousUrl);
}

async function restorePersistedPhoto() {
  const id = photoRequest;
  let url = null;
  try {
    const file = await readPersistedPhoto();
    if (!file || id !== photoRequest) return;
    url = URL.createObjectURL(file);
    const preview = new Image();
    preview.src = url;
    await preview.decode();
    if (id !== photoRequest) {
      URL.revokeObjectURL(url);
      return;
    }
    displayPhoto(file, url, preview);
  } catch (error) {
    if (url) URL.revokeObjectURL(url);
    // Keep startup quiet, but retain the browser error for diagnosing persistence.
    console.warn("WeatherSnap: saved photo restore failed", error?.name, error?.message);
  }
}

const photoEditor = document.querySelector("#photo-editor");
const photoEditTrigger = document.querySelector("#photo-edit-trigger");
const photoFrame = document.querySelector("#photo-frame");
const photoEditorImage = document.querySelector("#photo-editor-image");
const photoZoom = document.querySelector("#photo-zoom");
const photoZoomValue = document.querySelector("#photo-zoom-value");
const photoStyleButton = document.querySelector("#photo-style-button");
const PHOTO_STYLE_KEY = "weather-snap-photo-style";
const PHOTO_STYLES = ["original", "dark", "soft", "warm", "cool", "vintage", "black-white", "brighter", "sepia", "vivid"];
const photoStyleChoices = PHOTO_STYLES.map(style => ({
  style, button: document.querySelector(`#photo-style-choice-${style}`),
}));
const validPhotoStyle = value => PHOTO_STYLES.includes(value) ? value : "dark";
let photoStyle = "dark";
try { photoStyle = validPhotoStyle(localStorage.getItem(PHOTO_STYLE_KEY)); } catch { /* Storage is optional. */ }
let draftPhotoStyle = photoStyle;
weatherCard.dataset.photoStyle = photoStyle;
let photoFraming = { zoom: 1, x: .5, y: .5 };
let draftFraming = { ...photoFraming };
let photoDimensions = { width: 1, height: 1 };
const photoPointers = new Map();
let photoPinch = null;
let lastPhotoTap = null;

function applyPhotoFraming(image, framing) {
  const position = `${framing.x * 100}% ${framing.y * 100}%`;
  image.style.objectPosition = position;
  image.style.transformOrigin = position;
  image.style.transform = `scale(${framing.zoom})`;
}

function renderPhotoDraft() {
  for (const { style, button } of photoStyleChoices) {
    button.setAttribute("aria-pressed", String(style === draftPhotoStyle));
    applyPhotoFraming(button.querySelector("img"), draftFraming);
  }
  photoFrame.dataset.photoStyle = draftPhotoStyle;
  photoEditorImage.style.filter = window.weatherSnapPhotoFilters.css(draftPhotoStyle);
  applyPhotoFraming(photoEditorImage, draftFraming);
  photoZoom.value = String(draftFraming.zoom);
  photoZoomValue.textContent = `${Math.round(draftFraming.zoom * 100)}%`;
}

function openPhotoEditor() {
  if (!photoUrl || savingCard || photoEditor.open) return;
  draftFraming = { ...photoFraming };
  draftPhotoStyle = photoStyle;
  photoEditorImage.src = photoUrl;
  for (const { style, button } of photoStyleChoices) {
    const thumbnail = button.querySelector("img");
    thumbnail.src = photoUrl;
    thumbnail.style.filter = window.weatherSnapPhotoFilters.css(style);
  }
  renderPhotoDraft();
  photoEditor.showModal();
}

photoStyleButton.addEventListener("click", openPhotoEditor);
for (const { style, button } of photoStyleChoices) {
  button.addEventListener("click", () => {
    draftPhotoStyle = style;
    renderPhotoDraft();
  });
}
photoEditTrigger.addEventListener("dblclick", openPhotoEditor);
photoEditTrigger.addEventListener("click", event => {
  if (event.detail === 0 || event.detail >= 2) openPhotoEditor();
});
photoEditTrigger.addEventListener("pointerup", event => {
  if (event.pointerType === "mouse") return;
  const tap = { time: event.timeStamp, x: event.clientX, y: event.clientY };
  if (lastPhotoTap && tap.time - lastPhotoTap.time <= 650 &&
      Math.hypot(tap.x - lastPhotoTap.x, tap.y - lastPhotoTap.y) <= 40) {
    lastPhotoTap = null;
    openPhotoEditor();
  } else lastPhotoTap = tap;
});
photoEditTrigger.addEventListener("pointercancel", () => { lastPhotoTap = null; });

photoZoom.addEventListener("input", () => {
  clearPhotoGesture();
  draftFraming.zoom = Math.max(1, Math.min(4, Number(photoZoom.value)));
  renderPhotoDraft();
});
function photoFrameGeometry() {
  const box = photoFrame.getBoundingClientRect();
  const scale = Math.max(box.width / photoDimensions.width, box.height / photoDimensions.height);
  return { left: box.left || 0, top: box.top || 0, width: box.width, height: box.height,
    imageWidth: photoDimensions.width * scale, imageHeight: photoDimensions.height * scale };
}
function beginPhotoPinch() {
  photoPinch = null;
  if (photoPointers.size !== 2) return;
  const [first, second] = [...photoPointers.values()];
  const distance = Math.hypot(second.x - first.x, second.y - first.y);
  if (distance < 2) return;
  const box = photoFrameGeometry();
  const width = box.imageWidth * draftFraming.zoom;
  const height = box.imageHeight * draftFraming.zoom;
  const x = (first.x + second.x) / 2 - box.left;
  const y = (first.y + second.y) / 2 - box.top;
  photoPinch = { distance, zoom: draftFraming.zoom,
    anchorX: (x + (width - box.width) * draftFraming.x) / width,
    anchorY: (y + (height - box.height) * draftFraming.y) / height };
}
function clearPhotoGesture() {
  const ids = [...photoPointers.keys()];
  photoPointers.clear();
  photoPinch = null;
  for (const id of ids) {
    if (photoFrame.hasPointerCapture?.(id)) photoFrame.releasePointerCapture(id);
  }
}
photoFrame.addEventListener("pointerdown", event => {
  if (event.button !== 0 || photoPointers.size >= 2) return;
  photoPointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
  photoFrame.setPointerCapture(event.pointerId);
  beginPhotoPinch();
});
photoFrame.addEventListener("pointermove", event => {
  const previous = photoPointers.get(event.pointerId);
  if (!previous) return;
  const current = { x: event.clientX, y: event.clientY };
  photoPointers.set(event.pointerId, current);
  const box = photoFrameGeometry();
  const clamp = value => Math.max(0, Math.min(1, value));
  if (photoPointers.size === 2) {
    const [first, second] = [...photoPointers.values()];
    const distance = Math.hypot(second.x - first.x, second.y - first.y);
    if (!photoPinch || distance < 2) { beginPhotoPinch(); return; }
    draftFraming.zoom = Math.max(1, Math.min(4, photoPinch.zoom * distance / photoPinch.distance));
    const width = box.imageWidth * draftFraming.zoom;
    const height = box.imageHeight * draftFraming.zoom;
    const x = (first.x + second.x) / 2 - box.left;
    const y = (first.y + second.y) / 2 - box.top;
    // Keep the image point between the fingers fixed while zooming and panning.
    draftFraming.x = width > box.width ? clamp((photoPinch.anchorX * width - x) / (width - box.width)) : .5;
    draftFraming.y = height > box.height ? clamp((photoPinch.anchorY * height - y) / (height - box.height)) : .5;
    // Rebase at limits so reversing a pinch responds immediately.
    beginPhotoPinch();
  } else {
    const overflowX = box.imageWidth * draftFraming.zoom - box.width;
    const overflowY = box.imageHeight * draftFraming.zoom - box.height;
    if (overflowX > 0) draftFraming.x = clamp(draftFraming.x - (current.x - previous.x) / overflowX);
    if (overflowY > 0) draftFraming.y = clamp(draftFraming.y - (current.y - previous.y) / overflowY);
  }
  renderPhotoDraft();
});
for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
  photoFrame.addEventListener(type, event => {
    if (!photoPointers.delete(event.pointerId)) return;
    beginPhotoPinch();
  });
}
photoFrame.addEventListener("keydown", event => {
  const movement = { ArrowLeft: [.05, 0], ArrowRight: [-.05, 0], ArrowUp: [0, .05], ArrowDown: [0, -.05] }[event.key];
  if (!movement) return;
  clearPhotoGesture();
  event.preventDefault();
  draftFraming.x = Math.max(0, Math.min(1, draftFraming.x + movement[0]));
  draftFraming.y = Math.max(0, Math.min(1, draftFraming.y + movement[1]));
  renderPhotoDraft();
});
document.querySelector("#photo-reset").addEventListener("click", () => {
  clearPhotoGesture();
  draftPhotoStyle = "dark";
  draftFraming = { zoom: 1, x: .5, y: .5 };
  renderPhotoDraft();
});
document.querySelector("#photo-cancel").addEventListener("click", () => photoEditor.close());
document.querySelector("#photo-apply").addEventListener("click", () => {
  photoFraming = { ...draftFraming };
  photoStyle = draftPhotoStyle;
  weatherCard.dataset.photoStyle = photoStyle;
  cardPhoto.style.filter = window.weatherSnapPhotoFilters.css(photoStyle);
  try { localStorage.setItem(PHOTO_STYLE_KEY, photoStyle); } catch { /* Storage is optional. */ }
  applyPhotoFraming(cardPhoto, photoFraming);
  photoEditor.close();
});
// Only dismiss when the gesture starts and ends on the backdrop, never when
// a drag or pinch starts inside the photo and finishes outside the dialog.
let photoBackdropPress = false;
function isPhotoBackdrop(event) {
  if (event.target !== photoEditor) return false;
  const box = photoEditor.getBoundingClientRect();
  return event.clientX < box.left || event.clientX > box.right ||
    event.clientY < box.top || event.clientY > box.bottom;
}
photoEditor.addEventListener("pointerdown", event => {
  photoBackdropPress = event.button === 0 && isPhotoBackdrop(event);
});
photoEditor.addEventListener("pointercancel", () => { photoBackdropPress = false; });
photoEditor.addEventListener("click", event => {
  const dismiss = photoBackdropPress && isPhotoBackdrop(event);
  photoBackdropPress = false;
  if (dismiss) photoEditor.close();
});
photoEditor.addEventListener("close", () => {
  photoBackdropPress = false;
  clearPhotoGesture();
  lastPhotoTap = null;
  photoEditorImage.removeAttribute("src");
  for (const { button } of photoStyleChoices) button.querySelector("img").removeAttribute("src");
  photoEditTrigger.focus();
});

imageButton.addEventListener("click", () => imageInput.click());
imageInput.addEventListener("change", async () => {
  const file = imageInput.files?.[0];
  if (!file) return;
  const id = ++photoRequest;
  const nextUrl = URL.createObjectURL(file);
  try {
    const preview = new Image();
    preview.src = nextUrl;
    await preview.decode();
    if (id !== photoRequest) {
      URL.revokeObjectURL(nextUrl);
      return;
    }
    try {
      await persistPhoto(file);
    } catch (error) {
      // Remembering the photo is optional; it remains usable for this session.
      console.warn("WeatherSnap: photo storage failed", error?.name, error?.message);
    }
    if (id !== photoRequest) {
      URL.revokeObjectURL(nextUrl);
      return;
    }
    displayPhoto(file, nextUrl, preview);
  } catch {
    URL.revokeObjectURL(nextUrl);
    if (id === photoRequest) window.alert(translate("Could not open this image. Please choose a JPG, PNG or another supported image."));
  } finally {
    if (id === photoRequest) imageInput.value = "";
  }
});

const refreshButton = document.querySelector("#refresh-button");
const refreshPhotoDialog = document.querySelector("#refresh-photo-dialog");
const keepPhotoButton = document.querySelector("#keep-photo-button");
const clearPhotoButton = document.querySelector("#clear-photo-button");
let refreshing = false;

async function refreshWeather(clearPhoto) {
  if (refreshing || savingCard) return;
  refreshing = true;
  refreshButton.disabled = true;
  refreshButton.setAttribute("aria-busy", "true");
  // Invalidate any photo still being decoded so it cannot reappear later.
  photoRequest += 1;
  imageInput.value = "";
  if (clearPhoto) {
    cardPhoto.hidden = true;
    photoEditTrigger.hidden = true;
    photoStyleButton.disabled = true;
    photoFraming = { zoom: 1, x: .5, y: .5 };
    applyPhotoFraming(cardPhoto, photoFraming);
    cardPhoto.removeAttribute("src");
    weatherCard.classList.remove("has-photo");
    if (photoUrl) URL.revokeObjectURL(photoUrl);
    photoUrl = null;
    photoFile = null;
  }
  if (clearPhoto) {
    try {
      await removePersistedPhoto();
    } catch {
      window.alert(translate("Could not clear the saved photo. It may return next time."));
    }
  }
  try {
    if (selectedLocation === "current") await initializeLocation(true);
    else await selectPreset(selectedLocation);
  } finally {
    refreshing = false;
    refreshButton.disabled = savingCard;
    refreshButton.setAttribute("aria-busy", "false");
  }
}

refreshPhotoDialog.addEventListener("close", () => refreshButton.focus());
keepPhotoButton.addEventListener("click", async () => {
  refreshPhotoDialog.close();
  await refreshWeather(false);
});
clearPhotoButton.addEventListener("click", async () => {
  refreshPhotoDialog.close();
  await refreshWeather(true);
});
refreshPhotoDialog.addEventListener("cancel", async event => {
  event.preventDefault();
  refreshPhotoDialog.close();
  await refreshWeather(false);
});
refreshButton.addEventListener("click", async () => {
  if (refreshing || savingCard) return;
  if (!cardPhoto.hidden) {
    refreshPhotoDialog.showModal();
    return;
  }
  await refreshWeather(true);
});

const saveButton = document.querySelector("#save-button");
const saveDialog = document.querySelector("#save-dialog");
const savePreview = document.querySelector("#save-preview");
const sharePhotoButton = document.querySelector("#share-photo");
const saveHelp = document.querySelector("#save-help");
const saveProgress = document.querySelector("#save-progress");
const downloadPhotoButton = document.querySelector("#download-photo");
let exportGeneration = 0;
let preparedExport = null;

function setExportBusy(busy) {
  saveProgress.hidden = !busy;
  saveDialog.setAttribute("aria-busy", String(busy));
}

function setSaveHelp(message) {
  saveHelp.dataset.i18n = message;
  saveHelp.textContent = translate(message);
}

function downloadPNG(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

function presentExport(blob, filename) {
  setExportBusy(false);
  const touchDevice = window.matchMedia?.("(pointer: coarse)").matches || navigator.maxTouchPoints > 0;
  if (!touchDevice) {
    downloadPNG(blob, filename);
    if (saveDialog.open) saveDialog.close();
    return;
  }
  if (preparedExport) URL.revokeObjectURL(preparedExport.url);
  const file = new File([blob], filename, { type: "image/png" });
  preparedExport = { blob, file, filename, url: URL.createObjectURL(blob) };
  savePreview.src = preparedExport.url;
  savePreview.hidden = false;
  downloadPhotoButton.hidden = false;
  let canSharePhoto = false;
  try {
    canSharePhoto = typeof navigator.share === "function" && !!navigator.canShare?.({ files: [file] });
  } catch { /* A preview and download remain available if sharing is blocked. */ }
  sharePhotoButton.hidden = !canSharePhoto;
  sharePhotoButton.disabled = false;
  setSaveHelp(canSharePhoto
    ? "Tap Save photo to open your phone’s share menu. On iPhone, choose Save Image. On Android, choose a photo app if available."
    : "Touch and hold the image to see your browser’s photo-saving options, or use Download PNG.");
  if (!saveDialog.open) saveDialog.showModal();
}

sharePhotoButton.addEventListener("click", async () => {
  if (!preparedExport || sharePhotoButton.disabled) return;
  sharePhotoButton.disabled = true;
  try {
    // Invoke directly from this tap: rendering first can consume Safari's user activation.
    await navigator.share({ files: [preparedExport.file] });
    saveDialog.close();
  } catch (error) {
    if (error.name !== "AbortError") {
      setSaveHelp("Could not open the share menu. Touch and hold the image for photo-saving options, or use Download PNG.");
    }
  } finally {
    sharePhotoButton.disabled = false;
  }
});
document.querySelector("#download-photo").addEventListener("click", () => {
  if (preparedExport) downloadPNG(preparedExport.blob, preparedExport.filename);
});
document.querySelector("#save-close").addEventListener("click", () => saveDialog.close());
saveDialog.addEventListener("close", () => {
  exportGeneration++;
  setExportBusy(false);
  savePreview.removeAttribute("src");
  if (preparedExport) URL.revokeObjectURL(preparedExport.url);
  preparedExport = null;
  saveButton.focus();
});

let savingCard = false;

saveButton.addEventListener("click", async () => {
  if (savingCard || saveButton.disabled) return;
  savingCard = true;
  const generation = ++exportGeneration;
  savePreview.hidden = true;
  sharePhotoButton.hidden = true;
  downloadPhotoButton.hidden = true;
  setExportBusy(true);
  setSaveHelp("Preparing your high-resolution photo…");
  saveDialog.showModal();
  saveButton.disabled = true;
  saveButton.setAttribute("aria-label", translate("Saving weather card…"));
  imageButton.disabled = true;
  locationButton.disabled = true;
  refreshButton.disabled = true;
  try {
    if (typeof window.html2canvas !== "function") throw new Error("Image export is unavailable. Reload the page and try again.");
    // Give the modal a paint before starting image decoding and canvas rendering.
    if (window.requestAnimationFrame) {
      await new Promise(resolve => window.requestAnimationFrame(() => window.requestAnimationFrame(resolve)));
    }
    if (generation !== exportGeneration) return;
    await document.fonts.ready;
    window.weatherSnapAlignTemperature?.();
    let exportPhoto = null;
    if (!cardPhoto.hidden) {
      await cardPhoto.decode();
      exportPhoto = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error("Could not read the background photo."));
        reader.readAsDataURL(photoFile);
      });
    }
    // Render from the original photo at a consistent resolution, independent of screen size.
    const bounds = weatherCard.getBoundingClientRect();
    if (bounds.width <= 0 || bounds.height <= 0) throw new Error("The weather card is not visible. Please try again.");
    const exportWidth = 4096;
    const exportCanvas = document.createElement("canvas");
    exportCanvas.width = exportWidth;
    exportCanvas.height = Math.round(exportWidth * bounds.height / bounds.width);
    const canvas = await window.html2canvas(weatherCard, {
      canvas: exportCanvas,
      backgroundColor: null,
      width: bounds.width,
      height: bounds.height,
      scale: exportWidth / bounds.width,
      logging: false,
      onclone: async (clonedDocument) => {
        const card = clonedDocument.querySelector(".current-card");
        // Hide controls without changing the card's layout.
        card.querySelectorAll("button, input").forEach(control => { control.style.visibility = "hidden"; });
        card.style.boxShadow = "none";
        card.style.borderRadius = "0";
        card.classList.add("export-card");
        card.dataset.photoStyle = photoStyle;
        const actions = card.querySelector(".card-actions");
        const brand = clonedDocument.createElement("div");
        brand.className = "export-brand";
        const logo = clonedDocument.createElement("img");
        // Data URLs remain exportable even when index.html is opened via file://.
        if (!window.weatherSnapExportLogo?.startsWith("data:image/png;base64,")) {
          throw new Error("The export logo is unavailable. Reload the page and try again.");
        }
        logo.src = window.weatherSnapExportLogo;
        logo.alt = "";
        const brandName = clonedDocument.createElement("span");
        brandName.textContent = "WeatherSnap";
        brand.append(logo, brandName);
        actions.replaceChildren(brand);
        await logo.decode();
        const photo = card.querySelector("#card-photo");
        if (photo && !photo.hidden) {
          // CSS backgrounds are downsampled to screen pixels by html2canvas before
          // scaling. Keep an <img> so its full-resolution pixels are drawn directly.
          // Explicit dimensions reproduce object-fit: cover, which it doesn't support.
          photo.style.transform = "none";
          const box = photo.getBoundingClientRect();
          photo.src = exportPhoto;
          await photo.decode();
          if (!photo.naturalWidth || !photo.naturalHeight) throw new Error("Could not read photo dimensions.");
          const coverScale = Math.max(box.width / photo.naturalWidth, box.height / photo.naturalHeight) * photoFraming.zoom;
          const width = photo.naturalWidth * coverScale;
          const height = photo.naturalHeight * coverScale;
          // html2canvas does not render CSS image filters. Bake only the cropped
          // photo into export pixels, keeping weather text, icons and logo untouched.
          if (window.weatherSnapPhotoFilters.has(photoStyle)) {
            const outputScale = exportWidth / box.width;
            photo.src = window.weatherSnapPhotoFilters.render(photo, photoStyle, {
              x: (box.width - width) * photoFraming.x * outputScale,
              y: (box.height - height) * photoFraming.y * outputScale,
              width: width * outputScale, height: height * outputScale,
            }, exportWidth, Math.round(box.height * outputScale));
            await photo.decode();
            Object.assign(photo.style, {
              filter: "none", width: `${box.width}px`, height: `${box.height}px`,
              left: "0px", top: "0px", right: "auto", bottom: "auto", maxWidth: "none", objectFit: "fill",
            });
          } else Object.assign(photo.style, {
            width: `${width}px`, height: `${height}px`,
            left: `${(box.width - width) * photoFraming.x}px`, top: `${(box.height - height) * photoFraming.y}px`,
            right: "auto", bottom: "auto", maxWidth: "none", objectFit: "fill",
          });
        }
      },
    });
    const blob = await new Promise((resolve, reject) => {
      canvas.toBlob(result => result ? resolve(result) : reject(new Error("Could not create the image.")), "image/png");
    });
    const locationNames = renderedLocation
      ? [renderedLocation.name, renderedLocation.country !== renderedLocation.name ? renderedLocation.country : ""].filter(Boolean)
      : [];
    const exportLocationName = locationNames.join(" ") || currentCity.textContent.trim();
    const city = exportLocationName.normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase() || "unknown";
    const savedAt = new Date();
    const timestamp = String(savedAt.getFullYear()) +
      [savedAt.getMonth() + 1, savedAt.getDate(), savedAt.getHours(), savedAt.getMinutes(), savedAt.getSeconds()]
        .map(value => String(value).padStart(2, "0")).join("") +
      String(savedAt.getMilliseconds()).padStart(3, "0");
    if (generation === exportGeneration) presentExport(blob, `weather-snap-${city}-${timestamp}.png`);
  } catch (error) {
    if (generation === exportGeneration) {
      setExportBusy(false);
      setSaveHelp(`Could not save the weather card. ${error.message || "Please try again."}`);
    }
  } finally {
    savingCard = false;
    saveButton.disabled = currentFooter.hidden;
    saveButton.setAttribute("aria-label", translate("Save weather card"));
    imageButton.disabled = false;
    locationButton.disabled = false;
    refreshButton.disabled = refreshing;
  }
});

const LOCATION_KEY = "weather-snap-location";
const HONG_KONG = {
  name: "Hong Kong",
  latitude: 22.3193,
  longitude: 114.1694,
  country: "Hong Kong",
};

const PRESET_LOCATIONS = {
  accra: {"name": "Accra", "country": "Ghana", "latitude": 5.6037, "longitude": -0.187, "continent": "Africa"},
  cairo: {"name": "Cairo", "country": "Egypt", "latitude": 30.0444, "longitude": 31.2357, "continent": "Africa"},
  capetown: {"name": "Cape Town", "country": "South Africa", "latitude": -33.9249, "longitude": 18.4241, "continent": "Africa"},
  casablanca: {"name": "Casablanca", "country": "Morocco", "latitude": 33.5731, "longitude": -7.5898, "continent": "Africa"},
  johannesburg: {"name": "Johannesburg", "country": "South Africa", "latitude": -26.2041, "longitude": 28.0473, "continent": "Africa"},
  lagos: {"name": "Lagos", "country": "Nigeria", "latitude": 6.5244, "longitude": 3.3792, "continent": "Africa"},
  nairobi: {"name": "Nairobi", "country": "Kenya", "latitude": -1.2921, "longitude": 36.8219, "continent": "Africa"},
  tunis: {"name": "Tunis", "country": "Tunisia", "latitude": 36.8065, "longitude": 10.1815, "continent": "Africa"},
  bangkok: {"name": "Bangkok", "country": "Thailand", "latitude": 13.7563, "longitude": 100.5018, "continent": "Asia"},
  beijing: {"name": "Beijing", "country": "China", "latitude": 39.9042, "longitude": 116.4074, "continent": "Asia"},
  delhi: {"name": "Delhi", "country": "India", "latitude": 28.6139, "longitude": 77.209, "continent": "Asia"},
  dubai: {"name": "Dubai", "country": "United Arab Emirates", "latitude": 25.2048, "longitude": 55.2708, "continent": "Asia"},
  hongkong: {"name": "Hong Kong", "country": "Hong Kong", "latitude": 22.3193, "longitude": 114.1694, "continent": "Asia"},
  jakarta: {"name": "Jakarta", "country": "Indonesia", "latitude": -6.2088, "longitude": 106.8456, "continent": "Asia"},
  kualalumpur: {"name": "Kuala Lumpur", "country": "Malaysia", "latitude": 3.139, "longitude": 101.6869, "continent": "Asia"},
  manila: {"name": "Manila", "country": "Philippines", "latitude": 14.5995, "longitude": 120.9842, "continent": "Asia"},
  mumbai: {"name": "Mumbai", "country": "India", "latitude": 19.076, "longitude": 72.8777, "continent": "Asia"},
  osaka: {"name": "Osaka", "country": "Japan", "latitude": 34.6937, "longitude": 135.5023, "continent": "Asia"},
  seoul: {"name": "Seoul", "country": "South Korea", "latitude": 37.5665, "longitude": 126.978, "continent": "Asia"},
  shanghai: {"name": "Shanghai", "country": "China", "latitude": 31.2304, "longitude": 121.4737, "continent": "Asia"},
  singapore: {"name": "Singapore", "country": "Singapore", "latitude": 1.3521, "longitude": 103.8198, "continent": "Asia"},
  taipei: {"name": "Taipei", "country": "Taiwan", "latitude": 25.033, "longitude": 121.5654, "continent": "Asia"},
  tokyo: {"name": "Tokyo", "country": "Japan", "latitude": 35.6762, "longitude": 139.6503, "continent": "Asia"},
  amsterdam: {"name": "Amsterdam", "country": "Netherlands", "latitude": 52.3676, "longitude": 4.9041, "continent": "Europe"},
  athens: {"name": "Athens", "country": "Greece", "latitude": 37.9838, "longitude": 23.7275, "continent": "Europe"},
  barcelona: {"name": "Barcelona", "country": "Spain", "latitude": 41.3874, "longitude": 2.1686, "continent": "Europe"},
  berlin: {"name": "Berlin", "country": "Germany", "latitude": 52.52, "longitude": 13.405, "continent": "Europe"},
  copenhagen: {"name": "Copenhagen", "country": "Denmark", "latitude": 55.6761, "longitude": 12.5683, "continent": "Europe"},
  dublin: {"name": "Dublin", "country": "Ireland", "latitude": 53.3498, "longitude": -6.2603, "continent": "Europe"},
  lisbon: {"name": "Lisbon", "country": "Portugal", "latitude": 38.7223, "longitude": -9.1393, "continent": "Europe"},
  london: {"name": "London", "country": "United Kingdom", "latitude": 51.5074, "longitude": -0.1278, "continent": "Europe"},
  madrid: {"name": "Madrid", "country": "Spain", "latitude": 40.4168, "longitude": -3.7038, "continent": "Europe"},
  paris: {"name": "Paris", "country": "France", "latitude": 48.8566, "longitude": 2.3522, "continent": "Europe"},
  rome: {"name": "Rome", "country": "Italy", "latitude": 41.9028, "longitude": 12.4964, "continent": "Europe"},
  stockholm: {"name": "Stockholm", "country": "Sweden", "latitude": 59.3293, "longitude": 18.0686, "continent": "Europe"},
  vienna: {"name": "Vienna", "country": "Austria", "latitude": 48.2082, "longitude": 16.3738, "continent": "Europe"},
  zurich: {"name": "Zurich", "country": "Switzerland", "latitude": 47.3769, "longitude": 8.5417, "continent": "Europe"},
  chicago: {"name": "Chicago", "country": "United States", "latitude": 41.8781, "longitude": -87.6298, "continent": "North America"},
  losangeles: {"name": "Los Angeles", "country": "United States", "latitude": 34.0522, "longitude": -118.2437, "continent": "North America"},
  mexicocity: {"name": "Mexico City", "country": "Mexico", "latitude": 19.4326, "longitude": -99.1332, "continent": "North America"},
  miami: {"name": "Miami", "country": "United States", "latitude": 25.7617, "longitude": -80.1918, "continent": "North America"},
  montreal: {"name": "Montreal", "country": "Canada", "latitude": 45.5017, "longitude": -73.5673, "continent": "North America"},
  newyork: {"name": "New York", "country": "United States", "latitude": 40.7128, "longitude": -74.006, "continent": "North America"},
  sanfrancisco: {"name": "San Francisco", "country": "United States", "latitude": 37.7749, "longitude": -122.4194, "continent": "North America"},
  seattle: {"name": "Seattle", "country": "United States", "latitude": 47.6062, "longitude": -122.3321, "continent": "North America"},
  toronto: {"name": "Toronto", "country": "Canada", "latitude": 43.6532, "longitude": -79.3832, "continent": "North America"},
  vancouver: {"name": "Vancouver", "country": "Canada", "latitude": 49.2827, "longitude": -123.1207, "continent": "North America"},
  adelaide: {"name": "Adelaide", "country": "Australia", "latitude": -34.9285, "longitude": 138.6007, "continent": "Oceania"},
  auckland: {"name": "Auckland", "country": "New Zealand", "latitude": -36.8485, "longitude": 174.7633, "continent": "Oceania"},
  brisbane: {"name": "Brisbane", "country": "Australia", "latitude": -27.4698, "longitude": 153.0251, "continent": "Oceania"},
  canberra: {"name": "Canberra", "country": "Australia", "latitude": -35.2809, "longitude": 149.13, "continent": "Oceania"},
  christchurch: {"name": "Christchurch", "country": "New Zealand", "latitude": -43.5321, "longitude": 172.6362, "continent": "Oceania"},
  darwin: {"name": "Darwin", "country": "Australia", "latitude": -12.4634, "longitude": 130.8456, "continent": "Oceania"},
  goldcoast: {"name": "Gold Coast", "country": "Australia", "latitude": -28.0167, "longitude": 153.4, "continent": "Oceania"},
  hobart: {"name": "Hobart", "country": "Australia", "latitude": -42.8821, "longitude": 147.3272, "continent": "Oceania"},
  honolulu: {"name": "Honolulu", "country": "United States", "latitude": 21.3099, "longitude": -157.8581, "continent": "Oceania"},
  melbourne: {"name": "Melbourne", "country": "Australia", "latitude": -37.8136, "longitude": 144.9631, "continent": "Oceania"},
  perth: {"name": "Perth", "country": "Australia", "latitude": -31.9505, "longitude": 115.8605, "continent": "Oceania"},
  sydney: {"name": "Sydney", "country": "Australia", "latitude": -33.8688, "longitude": 151.2093, "continent": "Oceania"},
  wellington: {"name": "Wellington", "country": "New Zealand", "latitude": -41.2865, "longitude": 174.7762, "continent": "Oceania"},
  bogota: {"name": "Bogota", "country": "Colombia", "latitude": 4.711, "longitude": -74.0721, "continent": "South America"},
  buenosaires: {"name": "Buenos Aires", "country": "Argentina", "latitude": -34.6037, "longitude": -58.3816, "continent": "South America"},
  lima: {"name": "Lima", "country": "Peru", "latitude": -12.0464, "longitude": -77.0428, "continent": "South America"},
  riodejaneiro: {"name": "Rio de Janeiro", "country": "Brazil", "latitude": -22.9068, "longitude": -43.1729, "continent": "South America"},
  santiago: {"name": "Santiago", "country": "Chile", "latitude": -33.4489, "longitude": -70.6693, "continent": "South America"},
  saopaulo: {"name": "São Paulo", "country": "Brazil", "latitude": -23.5505, "longitude": -46.6333, "continent": "South America"},
};
const SELECTION_KEY = "weather-snap-selection";
const locationButton = document.querySelector("#location-button");
const locationDialog = document.querySelector("#location-dialog");
const locationSelect = document.querySelector("#location-select");
const locationForm = document.querySelector("#location-form");
let selectedLocation = "current";
try {
  const savedSelection = localStorage.getItem(SELECTION_KEY);
  if (Object.hasOwn(PRESET_LOCATIONS, savedSelection)) selectedLocation = savedSelection;
} catch { /* Browser storage is optional. */ }

const continents = [...new Set(Object.values(PRESET_LOCATIONS).map(location => location.continent))]
  .sort((a, b) => a.localeCompare(b, "en"));
const locationOptionGroups = [];
const locationOptions = [];
for (const continent of continents) {
  const group = document.createElement("optgroup");
  group.dataset.translationKey = continent;
  locationOptionGroups.push(group);
  const cities = Object.entries(PRESET_LOCATIONS)
    .filter(([, location]) => location.continent === continent)
    .sort(([, a], [, b]) => a.name.localeCompare(b.name, "en"));
  for (const [key, location] of cities) {
    const option = document.createElement("option");
    option.value = key;
    locationOptions.push({ option, location });
    group.append(option);
  }
  locationSelect.append(group);
}

function updateLocationLabels() {
  locationOptionGroups.forEach(group => { group.label = translate(group.dataset.translationKey); });
  locationOptions.forEach(({ option, location }) => { option.textContent = locationLabel(location); });
}
updateLocationLabels();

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
  currentStatusMessage = message;
  notice.textContent = translate(message);
  notice.hidden = !message;
}

function beginRequest(message) {
  window.renderHourlyWeather?.("loading");
  window.renderLocationMap?.("loading");
  requestId += 1;
  saveButton.disabled = true;
  currentDate.textContent = "";
  weatherPanels.forEach((panel) => { panel.hidden = true; });
  setStatus(message);
  return requestId;
}

function showError(error, id) {
  if (id !== requestId) return;
  window.renderHourlyWeather?.("error");
  window.renderLocationMap?.("error");
  currentCityMessage = "Weather unavailable";
  renderedLocation = null;
  renderedWeather = null;
  currentCity.textContent = translate(currentCityMessage);
  setStatus(error.message || "Could not load weather. Please try again.");
}

async function fetchJSON(url, timeout = 12000, cache = "default") {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const response = await fetch(url, { signal: controller.signal, cache });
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

function weatherDescription(code, isDay) {
  const descriptions = {
    0: isDay === 0 ? "Clear night" : "Clear sky", 1: "Mostly clear", 2: "Partly cloudy", 3: "Overcast",
    45: "Foggy", 48: "Freezing fog", 51: "Light drizzle", 53: "Drizzle", 55: "Heavy drizzle",
    56: "Light freezing drizzle", 57: "Heavy freezing drizzle", 61: "Light rain", 63: "Rain", 65: "Heavy rain",
    66: "Light freezing rain", 67: "Heavy freezing rain", 71: "Light snow", 73: "Snow", 75: "Heavy snow",
    77: "Snow grains", 80: "Light rain showers", 81: "Rain showers", 82: "Heavy rain showers",
    85: "Light snow showers", 86: "Heavy snow showers", 95: "Thunderstorm", 96: "Thunderstorm with hail",
    97: "Heavy thunderstorm", 99: "Thunderstorm with heavy hail",
  };
  return descriptions[code] || "Unknown conditions";
}

function weatherIconType(code, isDay) {
  if (code === 0) return isDay === 0 ? "clear-night" : isDay === 1 ? "sunny" : "unknown";
  if (code === 1 || code === 2) return isDay === 0 ? "partly-cloudy-night" : isDay === 1 ? "partly-cloudy-day" : "cloudy";
  if (code === 3) return "cloudy";
  if ([45, 48].includes(code)) return "fog";
  if ([56, 57, 66, 67].includes(code)) return "freezing-rain";
  if ([51, 53, 55].includes(code)) return "drizzle";
  if ([61, 80].includes(code)) return "light-rain";
  if ([63, 81].includes(code)) return "rain";
  if ([65, 82].includes(code)) return "heavy-rain";
  if ([71, 73, 75, 77, 85, 86].includes(code)) return "snow";
  if ([96, 99].includes(code)) return "thunderstorm-hail";
  if ([95, 97].includes(code)) return "thunderstorm";
  return "unknown";
}

function weatherIconMarkup(type) {
  // Layered SVG shapes stay sharp in the card and high-resolution exports.
  const sun = '<g stroke="#ffc65c" stroke-width="3.5"><path d="M50 6v9m0 70v9M6 50h9m70 0h9M19 19l7 7m48 48 7 7m0-62-7 7M26 74l-7 7"/><circle cx="50" cy="50" r="25" fill="#ffbf4b" stroke="none"/><circle cx="48" cy="47" r="22" fill="#ffda73" stroke="none"/><path d="M34 46a15 15 0 0 1 16-14" stroke="#fff0b3" stroke-width="4"/></g>';
  // A crescent represents night, not a calculated lunar phase.
  const moon = '<path fill="#ffd278" stroke="#ffe7a7" stroke-width="2" d="M65 16a33 33 0 1 0 19 53A32 32 0 0 1 65 16Z"/><path d="M34 38a24 24 0 0 0 15 37" stroke="#fff2c8" stroke-width="4"/><g fill="#e8b963" stroke="none"><circle cx="33" cy="54" r="3"/><circle cx="48" cy="73" r="4"/><circle cx="35" cy="67" r="2"/></g>';
  const cloud = '<path fill="#a8bfd7" stroke="#a8bfd7" stroke-width="2" d="M24 65a15 15 0 1 1 1-30 23 23 0 0 1 44 4 13 13 0 1 1 7 26Z"/><path fill="#edf5ff" stroke="none" d="M24 59a12 12 0 1 1 4-23 20 20 0 0 1 39 6 11 11 0 1 1 9 17Z"/><path d="M35 35a15 15 0 0 1 25-3" stroke="#fff" stroke-width="3"/>';
  const stormCloud = cloud + '<path d="M20 59h58" stroke="#7896b5" stroke-width="5" opacity=".65"/>';
  const rain = (count, length) => `<g fill="#67c6f4" stroke="#b6eaff" stroke-width="1">${Array.from({ length: count }, (_, i) => {
    const x = 23 + i * (52 / Math.max(1, count - 1));
    return `<path d="M${x} 72q-9 ${length} -4 ${length + 2}q6 2 4 -${length + 2}Z"/>`;
  }).join("")}</g>`;
  const snowflake = (x, y) => `<g transform="translate(${x},${y})" stroke="#d3f0ff" stroke-width="1.6"><path d="M0-8v16m-7-12 14 8m-14 0 14-8M-3-6l3 2 3-2M-3 6l3-2 3 2M-7 0l3 1-1 3M7 0l-3 1 1 3"/></g>`;
  const snow = snowflake(25, 81) + snowflake(50, 86) + snowflake(75, 81);
  const lightning = '<path fill="#ffc34e" stroke="#ffeaaa" stroke-width="1.5" d="m51 61-14 19h12l-6 17 24-25H54l7-11Z"/>';
  const icons = {
    sunny: sun,
    "clear-night": moon + '<path stroke="#fff0c2" d="M26 16v8m-4-4h8m52 10v8m-4-4h8"/>',
    "partly-cloudy-day": `<g transform="translate(31,-9) scale(.67)">${sun}</g>${cloud}`,
    "partly-cloudy-night": `<g transform="translate(26,-9) scale(.7)">${moon}</g>${cloud}`,
    cloudy: `<g transform="translate(20,-12) scale(.85)" opacity=".65">${cloud}</g>${cloud}`,
    fog: cloud + '<path stroke="#d6e4f2" d="M18 75h64M25 85h50M32 95h36"/>',
    drizzle: cloud + rain(3, 3),
    "light-rain": cloud + rain(2, 9),
    rain: cloud + rain(3, 12),
    "heavy-rain": stormCloud + rain(5, 17),
    "freezing-rain": cloud + rain(2, 12) + '<path stroke="#e8f6ff" d="M50 76v16m-6-12 12 8m0-8-12 8"/>',
    snow: cloud + snow,
    thunderstorm: stormCloud + lightning + rain(2, 10),
    "thunderstorm-hail": stormCloud + lightning + '<g fill="#e8f6ff" stroke="none"><circle cx="25" cy="80" r="4"/><circle cx="77" cy="80" r="4"/><circle cx="70" cy="92" r="3"/></g>',
    unknown: '<circle cx="50" cy="50" r="30" stroke="#d6e4f2"/><path stroke="#d6e4f2" d="M40 39a10 10 0 0 1 20 0c0 8-10 8-10 17m0 9v2"/>',
  };
  return `<g fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="3">${icons[type] || icons.unknown}</g>`;
}

function centerWeatherIcon(svg) {
  const artwork = svg.firstElementChild;
  if (!artwork || typeof artwork.getBBox !== "function") return;
  // Measure the complete drawing, including nested sun/moon and precipitation,
  // rather than assuming that every composition fills the same part of the viewBox.
  artwork.removeAttribute("transform");
  const bounds = artwork.getBBox();
  if (!bounds.width || !bounds.height) return;
  const x = 50 - (bounds.x + bounds.width / 2);
  const y = 50 - (bounds.y + bounds.height / 2);
  artwork.setAttribute("transform", `translate(${x},${y})`);
}

function renderWeatherIcon(code, isDay) {
  const type = weatherIconType(code, isDay);
  conditionIcon.dataset.weather = type;
  conditionIcon.innerHTML = weatherIconMarkup(type);
  centerWeatherIcon(conditionIcon);
}

function renderWeatherLegend() {
  const legend = document.querySelector("#weather-legend");
  const entries = [
    ["sunny", "Clear sky"], ["clear-night", "Clear night"],
    ["partly-cloudy-day", "Partly cloudy (day)"], ["partly-cloudy-night", "Partly cloudy (night)"],
    ["cloudy", "Overcast"], ["fog", "Foggy"], ["drizzle", "Drizzle"],
    ["light-rain", "Light rain"], ["rain", "Rain"], ["heavy-rain", "Heavy rain"],
    ["freezing-rain", "Freezing rain"], ["snow", "Snow"],
    ["thunderstorm", "Thunderstorm"], ["thunderstorm-hail", "Thunderstorm with hail"],
    ["unknown", "Unknown conditions"],
  ];
  legend.innerHTML = entries.map(([type, label]) =>
    `<li><svg viewBox="0 0 100 100" aria-hidden="true">${weatherIconMarkup(type)}</svg><span>${translate(label)}</span></li>`
  ).join("");
  legend.querySelectorAll("svg").forEach(centerWeatherIcon);
}

function formatTime(isoTime) {
  if (!isoTime) return "--";
  const match = isoTime.match(/T(\d{2}):(\d{2})/);
  if (!match) return isoTime;
  const hour = Number(match[1]);
  const minute = match[2];
  const isChinese = window.weatherSnapLanguage === "zh-Hant";
  const period = hour >= 12 ? (isChinese ? "下午" : "PM") : (isChinese ? "上午" : "AM");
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
  const locale = window.weatherSnapLanguage === "zh-Hant" ? "zh-Hant" : "en-AU";
  return new Intl.DateTimeFormat(locale, {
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
    return translate([location.name, location.state, location.country].filter(Boolean).join(", "));
  }
  return translate(location.name || `${location.latitude.toFixed(2)}, ${location.longitude.toFixed(2)}`);
}

async function reverseGeocode(location) {
  try {
    const url = new URL("https://nominatim.openstreetmap.org/reverse");
    url.search = new URLSearchParams({
      lat: String(location.latitude),
      lon: String(location.longitude),
      format: "jsonv2",
      "accept-language": "en",
      zoom: "14",
      layer: "address",
    });
    const data = await fetchJSON(url, 4000);
    const address = data.address || {};
    // Prefer the suburb over the broader city; retain useful fallbacks worldwide.
    const name = address.suburb || address.neighbourhood || address.quarter ||
      address.village || address.hamlet || address.town || address.city_district ||
      address.city || address.municipality || address.county || data.name;
    const country = address.country;
    let state;
    if (address.country_code?.toLowerCase() === "au" || country === "Australia") {
      const states = {
        "New South Wales": "NSW", "Victoria": "VIC", "Queensland": "QLD",
        "South Australia": "SA", "Western Australia": "WA", "Tasmania": "TAS",
        "Northern Territory": "NT", "Australian Capital Territory": "ACT",
      };
      const isoState = address["ISO3166-2-lvl4"]?.replace(/^AU-/, "");
      state = states[address.state] ||
        (Object.values(states).includes(isoState) ? isoState : address.state);
    }
    return name ? { ...location, name, state, country } : location;
  } catch {
    return { ...location, name: `${location.latitude.toFixed(2)}, ${location.longitude.toFixed(2)}` };
  }
}

function renderCurrentWeather() {
  window.renderHourlyWeather?.();
  window.renderLocationMap?.();
  if (!renderedLocation || !renderedWeather) return;
  const { current, daily } = renderedWeather;
  currentCity.textContent = locationLabel(renderedLocation);
  conditionName.textContent = translate(weatherDescription(current.weather_code, current.is_day));
  const utcOffset = formatUtcOffset(renderedWeather.utc_offset_seconds);
  currentDate.textContent = `${formatDate(current.time.slice(0, 10))} ${formatTime(current.time)}${utcOffset ? ` ${utcOffset}` : ""}`;
  currentFooter.innerHTML =
    `<span><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 8h13a2.5 2.5 0 1 0-2.4-3.2M3 12h17a2.5 2.5 0 1 1-2.4 3.2M3 16h8"></path></svg> ${translate(`Wind ${Math.round(current.wind_speed_10m)} km/h`)}</span>` +
    `<span><svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"></circle><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"></path></svg> ${translate(`UV index ${Math.round(daily.uv_index_max[0])}`)}</span>` +
    `<span><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 3C10 6 5 11 5 15a7 7 0 0 0 14 0c0-4-5-9-7-12Z"></path><path d="M8 15a4 4 0 0 0 4 4"></path></svg> ${translate(`${Math.round(current.precipitation)} mm rain`)}</span>`;
}

window.addEventListener?.("weather-snap-language-change", () => {
  if (infoDialog.open) renderWeatherLegend();
  updateLocationLabels();
  setStatus(currentStatusMessage);
  if (renderedLocation && renderedWeather) renderCurrentWeather();
  else currentCity.textContent = translate(currentCityMessage);
});

async function loadWeather(location, id, explanation = "") {
  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.search = new URLSearchParams({
    latitude: String(location.latitude),
    longitude: String(location.longitude),
    current: "temperature_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m,is_day",
    daily: "uv_index_max,weather_code,temperature_2m_max,temperature_2m_min,wind_speed_10m_max,precipitation_sum",
    timezone: "auto",
    forecast_days: "8",
    hourly: "temperature_2m,apparent_temperature,weather_code,is_day,wind_speed_10m,precipitation,uv_index",
    past_hours: "3",
    forecast_hours: "13",
  });

  const weather = await fetchJSON(url, 12000, "no-store");
  if (id !== requestId) return false;
  if (!weather.current || !Number.isFinite(weather.current.temperature_2m) ||
      !weather.daily?.uv_index_max?.length) {
    throw new Error("The weather service returned incomplete data. Please try again.");
  }
  const current = weather.current;
  temperature.dataset.celsius = current.temperature_2m;
  apparentTemperature.dataset.celsius = current.apparent_temperature;
  weatherCard.dataset.weather = weatherIconType(current.weather_code, current.is_day);
  weatherCard.dataset.period = current.is_day === 0 ? "night" : "day";
  renderedLocation = location;
  renderedWeather = weather;
  currentCityMessage = "";
  renderCurrentWeather();

  setStatus(explanation);
  renderTemperatures();
  weatherPanels.forEach((panel) => { panel.hidden = false; });
  renderWeatherIcon(current.weather_code, current.is_day);
  saveButton.disabled = savingCard;
  return true;
}

async function initializeLocation(refresh = false) {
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
          { enableHighAccuracy: true, timeout: 10000, maximumAge: refresh ? 0 : 300000 });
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
      renderedLocation = named;
      renderCurrentWeather();
      saveLocation(named);
    }
  } catch (error) {
    showError(error, id);
  }
}

restorePersistedPhoto();
if (selectedLocation === "current") initializeLocation();
else selectPreset(selectedLocation);
