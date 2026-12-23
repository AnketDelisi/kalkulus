import fs from 'node:fs';
import path from 'node:path';
import { topology } from 'topojson-server';

const PUBLIC_DIR = path.resolve('public');

const LAYERS = [
  ['tr-provinces.geojson', 'tr-provinces.topo.json'],
  ['tr-districts-87.geojson', 'tr-districts-87.topo.json'],
  ['tr-ilceler.geojson', 'tr-ilceler.topo.json'],
  ['world-countries.geojson', 'world-countries.topo.json'],
  ['kktc-districts.geojson', 'kktc-districts.topo.json'],
];

const QUANTIZE_ARG = process.argv.find((a) => a.startsWith('--quantize='));
const QUANTIZATION = QUANTIZE_ARG
  ? QUANTIZE_ARG.split('=')[1] === 'none'
    ? 0
    : Number(QUANTIZE_ARG.split('=')[1])
  : 0;

let totalBefore = 0;
let totalAfter = 0;

for (const [srcName, dstName] of LAYERS) {
  const srcPath = path.join(PUBLIC_DIR, srcName);
  const dstPath = path.join(PUBLIC_DIR, dstName);

  if (!fs.existsSync(srcPath)) {
    throw new Error(`Missing source GeoJSON: ${srcPath}`);
  }

  const raw = fs.readFileSync(srcPath, 'utf8');
  const geo = JSON.parse(raw);
  const topo =
    QUANTIZATION > 0
      ? topology({ layer: geo }, QUANTIZATION)
      : topology({ layer: geo });

  const out = JSON.stringify(topo);
  fs.writeFileSync(dstPath, out, 'utf8');

  const beforeBytes = Buffer.byteLength(raw, 'utf8');
  const afterBytes = Buffer.byteLength(out, 'utf8');
  totalBefore += beforeBytes;
  totalAfter += afterBytes;

  const pct = (((beforeBytes - afterBytes) / beforeBytes) * 100).toFixed(1);
  console.log(
    `${srcName} -> ${dstName}: ${(beforeBytes / 1024).toFixed(1)} KB -> ${(afterBytes / 1024).toFixed(1)} KB (-${pct}%)`
  );
}

const totalPct = (((totalBefore - totalAfter) / totalBefore) * 100).toFixed(1);
console.log(
  `TOTAL (quantization=${QUANTIZATION || 'none'}): ${(totalBefore / 1024).toFixed(1)} KB -> ${(totalAfter / 1024).toFixed(1)} KB (-${totalPct}%)`
);
