// Test automatici delle funzioni "pure" di Intervia (nessuna rete).
// Esecuzione:  node tests/unit.test.mjs
// Estrae le funzioni direttamente da index.html, così si prova il codice pubblicato.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
// lo script principale è il più lungo (in testa c'è quello breve che applica il tema)
const js = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).sort((a, b) => b.length - a.length)[0];

// estrae una dichiarazione (function, class o const) bilanciando parentesi e ignorando le stringhe
function grab(name) {
  const re = new RegExp(`(^|\\n)((async )?function ${name}\\(|const ${name} =|class ${name}\\b)`);
  const m = re.exec(js);
  if (!m) throw new Error('non trovata: ' + name);
  const start = m.index + m[1].length, isConst = m[2].startsWith('const');
  let depth = 0, q = null, body = false;
  for (let i = start; i < js.length; i++) {
    const c = js[i];
    if (q) { if (c === '\\') { i++; continue; } if (c === q) q = null; continue; }
    if (c === '"' || c === "'" || c === '`') { q = c; continue; }
    if (c === '/' && js[i + 1] === '/') { i = js.indexOf('\n', i); continue; }
    if (c === '(' || c === '[' || c === '{') { if (c === '{' && depth === 0) body = true; depth++; continue; }
    if (c === ')' || c === ']' || c === '}') {
      depth--;
      if (!isConst && body && depth === 0 && c === '}') return js.slice(start, i + 1);
      continue;
    }
    if (isConst && depth === 0 && c === ';') return js.slice(start, i + 1);
  }
  throw new Error('non chiusa: ' + name);
}

const names = ['RAIL', 'modeGroup', 'apiModes', 'TICKETS', 'ticketLinks', 'TZ', 'romeDay', 'tzOffsetMin', 'romeISO',
  'COORD_RE', 'kmBetween', 'shiftLeg', 'applySnap', 'filterIt', 'walkMeters', 'transferMargins', 'nTransit', 'SORTS',
  'parseLineQuery', 'decodePolyline', 'delayMin', 'ERR_MSG', 'NetError', 'fetchT', 'httpKind', 'OPTIONAL_PARAMS',
  'fmtT', 'titleCase', 'dmy', 'hm', 'SRC_TXT', 'cancKind', 'cancTxt', 'cancDetail', 'recCsv', 'KPI_VERSION', 'SAMPLE_MIN', 'SAMPLE_GOOD', 'romeHM', 'romeDate', 'outcome', 'recNormalize', 'nrank', 'ratio', 'kpiEngine', 'recStats', 'TIME_BANDS', 'inBand', 'fpctN', 'fnd', 'DELAY_BINS', 'delayHistogram', 'groupBy', 'tripsByDay', 'mergeVt', 'pt',
  'easter', 'FESTIVI', 'dayType', 'WD_TXT', 'dayLabel', 'verCmp', 'addDays', 'COV_GAP', 'coverage',
  'fmtD', 'fmtDur', 'ICON', 'NAME', 'TRIP_WD', 'daysText', 'plusDay', 'nextOccurrence', 'tripPick', 'itinText', 'icsFor', 'niceStop', 'niceLine', 'xferInfo', 'BYDAY', 'romeLocal', 'VTZ_ROME', 'remindIcs'];
const ctx = { console, URLSearchParams, Intl, Date, Math, AbortController, DOMException, setTimeout, clearTimeout, last: null, stArr: false };
vm.createContext(ctx);
for (const n of names) vm.runInContext(grab(n).replace(/^const /, 'var ').replace(/^class (\w+)/, 'var $1 = class $1'), ctx);

let passed = 0, failed = 0;
async function test(title, fn) {
  try { await fn(); passed++; console.log('  ✔', title); }
  catch (e) { failed++; console.log('  ✘', title, '\n     ', e.message); }
}
const V = 'v5';
const leg = (mode, s, e, extra = {}) => ({ mode, startTime: s, endTime: e, duration: (Date.parse(e) - Date.parse(s)) / 1000,
  from: { name: 'A', lat: 45.4, lon: 8.9, departure: s }, to: { name: 'B', lat: 45.46, lon: 9.18, arrival: e }, ...extra });
const T = h => `2026-11-16T${h}:00Z`;

