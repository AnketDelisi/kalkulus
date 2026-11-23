/**
 * Reproducible KKTC (Northern Cyprus) + Cyprus Island Context GeoJSON Builder.
 *
 * Reads the 6 OSM administrative district relations (Lefkoşa, Gazimağusa, Girne,
 * İskele, Güzelyurt, Lefke — including the 2016 Lefke split) and the GADM Cyprus
 * island baseline from `scripts/data/cyprus_raw/`, simplifies shared OSM ways once
 * with fixed endpoints to keep shared borders watertight, enforces exact planar
 * non-overlap via `polygon-clipping`, fixes `d3-geo` CW/CCW winding, computes
 * inward visual centers, and outputs `public/kktc-districts.geojson`.
 */
import fs from 'node:fs';
import path from 'node:path';
import { geoArea, geoCentroid } from 'd3-geo';
import * as polygonClippingMod from 'polygon-clipping';

const pc = polygonClippingMod.default ?? polygonClippingMod;

const RAW_DIR = path.resolve('scripts/data/cyprus_raw');
const OUT_FILE = path.resolve('public/kktc-districts.geojson');

const KKTC_DISTRICTS = [
  { osmId: 11974267, id: '01', plateCode: 1, name: 'Lefkoşa', mpCount: 16 },
  { osmId: 11974176, id: '02', plateCode: 2, name: 'Gazimağusa', mpCount: 12 },
  { osmId: 3264494, id: '03', plateCode: 3, name: 'Girne', mpCount: 12 },
  { osmId: 10090475, id: '04', plateCode: 4, name: 'İskele', mpCount: 5 },
  { osmId: 10090538, id: '05', plateCode: 5, name: 'Güzelyurt', mpCount: 3 },
  { osmId: 10090539, id: '06', plateCode: 6, name: 'Lefke', mpCount: 2 },
];

const PT_EPS = 1e-6;
const ROUND_PREC = 1e5;

function r5(v) {
  return Math.round(v * ROUND_PREC) / ROUND_PREC;
}

function ptDistSq(a, b) {
  const dx = a[0] - b[0];
  const dy = a[1] - b[1];
  return dx * dx + dy * dy;
}

function samePt(a, b, eps = PT_EPS) {
  return Math.abs(a[0] - b[0]) <= eps && Math.abs(a[1] - b[1]) <= eps;
}

function perpendicularDist(pt, a, b) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(pt[0] - a[0], pt[1] - a[1]);
  const t = ((pt[0] - a[0]) * dx + (pt[1] - a[1]) * dy) / lenSq;
  const projX = a[0] + t * dx;
  const projY = a[1] + t * dy;
  return Math.hypot(pt[0] - projX, pt[1] - projY);
}

function rdpOpen(pts, tol) {
  if (pts.length <= 2) return pts.map(([x, y]) => [r5(x), r5(y)]);
  let maxDist = 0;
  let idx = 0;
  const first = pts[0];
  const last = pts[pts.length - 1];
  for (let i = 1; i < pts.length - 1; i++) {
    const d = perpendicularDist(pts[i], first, last);
    if (d > maxDist) {
      maxDist = d;
      idx = i;
    }
  }
  if (maxDist > tol) {
    const left = rdpOpen(pts.slice(0, idx + 1), tol);
    const right = rdpOpen(pts.slice(idx), tol);
    return [...left.slice(0, -1), ...right];
  }
  return [
    [r5(first[0]), r5(first[1])],
    [r5(last[0]), r5(last[1])],
  ];
}

function signedArea2D(ring) {
  let sum = 0;
  for (let i = 0; i < ring.length - 1; i++) {
    sum += ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1];
  }
  return sum * 0.5;
}

function cleanRing(raw, wantCCW = null) {
  if (!raw || raw.length < 3) return null;
  const out = [];
  for (const pt of raw) {
    const x = r5(pt[0]);
    const y = r5(pt[1]);
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    if (out.length === 0 || !samePt(out[out.length - 1], [x, y], 1e-8)) {
      out.push([x, y]);
    }
  }
  if (out.length < 3) return null;
  if (!samePt(out[0], out[out.length - 1], 1e-8)) {
    out.push([out[0][0], out[0][1]]);
  } else {
    out[out.length - 1] = [out[0][0], out[0][1]];
  }
  if (out.length < 4) return null;
  const area = signedArea2D(out);
  if (Math.abs(area) < 1e-10) return null;
  if (wantCCW === true && area < 0) out.reverse();
  if (wantCCW === false && area > 0) out.reverse();
  return out;
}

