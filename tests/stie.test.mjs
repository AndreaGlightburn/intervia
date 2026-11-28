// Dati dei bus urbani STIE di Busto Arsizio: coerenza del file data/stie-busto.json
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
const d = JSON.parse(fs.readFileSync(new URL('../data/stie-busto.json', import.meta.url)));
function dec(str){ let i = 0, la = 0, lo = 0; const o = []; while (i < str.length){ for (const k of [0, 1]){ let r = 0, sh = 0, b; do { b = str.charCodeAt(i++) - 63; r |= (b & 31) << sh; sh += 5; } while (b >= 32); const v = r & 1 ? ~(r >> 1) : r >> 1; if (k) lo += v; else la += v; } o.push([la / 1e5, lo / 1e5]); } return o; }
test('linee e fermate STIE', () => {
  assert.ok(d.lines.length >= 5);
  for (const l of d.lines){
    assert.match(l.color, /^#[0-9A-Fa-f]{6}$/); assert.ok(l.vars.length);
    for (const v of l.vars){
      for (const id of v.stops){ assert.ok(d.stops[id], `fermata ${id} mancante`); assert.ok(d.stops[id][4].includes(l.n)); }
      const pts = dec(v.pts); assert.ok(pts.length > 1);
      for (const [la, lo] of pts){ assert.ok(la > 45.55 && la < 45.68 && lo > 8.75 && lo < 8.95, 'punto fuori Busto'); }
    }
  }
});
