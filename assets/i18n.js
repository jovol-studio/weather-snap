const LANGUAGE_KEY = "weather-snap-language";
let language = "en";
try { if (localStorage.getItem(LANGUAGE_KEY) === "zh-Hant") language = "zh-Hant"; } catch { /* Storage is optional. */ }
const TRADITIONAL_CHINESE = {
  "Black & White": "黑白", "Brighter": "明亮", "Sepia": "懷舊棕褐", "Vivid": "鮮明",
  "Choose photo style": "選擇相片風格", "Photo style": "相片風格",
  "Original": "原圖", "Dark gradient": "深色漸層", "Soft gradient": "柔和漸層",
  "Warm glow": "暖色光暈", "Cool tint": "冷色調", "Vintage wash": "復古色調",
  "Preview a style, then Apply. Your choice is also used in saved photos. Original keeps the photo free of overlays.": "預覽風格後按「套用」，儲存的相片亦會使用此風格。「原圖」不會加入覆蓋效果。",
  "Share this app": "分享此應用程式",
  "Link Copied": "已複製連結",
  "Please copy the link below.": "請複製下方連結。",
  "Link to WeatherSnap": "WeatherSnap 連結",
  "Location map": "位置地圖",
  "Hourly weather": "每小時天氣",
  "Past 3 hours · Current hour · Next 12 hours": "過去三小時 · 目前時段 · 未來十二小時",
  "Local time": "當地時間", "Hourly conditions": "天氣狀況", "Temperature": "氣溫", "Hourly details": "每小時詳情",
  "Past hour": "過去", "Current hour": "目前時段", "Forecast": "預報",
  "Loading hourly weather…": "正在載入每小時天氣…",
  "Hourly weather unavailable. Refresh to try again.": "暫時無法提供每小時天氣，請更新後再試。",
  "Some hourly data is unavailable.": "部分時段的天氣資料暫時無法提供。",
  "Past hours are model estimates. Precipitation is the total for the preceding hour, including rain and snow.": "過去時段為氣象模型估算。降水量為之前一小時的總量，包括雨及雪。",
  "Show seven-day forecast": "查看七天天氣預報",
  "Double-click or double-tap for the forecast": "按兩下查看天氣預報",
  "Next 7 days": "未來七天",
  "Starting tomorrow, in the selected location’s local time.": "由所選地點當地時間的明天開始。",
  "Forecast date": "日期", "Daily weather": "天氣", "High / Low": "最高／最低", "Daily details": "每日詳情",
  "Max wind": "最高風速", "Precipitation": "降水量",
  "Daily precipitation includes rain, showers and snow.": "每日降水量包括雨、驟雨及雪。",
  "Some forecast days are unavailable.": "部分日子的預報暫時無法提供。",
  "Forecast unavailable. Refresh the weather and try again.": "暫時無法提供預報，請更新天氣後再試。",
  "Choose temperature style": "選擇溫度樣式",
  "Double-click or double-tap to choose a style": "按兩下以選擇樣式",
  "Temperature style": "溫度樣式",
  "Choose a style for your temperature. Your choice is also used in saved photos.": "選擇溫度的顯示樣式，儲存的相片亦會使用此樣式。",
  "Classic": "經典", "Bold": "粗體", "Light": "纖細",
  "Serif": "襯線", "Editorial": "典雅", "Mono": "等寬",
  "Condensed": "窄體", "Rounded": "圓體", "Italic": "斜體",
  "Weather icon legend": "天氣圖示說明",
  "Partly cloudy (day)": "局部多雲（日間）",
  "Partly cloudy (night)": "局部多雲（夜間）",
  "Freezing rain": "凍雨",
  "Icons follow the reported weather and day or night. The moon is a night symbol, not the actual moon phase.": "圖示根據天氣資料及日夜狀態顯示。月亮代表夜間，並非實際月相。",
  "Preparing your high-resolution photo…": "正在製作高解像度相片…",
  "Current weather": "目前天氣",
  "Detecting location…": "正在偵測位置…",
  "Detecting your location...": "正在偵測你的位置…",
  "Switch to Traditional Chinese": "切換至繁體中文",
  "Switch to English": "切換至英文",
  "Switch language": "切換語言",
  "Refresh weather": "更新天氣",
  "Refresh weather?": "要更新天氣嗎？",
  "Keep your background photo, or remove it from this card and this browser while the weather updates.": "更新天氣時，可以保留背景相片，或從卡片及此瀏覽器移除。",
  "Keep photo": "保留相片",
  "Remove photo": "移除相片",
  "Adjust background photo": "調整背景相片",
  "Double-click or double-tap to adjust photo": "按兩下以調整相片",
  "Refresh weather and clear photo": "更新天氣並清除相片",
  "Choose location": "選擇地點",
  "Choose background photo": "選擇背景相片",
  "Save weather card": "儲存天氣卡片",
  "Saving weather card…": "正在儲存天氣卡片…",
  "Feels like": "體感溫度",
  "Wind": "風速",
  "km/h": "公里／小時",
  "UV index": "紫外線指數",
  "mm rain": "毫米降雨",
  "Weather location": "天氣地點",
  "Current location": "目前位置",
  "Current location uses your browser’s location permission.": "目前位置需要取得瀏覽器的位置權限。",
  "Cancel": "取消",
  "Show weather": "顯示天氣",
  "About WeatherSnap": "關於 WeatherSnap",
  "A simple snapshot of the weather at your current location or a city you choose.": "簡潔呈現目前位置或所選城市的天氣。",
  "Weather data": "天氣資料",
  "Temperature, feels-like temperature, conditions, wind, precipitation and daily UV index come from ": "氣溫、體感溫度、天氣狀況、風速、降雨量及每日紫外線指數由以下來源提供：",
  ". The date and time show the weather reading in the selected location’s timezone.": "。日期及時間以所選地點的時區顯示，代表該筆天氣資料的時間。",
  "The displayed date and time are the timestamp of the latest weather data returned by the provider, not a live clock, and may be delayed.": "顯示的日期及時間是天氣服務回傳的最新資料時間，並非即時時鐘，可能會有延遲。",
  "Location names": "地點名稱",
  "Detected coordinates are matched to place names using OpenStreetMap’s Nominatim service. Location data © ": "透過 OpenStreetMap 的 Nominatim 服務，將偵測到的座標轉換為地點名稱。地點資料 © ",
  "OpenStreetMap contributors": "OpenStreetMap 貢獻者",
  "Your browser asks permission to detect your location. Your location choice is remembered on this device.": "瀏覽器會要求你允許偵測位置。你選擇的地點會記錄在此裝置上。",
  "Close": "關閉",
  "Save your weather photo": "儲存天氣相片",
  "Your weather card ready to save": "準備儲存的天氣卡片",
  "Download PNG": "下載 PNG",
  "Save photo": "儲存相片",
  "Adjust your photo": "調整相片",
  "Drag to move the photo. Pinch with two fingers or use the slider to zoom. Zoom out to 100% to fill the frame.": "拖曳可移動相片，以雙指縮放或使用滑桿調整大小。縮小至 100% 時，相片會填滿畫面。",
  "Photo framing preview": "相片構圖預覽",
  "Background photo framing preview": "背景相片構圖預覽",
  "Zoom": "縮放",
  "Reset": "重設",
  "Apply": "套用",
  "Tap Save photo to open your phone’s share menu. On iPhone, choose Save Image. On Android, choose a photo app if available.": "點選「儲存相片」開啟手機分享選單。在 iPhone 選擇「儲存影像」；在 Android 可選擇相片應用程式（如有提供）。",
  "Touch and hold the image to see your browser’s photo-saving options, or use Download PNG.": "長按圖片查看瀏覽器的儲存選項，或選擇「下載 PNG」。",
  "Could not open the share menu. Touch and hold the image for photo-saving options, or use Download PNG.": "無法開啟分享選單。請長按圖片查看儲存選項，或選擇「下載 PNG」。",
  "Could not open this image. Please choose a JPG, PNG or another supported image.": "無法開啟此圖片。請選擇 JPG、PNG 或其他支援的圖片格式。",
  "Could not save this photo for next time.": "無法儲存此相片供下次使用。",
  "Could not restore your saved photo. Please choose it again.": "無法還原已儲存的相片，請重新選擇。",
  "Could not clear the saved photo. It may return next time.": "無法清除已儲存的相片，下次開啟時可能會再次顯示。",
  "Image export is unavailable. Reload the page and try again.": "無法匯出圖片。請重新載入頁面後再試。",
  "Could not read the background photo.": "無法讀取背景相片。",
  "The weather card is not visible. Please try again.": "無法顯示天氣卡片，請再試一次。",
  "The export logo is unavailable. Reload the page and try again.": "無法載入匯出標誌。請重新載入頁面後再試。",
  "Could not read photo dimensions.": "無法讀取相片尺寸。",
  "Could not create the image.": "無法建立圖片。",
  "Could not save the weather card.": "無法儲存天氣卡片。",
  "Please try again.": "請再試一次。",
  "Loading weather for {location}...": "正在載入{location}的天氣…",
  "Weather unavailable": "無法取得天氣",
  "Could not load weather. Please try again.": "無法載入天氣，請再試一次。",
  "Weather service is busy. Please try again shortly.": "天氣服務繁忙，請稍後再試。",
  "Could not load data (HTTP {status}). Please try again.": "無法載入資料（HTTP {status}），請再試一次。",
  "The request timed out. Please try again.": "請求逾時，請再試一次。",
  "Could not reach the weather service. Check your connection and try again.": "無法連線至天氣服務。請檢查網絡連線後再試。",
  "The weather service returned incomplete data. Please try again.": "天氣服務傳回的資料不完整，請再試一次。",
  "Location requires HTTPS or localhost.": "位置偵測需要 HTTPS 或 localhost。",
  "This browser does not support location detection.": "此瀏覽器不支援位置偵測。",
  "Location access was denied. Allow it in your browser settings and reload.": "位置權限被拒絕。請在瀏覽器設定中允許存取位置，然後重新載入。",
  "Location detection timed out.": "位置偵測逾時。",
  "Your location is currently unavailable.": "暫時無法取得你的位置。",
  "Using {location}.": "目前使用{location}。",
  "Loading live weather...": "正在載入最新天氣…",
  "Clear night": "晴朗夜空",
  "Clear sky": "晴天",
  "Mostly clear": "大致天晴",
  "Partly cloudy": "局部多雲",
  "Overcast": "陰天",
  "Foggy": "有霧",
  "Freezing fog": "凍霧",
  "Light drizzle": "輕微毛毛雨",
  "Drizzle": "毛毛雨",
  "Heavy drizzle": "濃密毛毛雨",
  "Light freezing drizzle": "輕微凍毛毛雨",
  "Heavy freezing drizzle": "濃密凍毛毛雨",
  "Light rain": "小雨",
  "Rain": "下雨",
  "Heavy rain": "大雨",
  "Light freezing rain": "輕微凍雨",
  "Heavy freezing rain": "強烈凍雨",
  "Light snow": "小雪",
  "Snow": "下雪",
  "Heavy snow": "大雪",
  "Snow grains": "雪粒",
  "Light rain showers": "輕微驟雨",
  "Rain showers": "驟雨",
  "Heavy rain showers": "強烈驟雨",
  "Light snow showers": "輕微驟雪",
  "Heavy snow showers": "強烈驟雪",
  "Thunderstorm": "雷暴",
  "Thunderstorm with hail": "雷暴伴隨冰雹",
  "Heavy thunderstorm": "強烈雷暴",
  "Thunderstorm with heavy hail": "雷暴伴隨強烈冰雹",
  "Unknown conditions": "天氣狀況不明",
  "Africa": "非洲",
  "Asia": "亞洲",
  "Europe": "歐洲",
  "North America": "北美洲",
  "Oceania": "大洋洲",
  "South America": "南美洲",
  "Accra": "阿克拉",
  "Cairo": "開羅",
  "Cape Town": "開普敦",
  "Casablanca": "卡薩布蘭卡",
  "Johannesburg": "約翰內斯堡",
  "Lagos": "拉各斯",
  "Nairobi": "內羅畢",
  "Tunis": "突尼斯",
  "Bangkok": "曼谷",
  "Beijing": "北京",
  "Delhi": "德里",
  "Dubai": "杜拜",
  "Hong Kong": "香港",
  "Jakarta": "雅加達",
  "Kuala Lumpur": "吉隆坡",
  "Manila": "馬尼拉",
  "Mumbai": "孟買",
  "Osaka": "大阪",
  "Seoul": "首爾",
  "Shanghai": "上海",
  "Singapore": "新加坡",
  "Taipei": "台北",
  "Tokyo": "東京",
  "Amsterdam": "阿姆斯特丹",
  "Athens": "雅典",
  "Barcelona": "巴塞隆拿",
  "Berlin": "柏林",
  "Copenhagen": "哥本哈根",
  "Dublin": "都柏林",
  "Lisbon": "里斯本",
  "London": "倫敦",
  "Madrid": "馬德里",
  "Paris": "巴黎",
  "Rome": "羅馬",
  "Stockholm": "斯德哥爾摩",
  "Vienna": "維也納",
  "Zurich": "蘇黎世",
  "Chicago": "芝加哥",
  "Los Angeles": "洛杉磯",
  "Mexico City": "墨西哥城",
  "Miami": "邁阿密",
  "Montreal": "蒙特利爾",
  "New York": "紐約",
  "San Francisco": "三藩市",
  "Seattle": "西雅圖",
  "Toronto": "多倫多",
  "Vancouver": "溫哥華",
  "Adelaide": "阿德萊德",
  "Auckland": "奧克蘭",
  "Brisbane": "布里斯本",
  "Canberra": "坎培拉",
  "Christchurch": "基督城",
  "Darwin": "達爾文",
  "Gold Coast": "黃金海岸",
  "Hobart": "荷伯特",
  "Honolulu": "檀香山",
  "Melbourne": "墨爾本",
  "Perth": "珀斯",
  "Sydney": "雪梨",
  "Wellington": "威靈頓",
  "Bogota": "波哥大",
  "Buenos Aires": "布宜諾斯艾利斯",
  "Lima": "利馬",
  "Rio de Janeiro": "里約熱內盧",
  "Santiago": "聖地牙哥",
  "São Paulo": "聖保羅",
  "Ghana": "加納",
  "Egypt": "埃及",
  "South Africa": "南非",
  "Morocco": "摩洛哥",
  "Nigeria": "尼日利亞",
  "Kenya": "肯亞",
  "Tunisia": "突尼斯",
  "Thailand": "泰國",
  "China": "中國",
  "India": "印度",
  "United Arab Emirates": "阿拉伯聯合酋長國",
  "Indonesia": "印尼",
  "Malaysia": "馬來西亞",
  "Philippines": "菲律賓",
  "Japan": "日本",
  "South Korea": "南韓",
  "Taiwan": "台灣",
  "Netherlands": "荷蘭",
  "Greece": "希臘",
  "Spain": "西班牙",
  "Germany": "德國",
  "Denmark": "丹麥",
  "Ireland": "愛爾蘭",
  "Portugal": "葡萄牙",
  "United Kingdom": "英國",
  "France": "法國",
  "Italy": "意大利",
  "Sweden": "瑞典",
  "Austria": "奧地利",
  "Switzerland": "瑞士",
  "United States": "美國",
  "Mexico": "墨西哥",
  "Canada": "加拿大",
  "Australia": "澳洲",
  "New Zealand": "紐西蘭",
  "Colombia": "哥倫比亞",
  "Argentina": "阿根廷",
  "Peru": "秘魯",
  "Brazil": "巴西",
  "Chile": "智利"
};
function t(message, values = {}) {
  let translated = message;
  if (language === "zh-Hant") {
    const entries = Object.entries(TRADITIONAL_CHINESE).sort(([left], [right]) => right.length - left.length);
    for (const [source, target] of entries) {
      if (!source.includes("{")) continue;
      const placeholders = [];
      const pattern = source
        .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
        .replace(/\\\{(\w+)\\\}/g, (_, key) => {
          placeholders.push(key);
          return "(.+?)";
        });
      translated = translated.replace(new RegExp(pattern, "g"), (...matches) => {
        const captures = matches.slice(1, placeholders.length + 1);
        return target.replace(/\{(\w+)\}/g, (_, key) => {
          const value = values[key] ?? captures[placeholders.indexOf(key)];
          return value === undefined ? "" : translateLiteral(String(value), entries);
        });
      });
    }
    translated = translateLiteral(translated, entries);
  }
  return translated.replace(/\{(\w+)\}/g, (match, key) => String(values[key] ?? match));
}

