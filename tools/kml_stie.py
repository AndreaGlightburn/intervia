#!/usr/bin/env python3
"""Converte i KML delle linee urbane STIE di Busto Arsizio (Open Data Agenzia TPL Como-Lecco-Varese)
nel file compatto data/stie-busto.json usato da Intervia.  Uso: python3 -I tools/kml_stie.py CARTELLA_KML data/stie-busto.json"""
import sys, glob, os, re, json, math, datetime
import xml.etree.ElementTree as ET
NS = {'k': 'http://earth.google.com/kml/2.0'}

def m_dist(a, b):  # (lat,lon) in metri
    dy = (a[0]-b[0])*111320; dx = (a[1]-b[1])*111320*math.cos(math.radians(a[0])); return math.hypot(dx, dy)

def simplify(pts, tol=6):
    if len(pts) < 3: return pts
    def seg_d(p, a, b):
        ky = 111320; kx = 111320*math.cos(math.radians(p[0]))
        ax, ay, bx, by, px, py = a[1]*kx, a[0]*ky, b[1]*kx, b[0]*ky, p[1]*kx, p[0]*ky
        dx, dy = bx-ax, by-ay; L = dx*dx+dy*dy
        t = 0 if L == 0 else max(0, min(1, ((px-ax)*dx+(py-ay)*dy)/L))
        return math.hypot(px-ax-t*dx, py-ay-t*dy)
    keep = [False]*len(pts); keep[0] = keep[-1] = True; st = [(0, len(pts)-1)]
    while st:
        i, j = st.pop(); best, bi = 0, -1
        for k in range(i+1, j):
            d = seg_d(pts[k], pts[i], pts[j])
            if d > best: best, bi = d, k
        if best > tol: keep[bi] = True; st += [(i, bi), (bi, j)]
    return [p for p, k in zip(pts, keep) if k]

def enc(pts, prec=5):
    out, pl, pn, f = [], 0, 0, 10**prec
    for la, lo in pts:
        a, b = round(la*f), round(lo*f)
        for v in (a-pl, b-pn):
            v = ~(v << 1) if v < 0 else v << 1
            while v >= 0x20: out.append(chr((0x20 | (v & 0x1f)) + 63)); v >>= 5
            out.append(chr(v+63))
        pl, pn = a, b
    return ''.join(out)

def kml_color(c):  # KML: aabbggrr
    c = c.strip()
    return '#' + c[6:8] + c[4:6] + c[2:4] if re.fullmatch(r'[0-9a-fA-F]{8}', c) else '#16A34A'

def stop_name(n):
    town, _, rest = n.partition('-')
    town = town.strip().rstrip('.'); rest = rest.strip() or n
    town = {'Busto A': 'Busto Arsizio', 'Olgiate O': 'Olgiate Olona'}.get(town, town)
    return rest, town

def main(src, dst):
    lines, stops = [], {}
    for f in sorted(glob.glob(os.path.join(src, '*.kml'))):
        doc = ET.parse(f).getroot().find('k:Document', NS)
        code = doc.find('k:name', NS).text.strip()
        base = os.path.basename(f)
        m = re.search(r'Linea[_ ]?(\d+)', base, re.I) or re.search(r'(?:^|-)(\d+)_Busto', base)
        num = m.group(1) if m else code[-1]
        lstops = []
        for pm in doc.findall('k:Folder/k:Placemark', NS):
            sid = (pm.find('k:description', NS).text or '').strip()
            lo, la = map(float, pm.find('.//k:coordinates', NS).text.split(',')[:2])
            nm, town = stop_name(pm.find('k:name', NS).text.strip())
            stops.setdefault(sid, [nm, round(la, 6), round(lo, 6), town, []])
            if num not in stops[sid][4]: stops[sid][4].append(num)
            lstops.append((sid, (la, lo)))
        color, variants, seen = '#16A34A', [], set()
        for pm in doc.findall('k:Placemark', NS):
            c = pm.find('.//k:LineStyle/k:color', NS)
            if c is not None: color = kml_color(c.text)
            pts = [(float(p.split(',')[1]), float(p.split(',')[0])) for p in pm.find('.//k:LineString/k:coordinates', NS).text.split()]
            seq = []
            for p in pts:   # le fermate sono punti del tracciato: le si riconosce entro 4 m
                for sid, sp in lstops:
                    if m_dist(p, sp) < 4:
                        if not seq or seq[-1] != sid: seq.append(sid)
                        break
            if len(seq) < 2 or tuple(seq) in seen: continue
            seen.add(tuple(seq))
            variants.append({'stops': seq, 'pts': enc(simplify(pts))})
        variants.sort(key=lambda v: -len(v['stops']))
        lines.append({'id': code, 'n': num, 'color': color, 'vars': variants})
    lines.sort(key=lambda l: int(l['n']) if l['n'].isdigit() else 999)
    out = {'source': 'Agenzia TPL Como, Lecco e Varese – Open Data (file KML)', 'operator': 'STIE',
           'built': datetime.date.today().isoformat(), 'lines': lines, 'stops': stops}
    with open(dst, 'w', encoding='utf-8') as fh: json.dump(out, fh, ensure_ascii=False, separators=(',', ':'))
    for l in lines:
        print(l['id'], 'linea', l['n'], l['color'], [(stops[v['stops'][0]][0], stops[v['stops'][-1]][0], len(v['stops'])) for v in l['vars']])
    print(len(stops), 'fermate,', os.path.getsize(dst), 'byte')

if __name__ == '__main__': main(sys.argv[1], sys.argv[2])