console.log('Filtri dei mezzi');
await test('tram escluso: nessun risultato con il tram', () => {
  ctx.last = { groups: ['treno', 'bus', 'metro'], maxT: '' };
  const its = [
    { legs: [leg('REGIONAL_RAIL', T('07:00'), T('07:30'))] },
    { legs: [leg('TRAM', T('07:00'), T('07:20'))] },
    { legs: [leg('BUS', T('07:00'), T('07:10')), leg('TRAM', T('07:15'), T('07:30'))] },
  ];
  const r = ctx.filterIt(its, V);
  assert.equal(r.its.length, 1); assert.equal(r.excluded, 2);
  assert.ok(r.its.every(it => it.legs.every(l => l.mode !== 'TRAM')));
});
await test('funicolari/mezzi non classificati esclusi se "Altri" non è selezionato', () => {
  ctx.last = { groups: ['treno'], maxT: '' };
  const r = ctx.filterIt([{ legs: [leg('FUNICULAR', T('07:00'), T('07:05'))] }, { legs: [leg('MISTERO', T('07:00'), T('07:05'))] }], V);
  assert.equal(r.its.length, 0);
  ctx.last = { groups: ['treno', 'altro'], maxT: '' };
  assert.equal(ctx.filterIt([{ legs: [leg('FUNICULAR', T('07:00'), T('07:05'))] }], V).its.length, 1);
});
await test('i tratti a piedi non violano i filtri; solo-a-piedi non è un risultato con mezzi', () => {
  ctx.last = { groups: ['bus'], maxT: '' };
  const r = ctx.filterIt([{ legs: [leg('WALK', T('07:00'), T('07:05')), leg('BUS', T('07:06'), T('07:20'))] }, { legs: [leg('WALK', T('07:00'), T('07:30'))] }], V);
  assert.equal(r.its.length, 1);
});
await test('limite cambi rispettato', () => {
  ctx.last = { groups: ['bus', 'treno'], maxT: '0' };
  const r = ctx.filterIt([{ legs: [leg('BUS', T('07:00'), T('07:10')), leg('REGIONAL_RAIL', T('07:15'), T('07:40'))] }], V);
  assert.equal(r.its.length, 0); assert.equal(r.excluded, 1);
});
await test('apiModes: "Altri" aggiunge funicolari solo se scelto', () => {
  assert.ok(!ctx.apiModes(['treno'], V).includes('FUNICULAR'));
  assert.ok(ctx.apiModes(['treno', 'altro'], V).includes('FUNICULAR'));
});
await test('callPlan non toglie mai il filtro dei mezzi fra i parametri facoltativi', () => {
  assert.ok(!ctx.OPTIONAL_PARAMS.includes('transitModes'));
  assert.ok(!/TRANSIT'/.test(grab('callPlan')), 'nessun ripiego su TRANSIT generico');
});

console.log('Porta a porta (fallback fermata più vicina)');
const walkLegs = (min, m) => [{ mode: 'WALK', startTime: T('00:00'), endTime: new Date(Date.parse(T('00:00')) + min * 60000).toISOString(), duration: min * 60, distance: m,
  from: { name: 'Indirizzo' }, to: { name: 'Fermata' } }];
await test('tratto a piedi iniziale e finale aggiunti e inclusi nella durata', () => {
  const it = { legs: [leg('BUS', T('07:10'), T('07:40'))], startTime: T('07:10'), endTime: T('07:40'), duration: 1800 };
  const snap = { from: { walk: { duration: 480, distance: 600, legs: walkLegs(8, 600) }, stop: { name: 'F1' }, point: { name: 'Via X' } },
                 to: { walk: { duration: 300, distance: 350, legs: walkLegs(5, 350) }, stop: { name: 'F2' }, point: { name: 'Via Y' } } };
  const r = ctx.applySnap(it, snap);
  assert.equal(r.legs.length, 3);
  assert.equal(r.startTime, new Date(Date.parse(T('07:10')) - 8 * 60000).toISOString());
  assert.equal(r.endTime, new Date(Date.parse(T('07:40')) + 5 * 60000).toISOString());
  assert.equal(r.duration, 1800 + 480 + 300);
  assert.equal(r._incomplete, false);
  assert.equal(ctx.walkMeters(r, V), 950);
});
await test('tratto a piedi non calcolabile: segnalato, non inventato', () => {
  const it = { legs: [leg('BUS', T('07:10'), T('07:40'))], startTime: T('07:10'), endTime: T('07:40'), duration: 1800 };
  const r = ctx.applySnap(it, { from: { walk: null, stop: { name: 'F1', lat: 1, lon: 1 }, point: { name: 'Via X', lat: 1, lon: 1 } } });
  assert.equal(r._incomplete, true);
  assert.equal(r.legs[0]._missing, true);
  assert.equal(r.legs[0].duration, 0);
  assert.equal(ctx.walkMeters(r, V), null, 'cammino non disponibile, non zero');
});

console.log('Coincidenze e ordinamenti');
await test('margine di coincidenza al netto del cammino', () => {
  const it = { legs: [leg('REGIONAL_RAIL', T('07:00'), T('07:30')), leg('WALK', T('07:30'), T('07:34')), leg('SUBWAY', T('07:36'), T('07:50'))] };
  const m = ctx.transferMargins(it, V);
  assert.equal(m.length, 1); assert.equal(m[0].min, 2);
});
await test('ordinamento "meno cammino" mette in fondo i casi non calcolabili', () => {
  const a = { duration: 100, startTime: T('07:00'), legs: [leg('WALK', T('07:00'), T('07:05'), { distance: 400 }), leg('BUS', T('07:05'), T('07:20'))] };
  const b = { duration: 90, startTime: T('07:00'), legs: [leg('WALK', T('07:00'), T('07:05'), { _missing: true }), leg('BUS', T('07:05'), T('07:20'))] };
  const c = { duration: 95, startTime: T('07:00'), legs: [leg('WALK', T('07:00'), T('07:05'), { distance: 100 }), leg('BUS', T('07:05'), T('07:20'))] };
  const s = [a, b, c].sort((x, y) => ctx.SORTS.walk[1](x, y, V));
  assert.deepEqual(s.map(x => x.duration), [95, 100, 90]);
});

console.log('Orari (fuso Europe/Rome)');
await test('ora solare: 16/11 07:30 Roma = 06:30 UTC', () => assert.equal(ctx.romeISO('2026-11-16', '07:30'), '2026-11-16T06:30:00.000Z'));
await test('ora legale: 15/07 07:30 Roma = 05:30 UTC', () => assert.equal(ctx.romeISO('2026-07-15', '07:30'), '2026-07-15T05:30:00.000Z'));
await test('cambio ora (29/03/2026 03:30 Roma = 01:30 UTC)', () => assert.equal(ctx.romeISO('2026-03-29', '03:30'), '2026-03-29T01:30:00.000Z'));
await test('dopo mezzanotte: giorno di arrivo diverso riconosciuto', () => assert.notEqual(ctx.romeDay('2026-11-16T22:50:00Z'), ctx.romeDay('2026-11-16T23:10:00Z')));

console.log('Biglietti');
await test('nessuna promessa di acquisto diretto', () => {
  for (const ag of ['Trenitalia', 'Trenord', 'ATM', 'Sconosciuta Srl']) {
    const t = ctx.ticketLinks({ agencyName: ag });
    assert.ok(t.length && t.every(x => !/^Biglietto|Acquista|Compra/i.test(x.label)), ag + ': ' + JSON.stringify(t));
  }
});

console.log('Ricerca linee');
await test('"Metro 4 milano" → M4 metro a Milano', () => {
  const r = ctx.parseLineQuery('Metro 4 milano');
  assert.equal(r.label, 'M4'); assert.equal(r.place, 'milano'); assert.ok(r.modes.includes('subway'));
});
await test('"passante 5" → S5', () => assert.equal(ctx.parseLineQuery('passante 5').label, 'S5'));
await test('decodifica polilinea (esempio Google)', () => {
  assert.deepEqual(JSON.parse(JSON.stringify(ctx.decodePolyline('_p~iF~ps|U_ulLnnqC_mqNvxq`@', 5))), [[38.5, -120.2], [40.7, -120.95], [43.252, -126.453]]);
});

console.log('Richieste di rete');
await test('fetchT interrompe davvero la richiesta allo scadere (AbortController)', async () => {
  let aborted = false;
  ctx.fetch = (url, o) => new Promise((_, rej) => o.signal.addEventListener('abort', () => { aborted = true; rej(new DOMException('a', 'AbortError')); }));
  await assert.rejects(ctx.fetchT('x', {}, 50), e => e.kind === 'timeout');
  assert.ok(aborted, 'la fetch sottostante è stata annullata');
});
await test('fetchT: annullamento esterno (ricerca superata) propagato come AbortError', async () => {
  ctx.fetch = (url, o) => new Promise((_, rej) => o.signal.addEventListener('abort', () => rej(new DOMException('a', 'AbortError'))));
  const c = new AbortController(); const p = ctx.fetchT('x', { signal: c.signal }, 5000); c.abort();
  await assert.rejects(p, e => e.name === 'AbortError');
});
await test('fetchT: errore di rete distinto dal timeout', async () => {
  ctx.fetch = () => Promise.reject(new TypeError('Failed to fetch'));
  await assert.rejects(ctx.fetchT('x', {}, 5000), e => e.kind === 'network');
});
await test('codici HTTP classificati', () => {
  assert.equal(ctx.httpKind(429), 'busy'); assert.equal(ctx.httpKind(503), 'unavailable'); assert.equal(ctx.httpKind(400), 'bad');
});

console.log('Rilascio 2.4.1');
await test('M7: "???" non è un nome di linea', () => { assert.equal(ctx.parseLineQuery('???'), null); assert.ok(ctx.parseLineQuery('S9')); });
await test('A5: contrasto ≥ 4,5:1 nel tema chiaro e scuro', () => {
  const lum = h => { const c = h.match(/\w\w/g).map(x => parseInt(x, 16) / 255).map(v => v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
  const css = html.match(/<style>([\s\S]*?)<\/style>/)[1];
  const dark = css.match(/:root\[data-theme=dark\]\{([^}]*)\}/)[1];
  const auto = css.match(/prefers-color-scheme:dark\)\{:root:not\(\[data-theme=light\]\)\{([^}]*)\}/)[1];
  assert.equal(auto, dark, 'scuro automatico e scuro forzato hanno gli stessi colori');
  const v = (block, k) => block.match(new RegExp('--' + k + ':(#[0-9a-fA-F]{6})'))[1];
  const light = css.match(/:root\{([^}]*)\}/)[1];
  assert.ok(ratio('#ffffff', v(dark, 'pri')) >= 4.5, 'pulsanti scuri');
  assert.ok(ratio(v(dark, 'link'), v(dark, 'card')) >= 4.5 && ratio(v(dark, 'link'), v(dark, 'pri2')) >= 4.5, 'link scuri');
  assert.ok(ratio(v(light, 'link'), v(light, 'pri2')) >= 4.5 && ratio(v(light, 'mute'), v(light, 'bg')) >= 4.5 && ratio(v(dark, 'mute'), v(dark, 'card')) >= 4.5, 'testi secondari');
  assert.ok(ratio(v(light, 'link'), '#e8f0f9') >= 4.5 && ratio(v(light, 'link'), '#ffffff') >= 4.5, 'link chiari');
  assert.ok(/a\{color:var\(--link\)\}/.test(css), 'i link usano --link');
  assert.ok(/name="color-scheme"/.test(html));
});
await test('M3: il service worker non salva version.json né richieste con parametri', async () => {
  const swSrc = fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  const puts = [], handlers = {};
  const sctx = { self: { addEventListener: (t, f) => handlers[t] = f, skipWaiting() {}, clients: { claim() {} } }, location: { origin: 'https://x.io' }, URL, Request,
    caches: { open: async () => ({ put: (req) => puts.push(req.url), addAll: async () => {} }), keys: async () => [], match: async () => null },
    fetch: async () => new Response('ok', { status: 200 }) };
  vm.createContext(sctx); vm.runInContext(swSrc, sctx);
  for (const u of ['https://x.io/intervia/version.json?t=1', 'https://x.io/intervia/version.json?t=2', 'https://x.io/intervia/index.html']) {
    let p; handlers.fetch({ request: new Request(u), respondWith: x => p = x }); await p; await new Promise(r => setTimeout(r, 5));
  }
  assert.deepEqual(puts, ['https://x.io/intervia/index.html']);
});