function translateLiteral(message, entries = Object.entries(TRADITIONAL_CHINESE).sort(([left], [right]) => right.length - left.length)) {
  return entries
    .filter(([source]) => !source.includes("{"))
    .reduce((text, [source, target]) => text.split(source).join(target), message);
}

function translateStaticContent() {
  document.documentElement.lang = language;
  document.querySelectorAll("[data-i18n]").forEach(element => { element.textContent = t(element.dataset.i18n); });
  for (const attribute of ["aria-label", "title", "alt"]) {
    document.querySelectorAll(`[data-i18n-${attribute}]`).forEach(element => {
      element.setAttribute(attribute, t(element.getAttribute(`data-i18n-${attribute}`)));
    });
  }
}

const languageToggle = document.querySelector("#language-toggle");
function updateLanguageToggle() {
  const label = t(language === "en" ? "Switch to Traditional Chinese" : "Switch to English");
  languageToggle.setAttribute("aria-label", label);
  languageToggle.title = label;
}

window.weatherSnapTranslate = t;
window.weatherSnapLanguage = language;
languageToggle.addEventListener("click", () => {
  language = language === "en" ? "zh-Hant" : "en";
  window.weatherSnapLanguage = language;
  try { localStorage.setItem(LANGUAGE_KEY, language); } catch { /* Storage is optional. */ }
  translateStaticContent();
  updateLanguageToggle();
  window.dispatchEvent(new Event("weather-snap-language-change"));
});
translateStaticContent();
updateLanguageToggle();
