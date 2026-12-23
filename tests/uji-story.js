// Uji logika StoryMap: memastikan angka narasi konsisten dengan data dan data lempeng valid.
// Jalankan dari folder proyek:  node tests/uji-story.js
const vm = require('vm'), fs = require('fs');
const ctx = { console, localStorage: { _: {}, getItem(k) { return this._[k] || null }, setItem(k, v) { this._[k] = v } } };
vm.createContext(ctx);
vm.runInContext(['data/data.js', 'data/lempeng.js', 'js/common.js', 'js/story-data.js'].map(f => fs.readFileSync(f, 'utf8')).join('\n') + ';this.o={EQ,META,StoryData,LEMPENG,hasil,defaultState};', ctx);
const { EQ, META, StoryData: D, LEMPENG } = ctx.o;
let ok = true; const t = (n, c, x) => { console.log(c ? 'PASS' : 'FAIL', n, x ?? ''); if (!c) ok = false; };
const S = D.summary();
t('jumlah Indonesia sama dengan filter bawaan peta/dashboard', S.indo === ctx.o.hasil(ctx.o.defaultState()).length, S.indo);
t('kelas kedalaman berjumlah total', ['dangkal', 'menengah', 'dalam'].reduce((a, k) => a + S.cls[k].n, 0) === S.indo);
t('persentase kelas = 100%', Math.abs(['dangkal', 'menengah', 'dalam'].reduce((a, k) => a + S.cls[k].pct, 0) - 100) < 1e-9);
t('bin magnitudo berjumlah total', D.magBins(D.INDO).reduce((a, b) => a + b.n, 0) === S.indo);
t('per tahun berjumlah total', D.perYear(D.INDO).reduce((a, y) => a + y.n, 0) === S.indo);
t('tahun parsial ditandai', D.perYear(D.INDO).filter(y => y.parsial).length === (META.parsial ? 1 : 0));
const hot = D.hotspots(D.INDO, 2, 5);
t('5 sel aktif terurut menurun', hot.length === 5 && hot.every((h, i) => !i || hot[i - 1].n >= h.n), hot.map(h => h.n).join(','));
const h0 = hot[0]; t('hitungan sel #1 cocok dengan hitung manual', h0.n === D.INDO.filter(r => r.lat >= h0.lat0 && r.lat < h0.lat1 && r.lon >= h0.lon0 && r.lon < h0.lon1).length, h0.place);
t('M terkuat = META.magMax wilayah Indonesia', S.maxMag === Math.max(...D.INDO.map(r => r.mag)), S.maxMag);
t('gempa dangkal M>=6 konsisten', S.shallowM6 === D.INDO.filter(r => r.dep < 70 && r.mag >= 6).length, S.shallowM6);
t('refPlace mengurai teks USGS', D.refPlace('171 km SSW of Tomohon, Indonesia') === 'Tomohon' && D.refPlace('Banda Sea') === 'Banda Sea' && D.refPlace('Papua, Indonesia') === 'Papua');
t('penampang 105–116° BT hanya memuat bujur di pita', D.section(D.INDO, 105, 116).length === D.INDO.filter(r => r.lon >= 105 && r.lon < 116).length);
t('LEMPENG: format & koordinat valid', Array.isArray(LEMPENG) && LEMPENG.length > 50 && LEMPENG.every(f => f.length === 5 && f[4].length >= 2 && f[4].every(([x, y]) => x >= -180 && x <= 360 && y >= -90 && y <= 90)), LEMPENG.length);
t('LEMPENG: ada zona subduksi di sekitar Indonesia', LEMPENG.some(f => f[2] === 1 && f[3] === 1));
console.log(ok ? 'ALL OK' : 'GAGAL');
process.exitCode = ok ? 0 : 1;