function stitchSegmentsToRings(segments) {
  const remaining = segments.map((s) => s.slice()).filter((s) => s.length >= 2);
  const rings = [];
  while (remaining.length > 0) {
    let chain = remaining.shift();
    let changed = true;
    while (changed && !samePt(chain[0], chain[chain.length - 1], 1e-4)) {
      changed = false;
      const head = chain[0];
      const tail = chain[chain.length - 1];
      let bestIdx = -1;
      let bestMode = '';
      let bestDist = 1e-5; // ~1m tolerance on quantized pts
      for (let i = 0; i < remaining.length; i++) {
        const seg = remaining[i];
        const s0 = seg[0];
        const s1 = seg[seg.length - 1];
        const dTailStart = ptDistSq(tail, s0);
        const dTailEnd = ptDistSq(tail, s1);
        const dHeadEnd = ptDistSq(head, s1);
        const dHeadStart = ptDistSq(head, s0);
        if (dTailStart < bestDist) {
          bestDist = dTailStart;
          bestIdx = i;
          bestMode = 'append';
        }
        if (dTailEnd < bestDist) {
          bestDist = dTailEnd;
          bestIdx = i;
          bestMode = 'appendRev';
        }
        if (dHeadEnd < bestDist) {
          bestDist = dHeadEnd;
          bestIdx = i;
          bestMode = 'prepend';
        }
        if (dHeadStart < bestDist) {
          bestDist = dHeadStart;
          bestIdx = i;
          bestMode = 'prependRev';
        }
      }
      if (bestIdx >= 0) {
        const [seg] = remaining.splice(bestIdx, 1);
        if (bestMode === 'append') chain = [...chain, ...seg.slice(1)];
        else if (bestMode === 'appendRev') chain = [...chain, ...seg.slice().reverse().slice(1)];
        else if (bestMode === 'prepend') chain = [...seg.slice(0, -1), ...chain];
        else if (bestMode === 'prependRev') chain = [...seg.slice().reverse().slice(0, -1), ...chain];
        changed = true;
      }
    }
    const closed = cleanRing(chain, null);
    if (closed) rings.push(closed);
  }
  return rings;
}

function pointInRing(px, py, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], yi = ring[i][1];
    const xj = ring[j][0], yj = ring[j][1];
    if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

function ringSphericalArea(ring) {
  const cw = cleanRing(ring, false);
  if (!cw) return 0;
  const a = geoArea({ type: 'Polygon', coordinates: [cw] });
  return a > Math.PI ? 4 * Math.PI - a : a;
}

function toPcMultiPolygon(rings) {
  // Normalize via union of individual outer rings then subtract holes
  return rings.map((r) => [cleanRing(r, true)]).filter((p) => p[0]);
}

function pcToGeoGeometry(pcMulti) {
  const polys = [];
  for (const poly of pcMulti) {
    const outer = cleanRing(poly[0], false); // d3-geo expects CW outer ring
    if (!outer) continue;
    if (ringSphericalArea(outer) < 3e-8) continue; // drop tiny coastal slivers < ~1.2 km^2 while preserving Erenköy exclave (~5 km^2)
    const holes = [];
    for (let i = 1; i < poly.length; i++) {
      const h = cleanRing(poly[i], true); // d3-geo expects CCW holes
      if (h && ringSphericalArea(h) >= 3e-8) holes.push(h);
    }
    polys.push([outer, ...holes]);
  }
  if (polys.length === 1) {
    return { type: 'Polygon', coordinates: polys[0] };
  }
  return { type: 'MultiPolygon', coordinates: polys };
}

function geomToPc(geom) {
  if (!geom) return [];
  if (geom.type === 'Polygon') {
    return [[cleanRing(geom.coordinates[0], true), ...geom.coordinates.slice(1).map((h) => cleanRing(h, false)).filter(Boolean)]];
  }
  if (geom.type === 'MultiPolygon') {
    return geom.coordinates.map((poly) => [
      cleanRing(poly[0], true),
      ...poly.slice(1).map((h) => cleanRing(h, false)).filter(Boolean),
    ]);
  }
  return [];
}

function inwardCentroid(geom) {
  const polys = geom.type === 'Polygon' ? [geom.coordinates] : geom.coordinates;
  let main = polys[0];
  let bestArea = -1;
  for (const p of polys) {
    const a = Math.abs(signedArea2D(p[0]));
    if (a > bestArea) {
      bestArea = a;
      main = p;
    }
  }
  const c = geoCentroid({ type: 'Polygon', coordinates: [cleanRing(main[0], false)] });
  if (Number.isFinite(c[0]) && Number.isFinite(c[1]) && pointInRing(c[0], c[1], main[0])) {
    return [r5(c[1]), r5(c[0])];
  }
  // Scanline fallback inside outer ring
  let minY = Infinity, maxY = -Infinity;
  for (const pt of main[0]) {
    if (pt[1] < minY) minY = pt[1];
    if (pt[1] > maxY) maxY = pt[1];
  }
  const midY = (minY + maxY) / 2;
  const xs = [];
  const ring = main[0];
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if ((yi > midY) !== (yj > midY)) {
      xs.push(xi + ((midY - yi) / (yj - yi)) * (xj - xi));
    }
  }
  xs.sort((a, b) => a - b);
  if (xs.length >= 2) {
    return [r5(midY), r5((xs[0] + xs[1]) / 2)];
  }
  return [r5(c[1] || 35.18), r5(c[0] || 33.36)];
}

