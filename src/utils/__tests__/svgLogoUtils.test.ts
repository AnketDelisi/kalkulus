import { readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { LOGO_CATALOG } from '../../data/logoCatalog';
import { getColoredPartyLogoDataUri } from '../../data/partyLogoCache';
import {
  decodeSvgDataUri,
  detectLikelyMulticolorSvg,
  encodeSvgToDataUri,
  recolorSvgXml,
  sanitizeSvgText,
} from '../svgLogoUtils';

const here = dirname(fileURLToPath(import.meta.url));
const publicLogosDir = resolve(here, '../../../public/logos');

describe('SVG logo utilities & catalog completeness', () => {
  it('sanitizes untrusted SVG markup and adds missing xmlns/viewBox', () => {
    const dirty =
      '<svg width="64" height="32" onload="alert(1)"><script>alert(1)</script><foreignObject>bad</foreignObject><a href="javascript:alert(2)"><path d="M0 0h10v10z" onclick="x()"/></a></svg>';
    const clean = sanitizeSvgText(dirty);
    expect(clean).not.toBeNull();
    expect(clean!).toContain('xmlns="http://www.w3.org/2000/svg"');
    expect(clean!).toContain('viewBox="0 0 64 32"');
    expect(clean!.toLowerCase()).not.toContain('<script');
    expect(clean!.toLowerCase()).not.toContain('foreignobject');
    expect(clean!.toLowerCase()).not.toContain('onload');
    expect(clean!.toLowerCase()).not.toContain('onclick');
    expect(clean!.toLowerCase()).not.toContain('javascript:');

    expect(sanitizeSvgText('not-an-svg')).toBeNull();
    expect(sanitizeSvgText('<svg><path d="M0 0"/>')).toBeNull();
  });

  it('recolors vector fills and strokes uniformly while preserving none/transparent/url', () => {
    const raw =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M0 0" fill="#123456" stroke="none"/><circle cx="12" cy="12" r="4" style="fill: #654321; stroke: transparent"/><rect width="5" height="5" fill="url(#g)"/></svg>';
    const recolored = recolorSvgXml(raw, '#F59300');
    expect(recolored).toContain('fill="#F59300"');
    expect(recolored).toContain('stroke="none"');
    expect(recolored).toContain('fill: #F59300');
    expect(recolored).toContain('stroke: transparent');
    expect(recolored).toContain('fill="url(#g)"');
  });

  it('detects single-color vs multicolor SVG artwork', () => {
    const mono = '<svg xmlns="http://www.w3.org/2000/svg"><path fill="#000"/><path fill="#fff"/></svg>';
    const multi =
      '<svg xmlns="http://www.w3.org/2000/svg"><path fill="#ED1C24"/><path fill="#0EA5E9"/></svg>';
    expect(detectLikelyMulticolorSvg(mono)).toBe(false);
    expect(detectLikelyMulticolorSvg(multi)).toBe(true);
  });

  it('recolors uploaded SVG data URIs unless preserveColors is enabled', () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="#112233"/></svg>';
    const dataUri = encodeSvgToDataUri(svg);

    const tinted = getColoredPartyLogoDataUri(dataUri, '#F25F5C', false);
    expect(tinted).not.toBeNull();
    const decodedTinted = decodeSvgDataUri(tinted!);
    expect(decodedTinted).toContain('#F25F5C');

    const preserved = getColoredPartyLogoDataUri(dataUri, '#F25F5C', true);
    expect(preserved).toBe(dataUri);

    const pngUri = 'data:image/png;base64,iVBORw0KGgo=';
    expect(getColoredPartyLogoDataUri(pngUri, '#F25F5C', false)).toBe(pngUri);
  });

  it('keeps LOGO_CATALOG in 1-to-1 sync with all SVG files in public/logos/', () => {
    const diskFiles = readdirSync(publicLogosDir)
      .filter((f) => f.toLowerCase().endsWith('.svg'))
      .map((f) => `logos/${f}`)
      .sort();
    const catalogFiles = LOGO_CATALOG.map((e) => e.logoUrl).sort();
    expect(diskFiles.length).toBeGreaterThanOrEqual(68);
    expect(catalogFiles).toEqual(diskFiles);
  });
});
