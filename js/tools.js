/* tools.js — alat peta: gambar & ukur (dengan hitung gempa di dalam poligon),
   ekspor GeoJSON/CSV, lokasi saya, layar penuh, salin tautan. Memakai window.GM dari map.js. */
(function () {
  const G = window.GM;
  if (!G || typeof L === 'undefined') return;
  const { map, toast } = G;
  const $ = id => document.getElementById(id);
  const COL = '#22d3ee';
  const NAMA_BENTUK = { titik: 'Titik', garis: 'Garis', poligon: 'Poligon' };

  /* ---------- Tray (panel kecil di bawah toolbar) ---------- */
  const trays = { draw: $('trayDraw'), exp: $('trayExport') };
  const trayBtn = { draw: $('tDraw'), exp: $('tExport') };
  function toggleTray(k) {
    const open = trays[k].hidden;
    Object.keys(trays).forEach(n => { trays[n].hidden = true; trayBtn[n].setAttribute('aria-pressed', 'false'); });
    cancelDraw();
    if (open) {
      trays[k].hidden = false; trayBtn[k].setAttribute('aria-pressed', 'true');
      if (k === 'exp') $('xInfo').textContent = `${G.getData().length.toLocaleString('id-ID')} gempa pada tampilan saat ini akan diekspor (mengikuti filter dan animasi waktu).`;
    }
  }
  trayBtn.draw.onclick = () => toggleTray('draw');
  trayBtn.exp.onclick = () => toggleTray('exp');

  const loc = L.layerGroup().addTo(map);

  /* ---------- Gambar & ukur ---------- */
  const fg = L.featureGroup().addTo(map);
  const guide = L.layerGroup().addTo(map);
  let mode = null, pts = [], prev = null, counter = 0;
  const read = $('dRead');

  function liveReadout() {
    if (mode === 'garis' && pts.length > 1) read.textContent = 'Panjang: ' + fmtJarak(pathLength(pts));
    else if (mode === 'poligon' && pts.length > 2) read.textContent = `Luas: ${fmtLuas(polyAreaM2(pts))} · Keliling: ${fmtJarak(pathLength([...pts, pts[0]]))}`;
    else read.textContent = mode ? `${pts.length} titik. ${mode === 'garis' ? 'Minimal 2 titik.' : mode === 'poligon' ? 'Minimal 3 titik.' : ''}` : '';
  }
  function drawGuide() {
    guide.clearLayers(); prev = null;
    pts.forEach(p => L.circleMarker(p, { radius: 4, color: COL, weight: 2, fillColor: '#fff', fillOpacity: 1, interactive: false }).addTo(guide));
    if (mode === 'garis' && pts.length > 1) prev = L.polyline(pts, { color: COL, weight: 3, dashArray: '6 6', interactive: false }).addTo(guide);
    if (mode === 'poligon' && pts.length > 1) prev = L.polygon(pts, { color: COL, weight: 3, dashArray: '6 6', fillOpacity: .1, interactive: false }).addTo(guide);
    liveReadout();
  }
  function setMode(m) {
    cancelDraw();
    mode = m;
    document.querySelectorAll('#trayDraw [data-d]').forEach(b => b.setAttribute('aria-pressed', b.dataset.d === m));
    if (m) {
      map.getContainer().style.cursor = 'crosshair';
      map.doubleClickZoom.disable();
      liveReadout();
    }
  }
  function cancelDraw() {
    mode = null; pts = []; guide.clearLayers(); prev = null; read.textContent = '';
    map.getContainer().style.cursor = '';
    map.doubleClickZoom.enable();
    document.querySelectorAll('#trayDraw [data-d]').forEach(b => b.setAttribute('aria-pressed', 'false'));
  }
  function statArea(poly) {
    const d = G.getData().filter(r => inPoly(r.lat, r.lon, poly));
    return ringkas(d);
  }
  function shapePopup(l) {
    const g = l._gm, d = document.createElement('div');
    d.className = 'pop';
    let h = `<h3 style="font-size:1.1rem">${NAMA_BENTUK[g.type]} ${g.id}</h3><dl>`;
    if (g.type === 'titik') h += `<dt>Koordinat</dt><dd>${koord(g.pts[0][0], g.pts[0][1])}</dd>`;
    if (g.type === 'garis') h += `<dt>Panjang</dt><dd>${fmtJarak(pathLength(g.pts))}</dd><dt>Titik</dt><dd>${g.pts.length}</dd>`;
    if (g.type === 'poligon') {
      const st = statArea(g.pts);
      h += `<dt>Luas</dt><dd>${fmtLuas(polyAreaM2(g.pts))}</dd><dt>Keliling</dt><dd>${fmtJarak(pathLength([...g.pts, g.pts[0]]))}</dd>` +
        `<dt>Gempa di dalam</dt><dd>${st.n.toLocaleString('id-ID')}${st.n ? ` (terkuat M ${fmt(st.max)}, rata-rata ${fmt(st.avg, 0)} km)` : ''}</dd>`;
    }
    h += '</dl>' + (g.type === 'poligon' ? '<div class="hint">Dihitung dari gempa yang tampil saat ini (mengikuti filter).</div>' : '');
    d.innerHTML = h;
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'btn-reset'; b.style.marginTop = '.5rem'; b.textContent = 'Hapus bentuk ini';
    b.onclick = () => { fg.removeLayer(l); map.closePopup(); };
    d.appendChild(b);
    return d;
  }
  function addShape(type, p) {
    const id = ++counter; let l;
    if (type === 'titik') l = L.circleMarker(p[0], { radius: 7, color: '#fff', weight: 2, fillColor: COL, fillOpacity: 1 });
    else if (type === 'garis') l = L.polyline(p, { color: COL, weight: 3 });
    else l = L.polygon(p, { color: COL, weight: 3, fillOpacity: .15 });
    l._gm = { id, type, pts: p };
    l.bindPopup(() => shapePopup(l)).addTo(fg);
    l.openPopup();
  }
  function finish() {
    if (!mode) return;
    const min = mode === 'garis' ? 2 : mode === 'poligon' ? 3 : 1;
    if (pts.length < min) { toast(`${NAMA_BENTUK[mode]} membutuhkan minimal ${min} titik.`, 3500); return; }
    const m = mode, p = pts.slice();
    setMode(m);                // tetap di jenis yang sama untuk gambar berikutnya
    addShape(m, p);
  }
  map.on('click', e => {
    if (!mode) return;
    map.closePopup();
    const p = [e.latlng.lat, e.latlng.lng];
    if (mode === 'titik') { addShape('titik', [p]); return; }
    pts.push(p); drawGuide();
  });
  map.on('dblclick', () => { if (mode && mode !== 'titik') { pts.pop(); drawGuide(); finish(); } });
  document.querySelectorAll('#trayDraw [data-d]').forEach(b => b.onclick = () => setMode(mode === b.dataset.d ? null : b.dataset.d));
  $('dUndo').onclick = () => { if (mode && pts.length) { pts.pop(); drawGuide(); } };
  $('dFinish').onclick = finish;
  $('dClear').onclick = () => { fg.clearLayers(); cancelDraw(); toast('Semua gambar dihapus.', 2500); };
  document.addEventListener('keydown', e => {
    if (e.target.matches('input,textarea,select')) return;
    if (e.key === 'Enter' && mode) finish();
    if (e.key === 'Escape' && mode) { setMode(null); }
  });

  /* dipanggil saat Reset tampilan: hapus gambar, penanda lokasi, dan tutup panel alat */
  G.clearHooks.push(() => {
    fg.clearLayers(); loc.clearLayers(); cancelDraw();
    Object.keys(trays).forEach(n => { trays[n].hidden = true; trayBtn[n].setAttribute('aria-pressed', 'false'); });
  });

  /* ---------- Ekspor ---------- */
  function download(name, text, type) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type }));
    a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
  }
  const stamp = () => new Date().toISOString().slice(0, 10);
  $('xGeo').onclick = () => {
    const d = G.getData(); if (!d.length) { toast('Tidak ada data untuk diekspor.'); return; }
    download(`gempa_${stamp()}.geojson`, JSON.stringify(toGeoJSON(d)), 'application/geo+json');
    toast(`${d.length.toLocaleString('id-ID')} gempa diekspor (GeoJSON).`, 3000);
  };
  $('xCsv').onclick = () => {
    const d = G.getData(); if (!d.length) { toast('Tidak ada data untuk diekspor.'); return; }
    download(`gempa_${stamp()}.csv`, '\ufeff' + toCSV(d), 'text/csv;charset=utf-8');
    toast(`${d.length.toLocaleString('id-ID')} gempa diekspor (CSV).`, 3000);
  };
  $('xDraw').onclick = () => {
    const f = [];
    fg.eachLayer(l => {
      const g = l._gm, ll = g.pts.map(p => [p[1], p[0]]);
      const geometry = g.type === 'titik' ? { type: 'Point', coordinates: ll[0] }
        : g.type === 'garis' ? { type: 'LineString', coordinates: ll } : { type: 'Polygon', coordinates: [[...ll, ll[0]]] };
      const properties = { nama: `${NAMA_BENTUK[g.type]} ${g.id}`, jenis: g.type };
      if (g.type === 'garis') properties.panjang_m = Math.round(pathLength(g.pts));
      if (g.type === 'poligon') { properties.luas_m2 = Math.round(polyAreaM2(g.pts)); properties.keliling_m = Math.round(pathLength([...g.pts, g.pts[0]])); }
      f.push({ type: 'Feature', geometry, properties });
    });
    if (!f.length) { toast('Belum ada gambar untuk diekspor. Gunakan alat Gambar & ukur.'); return; }
    download(`gambar_${stamp()}.geojson`, JSON.stringify({ type: 'FeatureCollection', features: f }), 'application/geo+json');
  };

  /* ---------- Lokasi saya ---------- */
  $('tLocate').onclick = () => {
    if (!navigator.geolocation) { toast('Peramban ini tidak mendukung geolokasi.'); return; }
    toast('Mencari lokasi Anda…', 3000);
    map.locate({ setView: false, enableHighAccuracy: true, timeout: 12000 });
  };
  map.on('locationfound', e => {
    loc.clearLayers();
    L.circle(e.latlng, { radius: e.accuracy, color: '#1a56db', weight: 1, fillOpacity: .1, interactive: false }).addTo(loc);
    const near = G.getData().filter(r => haversine([e.latlng.lat, e.latlng.lng], [r.lat, r.lon]) <= 100000);
    const st = ringkas(near);
    const m = L.circleMarker(e.latlng, { radius: 8, color: '#fff', weight: 3, fillColor: '#1a56db', fillOpacity: 1 }).addTo(loc)
      .bindPopup(`<div class="pop"><h3 style="font-size:1.1rem">Lokasi Anda</h3><dl><dt>Akurasi</dt><dd>±${fmt(e.accuracy, 0)} m</dd><dt>Gempa ≤ 100 km</dt><dd>${st.n.toLocaleString('id-ID')}${st.n ? ` (terkuat M ${fmt(st.max)})` : ''}</dd></dl><div class="hint">Dari gempa yang tampil saat ini (mengikuti filter).</div></div>`);
    map.flyTo(e.latlng, 8, { duration: 1.2 });
    m.openPopup();
  });
  map.on('locationerror', e => {
    const why = e.code === 1 ? 'izin lokasi ditolak' : e.code === 2 ? 'posisi tidak tersedia' : e.code === 3 ? 'waktu habis' : (e.message || 'tidak diketahui');
    toast(`Lokasi tidak dapat diakses: ${why}. Beberapa peramban memblokir lokasi pada file://; jalankan lewat localhost.`, 8000);
  });

  /* ---------- Layar penuh ---------- */
  $('tFull').onclick = () => {
    const el = $('mapwrap');
    if (document.fullscreenElement) { document.exitFullscreen(); return; }
    if (!el.requestFullscreen) { toast('Layar penuh tidak didukung peramban ini.'); return; }
    el.requestFullscreen().catch(() => toast('Layar penuh ditolak oleh peramban.'));
  };
  document.addEventListener('fullscreenchange', () => setTimeout(() => map.invalidateSize(), 200));

  /* ---------- Salin tautan tampilan ---------- */
  $('tShare').onclick = async () => {
    const c = map.getCenter(), url = location.href.split('#')[0] + '#' + map.getZoom() + '/' + c.lat.toFixed(4) + '/' + c.lng.toFixed(4);
    try { await navigator.clipboard.writeText(url); toast('Tautan tampilan peta disalin.', 3000); }
    catch (e) {
      const t = document.createElement('textarea'); t.value = url; document.body.appendChild(t); t.select();
      let ok = false; try { ok = document.execCommand('copy'); } catch (_) { }
      t.remove();
      toast(ok ? 'Tautan tampilan peta disalin.' : 'Tidak bisa menyalin otomatis. Salin alamat dari bilah peramban.', 4000);
    }
  };
})();