console.log('Rilascio 2.6.0');
const R = (o) => ({ day: '2026-11-27', train: '10062', cat: 'REG', origin: 'MILANO ROGOREDO', dest: 'MORTARA', station: 'ABBIATEGRASSO', station_id: 'S01067', kind: 'dep',
  sched: Date.parse('2026-11-27T07:00:00Z'), real: null, delay: 0, track: '2', track_sched: '1', cancelled: 0, src: 'reale', final: 1, ...o });
await test('statistiche: puntuali entro 5 min, anticipi come 0, soppressi esclusi dalla media, solo dati definitivi', () => {
  const rows = [R({ delay: -2 }), R({ delay: 3 }), R({ delay: 6 }), R({ delay: 20 }), R({ delay: null, cancelled: 1 }), R({ delay: 99, final: 0 })];
  const s = ctx.recStats(rows);
  assert.equal(s.total, 5); assert.equal(s.open, 1); assert.equal(s.cancelled, 1); assert.equal(s.measured, 4);
  assert.equal(s.punctual, 0.5); assert.equal(s.mean, (0 + 3 + 6 + 20) / 4); assert.equal(s.median, 4.5); assert.equal(s.max, 20); assert.equal(s.over15, 1);
  assert.equal(s.p90, 20);
  assert.equal(JSON.stringify(ctx.delayHistogram(rows).map(h => h[1])), '[1,1,1,0,1,0,0]');
  const empty = ctx.recStats([]); assert.equal(empty.mean, null); assert.equal(empty.punctual, null);
});
await test('treno: un viaggio al giorno, partenza dalla prima fermata e arrivo all\'ultima', () => {
  const t = h => Date.parse(`2026-11-27T${h}:00Z`);
  const trips = ctx.tripsByDay([R({ kind: 'dep', sched: t('06:00'), delay: 1, station: 'A' }), R({ kind: 'arr', sched: t('06:30'), delay: 4, station: 'B' }), R({ kind: 'dep', sched: t('06:31'), delay: 4, station: 'B' }), R({ kind: 'arr', sched: t('07:00'), delay: 9, station: 'C' }),
    R({ day: '2026-11-28', kind: 'dep', sched: t('06:00'), cancelled: 1, delay: null }), R({ day: '2026-11-28', kind: 'arr', sched: t('07:00'), cancelled: 1, delay: null })]);
  assert.equal(trips.length, 2);
  assert.equal(trips[0].dep.station, 'A'); assert.equal(trips[0].arr.station, 'C'); assert.equal(trips[0].arr.delay, 9);
  assert.equal(trips[1].cancelled, true);
});
await test('CSV: separatore ";", BOM per Excel, campi con ";" tra virgolette, orari italiani', () => {
  const csv = ctx.recCsv([R({ real: Date.parse('2026-11-27T07:06:00Z'), delay: 6, dest: 'MORTARA; VIA VIGEVANO' })]);
  assert.ok(csv.startsWith('﻿Data;Giorno;Treno;'));
  const line = csv.split('\r\n')[1];
  assert.match(line, /^27\/11\/2026;ven;10062;REG;Milano Rogoredo;"Mortara; Via Vigevano";Abbiategrasso;S01067;partenza;08:00;08:06;6;2;1;no;orario reale;sì;;2026-11-27;2026-11-27T07:00:00Z;2026-11-27T07:06:00Z;6;C;$/);
});
await test('tabellone: ritardi ViaggiaTreno uniti per numero, treni mancanti aggiunti, "non ancora partito" onesto', () => {
  const base = Date.parse('2026-11-27T11:00:00Z');
  const rows = [{ g: 'treno', line: 'R31', num: '10062', head: 'Mortara', sched: base, exp: base, delay: null, track: null },
                { g: 'bus', line: '50', num: null, head: 'X', sched: base + 60e3, exp: base + 60e3, delay: null }];
  const vt = [{ n: '10062', delay: 7, sched: base, track: '3', trackSched: '2', cancelled: false },
              { n: '10055', cat: 'REG', delay: null, sched: base + 1800e3, dest: 'MILANO ROGOREDO', client: 'Trenord', cancelled: false, o: 'S00249', d: 1 },
              { n: '9999', delay: 0, sched: base - 3 * 3600e3, cancelled: false }];
  const m = ctx.mergeVt(rows, vt, base);
  assert.equal(m.length, 3, 'il treno di 3 ore prima non si aggiunge');
  assert.equal(m[0].delay, 7); assert.equal(m[0].exp, base + 7 * 60e3); assert.equal(m[0].track, '3'); assert.equal(m[0].trackSched, '2');
  const added = m.find(r => r.num === '10055');
  assert.ok(added.vtOnly); assert.equal(added.head, 'Milano Rogoredo'); assert.equal(added.notStarted, true); assert.equal(added.delay, null);
  assert.equal(ctx.mergeVt(rows, null), rows);
});
await test('testi del PDF: niente caratteri che i font standard non sanno scrivere', () => {
  assert.equal(ctx.pt('Milano → Mortara +3′ ≈ 5 – fine…'), "Milano - Mortara +3' ~ 5 - fine...");
  assert.equal(ctx.pt('Città perché'), 'Città perché');
});

