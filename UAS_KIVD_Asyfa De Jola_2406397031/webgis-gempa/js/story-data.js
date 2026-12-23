/* story-data.js — perhitungan statistik untuk StoryMap.
   Semua angka pada narasi StoryMap dihitung di sini dari data/data.js (EQ dari common.js),
   tidak ada angka yang ditulis manual. Fungsi murni: dapat diuji tanpa browser (tests/uji-story.js). */
const StoryData = (function () {
  const INDO = EQ.filter(r => r.indo);

  const count = (data, f) => data.reduce((n, r) => n + (f(r) ? 1 : 0), 0);
  const maxBy = (data, f) => data.reduce((a, r) => (!a || f(r) > f(a)) ? r : a, null);
  const pct = (a, b) => b ? a / b * 100 : 0;

  // Titik acuan USGS, mis. "171 km SSW of Tomohon, Indonesia" -> "Tomohon"; "Banda Sea" -> "Banda Sea"
  function refPlace(loc) {
    const m = /of (.+?)(?:, Indonesia)?$/.exec(loc || '');
    if (m) return m[1].trim();
    return (loc || 'Tidak diketahui').replace(/, Indonesia$/, '').trim();
  }
  const NAMA_LAUT = { 'Banda Sea': 'Laut Banda', 'Molucca Sea': 'Laut Maluku', 'Flores Sea': 'Laut Flores', 'Arafura Sea': 'Laut Arafura', 'Savu Sea': 'Laut Sawu', 'Celebes Sea': 'Laut Sulawesi', 'Java': 'Jawa', 'Papua': 'Papua' };
  const placeID = p => NAMA_LAUT[p] || p;

  function topPlaces(data, n = 10) {
    const m = new Map();
    data.forEach(r => { const p = refPlace(r.loc); m.set(p, (m.get(p) || 0) + 1); });
    return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([p, c]) => ({ place: placeID(p), n: c }));
  }

  function perYear(data) {
    return META.tahun.map(y => ({ yr: y, n: count(data, r => r.yr === y), parsial: y === META.parsial }));
  }

  const MAG_BINS = [[4.5, 5], [5, 5.5], [5.5, 6], [6, 6.5], [6.5, 7], [7, 99]];
  function magBins(data) {
    return MAG_BINS.map(([a, b]) => ({ a, b, n: count(data, r => r.mag >= a - 1e-9 && r.mag < b - 1e-9) }));
  }

  const DEPTH_BINS = [[0, 35], [35, 70], [70, 150], [150, 300], [300, 500], [500, 800]];
  function depthBins(data) {
    return DEPTH_BINS.map(([a, b]) => ({ a, b, n: count(data, r => r.dep >= a && r.dep < b) }));
  }

  function byClass(data) {
    const out = {};
    Object.keys(WARNA).forEach(k => {
      const d = data.filter(r => r.k === k);
      out[k] = {
        n: d.length, pct: pct(d.length, data.length),
        maxMag: d.length ? Math.max(...d.map(r => r.mag)) : null,
        avgMag: d.length ? d.reduce((s, r) => s + r.mag, 0) / d.length : null,
        avgDep: d.length ? d.reduce((s, r) => s + r.dep, 0) / d.length : null,
        strongest: maxBy(d, r => r.mag)
      };
    });
    return out;
  }

  // Sel grid (derajat) dengan jumlah episentrum terbanyak; label = titik acuan USGS paling sering di sel itu
  function hotspots(data, size = 2, n = 5) {
    const m = new Map();
    data.forEach(r => {
      const la = Math.floor(r.lat / size) * size, lo = Math.floor(r.lon / size) * size, k = la + ',' + lo;
      const g = m.get(k) || { lat0: la, lon0: lo, lat1: la + size, lon1: lo + size, n: 0, maxMag: 0, places: new Map(), quakes: [] };
      g.n++; g.maxMag = Math.max(g.maxMag, r.mag); g.quakes.push(r);
      const p = refPlace(r.loc); g.places.set(p, (g.places.get(p) || 0) + 1);
      m.set(k, g);
    });
    return [...m.values()].sort((a, b) => b.n - a.n).slice(0, n).map(g => {
      const top = [...g.places.entries()].sort((a, b) => b[1] - a[1]);
      const s = maxBy(g.quakes, r => r.mag);
      return { lat0: g.lat0, lon0: g.lon0, lat1: g.lat1, lon1: g.lon1, n: g.n, pct: pct(g.n, data.length), maxMag: g.maxMag,
        place: placeID(top[0][0]), place2: top[1] ? placeID(top[1][0]) : null, strongest: s };
    });
  }

  function strongest(data, n = 5, filter) {
    return data.filter(filter || (() => true)).sort((a, b) => b.mag - a.mag || b.t - a.t).slice(0, n);
  }

  // Penampang kedalaman: episentrum pada pita bujur tertentu (lintang vs kedalaman)
  function section(data, lon0, lon1) {
    return data.filter(r => r.lon >= lon0 && r.lon < lon1).map(r => ({ x: r.lat, y: r.dep, k: r.k, mag: r.mag }));
  }

  function bounds(data) {
    if (!data.length) return null;
    let a = 90, b = 180, c = -90, d = -180;
    data.forEach(r => { a = Math.min(a, r.lat); b = Math.min(b, r.lon); c = Math.max(c, r.lat); d = Math.max(d, r.lon); });
    return [[a, b], [c, d]];
  }

  function summary() {
    const s = ringkas(INDO), cls = byClass(INDO);
    return {
      total: EQ.length, indo: INDO.length,
      avgFullYear: (() => { const f = perYear(INDO).filter(y => !y.parsial); return f.length ? f.reduce((a, y) => a + y.n, 0) / f.length : null; })(),
      m6: count(INDO, r => r.mag >= 6), m7: count(INDO, r => r.mag >= 7),
      maxMag: s.max, strongest: maxBy(INDO, r => r.mag), avgDep: s.avg,
      cls, shallowM6: count(INDO, r => r.k === 'dangkal' && r.mag >= 6),
      deepest: maxBy(INDO, r => r.dep),
      years: META.tahun.length, dayMin: META.dayMin, dayMax: META.dayMax, parsial: META.parsial
    };
  }

  return { INDO, refPlace, placeID, topPlaces, perYear, magBins, depthBins, byClass, hotspots, strongest, section, bounds, summary, count, pct };
})();
