const vm=require('vm'),fs=require('fs');
const ctx={console,localStorage:{_:{},getItem(k){return this._[k]||null},setItem(k,v){this._[k]=v}}};
vm.createContext(ctx);
vm.runInContext([['data','data'],['js','common']].map(([d,n])=>fs.readFileSync(`${d}/${n}.js`,'utf8')).join('\n')+';this.o={EQ,hasil,defaultState,haversine,pathLength,polyAreaM2,inPoly,fmtJarak,fmtLuas,monthsBetween,bulanLabel,toGeoJSON,toCSV,META};',ctx);
const o=ctx.o;let ok=true;const t=(n,c,x)=>{console.log(c?'PASS':'FAIL',n,x??'');if(!c)ok=false};
const d=o.haversine([0,0],[0,1]);t('1° bujur di ekuator ≈111,2 km',Math.abs(d-111195)<200,d);
t('Jakarta–Surabaya ≈ 665-675 km',(x=>x>660e3&&x<680e3)(o.haversine([-6.2,106.85],[-7.25,112.75])),o.haversine([-6.2,106.85],[-7.25,112.75]));
const a=o.polyAreaM2([[0,0],[0,1],[1,1],[1,0]]);t('kotak 1°x1° ekuator ≈ 12.364 km²',Math.abs(a/1e6-12364)<60,a/1e6);
const sq=[[0,0],[0,10],[10,10],[10,0]];t('inPoly dalam/luar',o.inPoly(5,5,sq)&&!o.inPoly(15,5,sq)&&!o.inPoly(5,-1,sq));
t('pathLength 3 titik',Math.abs(o.pathLength([[0,0],[0,1],[0,2]])-2*d)<1);
t('format',o.fmtJarak(850)==='850 m'&&o.fmtJarak(12345)==='12,3 km'&&/km²/.test(o.fmtLuas(5e6))&&/ha/.test(o.fmtLuas(5000)),[o.fmtJarak(12345),o.fmtLuas(5e6),o.fmtLuas(5000)].join(' | '));
const m=o.monthsBetween('2021-01','2026-10');t('bulan 70',m.length===70&&m[0]==='2021-01'&&m[69]==='2026-10');t('label',o.bulanLabel('2024-03')==='Maret 2024',o.bulanLabel('2024-03'));
const S=o.defaultState();const dat=o.hasil(S);const g=o.toGeoJSON(dat);t('GeoJSON 4721 fitur, [lon,lat]',g.features.length===4721&&g.features[0].geometry.coordinates[0]===dat[0].lon);
const csv=o.toCSV(dat);const lines=csv.split('\r\n');t('CSV baris=4722, 9 kolom',lines.length===4722&&lines[1].match(/"[^"]*"|[^,]+/g).length===9,lines[1]);
// polygon ujian: kotak Sulawesi Tengah; hitung manual vs inPoly
const poly=[[-3,118],[-3,124],[1,124],[1,118]];const n1=dat.filter(r=>o.inPoly(r.lat,r.lon,poly)).length;const n2=dat.filter(r=>r.lat>-3&&r.lat<1&&r.lon>118&&r.lon<124).length;t('inPoly == kotak manual (data nyata)',n1===n2,n1);
console.log(ok?'ALL OK':'GAGAL');