console.log('Rilascio 2.8.0');
await test('tipo di giorno: feriali, sabato, domeniche e festivi nazionali (anche Pasquetta)', () => {
  assert.equal(ctx.dayType('2026-11-27'), 'feriale'); assert.equal(ctx.dayType('2026-11-28'), 'sabato'); assert.equal(ctx.dayType('2026-11-29'), 'festivo');
  assert.equal(ctx.dayType('2026-12-08'), 'festivo', 'Immacolata di martedì'); assert.equal(ctx.dayType('2026-06-02'), 'festivo');
  assert.equal(ctx.dayType('2026-04-06'), 'festivo', 'Pasquetta 2026'); assert.equal(ctx.dayType('2027-03-29'), 'festivo', 'Pasquetta 2027');
  assert.equal(ctx.dayType('2027-03-30'), 'feriale');
  assert.equal(ctx.dayLabel('2026-12-08'), 'mar (festivo)'); assert.equal(ctx.dayLabel('2026-11-29'), 'dom');
});
await test('versione del server: confronto numerico (2.10 viene dopo 2.9)', () => {
  assert.ok(ctx.verCmp('2.1.3', '2.2.0') < 0); assert.ok(ctx.verCmp('2.2.0', '2.2.0') === 0); assert.ok(ctx.verCmp('2.10.0', '2.9.9') > 0); assert.ok(ctx.verCmp('3', '2.2.0') > 0);
});
await test('copertura: regolare, con buchi, assente, non disponibile (server vecchio)', () => {
  const mid = d => Date.parse(d + 'T00:00:00+01:00') / 1000;
  const rec = { start: '2026-11-20', end: '2026-12-31', created: mid('2026-11-20') - 3600 };
  const full = d => ({ day: d, runs: 144, first: mid(d) + 300, last: mid(d) + 86400 - 400, maxgap: 900 });
  const cov = [full('2026-11-22'), { ...full('2026-11-23'), maxgap: 3 * 3600 }, full('2026-11-25')];
  const rows = [{ day: '2026-11-20' }, { day: '2026-11-21' }];
  const now = mid('2026-11-25') + 86400 - 100;
  const c = ctx.coverage(rec, cov, rows, now);
  const st = Object.fromEntries(c.map(x => [x.day, x.state]));
  assert.equal(c.length, 6);
  assert.equal(st['2026-11-20'], 'n.d.'); assert.equal(st['2026-11-21'], 'n.d.');
  assert.equal(st['2026-11-22'], 'regolare'); assert.equal(st['2026-11-23'], 'buchi'); assert.equal(st['2026-11-24'], 'assente'); assert.equal(st['2026-11-25'], 'regolare');
  assert.equal(c.find(x => x.day === '2026-11-23').gap, 3 * 3600);
});

