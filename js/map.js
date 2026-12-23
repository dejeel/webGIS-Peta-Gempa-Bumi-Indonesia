/* map.js — peta interaktif Leaflet: titik/heatmap, filter, galeri basemap, animasi waktu,
   pencarian gabungan (gempa lokal + tempat), legenda dinamis, tautan tampilan.
   Alat gambar/ukur/ekspor/lokasi ada di tools.js (memakai objek global GM). */
(function () {
  const $ = id => document.getElementById(id);
  const themeBtn = $('themeToggle');

  if (typeof L === 'undefined') {
    initTheme(themeBtn);
    $('map').innerHTML = '<div class="fatal"><h3>Leaflet gagal dimuat</h3><p>Library peta dimuat dari internet (unpkg.com). Periksa koneksi lalu muat ulang halaman.</p></div>';
    return;
  }

  if (window.innerWidth > 760) $('side').classList.add('minimized');   // tampilan awal bersih: panel tertutup
  const S = loadState();
  const clearHooks = [];
  let mode = 'titik';
  let tl = null;                 // indeks bulan animasi waktu (null = animasi mati)
  let cur = [], curFiltered = [];
  let toastTimer = null;
  const toast = (msg, ms = 5000) => {
    const t = $('toast'); t.textContent = msg; t.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, ms);
  };

  /* ---------- Peta ---------- */
  const map = L.map('map', { zoomControl: false, preferCanvas: true, minZoom: 3 });
  function viewFromHash() {
    const m = /^#(\d{1,2})\/(-?\d+(?:\.\d+)?)\/(-?\d+(?:\.\d+)?)$/.exec(location.hash);
    if (!m) return null;
    const z = +m[1], la = +m[2], lo = +m[3];
    return (la >= -90 && la <= 90 && lo >= -180 && lo <= 180 && z >= 3 && z <= 18) ? [[la, lo], z] : null;
  }
  const hv = viewFromHash();
  hv ? map.setView(hv[0], hv[1]) : map.fitBounds(HOME);
  let hashT;
  map.on('moveend', () => {
    clearTimeout(hashT);
    hashT = setTimeout(() => {
      const c = map.getCenter();
      try { history.replaceState(null, '', '#' + map.getZoom() + '/' + c.lat.toFixed(4) + '/' + c.lng.toFixed(4)); } catch (e) { }
    }, 300);
  });
  L.control.zoom({ position: 'bottomright', zoomInTitle: 'Perbesar', zoomOutTitle: 'Perkecil' }).addTo(map);
  L.control.scale({ imperial: false, position: 'bottomright' }).addTo(map);
  map.attributionControl.addAttribution(ESRI_ATTR + ' | ' + USGS_ATTR);

  /* ---------- Basemap (galeri) ---------- */
  let tileErr = 0;
  const esri = path => {
    const t = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/' + path + '/MapServer/tile/{z}/{y}/{x}', { maxNativeZoom: 16, maxZoom: 18 });
    t.on('tileerror', () => {
      if (++tileErr === 6) toast('Sebagian peta dasar gagal dimuat. Periksa koneksi internet; titik gempa tetap ditampilkan.', 8000);
    });
    return t;
  };
  const baselayers = {
    'Gelap': L.layerGroup([esri('Canvas/World_Dark_Gray_Base'), esri('Canvas/World_Dark_Gray_Reference')]),
    'Terang': esri('World_Street_Map'),
    'Satelit': L.layerGroup([esri('World_Imagery'), esri('Reference/World_Boundaries_and_Places')]),
    'Topografi': esri('World_Topo_Map')
  };
  const thumbPath = { Gelap: 'Canvas/World_Dark_Gray_Base', Terang: 'World_Street_Map', Satelit: 'World_Imagery', Topografi: 'World_Topo_Map' };
  document.querySelectorAll('#gallery .bm').forEach(b => {
    b.querySelector('.thumb').style.backgroundImage = `url(https://server.arcgisonline.com/ArcGIS/rest/services/${thumbPath[b.dataset.base]}/MapServer/tile/5/16/26)`;
    b.onclick = () => useBase(b.dataset.base);
  });
  let currentBase = null;
  function useBase(name) {
    Object.values(baselayers).forEach(l => { if (map.hasLayer(l)) map.removeLayer(l); });
    baselayers[name].addTo(map);
    currentBase = name;
    document.querySelectorAll('#gallery .bm').forEach(b => b.setAttribute('aria-pressed', b.dataset.base === name));
  }
  const lightStart = initTheme(themeBtn, isLight => {
    if (currentBase === 'Gelap' || currentBase === 'Terang') useBase(isLight ? 'Terang' : 'Gelap');
  });
  useBase(lightStart ? 'Terang' : 'Gelap');
  $('gallery').open = false;                                          // galeri peta dasar tertutup di awal

  const quake = L.layerGroup().addTo(map);
  $('ovQuake').onchange = e => setQuakeVisible(e.target.checked);
  window.addEventListener('offline', () => toast('Koneksi internet terputus. Peta dasar dan pencarian lokasi tidak tersedia.', 8000));

  /* ---------- Tombol peta (kiri atas) ---------- */
  let marker = null;
  const tools = L.control({ position: 'topleft' });
  tools.onAdd = () => {
    const d = L.DomUtil.create('div', 'maptools');
    d.innerHTML = '<button type="button" data-a="home" title="Kembali ke cakupan Indonesia">Indonesia</button>' +
      '<button type="button" data-a="fit" title="Perbesar ke seluruh titik yang tampil">Zoom ke data</button>' +
      '<button type="button" data-a="reset" title="Bersihkan peta: hanya peta dasar yang tersisa">Reset tampilan</button>' +
      '<button type="button" data-a="show" id="showData" title="Tampilkan kembali lapisan episentrum" hidden>Tampilkan data</button>';
    L.DomEvent.disableClickPropagation(d);
    d.onclick = e => {
      const a = e.target.dataset && e.target.dataset.a;
      if (a === 'home') map.flyToBounds(HOME, { duration: .8 });
      if (a === 'fit') zoomData();
      if (a === 'reset') clearAll();
      if (a === 'show') setQuakeVisible(true);
    };
    return d;
  };
  tools.addTo(map);
  function setQuakeVisible(on) {
    $('ovQuake').checked = on;
    on ? quake.addTo(map) : map.removeLayer(quake);
    const b = document.getElementById('showData'); if (b) b.hidden = on;
    renderBadge();
  }
  /* Reset tampilan: bersihkan semua layer kecuali peta dasar (episentrum, gambar, penanda, popup, animasi) */
  function clearAll() {
    map.closePopup();
    if (marker) { map.removeLayer(marker); marker = null; }
    if (tl !== null) $('tTime').click();
    clearHooks.forEach(f => f());
    setQuakeVisible(false);
    toast('Peta dibersihkan: hanya peta dasar yang tersisa. Tekan “Tampilkan data” untuk memunculkan episentrum lagi.', 6000);
  }
  function zoomData() {
    if (!cur.length) { toast('Tidak ada titik untuk diperbesar: tidak ada gempa yang tampil.'); return; }
    map.flyToBounds(L.latLngBounds(cur.map(r => [r.lat, r.lon])), { padding: [40, 40], maxZoom: 9, duration: .8 });
  }

  /* ---------- Legenda dinamis ---------- */
  let legendEl, legendBody;
  const legend = L.control({ position: 'bottomleft' });
  legend.onAdd = () => {
    legendEl = L.DomUtil.create('div', 'legend');
    legendEl.innerHTML = '<button type="button" class="legend-toggle" aria-expanded="true"><span>Legenda</span><span class="car">▾</span></button><div class="legend-body"></div>';
    legendBody = legendEl.querySelector('.legend-body');
    const btn = legendEl.querySelector('button');
    btn.onclick = () => {
      const c = legendEl.classList.toggle('collapsed');
      btn.setAttribute('aria-expanded', !c);
      btn.querySelector('.car').textContent = c ? '▸' : '▾';
    };
    L.DomEvent.disableClickPropagation(legendEl);
    btn.click();                                                        // legenda tertutup di awal
    return legendEl;
  };
  legend.addTo(map);
  function drawLegend() {
    const dot = m => { const r = Math.round(radiusMag(m) * 2); return `<span><i style="width:${r}px;height:${r}px;background:#9aa3ad;opacity:.7"></i>M ${fmt(m, 0)}</span>`; };
    legendBody.innerHTML = mode === 'titik'
      ? '<b>Kedalaman hiposenter</b>' + Object.keys(WARNA).map(k => `<div class="it"><i style="width:11px;height:11px;background:${WARNA[k]}"></i>${NAMA[k]}</div>`).join('') +
        '<hr><b>Magnitudo (ukuran lingkaran)</b><div class="sizes">' + dot(5) + dot(6) + dot(7) + '</div>' +
        '<div class="src">Tiap titik = satu episentrum gempa M ≥ 4,5 (USGS). Bukan peta bahaya atau risiko.</div>'
      : '<b>Kepadatan episentrum</b><div class="grad"></div><div class="ends"><span>Jarang</span><span>Rapat</span></div>' +
        '<div class="src">Intensitas dibobot magnitudo dan jumlah kejadian. Warna kedalaman tidak berlaku di mode ini. Bukan peta bahaya atau risiko.</div>';
  }

  /* ---------- Popup & tooltip ---------- */
  function popupHtml(r) {
    const loc = r.loc ? esc(lokasiID(r.loc)) : '<span style="color:var(--mute)">Deskripsi lokasi tidak tersedia</span>';
    const link = r.id ? `<a href="https://earthquake.usgs.gov/earthquakes/eventpage/${encodeURIComponent(r.id)}" target="_blank" rel="noopener">Detail di USGS</a>` : '';
    return `<div class="pop"><h3>M ${fmt(r.mag)}</h3><span class="tag" style="background:${WARNA[r.k]}">${NAMA[r.k]}</span>
      <div class="loc">${loc}</div>
      <dl><dt>Waktu</dt><dd>${tglWIB(r.t)}</dd><dt>Kedalaman</dt><dd>${fmt(r.dep)} km</dd><dt>Koordinat</dt><dd>${koord(r.lat, r.lon)}</dd></dl>${link}</div>`;
  }
  const tipHtml = r => `<b>M ${fmt(r.mag)}</b> · ${fmt(r.dep, 0)} km<br>${r.loc ? esc(lokasiID(r.loc)) : 'Lokasi tidak tersedia'}`;
  function focusQuake(r) {
    map.flyTo([r.lat, r.lon], 7, { duration: 1.1 });
    L.popup().setLatLng([r.lat, r.lon]).setContent(popupHtml(r)).openOn(map);
    if (window.innerWidth <= 760) $('side').classList.remove('open');
  }

  /* ---------- Animasi waktu ---------- */
  const months = monthsBetween(META.dayMin.slice(0, 7), META.dayMax.slice(0, 7));
  const range = $('tlRange');
  range.max = months.length - 1;
  let timer = null;
  const inWindow = r => tl === null || r.day.slice(0, 7) === months[tl];
  function tlLabel() { $('tlLabel').textContent = tl === null ? '' : bulanLabel(months[tl]); range.value = tl === null ? 0 : tl; }
  function tlPause() { if (timer) { clearInterval(timer); timer = null; } $('tlPlay').textContent = '▶'; }
  function tlPlay() {
    if (tl === null) return;
    if (tl >= months.length - 1) tl = 0;
    $('tlPlay').textContent = '⏸';
    timer = setInterval(() => {
      if (tl >= months.length - 1) { tlPause(); return; }
      tl++; render();
    }, 700);
    render();
  }
  $('tTime').onclick = () => {
    if (tl === null) { tl = 0; $('timeline').hidden = false; $('tTime').setAttribute('aria-pressed', 'true'); }
    else { tlPause(); tl = null; $('timeline').hidden = true; $('tTime').setAttribute('aria-pressed', 'false'); }
    render();
  };
  $('tlClose').onclick = () => $('tTime').click();
  $('tlPlay').onclick = () => timer ? tlPause() : tlPlay();
  range.oninput = () => { tlPause(); tl = +range.value; render(); };

  function renderBadge() {
    const n = cur.length, dari = tl === null ? EQ.length : curFiltered.length;
    $('badge').innerHTML = `<b>${n.toLocaleString('id-ID')}</b> dari ${dari.toLocaleString('id-ID')} gempa` +
      `<small>${$('ovQuake').checked ? (tl === null ? '' : esc(bulanLabel(months[tl])) + ' · ') + esc(ringkasFilter(S)) : 'Lapisan episentrum disembunyikan'}</small>`;
  }

  /* ---------- Render ---------- */
  function render() {
    quake.clearLayers();
    curFiltered = hasil(S);
    const data = cur = curFiltered.filter(inWindow);
    if (mode === 'titik') {
      const renderer = L.canvas({ padding: .5 });
      data.slice().sort((a, b) => a.mag - b.mag).forEach(r => {
        const c = WARNA[r.k];
        quake.addLayer(L.circleMarker([r.lat, r.lon], { renderer, radius: radiusMag(r.mag), color: c, weight: 1, fillColor: c, fillOpacity: .45 })
          .bindPopup(() => popupHtml(r)).bindTooltip(() => tipHtml(r), { sticky: true, direction: 'top', className: 'qtip' }));
      });
    } else if (typeof L.heatLayer === 'function') {
      quake.addLayer(L.heatLayer(data.map(r => [r.lat, r.lon, Math.min(1, (r.mag - 4) / 3.5)]), {
        radius: 16, blur: 22, minOpacity: .35, gradient: { .2: '#ffb703', .5: '#fb8500', .8: '#ff5a2c', 1: '#d90429' }
      }));
    } else toast('Plugin heatmap gagal dimuat (membutuhkan internet). Gunakan mode Titik.');
    drawLegend(); tlLabel();

    const st = ringkas(data);
    $('empty').hidden = !(curFiltered.length === 0);
    renderBadge();
    const par = META.parsial && S.tahun.has(+META.parsial) ? `<div class="hint">Tahun ${META.parsial} parsial (sampai ${tglHari(META.dayMax)}).</div>` : '';
    $('stats').innerHTML = st.n
      ? `<b>${st.n.toLocaleString('id-ID')}</b> gempa ditampilkan${tl === null ? '' : ' pada ' + esc(bulanLabel(months[tl]))}<div class="minis"><div><strong>${st.n.toLocaleString('id-ID')}</strong><span>jumlah</span></div><div><strong>M ${fmt(st.max)}</strong><span>terkuat</span></div><div><strong>${fmt(st.avg, 0)} km</strong><span>rata-rata kedalaman</span></div></div>${par}`
      : (curFiltered.length ? 'Tidak ada gempa pada bulan ini. Geser penggeser waktu.' : 'Tidak ada gempa yang cocok dengan filter.');

    const ul = $('list'); ul.innerHTML = '';
    data.slice().sort((a, b) => b.mag - a.mag || b.t - a.t).slice(0, 10).forEach(r => {
      const li = document.createElement('li');
      li.innerHTML = `<button type="button"><span class="m" style="color:${WARNA[r.k]}">${fmt(r.mag)}</span><span>${esc(r.loc ? lokasiID(r.loc) : 'Lokasi tidak tersedia')}<small>${tglWIB(r.t)} · ${fmt(r.dep, 0)} km</small></span></button>`;
      li.firstChild.onclick = () => focusQuake(r);
      ul.appendChild(li);
    });
  }

  const ui = mountFilters($('filters'), S, render);
  $('emptyReset').onclick = () => ui.reset();
  document.querySelectorAll('#mode button').forEach(b => b.onclick = () => {
    mode = b.dataset.m;
    document.querySelectorAll('#mode button').forEach(x => x.setAttribute('aria-pressed', x === b));
    render();
  });

  /* ---------- Panel samping ---------- */
  const side = $('side');
  const settle = () => setTimeout(() => { map.invalidateSize(); syncReveal(); }, 300);
  function syncReveal() { $('reveal').hidden = !(side.classList.contains('minimized')); }
  $('menu').onclick = () => {
    if (window.innerWidth <= 760) side.classList.toggle('open');
    else side.classList.toggle('minimized');
    syncReveal(); settle();
  };
  $('minimizeBtn').onclick = () => { side.classList.add('minimized'); side.classList.remove('open'); syncReveal(); settle(); };
  $('reveal').onclick = () => { side.classList.remove('minimized'); syncReveal(); settle(); };
  syncReveal();

  /* ---------- Pencarian gabungan ---------- */
  const input = $('searchInput'), sBtn = $('searchBtn'), sMsg = $('searchMsg'), sugg = $('sugg');
  const say = (t, err) => { sMsg.textContent = t; sMsg.className = 'msg' + (err ? ' err' : ''); };
  const hideSugg = () => { sugg.hidden = true; };
  function showSugg() {
    const q = input.value.trim().toLowerCase();
    if (q.length < 3) { hideSugg(); return; }
    const m = curFiltered.filter(r => r.loc && (r.loc.toLowerCase().includes(q) || lokasiID(r.loc).toLowerCase().includes(q)))
      .sort((a, b) => b.mag - a.mag || b.t - a.t);
    sugg.innerHTML = '';
    const head = document.createElement('li'); head.className = 'sh';
    head.textContent = `${m.length.toLocaleString('id-ID')} gempa pada filter ini cocok dengan “${input.value.trim()}”`;
    sugg.appendChild(head);
    m.slice(0, 5).forEach(r => {
      const li = document.createElement('li'), b = document.createElement('button');
      b.type = 'button';
      b.innerHTML = `<span class="m" style="color:${WARNA[r.k]}">${fmt(r.mag)}</span><span>${esc(lokasiID(r.loc))}<small>${tglWIB(r.t)}</small></span>`;
      b.onclick = () => { hideSugg(); focusQuake(r); };
      li.appendChild(b); sugg.appendChild(li);
    });
    const li = document.createElement('li'), b = document.createElement('button');
    b.type = 'button'; b.className = 'geo'; b.textContent = `Cari “${input.value.trim()}” sebagai tempat di peta`;
    b.onclick = cari; li.appendChild(b); sugg.appendChild(li);
    sugg.hidden = false;
  }
  input.oninput = showSugg;
  document.addEventListener('click', e => { if (!e.target.closest('#searchBox')) hideSugg(); });

  async function cari() {
    hideSugg();
    const q = input.value.trim();
    if (!q) { say('Ketik nama tempat terlebih dahulu.', true); return; }
    sBtn.disabled = true; sBtn.textContent = '…'; say('Mencari lokasi…');
    const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 9000);
    try {
      const res = await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&accept-language=id&q=' + encodeURIComponent(q), { signal: ctl.signal });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const j = await res.json();
      if (!j.length) { say(`“${q}” tidak ditemukan. Coba nama tempat lain.`, true); return; }
      const lat = parseFloat(j[0].lat), lon = parseFloat(j[0].lon);
      if (marker) map.removeLayer(marker);
      marker = L.circleMarker([lat, lon], { radius: 9, color: '#ffffff', weight: 3, fillColor: '#1a56db', fillOpacity: .9 }).addTo(map)
        .bindPopup(`<b>${esc(j[0].display_name)}</b>`).openPopup();
      map.flyTo([lat, lon], 9, { duration: 1.4 });
      say('Ditemukan: ' + j[0].display_name.split(',').slice(0, 2).join(','));
      if (window.innerWidth <= 760) side.classList.remove('open');
    } catch (e) {
      say(e.name === 'AbortError' ? 'Pencarian terlalu lama. Periksa koneksi internet lalu coba lagi.'
        : 'Pencarian gagal (koneksi internet atau layanan Nominatim tidak tersedia).', true);
    } finally { clearTimeout(to); sBtn.disabled = false; sBtn.textContent = 'Cari'; }
  }
  sBtn.onclick = cari;
  input.onkeydown = e => { if (e.key === 'Enter') cari(); if (e.key === 'Escape') hideSugg(); };

  /* Objek global untuk tools.js */
  window.GM = { clearHooks, map, toast, popupHtml, getData: () => cur, getFiltered: () => curFiltered };
  render();
})();
