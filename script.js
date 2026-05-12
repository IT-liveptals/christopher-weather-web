/* ─── CONFIG ──────────────────────────────────────────────── */
const API_KEY = 'edeeac106eeecf4a00aa102b84e145bd';
const BASE    = 'https://api.openweathermap.org/data/2.5';
const ICON    = 'https://openweathermap.org/img/wn/';

/* ─── STATE ───────────────────────────────────────────────── */
let unitC        = true;  // true = Celsius, false = Fahrenheit
let rawTemp      = null;
let rawFeels     = null;
let forecastData = [];

/* ─── BUILD ANIMATED SKY ──────────────────────────────────── */
(function buildSky() {
  const bg = document.getElementById('skyBg');

  // Stars
  for (let i = 0; i < 120; i++) {
    const s  = document.createElement('div');
    s.className = 'star';
    const sz = Math.random() * 2.4 + 0.4;
    s.style.cssText = `
      width:${sz}px; height:${sz}px;
      left:${Math.random() * 100}%; top:${Math.random() * 100}%;
      --d:${(Math.random() * 4 + 1.5).toFixed(1)}s;
      animation-delay:${(Math.random() * 5).toFixed(1)}s;
    `;
    bg.appendChild(s);
  }

  // Clouds
  for (let i = 0; i < 5; i++) {
    const c = document.createElement('div');
    c.className = 'cloud';
    c.style.cssText = `
      width:${Math.random() * 260 + 120}px;
      height:${Math.random() * 80 + 40}px;
      top:${Math.random() * 60}%;
      --cd:${(Math.random() * 60 + 50).toFixed(0)}s;
      animation-delay:-${(Math.random() * 60).toFixed(0)}s;
    `;
    bg.appendChild(c);
  }
})();

/* ─── UTILITY HELPERS ─────────────────────────────────────── */
function showLoader(visible) {
  document.getElementById('loader').classList.toggle('show', visible);
}

function showStatus(msg, isError = false) {
  const bar = document.getElementById('statusBar');
  document.getElementById('statusMsg').textContent = msg;
  bar.className = 'status-bar show' + (isError ? ' error' : '');
  if (!isError) setTimeout(() => bar.classList.remove('show'), 4000);
}

// Format a Unix timestamp + timezone offset into HH:MM
function fmtTime(unix, offset) {
  const d = new Date((unix + offset) * 1000);
  return d.toUTCString().slice(17, 22);
}

function toF(c)      { return (c * 9 / 5 + 32).toFixed(1); }
function fmtTemp(c)  { return unitC ? `${Math.round(c)}` : `${Math.round(toF(c))}`; }
function unitLabel() { return unitC ? '°C' : '°F'; }

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/* ─── TOGGLE °C / °F ──────────────────────────────────────── */
function toggleUnit() {
  unitC = !unitC;
  document.getElementById('unitToggle').textContent = unitLabel();

  if (rawTemp !== null) {
    document.getElementById('tempMain').textContent  = fmtTemp(rawTemp);
    document.getElementById('feelsLike').textContent =
      `Feels like ${fmtTemp(rawFeels)}${unitLabel()}`;
  }

  renderForecast();
}

/* ─── RENDER CURRENT WEATHER ──────────────────────────────── */
function renderCurrent(data) {
  rawTemp  = data.main.temp;
  rawFeels = data.main.feels_like;

  document.getElementById('cityName').textContent    = data.name;
  document.getElementById('countryTime').textContent =
    `${data.sys.country} · ${new Date().toLocaleDateString('en-US', {
      weekday: 'long', month: 'short', day: 'numeric'
    })}`;
  document.getElementById('tempMain').textContent    = fmtTemp(rawTemp);
  document.getElementById('feelsLike').textContent   =
    `Feels like ${fmtTemp(rawFeels)}${unitLabel()}`;
  document.getElementById('unitToggle').textContent  = unitLabel();
  document.getElementById('descText').textContent    = data.weather[0].description;
  document.getElementById('humidity').textContent    = `${data.main.humidity}%`;
  document.getElementById('wind').textContent        =
    `${Math.round(data.wind.speed * 3.6)} km/h`;
  document.getElementById('visibility').textContent  =
    `${(data.visibility / 1000).toFixed(1)} km`;
  document.getElementById('pressure').textContent    = `${data.main.pressure} hPa`;
  document.getElementById('weatherIcon').src         =
    `${ICON}${data.weather[0].icon}@2x.png`;

  const offset = data.timezone;
  document.getElementById('sunrise').textContent = fmtTime(data.sys.sunrise, offset);
  document.getElementById('sunset').textContent  = fmtTime(data.sys.sunset,  offset);
}