console.log('Rilascio 2.9.0');
await test('tragitti: giorni leggibili e prossima occorrenza (oggi, domani, dopo il weekend)', () => {
  assert.equal(ctx.daysText([1, 2, 3, 4, 5]), 'lun–ven'); assert.equal(ctx.daysText([0, 6]), 'sab e dom'); assert.equal(ctx.daysText([3, 1]), 'lun mer');
  const t = { days: [1, 2, 3, 4, 5], time: '08:05' };
  const fri0700 = new Date('2026-11-27T06:00:00Z');                  // venerdì 07:00 in Italia
  let o = ctx.nextOccurrence(t, fri0700); assert.equal(o.day, '2026-11-27'); assert.equal(o.today, true); assert.equal(o.iso, '2026-11-27T07:05:00.000Z');
  o = ctx.nextOccurrence(t, new Date('2026-11-27T07:10:00Z'));      // venerdì 08:10: ancora entro 10 minuti
  assert.equal(o.day, '2026-11-27');
  o = ctx.nextOccurrence(t, new Date('2026-11-27T08:00:00Z'));      // venerdì 09:00: passa a lunedì
  assert.equal(o.day, '2026-11-30'); assert.equal(o.today, false);
  assert.equal(ctx.nextOccurrence({ days: [], time: '08:00' }, fri0700), null);
});
const IT = (start, end, legs, extra = {}) => ({ startTime: start, endTime: end, duration: (Date.parse(end) - Date.parse(start)) / 1000, legs, ...extra });
const L = (mode, from, to, a, b, o = {}) => ({ mode, from: { name: from, departure: a, scheduledDeparture: a, ...(o.from || {}) }, to: { name: to, arrival: b, scheduledArrival: b, ...(o.to || {}) }, startTime: a, endTime: b, duration: (Date.parse(b) - Date.parse(a)) / 1000, ...o.leg });
await test('tragitti: la soluzione di stato rispetta mezzi, cambi, partenza/arrivo', () => {
  const tr = L('REGIONAL_RAIL', 'Abbiategrasso', 'Milano', '2026-11-27T07:10:00Z', '2026-11-27T07:40:00Z');
  const bus = L('BUS', 'Abbiategrasso', 'Milano', '2026-11-27T07:08:00Z', '2026-11-27T08:00:00Z');
  const its = [IT('2026-11-27T07:08:00Z', '2026-11-27T08:00:00Z', [bus]), IT('2026-11-27T07:10:00Z', '2026-11-27T07:40:00Z', [tr]), IT('2026-11-27T06:40:00Z', '2026-11-27T07:10:00Z', [tr])];
  const trip = { groups: ['treno'], maxT: '', arriveBy: false };
  assert.equal(ctx.tripPick(its, trip, '2026-11-27T07:05:00Z', 'v5').startTime, '2026-11-27T07:10:00Z', 'il bus è escluso, il treno delle 6:40 è già partito');
  assert.equal(ctx.tripPick(its, { ...trip, arriveBy: true }, '2026-11-27T07:30:00Z', 'v5').endTime, '2026-11-27T07:10:00Z', 'arrivo entro: l\'ultima che arriva in tempo');
  assert.equal(ctx.tripPick(its, { ...trip, groups: ['metro'] }, '2026-11-27T07:05:00Z', 'v5'), null);
});
await test('condividi: testo con orari, binari, cambi, ritardo e stato', () => {
  const a = L('REGIONAL_RAIL', 'Abbiategrasso', 'Milano Rogoredo', '2026-11-27T07:13:00Z', '2026-11-27T07:40:00Z',
    { from: { track: '1', scheduledDeparture: '2026-11-27T07:10:00Z' }, leg: { realTime: true, displayName: 'R31 10062', headsign: 'Milano Rogoredo' } });
  const w = { mode: 'WALK', to: { name: 'Rogoredo FS M3' }, duration: 240, startTime: '2026-11-27T07:40:00Z', endTime: '2026-11-27T07:44:00Z' };
  const b = L('SUBWAY', 'Rogoredo FS M3', 'Duomo', '2026-11-27T07:47:00Z', '2026-11-27T08:00:00Z', { leg: { routeShortName: 'M3' } });
  const it = IT('2026-11-27T07:13:00Z', '2026-11-27T08:00:00Z', [a, w, b]);
  const txt = ctx.itinText(it, 'v5', 'Abbiategrasso', 'Duomo', Date.parse('2026-11-27T07:00:00Z'));
  assert.match(txt, /^🚆 Abbiategrasso → Duomo\n/);
  assert.match(txt, /08:13 → 09:00 · 47 min · 1 cambio/);
  assert.match(txt, /\n\n1\) 🚆 R31 10062 → Milano Rogoredo\n   08:13  parte da Abbiategrasso \(bin\. 1\)  \+3′\n   08:40  arriva a Milano Rogoredo\n/);
  assert.match(txt, /\n\n🔁 Cambio a Milano Rogoredo → Rogoredo FS M3\n   4 min a piedi · 3 min di margine\n/);
  assert.match(txt, /\n\n2\) 🚇 M3\n   08:47  parte da Rogoredo FS M3\n/);
  assert.match(txt, /Stato in tempo reale alle 08:00/);
  const ics = ctx.icsFor(it, 'v5', 'Abbiategrasso', 'Duomo', Date.parse('2026-11-27T07:00:00Z'));
  assert.match(ics, /^BEGIN:VCALENDAR\r\nVERSION:2\.0\r\n/); assert.match(ics, /END:VCALENDAR\r\n$/);
  assert.match(ics, /\r\nDTSTART:20261127T071300Z\r\n/); assert.match(ics, /\r\nDTEND:20261127T080000Z\r\n/);
  assert.match(ics, /\r\nTRIGGER:-PT15M\r\n/); assert.match(ics, /\r\nLOCATION:Abbiategrasso\r\n/);
  assert.ok(ics.split('\r\n').every(l => l.length <= 75), 'righe piegate a 75 caratteri');
  assert.ok(!/\n(?!\s|[A-Z])/.test(ics.replace(/\r\n/g, '')), 'nessun a capo grezzo dentro i campi');
});

