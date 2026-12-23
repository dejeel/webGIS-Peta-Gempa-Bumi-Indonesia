/* dash.js — statistik & grafik dari data tervalidasi, mengikuti filter bersama dengan peta */
(function () {
  const $ = id => document.getElementById(id);
  const S = loadState();
  const charts = {};
  const hasChart = typeof Chart !== 'undefined';
  const int = n => n.toLocaleString('id-ID');
  const css = v => getComputedStyle(document.body).getPropertyValue(v).trim();

  function mk(id, cfg) {
    if (charts[id]) charts[id].destroy();
    charts[id] = new Chart($(id).getContext('2d'), cfg);
  }
  function baseOpts(extra) {
    const tc = css('--mute'), gc = css('--line');
    return Object.assign({
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: { ticks: { color: tc, maxRotation: 0, autoSkip: true }, grid: { color: gc } },
        y: { beginAtZero: true, ticks: { color: tc, precision: 0 }, grid: { color: gc } }
      }
    }, extra || {});
  }
  const group = (data, keyFn) => {
    const m = new Map();
    data.forEach(r => {
      const k = keyFn(r);
      const g = m.get(k) || { n: 0, max: 0, dep: 0 };
      g.n++; g.dep += r.dep; if (r.mag > g.max) g.max = r.mag;
      m.set(k, g);
    });
    return m;
  };
  function draw() {
    const data = hasil(S), st = ringkas(data);
    $('filterInfo').innerHTML = `Filter aktif: <b>${esc(ringkasFilter(S))}</b>`;
    $('dashEmpty').hidden = st.n > 0;
    $('dashBody').hidden = st.n === 0;
    if (!st.n) return;

    $('totalGempa').textContent = int(st.n);
    $('totalSub').textContent = `dari ${int(EQ.length)} gempa dalam data`;
    $('maxMag').textContent = 'M ' + fmt(st.max);
    const kuat = data.filter(r => r.mag === st.max).sort((a, b) => b.t - a.t)[0];
    $('maxSub').textContent = kuat ? `${tglWIB(kuat.t)}` : '';
    $('avgDepth').textContent = fmt(st.avg, 0) + ' km';
    $('avgSub').textContent = 'rata-rata aritmetika hiposenter';
    const tMin = data.reduce((a, r) => r.day < a ? r.day : a, '9999'), tMax = data.reduce((a, r) => r.day > a ? r.day : a, '0000');
    $('periode').textContent = `${tglHari(tMin)} – ${tglHari(tMax)}`;
    $('periodeSub').textContent = META.parsial && S.tahun.has(+META.parsial) ? `Tahun ${META.parsial} parsial (data sampai ${tglHari(META.dayMax)})` : 'Waktu menurut WIB';

    // Per tahun
    const byY = group(data, r => r.yr);
    const years = META.tahun.filter(y => S.tahun.has(y));
    $('capTahun').textContent = META.parsial ? `* ${META.parsial} parsial (sampai ${tglHari(META.dayMax)}); batang lebih pucat.` : '';
    const par = y => y === META.parsial;

    // Per bulan
    const byM = group(data, r => r.day.slice(0, 7));
    const months = monthsBetween(tMin.slice(0, 7), tMax.slice(0, 7));

    // Magnitudo
    const bins = [[4.5, 5], [5, 5.5], [5.5, 6], [6, 6.5], [6.5, 7], [7, 99]];
    const binLab = bins.map(([a, b]) => b === 99 ? `≥ ${fmt(a)}` : `${fmt(a)}–${fmt(b)}`);
    const binN = bins.map(([a, b]) => data.filter(r => r.mag >= a - 1e-9 && r.mag < b - 1e-9).length);

    // Kedalaman
    const keys = Object.keys(WARNA);
    const byK = group(data, r => r.k);

    if (hasChart) {
      mk('chartTahun', { type: 'bar', data: { labels: years.map(y => par(y) ? y + '*' : String(y)), datasets: [{ data: years.map(y => (byY.get(y) || { n: 0 }).n), backgroundColor: years.map(y => par(y) ? 'rgba(255,90,44,.45)' : '#ff5a2c'), borderRadius: 6 }] }, options: baseOpts() });
      mk('chartBulan', { type: 'line', data: { labels: months, datasets: [{ data: months.map(k => (byM.get(k) || { n: 0 }).n), borderColor: '#f2c14e', backgroundColor: 'rgba(242,193,78,.18)', fill: true, tension: .25, pointRadius: 0, pointHitRadius: 8 }] }, options: baseOpts() });
      mk('chartMag', { type: 'bar', data: { labels: binLab, datasets: [{ data: binN, backgroundColor: '#ff5a2c', borderRadius: 6 }] }, options: baseOpts() });
      mk('chartKedalaman', { type: 'bar', data: { labels: keys.map(k => NAMA[k]), datasets: [{ data: keys.map(k => (byK.get(k) || { n: 0 }).n), backgroundColor: keys.map(k => WARNA[k]), borderRadius: 6 }] }, options: baseOpts() });
    } else {
      document.querySelectorAll('.chartbox').forEach(b => { b.innerHTML = '<p class="cap">Grafik membutuhkan Chart.js dari internet (cdn.jsdelivr.net). Tabel di bawah tetap tersedia.</p>'; });
    }

    // Tabel
    $('tableTahun').innerHTML = years.slice().reverse().map(y => {
      const g = byY.get(y); const lab = par(y) ? `${y} <small>(parsial)</small>` : y;
      return g ? `<tr><td><b>${lab}</b></td><td class="num">${int(g.n)}</td><td class="num">M ${fmt(g.max)}</td><td class="num">${fmt(g.dep / g.n, 0)} km</td></tr>`
        : `<tr><td><b>${lab}</b></td><td class="num">0</td><td class="num">–</td><td class="num">–</td></tr>`;
    }).join('');
    $('tableKedalaman').innerHTML = keys.map(k => {
      const g = byK.get(k);
      return `<tr><td><b><i style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${WARNA[k]};margin-right:.5rem"></i>${NAMA[k]}</b></td><td class="num">${int(g ? g.n : 0)}</td><td class="num">${fmt(g ? g.n / st.n * 100 : 0)}%</td><td class="num">${g ? 'M ' + fmt(g.max) : '–'}</td></tr>`;
    }).join('');
    const byW = [...group(data, wilayahLabel).entries()].sort((a, b) => b[1].n - a[1].n);
    const top = byW.slice(0, 8), rest = byW.slice(8);
    if (rest.length) top.push(['Lainnya (' + rest.length + ' wilayah)', { n: rest.reduce((a, [, g]) => a + g.n, 0), max: Math.max(...rest.map(([, g]) => g.max)) }]);
    $('tableWilayah').innerHTML = top.map(([w, g]) => `<tr><td><b>${esc(w)}</b></td><td class="num">${int(g.n)}</td><td class="num">${fmt(g.n / st.n * 100)}%</td><td class="num">M ${fmt(g.max)}</td></tr>`).join('');
  }

  initTheme($('themeToggle'), draw);
  mountFilters($('filters'), S, draw);
  draw();
})();
