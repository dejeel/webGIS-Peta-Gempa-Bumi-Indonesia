/* home.js — fakta ringkas, kunci peta, dan peta pratinjau beranda */
(function () {
  const $ = id => document.getElementById(id);
  const indo = EQ.filter(r => r.indo);

  // Fakta dihitung dari data, bukan ditulis manual
  $('fCount').textContent = indo.length.toLocaleString('id-ID');
  $('fPeriod').firstChild.nodeValue = `${META.tahun[0]}–${META.tahun[META.tahun.length - 1]}`;
  $('fPeriodNote').textContent = `${tglHari(META.dayMin)} s.d. ${tglHari(META.dayMax)}` + (META.parsial ? ` (${META.parsial} parsial)` : '');
  if (indo.length) $('fMax').textContent = 'M ' + fmt(indo.reduce((a, r) => Math.max(a, r.mag), 0));

  let setTiles = () => { };   // diisi setelah peta dibuat
  initTheme($('themeToggle'), light => setTiles(light));   // hero dan bagian bawah halaman ikut tema

  if (typeof L === 'undefined') {
    $('home-map').innerHTML = '<div class="fatal"><p>Pratinjau peta membutuhkan koneksi internet.</p></div>';
    return;
  }
  const m = L.map('home-map', { zoomControl: false, dragging: false, scrollWheelZoom: false, doubleClickZoom: false, boxZoom: false, keyboard: false, touchZoom: false, preferCanvas: true, zoomSnap: 0 });
  m.attributionControl.setPrefix(false);
  m.attributionControl.addAttribution('© Esri | USGS');
  const wide = () => window.innerWidth > 900;
  const fit = () => m.fitBounds(HOME, { paddingTopLeft: [wide() ? Math.round(window.innerWidth * .3) : 10, 70], paddingBottomRight: [10, wide() ? 150 : 10], animate: false });
  fit();
  window.addEventListener('resize', () => { m.invalidateSize(); fit(); });
  const tile = n => L.tileLayer(`https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/${n}/MapServer/tile/{z}/{y}/{x}`, { maxNativeZoom: 16 });
  const gelap = tile('World_Dark_Gray_Base'), terang = tile('World_Light_Gray_Base');
  setTiles = light => {
    m.removeLayer(light ? gelap : terang);
    (light ? terang : gelap).addTo(m).bringToBack();
  };
  setTiles(document.body.classList.contains('light-mode'));

  const renderer = L.canvas({ padding: .5 });
  indo.slice().sort((a, b) => a.mag - b.mag).forEach(r => {
    const c = WARNA[r.k];
    L.circleMarker([r.lat, r.lon], { renderer, radius: Math.max(1.8, radiusMag(r.mag) * .6), color: c, weight: .6, fillColor: c, fillOpacity: .55, interactive: false }).addTo(m);
  });
  // episentrum terkuat berdenyut
  indo.slice().sort((a, b) => b.mag - a.mag).slice(0, 8).forEach(r => {
    L.marker([r.lat, r.lon], { interactive: false, keyboard: false, icon: L.divIcon({ className: '', iconSize: [0, 0], html: `<div class="pulse" style="--c:${WARNA[r.k]}"><b></b><b></b><i></i></div>` }) }).addTo(m);
  });
})();