await test('nomi puliti: maiuscole/minuscole delle fonti, sigle, metro "2" → "M2"', () => {
  assert.equal(ctx.niceStop('CENTRALE FS'), 'Centrale FS'); assert.equal(ctx.niceStop('ROMOLO'), 'Romolo'); assert.equal(ctx.niceStop('gessate'), 'Gessate');
  assert.equal(ctx.niceStop('Milano Porta Garibaldi'), 'Milano Porta Garibaldi', 'nomi già scritti bene restano uguali');
  assert.equal(ctx.niceStop("SANT'AMBROGIO M2"), "Sant'Ambrogio M2");
  assert.equal(ctx.niceLine({ routeShortName: '2' }, 'metro'), 'M2'); assert.equal(ctx.niceLine({ routeShortName: '2' }, 'tram'), '2');
  assert.equal(ctx.niceLine({ displayName: 'R31 10062' }, 'treno'), 'R31 10062');
});
await test('cambio: margine al netto del tratto a piedi, coincidenza a rischio se negativo', () => {
  const p = { to: { name: 'MILANO ROMOLO', arrival: '2026-11-30T07:18:00Z' } }, w = [{ duration: 120 }];
  let x = ctx.xferInfo(p, { from: { name: 'ROMOLO', departure: '2026-11-30T07:21:00Z' } }, w);
  assert.equal(x.at, 'Milano Romolo'); assert.equal(x.to, 'Romolo'); assert.equal(x.walkMin, 2); assert.equal(x.margin, 1);
  x = ctx.xferInfo(p, { from: { name: 'ROMOLO', departure: '2026-11-30T07:19:00Z' } }, w);
  assert.ok(x.margin < 0);
});