/* ─── RENDER 7-DAY FORECAST ───────────────────────────────── */
function renderForecast() {
  if (!forecastData.length) return;

  const grid = document.getElementById('forecastGrid');
  grid.innerHTML = '';

  // Pick one reading per unique calendar day (up to 7)
  const seen = new Set();
  const days = [];
  forecastData.forEach(item => {
    const key = new Date(item.dt * 1000).toDateString();
    if (!seen.has(key) && days.length < 7) {
      seen.add(key);
      days.push(item);
    }
  });

  days.forEach((item, i) => {
    const d    = new Date(item.dt * 1000);
    const card = document.createElement('div');
    card.className = 'f-card';
    card.style.animationDelay = `${i * 0.06}s`;
    card.innerHTML = `
      <div class="f-day">${i === 0 ? 'Today' : DAYS[d.getDay()]}</div>
      <img class="f-icon" src="${ICON}${item.weather[0].icon}@2x.png" alt="">
      <div class="f-hi">${fmtTemp(item.main.temp_max)}${unitLabel()}</div>
      <div class="f-lo">${fmtTemp(item.main.temp_min)}${unitLabel()}</div>
    `;
    grid.appendChild(card);
  });
}

/* ─── API CALLS ───────────────────────────────────────────── */
async function fetchWeatherByCoords(lat, lon) {
  if (API_KEY === 'YOUR_API_KEY') {
    showStatus('⚠ Add your OpenWeatherMap API key at the top of script.js', true);
    return;
  }

  showLoader(true);
  try {
    const [cur, fcast] = await Promise.all([
      fetch(`${BASE}/weather?lat=${lat}&lon=${lon}&appid=${API_KEY}&units=metric`)
        .then(r => r.json()),
      fetch(`${BASE}/forecast?lat=${lat}&lon=${lon}&appid=${API_KEY}&units=metric`)
        .then(r => r.json())
    ]);

    if (cur.cod !== 200) throw new Error(cur.message);

    forecastData = fcast.list || [];
    renderCurrent(cur);
    renderForecast();

  } catch (e) {
    showStatus('Could not load weather: ' + e.message, true);
  } finally {
    showLoader(false);
  }
}

async function fetchWeatherByCity(city) {
  if (API_KEY === 'YOUR_API_KEY') {
    showStatus('⚠ Add your OpenWeatherMap API key at the top of script.js', true);
    return;
  }

  showLoader(true);
  try {
    const cur = await fetch(
      `${BASE}/weather?q=${encodeURIComponent(city)}&appid=${API_KEY}&units=metric`
    ).then(r => r.json());

    if (cur.cod !== 200) throw new Error(cur.message);
    await fetchWeatherByCoords(cur.coord.lat, cur.coord.lon);

  } catch (e) {
    showStatus('City not found: ' + e.message, true);
    showLoader(false);
  }
}

/* ─── GEOLOCATION ─────────────────────────────────────────── */
function getLocationWeather() {
  if (!navigator.geolocation) {
    showStatus('Geolocation not supported by your browser.', true);
    return;
  }
  showStatus('Detecting your location…');
  navigator.geolocation.getCurrentPosition(
    pos  => fetchWeatherByCoords(pos.coords.latitude, pos.coords.longitude),
    ()   => showStatus('Location permission denied. Search a city instead.', true)
  );
}

function searchCity() {
  const city = document.getElementById('cityInput').value.trim();
  if (!city) {
    showStatus('Please enter a city name.', true);
    return;
  }
  fetchWeatherByCity(city);
  document.getElementById('cityInput').value = '';
}

/* ─── INITIALIZE ON PAGE LOAD ─────────────────────────────── */
window.addEventListener('load', () => {
  getLocationWeather();
});