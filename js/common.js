/* common.js — konstanta, pengolahan data, filter bersama, dan tema.
   Dipakai oleh index.html, map.html, dan dash.html (peta & dashboard memakai filter yang sama). */

const WARNA = { dangkal: '#ff5a2c', menengah: '#f2c14e', dalam: '#8b7bff' };
const NAMA = { dangkal: 'Dangkal (<70 km)', menengah: 'Menengah (70–300 km)', dalam: 'Dalam (>300 km)' };
const kelasKedalaman = d => d < 70 ? 'dangkal' : d <= 300 ? 'menengah' : 'dalam';
const radiusMag = m => Math.max(2.5, 2 + Math.pow(m - 4, 2) * 1.1);
const INDO_RE = /Indonesia$|Banda Sea|Molucca Sea|Flores Sea|Arafura Sea|Savu Sea|Celebes Sea/;
const HOME = [[-11.5, 94.5], [6.5, 141.5]];
const WIB = 7 * 3600;
const ESRI_ATTR = 'Peta dasar © Esri, HERE, Garmin, OpenStreetMap contributors';
const USGS_ATTR = 'Data gempa: <a href="https://earthquake.usgs.gov/earthquakes/search/" target="_blank" rel="noopener">USGS</a>';

const fmt = (n, d = 1) => Number(n).toLocaleString('id-ID', { minimumFractionDigits: d, maximumFractionDigits: d });
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const dayWIB = t => new Date((t + WIB) * 1000).toISOString().slice(0, 10);
const tglWIB = t => new Date(t * 1000).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', dateStyle: 'medium', timeStyle: 'short' }) + ' WIB';
const tglHari = s => new Date(s + 'T00:00:00Z').toLocaleDateString('id-ID', { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' });
const koord = (lat, lon) => `${fmt(Math.abs(lat), 2)}° ${lat < 0 ? 'LS' : 'LU'}, ${fmt(Math.abs(lon), 2)}° BT`;

const ARAH = { N: 'U', E: 'T', S: 'S', W: 'B' };
function lokasiID(s) {
  const m = /^(\d+)\s*km\s+([NESW]{1,3})\s+of\s+(.+)$/i.exec(s || '');
  if (m) return `${m[1]} km ${[...m[2].toUpperCase()].map(c => ARAH[c]).join('')} dari ${m[3]}`;
  return s || '';
}
function wilayahLabel(r) {
  if (r.indo) return 'Indonesia (daratan & perairan)';
  const p = r.loc.split(',');
  return (p.length > 1 ? p[p.length - 1] : r.loc).trim() || 'Tidak diketahui';
}

/* ---------- Data tervalidasi ---------- */
const EQ = [];
const META = { mentah: 0, dibuang: 0 };
(function () {
  const raw = (typeof GEMPA !== 'undefined' && Array.isArray(GEMPA)) ? GEMPA : [];
  META.mentah = raw.length;
  raw.forEach(r => {
    const [lon, lat, dep, mag, t, loc, id] = r;
    const ok = [lon, lat, dep, mag, t].every(Number.isFinite) && lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180 && dep >= 0;
    if (!ok) { META.dibuang++; return; }
    const day = dayWIB(t), L = loc || '';
    EQ.push({ lon, lat, dep, mag, t, loc: L, id: id || '', day, yr: +day.slice(0, 4), k: kelasKedalaman(dep), indo: INDO_RE.test(L) });
  });
  META.tahun = [...new Set(EQ.map(r => r.yr))].sort();
  META.dayMin = EQ.reduce((a, r) => r.day < a ? r.day : a, '9999');
  META.dayMax = EQ.reduce((a, r) => r.day > a ? r.day : a, '0000');
  META.magMax = EQ.reduce((a, r) => Math.max(a, r.mag), 0);
  const last = META.tahun[META.tahun.length - 1];
  META.parsial = (META.dayMax < last + '-12-31') ? last : null;   // tahun berjalan yang belum lengkap
})();

/* ---------- State filter (disimpan agar peta & dashboard sinkron) ---------- */
const STATE_KEY = 'gempa.filter.v1';
const defaultState = () => ({ tahun: new Set(META.tahun), kelas: new Set(Object.keys(WARNA)), mag: 4.5, wil: 'id', dari: '', sampai: '' });
function loadState() {
  const S = defaultState();
  try {
    const j = JSON.parse(localStorage.getItem(STATE_KEY) || 'null');
    if (j) {
      if (Array.isArray(j.tahun)) S.tahun = new Set(j.tahun.filter(y => META.tahun.includes(y)));
      if (Array.isArray(j.kelas)) S.kelas = new Set(j.kelas.filter(k => k in WARNA));
      if (typeof j.mag === 'number' && j.mag >= 4.5 && j.mag <= META.magMax) S.mag = j.mag;
      if (j.wil === 'id' || j.wil === 'all') S.wil = j.wil;
      if (/^\d{4}-\d{2}-\d{2}$/.test(j.dari || '')) S.dari = j.dari;
      if (/^\d{4}-\d{2}-\d{2}$/.test(j.sampai || '')) S.sampai = j.sampai;
    }
  } catch (e) { /* localStorage tidak tersedia: pakai bawaan */ }
  return S;
}
function saveState(S) {
  try { localStorage.setItem(STATE_KEY, JSON.stringify({ ...S, tahun: [...S.tahun], kelas: [...S.kelas] })); } catch (e) { }
}
const lolos = (S, r) => S.tahun.has(r.yr) && S.kelas.has(r.k) && r.mag >= S.mag - 1e-9 && (S.wil === 'all' || r.indo) &&
  (!S.dari || r.day >= S.dari) && (!S.sampai || r.day <= S.sampai);
const hasil = S => EQ.filter(r => lolos(S, r));
function ringkasFilter(S) {
  const p = [S.wil === 'id' ? 'Indonesia' : 'Indonesia + negara tetangga'];
  p.push(S.tahun.size === META.tahun.length ? 'semua tahun' : S.tahun.size ? [...S.tahun].sort().join(', ') : 'tidak ada tahun');
  p.push('M ≥ ' + fmt(S.mag));
  if (S.kelas.size < 3) p.push(S.kelas.size ? [...S.kelas].join('/') : 'tanpa kelas kedalaman');
  if (S.dari || S.sampai) p.push((S.dari || 'awal') + ' s.d. ' + (S.sampai || 'akhir'));
  return p.join(' · ');
}
function ringkas(data) {
  if (!data.length) return { n: 0, max: null, avg: null };
  return { n: data.length, max: data.reduce((a, r) => Math.max(a, r.mag), 0), avg: data.reduce((a, r) => a + r.dep, 0) / data.length };
}

/* ---------- Tema ---------- */
function initTheme(btn, onChange) {
  let light = false;
  try { light = localStorage.getItem('theme') === 'light'; } catch (e) { }
  const apply = () => {
    document.body.classList.toggle('light-mode', light);
    btn.innerHTML = light ? '☀️<span class="tt-label"> Terang</span>' : '🌙<span class="tt-label"> Gelap</span>';
    btn.setAttribute('aria-pressed', light);
  };
  apply();
  btn.onclick = () => {
    light = !light; apply();
    try { localStorage.setItem('theme', light ? 'light' : 'dark'); } catch (e) { }
    if (onChange) onChange(light);
  };
  return light;
}

/* ---------- Panel filter bersama (dipakai peta & dashboard) ---------- */
function mountFilters(root, S, onChange) {
  root.innerHTML = `
<section class="panel"><h3>Wilayah data</h3><div class="seg" id="f-wil" role="group" aria-label="Wilayah data"><button type="button" data-w="id">Indonesia</button><button type="button" data-w="all">+ negara tetangga</button></div><p class="hint">Wilayah dipilah dari teks lokasi USGS, bukan batas administrasi resmi.</p></section>
<section class="panel"><h3>Tahun</h3><div class="chips" id="f-tahun"></div><p class="hint" id="f-parsial"></p></section>
<section class="panel"><h3>Rentang tanggal (WIB)</h3><div class="dates"><label>Dari<input type="date" id="f-dari"></label><label>Sampai<input type="date" id="f-sampai"></label></div></section>
<section class="panel"><h3>Kedalaman hiposenter</h3><div class="chips" id="f-kelas"></div></section>
<section class="panel"><h3>Magnitudo minimum</h3><input type="range" id="f-mag" min="4.5" max="${META.magMax}" step="0.1" aria-label="Magnitudo minimum"><div class="row"><span>M 4,5</span><b id="f-magv"></b><span>M ${fmt(META.magMax)}</span></div></section>
<section class="panel"><button type="button" class="btn-reset" id="f-reset">Reset semua filter</button></section>`;
  const $ = id => root.querySelector('#' + id);
  const chip = (label, color, title) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'chip'; b.textContent = label;
    if (color) b.style.setProperty('--c', color);
    if (title) b.title = title;
    return b;
  };
  const toggle = (set, v) => { set.has(v) ? set.delete(v) : set.add(v); };
  const tahunBtn = {}, kelasBtn = {};
  META.tahun.forEach(y => {
    const par = y === META.parsial;
    const b = chip(par ? y + '*' : String(y), null, par ? `Tahun ${y} parsial: data hanya sampai ${tglHari(META.dayMax)}` : '');
    b.onclick = () => { toggle(S.tahun, y); change(); };
    tahunBtn[y] = b; $('f-tahun').appendChild(b);
  });
  Object.keys(WARNA).forEach(k => {
    const b = chip(NAMA[k], WARNA[k]);
    b.onclick = () => { toggle(S.kelas, k); change(); };
    kelasBtn[k] = b; $('f-kelas').appendChild(b);
  });
  root.querySelectorAll('#f-wil button').forEach(b => b.onclick = () => { S.wil = b.dataset.w; change(); });
  $('f-mag').oninput = e => { S.mag = parseFloat(e.target.value); change(); };
  $('f-dari').min = $('f-sampai').min = META.dayMin;
  $('f-dari').max = $('f-sampai').max = META.dayMax;
  $('f-dari').onchange = e => { S.dari = e.target.value; change(); };
  $('f-sampai').onchange = e => { S.sampai = e.target.value; change(); };
  $('f-reset').onclick = reset;
  if (META.parsial) $('f-parsial').textContent = `* ${META.parsial} parsial (sampai ${tglHari(META.dayMax)}); jangan dibandingkan langsung dengan tahun lengkap.`;

  function sync() {
    META.tahun.forEach(y => tahunBtn[y].setAttribute('aria-pressed', S.tahun.has(y)));
    Object.keys(WARNA).forEach(k => kelasBtn[k].setAttribute('aria-pressed', S.kelas.has(k)));
    root.querySelectorAll('#f-wil button').forEach(b => b.setAttribute('aria-pressed', b.dataset.w === S.wil));
    $('f-mag').value = S.mag; $('f-magv').textContent = 'M ' + fmt(S.mag);
    $('f-dari').value = S.dari; $('f-sampai').value = S.sampai;
  }
  function change() { sync(); saveState(S); onChange(); }
  function reset() { Object.assign(S, defaultState()); change(); }
  sync();
  return { sync, reset };
}


/* ---------- Helper geometri, waktu, dan ekspor (murni, dapat diuji tanpa browser) ---------- */
const rad = d => d * Math.PI / 180;
function haversine(a, b) {                       // a,b = [lintang, bujur]; hasil meter
  const R = 6371008.8, dLat = rad(b[0] - a[0]), dLon = rad(b[1] - a[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
const pathLength = p => p.reduce((s, q, i) => i ? s + haversine(p[i - 1], q) : 0, 0);
function polyAreaM2(p) {                         // luas poligon di bola (m²)
  const R = 6371008.8; let t = 0;
  for (let i = 0; i < p.length; i++) {
    const a = p[i], b = p[(i + 1) % p.length];
    t += rad(b[1] - a[1]) * (2 + Math.sin(rad(a[0])) + Math.sin(rad(b[0])));
  }
  return Math.abs(t * R * R / 2);
}
function inPoly(lat, lon, p) {                   // ray casting; p = [[lat,lon],...]
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [yi, xi] = p[i], [yj, xj] = p[j];
    if ((yi > lat) !== (yj > lat) && lon < (xj - xi) * (lat - yi) / (yj - yi) + xi) c = !c;
  }
  return c;
}
const fmtJarak = m => m < 1000 ? fmt(m, 0) + ' m' : fmt(m / 1000, m < 10000 ? 2 : 1) + ' km';
const fmtLuas = m2 => m2 < 1e6 ? `${fmt(m2, 0)} m² (${fmt(m2 / 1e4, 2)} ha)` : `${fmt(m2 / 1e6, 2)} km²`;
function monthsBetween(a, b) {
  const out = []; let [y, m] = a.split('-').map(Number); const [y2, m2] = b.split('-').map(Number);
  while (y < y2 || (y === y2 && m <= m2)) { out.push(`${y}-${String(m).padStart(2, '0')}`); if (++m > 12) { m = 1; y++; } }
  return out;
}
const bulanLabel = k => new Date(k + '-01T00:00:00Z').toLocaleDateString('id-ID', { month: 'long', year: 'numeric', timeZone: 'UTC' });
function toGeoJSON(data) {
  return {
    type: 'FeatureCollection', name: 'gempa_usgs_terfilter',
    features: data.map(r => ({
      type: 'Feature', geometry: { type: 'Point', coordinates: [r.lon, r.lat] },
      properties: { magnitudo: r.mag, kedalaman_km: r.dep, kelas_kedalaman: NAMA[r.k], waktu_utc: new Date(r.t * 1000).toISOString(), tanggal_wib: r.day, lokasi: r.loc, id_usgs: r.id }
    }))
  };
}
function toCSV(data) {
  const q = v => '"' + String(v).replace(/"/g, '""') + '"';
  const rows = data.map(r => [r.lon, r.lat, r.mag, r.dep, NAMA[r.k], new Date(r.t * 1000).toISOString(), r.day, r.loc, r.id].map((v, i) => i >= 4 ? q(v) : v).join(','));
  return ['bujur,lintang,magnitudo,kedalaman_km,kelas_kedalaman,waktu_utc,tanggal_wib,lokasi,id_usgs', ...rows].join('\r\n');
}