console.log('Rilascio 3.0.0');
await test('Avvisami: evento con ora italiana, ricorrenza settimanale nei giorni scelti, avviso N minuti prima', () => {
  const l = { mode: 'REGIONAL_RAIL', displayName: 'R31 10018', headsign: 'MILANO ROGOREDO', tripId: 'x',
    from: { name: 'ABBIATEGRASSO', track: '1', departure: '2026-11-28T04:56:00Z', scheduledDeparture: '2026-11-28T04:54:00Z' },
    to: { name: 'MILANO ROGOREDO', arrival: '2026-11-28T05:34:00Z', scheduledArrival: '2026-11-28T05:34:00Z' } };   // sabato 05:54 in Italia
  let ics = ctx.remindIcs(l, 'v5', { weekly: true, days: [1, 2, 3, 4, 5], before: 30, nowMs: 0 });
  assert.match(ics, /\r\nDTSTART;TZID=Europe\/Rome:20261130T055400\r\n/, 'orario programmato, primo giorno scelto: lunedì 30');
  assert.match(ics, /\r\nDTEND;TZID=Europe\/Rome:20261130T063400\r\n/);
  assert.match(ics, /\r\nRRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR\r\n/);
  assert.match(ics, /\r\nTRIGGER:-PT30M\r\n/); assert.match(ics, /BEGIN:VTIMEZONE\r\nTZID:Europe\/Rome/);
  assert.match(ics, /SUMMARY:🚆 R31 10018 → Milano Rogoredo · Abbiategrasso/);
  ics = ctx.remindIcs(l, 'v5', { weekly: false, before: 15, nowMs: 0 });
  assert.match(ics, /DTSTART;TZID=Europe\/Rome:20261128T055400/); assert.ok(!/RRULE:FREQ=WEEKLY/.test(ics)); assert.match(ics, /TRIGGER:-PT15M/);
  const summer = { ...l, from: { ...l.from, scheduledDeparture: '2027-06-01T03:54:00Z' }, to: { ...l.to, scheduledArrival: '2027-06-01T04:34:00Z' } };
  assert.match(ctx.remindIcs(summer, 'v5', { nowMs: 0 }), /DTSTART;TZID=Europe\/Rome:20270601T055400/, 'ora legale: sempre 05:54');
});

console.log('Rilascio 3.2.0');
await test('Soppressi: tipo dalla nota, CSV con colonna nota, giorni soppressi in parte', () => {
  assert.equal(ctx.cancKind({ cancelled: 1, note: 'soppresso: Treno cancellato' }), 'totale');
  assert.equal(ctx.cancKind({ cancelled: 1, note: 'soppresso in parte: Treno cancellato da A a B' }), 'parziale');
  assert.equal(ctx.cancKind({ cancelled: 1 }), 'totale', 'senza nota (server vecchio): soppresso');
  assert.equal(ctx.cancKind({ cancelled: 0, note: 'x' }), '');
  assert.equal(ctx.cancTxt({ cancelled: 1, note: 'fermata soppressa' }), 'FERMATA SOPPRESSA');
  assert.equal(ctx.cancDetail({ note: 'soppresso in parte: Treno cancellato da A a B' }), 'Treno cancellato da A a B');
  const csv = ctx.recCsv([{ day: '2026-12-01', train: '1', cat: 'REG', kind: 'dep', sched: 0, cancelled: 1, final: 1, note: 'soppresso in parte: da A a B' }]);
  assert.match(csv, /SOPPRESSO IN PARTE;/); assert.match(csv, /;da A a B;2026-12-01;/); assert.match(csv, /;S;parziale\r\n$/);
  const rows = [{ day: '2026-12-01', kind: 'dep', sched: 1, cancelled: 0, final: 1 }, { day: '2026-12-01', kind: 'arr', sched: 2, cancelled: 1, final: 1, note: 'soppresso in parte: x' },
    { day: '2026-12-02', kind: 'dep', sched: 1, cancelled: 1, final: 1 }, { day: '2026-12-02', kind: 'arr', sched: 2, cancelled: 1, final: 1 }];
  const t = ctx.tripsByDay(rows);
  assert.equal(JSON.stringify(t.map(x => [x.cancelled, x.partial])), JSON.stringify([[false, true], [true, false]]));
  assert.equal(t[0].note, 'soppresso in parte: x');
});

