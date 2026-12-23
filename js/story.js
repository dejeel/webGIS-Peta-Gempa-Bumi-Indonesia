/* story.js — StoryMap (scrollytelling): peta Leaflet lengket yang berubah mengikuti narasi.
   Data: EQ/META (common.js), StoryData (story-data.js), LEMPENG (data/lempeng.js).
   Setiap langkah narasi (section.st-step[data-step]) memiliki konfigurasi tampilan di STEPS. */
(function () {
  const $ = id => document.getElementById(id);
  const D = StoryData, SUM = D.summary(), INDO = D.INDO;
  const int = n => Math.round(n).toLocaleString('id-ID');
  const pctTxt = v => fmt(v, 1) + '%';
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isMobile = () => window.innerWidth <= 820;
  const css = v => getComputedStyle(document.body).getPropertyValue(v).trim();
  const short = r => `M ${fmt(r.mag)} · ${lokasiID(r.loc)} · ${tglHari(r.day)} · ${fmt(r.dep, 0)} km`;

  /* ================= 1. Angka narasi (semua dihitung dari data) ================= */
  const days = (Date.parse(META.dayMax) - Date.parse(META.dayMin)) / 864e5 + 1;
  const mags = D.magBins(INDO), cls = SUM.cls;
  const hot = D.hotspots(INDO, 2, 5);
  const secData = D.section(INDO, 105, 116);
  const shallowTop = D.strongest(INDO, 5, r => r.k === 'dangkal' && r.mag >= 6);
  const pulseTop = D.strongest(INDO, 8);
  const deep = INDO.filter(r => r.k === 'dalam');
  const VAL = {
    indo: int(SUM.indo),
    periode: `${tglHari(META.dayMin)} – ${tglHari(META.dayMax)}`,
    perHari: fmt(SUM.indo / days, 1),
    m6: int(SUM.m6),
    maxMag: 'M ' + fmt(SUM.maxMag),
    strongestTxt: short(SUM.strongest),
    secN: int(secData.length),
    pctM5: pctTxt(D.pct(mags[0].n, SUM.indo)),
    avgYear: SUM.avgFullYear ? int(SUM.avgFullYear) : '–',
    parsialNote: META.parsial ? `* ${META.parsial} parsial: data hanya sampai ${tglHari(META.dayMax)}, jangan dibandingkan langsung dengan tahun lengkap.` : '',
    dangkalN: int(cls.dangkal.n), dangkalPct: pctTxt(cls.dangkal.pct), dangkalTop: cls.dangkal.strongest ? short(cls.dangkal.strongest) : '–',
    menengahN: int(cls.menengah.n), menengahPct: pctTxt(cls.menengah.pct), menengahTop: cls.menengah.strongest ? short(cls.menengah.strongest) : '–',
    dalamN: int(cls.dalam.n), dalamPct: pctTxt(cls.dalam.pct),
    deepestTxt: SUM.deepest ? short(SUM.deepest) : '–',
    hotPct: pctTxt(hot.reduce((a, h) => a + h.pct, 0)),
    hot1Title: hot[0] ? `Sekitar ${hot[0].place}${hot[0].place2 ? ' dan ' + hot[0].place2 : ''}` : '',
    hot1Txt: hot[0] ? `Kotak ${koordBox(hot[0])} mencatat ${int(hot[0].n)} gempa (${pctTxt(hot[0].pct)} dari seluruh gempa Indonesia), dengan magnitudo terbesar M ${fmt(hot[0].maxMag)}.` : '',
    shallowM6: int(SUM.shallowM6)
  };
  function koordBox(h) {
    const la = v => `${Math.abs(v)}°${v < 0 ? 'LS' : v > 0 ? 'LU' : ''}`;
    return `${la(h.lat0)}–${la(h.lat1)}, ${h.lon0}°–${h.lon1}° BT`;
  }
  document.querySelectorAll('[data-s]').forEach(el => { const v = VAL[el.dataset.s]; if (v != null) el.textContent = v; });

  // Bilah kelas kedalaman (Bab 3)
  const KEYS = Object.keys(WARNA);
  $('depthBars').innerHTML = KEYS.map(k => `<div class="st-bar"><span class="lb"><i style="background:${WARNA[k]}"></i>${NAMA[k]}</span><span class="tr"><span style="width:${cls[k].pct.toFixed(2)}%;background:${WARNA[k]}"></span></span><b>${int(cls[k].n)}</b></div>`).join('');

  // Infografis tiga kelas kedalaman (Bab 4)
  const maxN = Math.max(...KEYS.map(k => cls[k].n));
  $('depthFig').innerHTML = `<div class="df-surface">Permukaan</div>` + KEYS.map(k => {
    const c = cls[k];
    return `<div class="df-row df-${k}"><div class="df-band" style="--c:${WARNA[k]}"><span>${NAMA[k]}</span></div>
      <div class="df-data"><b>${int(c.n)}</b> gempa · ${pctTxt(c.pct)}<small>rata-rata M ${c.avgMag ? fmt(c.avgMag, 2) : '–'} · terkuat M ${c.maxMag ? fmt(c.maxMag) : '–'}</small>
      <span class="df-meter"><span style="width:${(c.n / maxN * 100).toFixed(1)}%;background:${WARNA[k]}"></span></span></div></div>`;
  }).join('');

  // Kesimpulan
  $('takeaways').innerHTML = [
    `<b>${VAL.indo}</b> gempa M ≥ 4,5 tercatat dalam ${META.tahun.length} tahun data, rata-rata <b>${VAL.perHari} per hari</b>.`,
    `<b>${VAL.dangkalPct}</b> di antaranya gempa dangkal, kelas yang paling berpotensi merusak; ${VAL.shallowM6} di antaranya bermagnitudo ≥ 6,0.`,
    hot[0] ? `Aktivitas terpadat berada di sekitar <b>${esc(hot[0].place)}</b>, tetapi episentrum tersebar dari Sumatra hingga Papua.` : '',
    `Gempa terkuat dalam data: <b>${esc(VAL.strongestTxt)}</b>.`
  ].filter(Boolean).map(t => `<li>${t}</li>`).join('');

  /* ================= 2. Tema & grafik ================= */
  const charts = {};
  let yearSel = null;
  const MAGC = m => m >= 7 ? '#d7191c' : m >= 6 ? '#ff5a2c' : m >= 5.5 ? '#fb8c3c' : m >= 5 ? '#f2c14e' : '#7fa7d9';
  const YEARS = META.tahun;
  const lerp = (a, b, t) => Math.round(a + (b - a) * t);
  const yearC = y => { const t = YEARS.length > 1 ? YEARS.indexOf(y) / (YEARS.length - 1) : 1; return `rgb(${lerp(70, 255, t)},${lerp(110, 90, t)},${lerp(160, 44, t)})`; };

  function drawCharts() {
    if (typeof Chart === 'undefined') {
      document.querySelectorAll('.st-chart').forEach(b => { b.innerHTML = '<p class="st-note">Grafik membutuhkan Chart.js dari internet (cdn.jsdelivr.net).</p>'; });
      return;
    }
    const tc = css('--mute'), gc = css('--line');
    Chart.defaults.font.family = "'Public Sans', system-ui, sans-serif";
    const ax = (extra) => Object.assign({ ticks: { color: tc }, grid: { color: gc } }, extra || {});
    const base = (extra) => Object.assign({ locale: 'id-ID', responsive: true, maintainAspectRatio: false, animation: reduce ? false : { duration: 600 }, plugins: { legend: { display: false } } }, extra);
    const mk = (id, cfg) => { if (charts[id]) charts[id].destroy(); const c = $(id); if (c) charts[id] = new Chart(c.getContext('2d'), cfg); };

    mk('chSection', {
      type: 'scatter',
      data: { datasets: [{ data: secData, pointRadius: secData.map(p => Math.max(1.5, radiusMag(p.mag) * .45)), pointBackgroundColor: secData.map(p => WARNA[p.k] + 'b3'), pointBorderWidth: 0 }] },
      options: base({
        scales: {
          x: ax({ title: { display: true, text: 'Lintang (°; negatif = selatan)', color: tc }, min: -12, max: 0 }),
          y: ax({ reverse: true, min: 0, title: { display: true, text: 'Kedalaman (km)', color: tc } })
        },
        plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => `Lintang ${fmt(c.raw.x, 2)}°, kedalaman ${fmt(c.raw.y, 0)} km, M ${fmt(c.raw.mag)}` } } }
      })
    });
    mk('chMag', {
      type: 'bar',
      data: { labels: mags.map(b => b.b === 99 ? `≥ ${fmt(b.a)}` : `${fmt(b.a)}–${fmt(b.b - .1)}`), datasets: [{ data: mags.map(b => b.n), backgroundColor: mags.map(b => MAGC(b.a)), borderRadius: 5 }] },
      options: base({ scales: { x: ax({ title: { display: true, text: 'Magnitudo', color: tc } }), y: ax({ type: 'logarithmic', title: { display: true, text: 'Jumlah (skala log)', color: tc } }) },
        plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => `${int(c.raw)} gempa` } } } })
    });
    const py = D.perYear(INDO);
    mk('chYear', {
      type: 'bar',
      data: { labels: py.map(y => y.parsial ? y.yr + '*' : String(y.yr)), datasets: [{ data: py.map(y => y.n), backgroundColor: py.map(y => (yearSel === null || yearSel === y.yr) ? yearC(y.yr) : gc), borderRadius: 5 }] },
      options: base({
        scales: { x: ax(), y: ax({ beginAtZero: true }) },
        onClick: (e, els) => { if (els.length) setYear(py[els[0].index].yr); },
        plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => `${int(c.raw)} gempa${py[c.dataIndex].parsial ? ' (tahun parsial)' : ''}` } } }
      })
    });
    const tp = D.topPlaces(INDO, 10);
    mk('chPlaces', {
      type: 'bar',
      data: { labels: tp.map(p => p.place), datasets: [{ data: tp.map(p => p.n), backgroundColor: tp.map((p, i) => i < 3 ? '#ff5a2c' : '#5d86b8'), borderRadius: 4 }] },
      options: base({ indexAxis: 'y', scales: { x: ax({ beginAtZero: true }), y: ax({ grid: { display: false } }) },
        plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => `${int(c.raw)} gempa` } } } })
    });
  }

  // Pilihan tahun (Bab 3)
  const chipBox = $('yearChips');
  const yChip = (label, val) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'chip'; b.textContent = label; b.dataset.y = val;
    b.onclick = () => setYear(val === 'all' ? null : +val); chipBox.appendChild(b);
  };
  yChip('Semua', 'all'); YEARS.forEach(y => yChip(y === META.parsial ? y + '*' : String(y), y));
  function syncChips() { chipBox.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.y === 'all' ? yearSel === null : +b.dataset.y === yearSel)); }
  function setYear(y) {
    yearSel = (y === yearSel) ? null : y; syncChips();
    if (charts.chYear) drawCharts();
    if (curId === 'dist-time') applyStep('dist-time', { keepView: true });
  }
  syncChips();

  /* ================= 3. Peta ================= */
  let map = null, curId = null, applying = false;
  const L_OK = typeof L !== 'undefined';
  const HOMEB = HOME;
  const RING = [[-48, 78], [58, 292]];
  const layers = {};
  let baseName = null, plateMode = 'indo';

  const themeLight = initTheme($('themeToggle'), light => {
    drawCharts();
    if (map && (baseName === 'Gelap' || baseName === 'Terang')) useBase(light ? 'Terang' : 'Gelap');
  });

  if (L_OK) {
    map = L.map('smap', { zoomControl: false, preferCanvas: true, minZoom: 2, maxZoom: 12, scrollWheelZoom: false, zoomSnap: .25, zoomDelta: .5 });
    L.control.zoom({ position: 'bottomright', zoomInTitle: 'Perbesar', zoomOutTitle: 'Perkecil' }).addTo(map);
    L.control.scale({ imperial: false, position: 'bottomright' }).addTo(map);
    map.attributionControl.setPrefix('<a href="https://leafletjs.com" target="_blank" rel="noopener">Leaflet</a>');
    map.attributionControl.addAttribution(ESRI_ATTR + ' | ' + USGS_ATTR + ' | Lempeng: PB2002 (Bird, 2003)');
    map.fitBounds(RING);

    // Basemap
    let tileErr = 0;
    const esri = p => {
      const t = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/' + p + '/MapServer/tile/{z}/{y}/{x}', { maxNativeZoom: 16, maxZoom: 18 });
      t.on('tileerror', () => { if (++tileErr === 6) console.warn('Sebagian peta dasar gagal dimuat (butuh internet).'); });
      return t;
    };
    const BASES = {
      Gelap: L.layerGroup([esri('Canvas/World_Dark_Gray_Base'), esri('Canvas/World_Dark_Gray_Reference')]),
      Terang: L.layerGroup([esri('Canvas/World_Light_Gray_Base'), esri('Canvas/World_Light_Gray_Reference')]),
      Satelit: L.layerGroup([esri('World_Imagery'), esri('Reference/World_Boundaries_and_Places')])
    };
    var useBase = function (name) {
      Object.values(BASES).forEach(l => map.hasLayer(l) && map.removeLayer(l));
      BASES[name].addTo(map); baseName = name;
      document.querySelectorAll('#stBase button').forEach(b => b.setAttribute('aria-pressed', b.dataset.b === name));
    };
    document.querySelectorAll('#stBase button').forEach(b => b.onclick = () => useBase(b.dataset.b));
    useBase(themeLight ? 'Terang' : 'Gelap');

    // Panes agar urutan lapisan rapi
    map.createPane('plates').style.zIndex = 380;
    map.createPane('hot').style.zIndex = 390;
    map.createPane('focus').style.zIndex = 620;

    // Lapisan batas lempeng
    const subRing = L.layerGroup(), subIndo = L.layerGroup(), other = L.layerGroup(), plateLbl = L.layerGroup();
    (typeof LEMPENG !== 'undefined' ? LEMPENG : []).forEach(([a, b, sub, near, cs]) => {
      const ll = cs.map(([x, y]) => [y, x]);
      if (sub) {
        L.polyline(ll, { pane: 'plates', color: '#ff7a3d', weight: 6, opacity: .22, interactive: false }).addTo(subRing);
        L.polyline(ll, { pane: 'plates', color: '#ff7a3d', weight: 2.2, opacity: .95, interactive: false }).addTo(subRing);
        if (near) {
          L.polyline(ll, { pane: 'plates', color: '#ff5a2c', weight: 7, opacity: .2, interactive: false }).addTo(subIndo);
          L.polyline(ll, { pane: 'plates', color: '#ff5a2c', weight: 2.6, opacity: 1, interactive: false }).addTo(subIndo);
        }
      } else if (near) {
        L.polyline(ll, { pane: 'plates', color: '#dfe7f1', weight: 1.6, opacity: .75, dashArray: '5 5', interactive: false }).addTo(other);
      }
    });
    [['Lempeng Eurasia (Sunda)', 3, 108, 1], ['Lempeng Indo-Australia', -13.6, 112, 1], ['Lempeng Laut Filipina', 10.5, 130, 1], ['Lempeng Pasifik – Caroline', 5.5, 142, 1],
     ['Laut Maluku', 1.6, 126.4, 0], ['Laut Banda', -5.6, 127.5, 0], ['Timor', -9.6, 126.5, 0], ['Kepala Burung', -2.2, 133.5, 0]].forEach(([t, la, lo, big]) => {
      L.marker([la, lo], { pane: 'focus', interactive: false, keyboard: false, icon: L.divIcon({ className: 'st-plabel' + (big ? '' : ' mini'), html: `<span>${t}</span>`, iconSize: [0, 0] }) }).addTo(plateLbl);
    });
    layers.plate = L.layerGroup();
    function setPlateMode(m) {
      plateMode = m; layers.plate.clearLayers();
      if (m === 'ring') layers.plate.addLayer(subRing);
      else { layers.plate.addLayer(other); layers.plate.addLayer(subIndo); layers.plate.addLayer(plateLbl); }
    }
    setPlateMode('indo');
    layers.setPlateMode = setPlateMode;

    // Episentrum
    layers.quake = L.layerGroup();
    const renderer = L.canvas({ padding: .5, pane: 'overlayPane' });
    layers.renderQuakes = function (q) {
      layers.quake.clearLayers();
      const f = q.filter || (() => true);
      const data = INDO.filter(r => f(r) && (q.style !== 'time' || yearSel === null || r.yr === yearSel)).sort((a, b) => a.mag - b.mag);
      data.forEach(r => {
        let c, rad = radiusMag(r.mag), op = .5, w = .8;
        if (q.style === 'faint') { c = WARNA[r.k]; rad = Math.max(1.6, rad * .55); op = .28; w = .3; }
        else if (q.style === 'mag') { c = MAGC(r.mag); rad = rad * 1.1; op = .6; }
        else if (q.style === 'time') { c = yearC(r.yr); op = .6; }
        else c = WARNA[r.k];
        const mk = L.circleMarker([r.lat, r.lon], { renderer, radius: rad, color: c, weight: w, fillColor: c, fillOpacity: op, opacity: Math.min(1, op + .3) });
        mk.on('click', () => L.popup({ maxWidth: 280 }).setLatLng([r.lat, r.lon]).setContent(popupHtml(r)).openOn(map));
        layers.quake.addLayer(mk);
      });
      return data.length;
    };

    // Heatmap
    layers.heat = (typeof L.heatLayer === 'function')
      ? L.heatLayer(INDO.map(r => [r.lat, r.lon, Math.min(1, (r.mag - 4) / 3.5)]), { radius: 16, blur: 22, minOpacity: .35, gradient: { .2: '#ffb703', .5: '#fb8500', .8: '#ff5a2c', 1: '#d90429' } })
      : L.layerGroup();

    // Wilayah paling aktif (sel grid)
    layers.hot = L.layerGroup();
    layers.hotRects = hot.map((h, i) => {
      const r = L.rectangle([[h.lat0, h.lon0], [h.lat1, h.lon1]], { pane: 'hot', color: '#ff5a2c', weight: 2, fillColor: '#ff5a2c', fillOpacity: .12 });
      r.bindTooltip(`<b>${i + 1}. ${esc(h.place)}</b><br>${int(h.n)} gempa · M maks ${fmt(h.maxMag)}`, { direction: 'top', className: 'qtip' });
      L.marker([h.lat1, h.lon0], { pane: 'focus', interactive: false, keyboard: false, icon: L.divIcon({ className: 'st-hotnum', html: `<span>${i + 1}</span>`, iconSize: [0, 0] }) }).addTo(layers.hot);
      r.addTo(layers.hot);
      return r;
    });

    // Sorotan (denyut, kotak penampang, dsb.)
    layers.focus = L.layerGroup().addTo(map);

    // Interaksi manual
    $('smap').addEventListener('wheel', e => {
      if (!(e.ctrlKey || e.metaKey)) { flashHint(); return; }
      e.preventDefault();
      map.setZoom(map.getZoom() + (e.deltaY < 0 ? .5 : -.5));
    }, { passive: false });
    map.on('moveend', updateOpenLink);

    // Checkbox lapisan (manual)
    const bindLy = (id, key) => $(id).onchange = e => { const l = layers[key]; e.target.checked ? l.addTo(map) : map.removeLayer(l); };
    bindLy('lyQuake', 'quake'); bindLy('lyHeat', 'heat'); bindLy('lyPlate', 'plate'); bindLy('lyHot', 'hot');
  } else {
    $('smap').innerHTML = '<div class="fatal"><h3>Peta gagal dimuat</h3><p>Library Leaflet dimuat dari internet (unpkg.com). Narasi dan grafik tetap dapat dibaca.</p></div>';
    $('stCtrl').hidden = true;
  }

  function popupHtml(r) {
    const link = r.id ? `<a href="https://earthquake.usgs.gov/earthquakes/eventpage/${encodeURIComponent(r.id)}" target="_blank" rel="noopener">Detail di USGS</a>` : '';
    return `<div class="pop"><h3>M ${fmt(r.mag)}</h3><span class="tag" style="background:${WARNA[r.k]}">${NAMA[r.k]}</span>
      <div class="loc">${esc(lokasiID(r.loc))}</div>
      <dl><dt>Waktu</dt><dd>${tglWIB(r.t)}</dd><dt>Kedalaman</dt><dd>${fmt(r.dep)} km</dd><dt>Koordinat</dt><dd>${koord(r.lat, r.lon)}</dd></dl>${link}</div>`;
  }
  const pulse = (r, big) => L.marker([r.lat, r.lon], { pane: 'focus', keyboard: false, title: short(r), icon: L.divIcon({ className: '', iconSize: [0, 0], html: `<div class="pulse${big ? '' : ' sm'}" style="--c:${WARNA[r.k]}"><b></b><b></b><i></i></div>` }) })
    .on('click', () => L.popup({ maxWidth: 280 }).setLatLng([r.lat, r.lon]).setContent(popupHtml(r)).openOn(map));

  let hintT;
  function flashHint() {
    const h = $('stHint'); h.classList.add('flash'); clearTimeout(hintT); hintT = setTimeout(() => h.classList.remove('flash'), 1400);
  }
  function updateOpenLink() {
    if (!map) return;
    const c = map.getCenter().wrap(), z = Math.min(18, Math.max(3, Math.round(map.getZoom())));
    $('stOpen').href = `map.html#${z}/${c.lat.toFixed(4)}/${c.lng.toFixed(4)}`;
  }

  /* ================= 4. Konfigurasi langkah cerita ================= */
  const pad = (b, d) => [[b[0][0] - d, b[0][1] - d], [b[1][0] + d, b[1][1] + d]];
  const cellB = h => pad([[h.lat0, h.lon0], [h.lat1, h.lon1]], 1.6);
  const deepB = D.bounds(deep) || HOMEB;
  const L_DEPTH = 'depth', L_MAG = 'mag', L_TIME = 'time', L_HEAT = 'heat', L_PLATE = 'plate', L_RING = 'ring', L_HOT = 'hot';
  const STEPS = {
    'intro-ring': { view: RING, quake: { style: 'faint' }, plate: 'ring', legend: [L_RING] },
    'intro-indo': { view: HOMEB, quake: { style: 'depth' }, pulses: pulseTop, legend: [L_DEPTH] },
    'tek-plates': { view: [[-15, 91], [13, 146]], quake: { style: 'faint' }, plate: 'indo', legend: [L_PLATE] },
    'tek-sunda': { view: [[-13, 93], [7, 122]], quake: { style: 'depth' }, plate: 'indo', legend: [L_PLATE, L_DEPTH] },
    'tek-section': { view: [[-13, 101], [2, 120]], quake: { style: 'depth', filter: r => r.lon >= 105 && r.lon < 116 }, plate: 'indo', band: [[-12, 105], [0, 116]], legend: [L_DEPTH, 'band'] },
    'tek-east': { view: [[-11, 117], [6, 141]], quake: { style: 'depth' }, plate: 'indo', legend: [L_PLATE, L_DEPTH] },
    'dist-mag': { view: HOMEB, quake: { style: 'mag' }, legend: [L_MAG] },
    'dist-depth': { view: HOMEB, quake: { style: 'depth' }, legend: [L_DEPTH] },
    'dist-time': { view: HOMEB, quake: { style: 'time' }, legend: [L_TIME] },
    'dist-heat': { view: HOMEB, heat: true, legend: [L_HEAT] },
    'kar-all': { view: HOMEB, quake: { style: 'depth' }, legend: [L_DEPTH] },
    'kar-dangkal': { view: HOMEB, quake: { style: 'depth', filter: r => r.k === 'dangkal' }, pulses: cls.dangkal.strongest ? [cls.dangkal.strongest] : [], legend: [L_DEPTH], only: 'dangkal' },
    'kar-menengah': { view: HOMEB, quake: { style: 'depth', filter: r => r.k === 'menengah' }, pulses: cls.menengah.strongest ? [cls.menengah.strongest] : [], legend: [L_DEPTH], only: 'menengah' },
    'kar-dalam': { view: pad(deepB, 1.5), quake: { style: 'depth', filter: r => r.k === 'dalam' }, plate: 'indo', pulses: cls.dalam.strongest ? [cls.dalam.strongest] : [], legend: [L_DEPTH, L_PLATE], only: 'dalam' },
    'wil-hot': { view: HOMEB, quake: { style: 'faint' }, hot: true, legend: [L_HOT] },
    'wil-1': { view: hot[0] ? cellB(hot[0]) : HOMEB, quake: { style: 'depth' }, hot: true, hotFocus: 0, legend: [L_HOT, L_DEPTH] },
    'wil-places': { view: HOMEB, heat: true, hot: true, legend: [L_HEAT, L_HOT] },
    'mit-impact': { view: HOMEB, quake: { style: 'faint' }, rings: INDO.filter(r => r.k === 'dangkal' && r.mag >= 6), pulses: shallowTop, legend: ['impact'] },
    'mit-prep': { view: HOMEB, quake: { style: 'depth', filter: r => r.k === 'dangkal' && r.mag >= 6 }, legend: [L_DEPTH] },
    'close': { view: HOMEB, quake: { style: 'depth' }, plate: 'indo', legend: [L_DEPTH, L_PLATE] }
  };

  function legendHtml(keys, cfg) {
    const out = [];
    keys.forEach(k => {
      if (k === L_DEPTH) out.push(`<b>Kedalaman hiposenter</b>${KEYS.map(c => `<div class="it${cfg.only && cfg.only !== c ? ' off' : ''}"><i style="background:${WARNA[c]}"></i>${NAMA[c]}</div>`).join('')}<div class="st-lsub">Ukuran lingkaran = magnitudo</div>`);
      if (k === L_MAG) out.push(`<b>Magnitudo</b><div class="sizes">${[4.5, 5, 5.5, 6, 7].map(m => `<span><i style="width:${radiusMag(m) * 2.2}px;height:${radiusMag(m) * 2.2}px;background:${MAGC(m)}"></i>${fmt(m)}${m === 7 ? '+' : ''}</span>`).join('')}</div>`);
      if (k === L_TIME) out.push(`<b>Tahun kejadian</b><div class="st-ramp">${YEARS.map(y => `<span style="background:${yearC(y)}" title="${y}"></span>`).join('')}</div><div class="ends"><span>${YEARS[0]}</span><span>${YEARS[YEARS.length - 1]}${META.parsial ? '*' : ''}</span></div>${yearSel ? `<div class="st-lsub">Ditampilkan: ${yearSel}</div>` : ''}`);
      if (k === L_HEAT) out.push(`<img src="legend/legenda-heatmap.svg" alt="Legenda heatmap: dari jarang ke rapat" width="220" height="84">`);
      if (k === L_PLATE) out.push(`<b>Batas lempeng</b><div class="it"><i class="ln sub"></i>Zona subduksi</div><div class="it"><i class="ln oth"></i>Batas lain</div>`);
      if (k === L_RING) out.push(`<b>Cincin Api Pasifik</b><div class="it"><i class="ln sub"></i>Zona subduksi dunia (PB2002)</div><div class="it"><i style="background:${WARNA.dangkal};width:9px;height:9px"></i>Gempa Indonesia 2021–2026</div>`);
      if (k === L_HOT) out.push(`<b>Wilayah paling aktif</b><div class="it"><i class="sq"></i>5 kotak 2° × 2° terpadat</div>`);
      if (k === 'band') out.push(`<div class="it"><i class="sq band"></i>Pita penampang 105°–116° BT</div>`);
      if (k === 'impact') out.push(`<b>Gempa dangkal M ≥ 6,0</b><div class="it"><i class="ring"></i>${int(SUM.shallowM6)} kejadian</div><div class="it"><i style="background:${WARNA.dangkal};width:9px;height:9px"></i>Berdenyut: 5 terkuat</div>`);
    });
    return out.join('<hr>');
  }

  function viewPadding() {
    if (isMobile()) return { paddingTopLeft: [16, 46], paddingBottomRight: [16, 40] };
    const card = document.querySelector('.st-step .st-card');
    const w = card ? card.getBoundingClientRect().right : 480;
    return { paddingTopLeft: [Math.min(w + 24, window.innerWidth * .55), 64], paddingBottomRight: [70, 40] };
  }

  function applyStep(id, opt = {}) {
    const cfg = STEPS[id]; if (!cfg) return;
    curId = id;
    const el = document.querySelector(`.st-step[data-step="${id}"]`);
    const ch = el.closest('.st-chapter'), sec = +ch.dataset.sec;
    document.querySelectorAll('.st-step').forEach(s => s.classList.toggle('is-active', s === el));
    document.querySelectorAll('#stDots li').forEach((li, i) => { li.classList.toggle('on', i === sec); li.classList.toggle('done', i < sec); li.querySelector('button').setAttribute('aria-current', i === sec ? 'step' : 'false'); });
    $('hudK').textContent = `Bab ${sec + 1} / 7`;
    $('hudT').textContent = ch.dataset.title;
    $('stLegend').innerHTML = legendHtml(cfg.legend || [], cfg);
    $('stLegend').hidden = !(cfg.legend || []).length;
    if (!map) return;

    const show = (key, on) => { const l = layers[key]; on ? (!map.hasLayer(l) && l.addTo(map)) : (map.hasLayer(l) && map.removeLayer(l)); };
    if (cfg.quake) layers.renderQuakes(cfg.quake);
    show('quake', !!cfg.quake);
    show('heat', !!cfg.heat);
    if (cfg.plate) layers.setPlateMode(cfg.plate);
    show('plate', !!cfg.plate);
    show('hot', !!cfg.hot);
    layers.hotRects.forEach((r, i) => r.setStyle(cfg.hotFocus === undefined ? { weight: 2, fillOpacity: .12, opacity: 1 } : i === cfg.hotFocus ? { weight: 3.5, fillOpacity: .22, opacity: 1 } : { weight: 1, fillOpacity: .04, opacity: .45 }));
    $('lyQuake').checked = !!cfg.quake; $('lyHeat').checked = !!cfg.heat; $('lyPlate').checked = !!cfg.plate; $('lyHot').checked = !!cfg.hot;

    layers.focus.clearLayers();
    if (cfg.band) L.rectangle(cfg.band, { pane: 'hot', color: '#dfe7f1', weight: 1.5, dashArray: '6 4', fill: true, fillOpacity: .05, interactive: false }).addTo(layers.focus);
    (cfg.rings || []).forEach(r => L.circleMarker([r.lat, r.lon], { pane: 'focus', radius: radiusMag(r.mag) + 3, color: '#ff5a2c', weight: 2, fill: false }).on('click', () => L.popup({ maxWidth: 280 }).setLatLng([r.lat, r.lon]).setContent(popupHtml(r)).openOn(map)).addTo(layers.focus));
    (cfg.pulses || []).forEach((r, i) => pulse(r, i < 3).addTo(layers.focus));
    map.closePopup();

    if (!opt.keepView) {
      const o = Object.assign(viewPadding(), { maxZoom: 9 });
      if (reduce || opt.instant) map.fitBounds(cfg.view, Object.assign(o, { animate: false }));
      else map.flyToBounds(cfg.view, Object.assign(o, { duration: 1.3, easeLinearity: .2 }));
    }
  }

  /* ================= 5. Scrollytelling ================= */
  const steps = [...document.querySelectorAll('.st-step')];
  const chapters = [...document.querySelectorAll('.st-chapter')];
  // Navigasi bab (titik)
  $('stDots').innerHTML = chapters.map((c, i) => `<li><button type="button" data-sec="${i}" aria-label="Bab ${i + 1}: ${esc(c.dataset.title)}"><span>${i + 1}</span></button><em>${esc(c.dataset.title)}</em></li>`).join('');
  $('stDots').querySelectorAll('button').forEach(b => b.onclick = () => goTo(chapters[+b.dataset.sec].querySelector('.st-step')));

  function triggerLine() {
    if (isMobile()) { const mh = $('stMap').getBoundingClientRect().bottom; return mh + (window.innerHeight - mh) * .4; }
    return window.innerHeight * .55;
  }
  function goTo(el) {
    if (!el) return;
    const card = el.querySelector('.st-card');
    const y = window.scrollY + card.getBoundingClientRect().top - triggerLine() + 24;
    window.scrollTo({ top: Math.max(0, y), behavior: reduce ? 'auto' : 'smooth' });
  }
  $('stPrev').onclick = () => goTo(steps[Math.max(0, steps.findIndex(s => s.dataset.step === curId) - 1)]);
  $('stNext').onclick = () => goTo(steps[Math.min(steps.length - 1, steps.findIndex(s => s.dataset.step === curId) + 1)]);
  $('stAgain').onclick = () => window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
  $('stRestore').onclick = () => { if (curId) applyStep(curId); };

  // Daftar wilayah aktif & gempa dangkal (klik = menuju peta)
  $('hotList').innerHTML = hot.map((h, i) => `<li><button type="button" data-i="${i}"><span class="n">${i + 1}</span><span class="t"><b>${esc(h.place)}${h.place2 ? ' · ' + esc(h.place2) : ''}</b><small>${int(h.n)} gempa (${pctTxt(h.pct)}) · M maks ${fmt(h.maxMag)}</small></span></button></li>`).join('');
  $('hotList').querySelectorAll('button').forEach(b => b.onclick = () => {
    if (!map) return; const h = hot[+b.dataset.i];
    if (!map.hasLayer(layers.hot)) { layers.hot.addTo(map); $('lyHot').checked = true; }
    layers.hotRects.forEach((r, i) => r.setStyle(i === +b.dataset.i ? { weight: 3.5, fillOpacity: .25, opacity: 1 } : { weight: 1, fillOpacity: .04, opacity: .45 }));
    map.flyToBounds(cellB(h), Object.assign(viewPadding(), { duration: reduce ? 0 : 1 }));
  });
  $('shallowList').innerHTML = shallowTop.map((r, i) => `<li><button type="button" data-i="${i}"><span class="n">${i + 1}</span><span class="t"><b>M ${fmt(r.mag)} · ${esc(lokasiID(r.loc))}</b><small>${tglHari(r.day)} · kedalaman ${fmt(r.dep, 0)} km</small></span></button></li>`).join('');
  $('shallowList').querySelectorAll('button').forEach(b => b.onclick = () => {
    if (!map) return; const r = shallowTop[+b.dataset.i];
    map.flyTo([r.lat, r.lon], 7, { duration: reduce ? 0 : 1 });
    map.once('moveend', () => L.popup({ maxWidth: 280 }).setLatLng([r.lat, r.lon]).setContent(popupHtml(r)).openOn(map));
  });

  // Munculkan kartu secara bertahap
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('seen'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -10% 0px' });
    steps.forEach(s => io.observe(s));
  } else steps.forEach(s => s.classList.add('seen'));

  let ticking = false;
  function onScroll() {
    ticking = false;
    const line = triggerLine();
    let cur = steps[0];
    for (const s of steps) { if (s.querySelector('.st-card').getBoundingClientRect().top < line) cur = s; }
    if (cur.dataset.step !== curId) applyStep(cur.dataset.step);
    const st = $('stStory'), r = st.getBoundingClientRect();
    const total = st.offsetHeight - window.innerHeight;
    $('stBar').style.width = (Math.min(1, Math.max(0, -r.top / Math.max(1, total))) * 100).toFixed(1) + '%';
  }
  window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  let rz;
  window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (map) map.invalidateSize(); onScroll(); }, 150); });
  document.addEventListener('keydown', e => {
    if (e.target.closest('input,textarea,select,#smap')) return;
    if (e.key === 'n' || e.key === 'N') $('stNext').click();
    if (e.key === 'p' || e.key === 'P') $('stPrev').click();
  });
  if (isMobile()) $('stHint').textContent = 'Geser peta untuk menjelajah · cubit untuk zoom';

  drawCharts();
  applyStep(steps[0].dataset.step, { instant: true });
  onScroll();
  updateOpenLink();
  window.StoryMap = { applyStep, steps: Object.keys(STEPS), get current() { return curId; } };   // untuk pengujian
})();
