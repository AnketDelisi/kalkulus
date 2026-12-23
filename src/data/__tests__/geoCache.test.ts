import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { decodeTopoToGeoCollection } from '../geoCache';

describe('TopoJSON geoCache decoder', () => {
  const readTopo = (fileName: string) =>
    JSON.parse(fs.readFileSync(path.resolve('public', fileName), 'utf8'));

  it('decodes tr-provinces.topo.json with 81 provinces and intact properties', () => {
    const fc = decodeTopoToGeoCollection(readTopo('tr-provinces.topo.json'));
    expect(fc.type).toBe('FeatureCollection');
    expect(fc.features.length).toBe(81);
    for (const f of fc.features) {
      expect(f.type).toBe('Feature');
      expect(typeof f.properties.id).toBe('string');
      expect(typeof f.properties.name).toBe('string');
      expect(typeof f.properties.lat).toBe('number');
      expect(typeof f.properties.lng).toBe('number');
      expect(f.geometry).toBeTruthy();
    }
  });

  it('decodes tr-districts-87.topo.json with 87 districts and intact properties', () => {
    const fc = decodeTopoToGeoCollection(readTopo('tr-districts-87.topo.json'));
    expect(fc.type).toBe('FeatureCollection');
    expect(fc.features.length).toBe(87);
    for (const f of fc.features) {
      expect(typeof f.properties.id).toBe('string');
      expect(typeof f.properties.ilId).toBe('string');
      expect(f.geometry).toBeTruthy();
    }
  });

  it('decodes tr-ilceler.topo.json with 973 ilçeler and intact properties', () => {
    const fc = decodeTopoToGeoCollection(readTopo('tr-ilceler.topo.json'));
    expect(fc.type).toBe('FeatureCollection');
    expect(fc.features.length).toBe(973);
    for (const f of fc.features) {
      expect(typeof f.properties.id).toBe('string');
      expect(typeof f.properties.ilId).toBe('string');
      expect(typeof f.properties.districtId).toBe('string');
      expect(f.geometry).toBeTruthy();
    }
  });

  it('decodes world-countries.topo.json and kktc-districts.topo.json cleanly', () => {
    const world = decodeTopoToGeoCollection(readTopo('world-countries.topo.json'));
    expect(world.type).toBe('FeatureCollection');
    expect(world.features.length).toBeGreaterThan(100);
    expect(world.features.some((f) => f.properties.isTurkey)).toBe(true);
    expect(world.features.some((f) => f.properties.isBallotCountry)).toBe(true);

    const kktc = decodeTopoToGeoCollection(readTopo('kktc-districts.topo.json'));
    expect(kktc.type).toBe('FeatureCollection');
    expect(kktc.features.filter((f) => f.properties.isKktc).length).toBe(6);
  });

  it('throws a descriptive error if object key is missing', () => {
    expect(() => decodeTopoToGeoCollection({ objects: {} }, 'layer')).toThrow(
      /missing object "layer"/i
    );
  });
});