console.log('Osservatorio 3.3.0 (SPEC sez. 9.1)');
await test('CSV: protezione da formule sulle celle di testo, numeri negativi intatti', () => {
  const csv = ctx.recCsv([R({ origin: '=CMD()', delay: -2, kind: 'dep' })]);
  assert.match(csv, /;'=Cmd\(\);/i); assert.match(csv, /;-2;/);
});
await test('KPI: fixture della specifica (10 movimenti) e identità P+L+S = N', () => {
  const t0 = Date.parse('2026-12-01T07:00:00Z');
  const rows = [-2, 0, 3, 5, 6, 15, 16].map((d, i) => R({ kind: i === 0 ? 'dep' : 'arr', delay: d, sched: t0 + i * 60000, train: String(100 + i) }))
    .concat([R({ cancelled: 1, delay: null, note: 'soppresso: x', train: '200' }), R({ cancelled: 1, delay: null, note: 'fermata soppressa', train: '201' }), R({ delay: null, train: '300' })]);
  const k = ctx.kpiEngine(rows);
  assert.deepEqual([k.C, k.S, k.N, k.P, k.L, k.over[15], k.U, k.Uc], [7, 2, 9, 4, 3, 1, 1, 0]);
  assert.equal(k.P + k.L + k.S, k.N);
  const r2 = x => Math.round(x * 10000) / 100;
  assert.equal(r2(k.punctTrad), 57.14); assert.equal(r2(k.punctEff), 44.44); assert.equal(r2(k.suppr), 22.22); assert.equal(r2(k.lateN), 33.33); assert.equal(r2(k.grave), 14.29);
  assert.equal(k.mean, 45 / 7); assert.equal(k.median, 5); assert.deepEqual([k.p90, k.p95, k.p99, k.max], [16, 16, 16, 16]); assert.equal(k.early, 1); assert.equal(k.minutes, 45);
});
await test('KPI: denominatori zero = N/D, mai 0% o 100%; tutti soppressi; soglie esatte 5 e 15', () => {
  const z = ctx.kpiEngine([]); assert.equal(z.punctTrad, null); assert.equal(z.punctEff, null); assert.equal(ctx.fnd(0, 0), 'N/D (0/0)'); assert.equal(z.sample, 'insufficiente');
  const sx = ctx.kpiEngine([R({ cancelled: 1, delay: null }), R({ cancelled: 1, delay: null })]); assert.equal(sx.punctTrad, null); assert.equal(sx.punctEff, 0); assert.equal(sx.suppr, 1);
  const ign = ctx.kpiEngine([R({ delay: null }), R({ delay: 4, src: 'tabellone' })]); assert.deepEqual([ign.U, ign.Uc, ign.N, ign.punctEff], [1, 1, 0, null]);
  const th = ctx.kpiEngine([R({ delay: 5 }), R({ delay: 6 }), R({ delay: 15 }), R({ delay: 16 })]); assert.equal(th.P, 1); assert.equal(th.over[15], 1);
  assert.equal(ctx.kpiEngine([R({ delay: 2, final: 0 })]).pending, 1, 'un provvisorio non diventa ritardo zero');
});
await test('KPI: aggregati ponderati (1/1 + 0/9 = 10%, non 50%)', () => {
  const a = [R({ delay: 0 })], b = Array.from({ length: 9 }, (_, i) => R({ delay: 20, train: 'x' + i }));
  assert.equal(ctx.kpiEngine([...a, ...b]).punctTrad, 0.1);
});
await test('Pulizia: doppione del treno passato dopo mezzanotte, giorno = data italiana dell\'orario previsto, fuori periodo escluso', () => {
  const sched = Date.parse('2026-11-28T23:20:00Z');           // 29/11 alle 00:20 ora italiana
  const rec = { kind: 'station', start: '2026-11-29', end: '2026-12-31' };
  const rows = [R({ day: '2026-11-28', sched, delay: 3, src: 'reale', final: 1 }), R({ day: '2026-11-29', sched, delay: 1, src: 'tabellone', final: 1 }),
    R({ day: '2026-11-28', sched: Date.parse('2026-11-28T20:00:00Z'), train: '9' })];
  const out = ctx.recNormalize(rec, rows);
  assert.equal(out.length, 1); assert.equal(out[0].day, '2026-11-29'); assert.equal(out[0].src, 'reale'); assert.equal(out.dupRemoved, 1); assert.equal(out.outOfPeriod, 1);
});
await test('Pulizia: categoria vuota riempita con quella più frequente dello stesso treno', () => {
  const out = ctx.recNormalize({ kind: 'station' }, [R({ train: '9588', cat: 'FR', sched: 1 }), R({ train: '9588', cat: '', sched: 2 }), R({ train: '1', cat: '', sched: 3 })]);
  assert.equal(JSON.stringify(out.map(r => r.cat)), '["FR","FR",""]'); assert.equal(out.catFixed, 1);
});
await test('Fasce orarie semichiuse [07:00, 09:00) in ora italiana, notte a cavallo della mezzanotte', () => {
  const b79 = ctx.TIME_BANDS.find(b => b[0] === '07-09'), night = ctx.TIME_BANDS.find(b => /notte/.test(b[0]));
  assert.equal(ctx.inBand(ctx.romeHM(Date.parse('2026-12-01T06:00:00Z')), b79), true, '07:00 incluso');
  assert.equal(ctx.inBand(ctx.romeHM(Date.parse('2026-12-01T08:00:00Z')), b79), false, '09:00 escluso');
  assert.equal(ctx.inBand(ctx.romeHM(Date.parse('2026-07-01T05:30:00Z')), b79), true, 'ora legale: 07:30');
  assert.equal(ctx.inBand(23 * 60, night), true); assert.equal(ctx.inBand(5 * 60 + 59, night), true); assert.equal(ctx.inBand(6 * 60, night), false);
});

console.log(`\n${passed} passati, ${failed} falliti`);
process.exit(failed ? 1 : 0);