const osmRaw = JSON.parse(fs.readFileSync(path.join(RAW_DIR, 'osm-6-districts.json'), 'utf8'));

// Simplify each OSM way once by ref ID so shared boundaries stay identical on both sides
const SIMP_TOL = 0.0008; // ~85m crisp coastal & Green Line detail
const simplifiedWays = new Map();

for (const el of osmRaw.elements || []) {
  for (const m of el.members || []) {
    if (m.type !== 'way' || !m.geometry || simplifiedWays.has(m.ref)) continue;
    const rawPts = m.geometry.map((g) => [g.lon, g.lat]);
    const isClosedWay = rawPts.length >= 4 && samePt(rawPts[0], rawPts[rawPts.length - 1], 1e-6);
    if (isClosedWay) {
      const mid = Math.floor(rawPts.length / 2);
      const a = rdpOpen(rawPts.slice(0, mid + 1), SIMP_TOL);
      const b = rdpOpen(rawPts.slice(mid), SIMP_TOL);
      simplifiedWays.set(m.ref, [...a.slice(0, -1), ...b]);
    } else {
      simplifiedWays.set(m.ref, rdpOpen(rawPts, SIMP_TOL));
    }
  }
}

const relById = new Map();
for (const el of osmRaw.elements || []) {
  if (el.type === 'relation') relById.set(el.id, el);
}

// Reconstruct polygon shapes per KKTC district & remove any tiny overlap greedily
let occupiedUnion = [];
const kktcFeatures = [];

for (const meta of KKTC_DISTRICTS) {
  const rel = relById.get(meta.osmId);
  if (!rel) throw new Error(`Missing OSM relation ${meta.osmId} for ${meta.name}`);
  const outerSegs = [];
  const innerSegs = [];
  for (const m of rel.members || []) {
    if (m.type !== 'way') continue;
    const seg = simplifiedWays.get(m.ref);
    if (!seg) continue;
    if (m.role === 'inner') innerSegs.push(seg);
    else outerSegs.push(seg);
  }
  const outerRings = stitchSegmentsToRings(outerSegs);
  const innerRings = stitchSegmentsToRings(innerSegs);

  const outerPc = toPcMultiPolygon(outerRings);
  let poly = outerPc.length === 1 ? outerPc : pc.union(outerPc[0], ...outerPc.slice(1));
  if (innerRings.length > 0) {
    const innerPc = toPcMultiPolygon(innerRings);
    if (innerPc.length > 0) {
      poly = pc.difference(poly, ...innerPc);
    }
  }
  if (occupiedUnion.length > 0) {
    poly = pc.difference(poly, occupiedUnion);
  }
  occupiedUnion = occupiedUnion.length === 0 ? poly : pc.union(occupiedUnion, poly);

  const geom = pcToGeoGeometry(poly);
  const [lat, lng] = inwardCentroid(geom);
  const area = geoArea(geom);
  if (area > 0.05) throw new Error(`Invalid winding/area for ${meta.name}: ${area}`);

  kktcFeatures.push({
    type: 'Feature',
    properties: {
      id: meta.id,
      plateCode: meta.plateCode,
      name: meta.name,
      ilId: meta.id,
      districtId: meta.id,
      mpCount: meta.mpCount,
      isKktc: true,
      lat,
      lng,
    },
    geometry: geom,
  });
}

const outCollection = {
  type: 'FeatureCollection',
  features: kktcFeatures,
};

// Verify zero pairwise overlaps across all 6 KKTC districts
for (let i = 0; i < outCollection.features.length; i++) {
  for (let j = i + 1; j < outCollection.features.length; j++) {
    const fi = outCollection.features[i];
    const fj = outCollection.features[j];
    const inter = pc.intersection(geomToPc(fi.geometry), geomToPc(fj.geometry));
    let interSr = 0;
    for (const p of inter) {
      const outer = cleanRing(p[0], false);
      if (outer) interSr += ringSphericalArea(outer);
    }
    if (interSr > 1e-8) {
      throw new Error(`Overlap detected between ${fi.properties.id} and ${fj.properties.id}: ${interSr}`);
    }
  }
}

fs.writeFileSync(OUT_FILE, JSON.stringify(outCollection));
const bytes = fs.statSync(OUT_FILE).size;
console.log(`Built ${OUT_FILE} (${(bytes / 1024).toFixed(1)} KB), features=${outCollection.features.length}`);
for (const f of outCollection.features) {
  console.log(f.properties.id, f.properties.name, 'isKktc=' + f.properties.isKktc, 'sr=' + geoArea(f.geometry).toExponential(3));
}
