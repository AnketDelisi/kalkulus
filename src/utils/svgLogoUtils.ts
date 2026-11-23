import { Language } from '../types/election';

export const MAX_LOGO_BYTES = 250 * 1024;

export function isSvgDataUrl(url?: string): boolean {
  return Boolean(url && /^data:image\/svg\+xml/i.test(url));
}

export function encodeSvgToDataUri(svgXml: string): string {
  try {
    const bytes = new TextEncoder().encode(svgXml);
    let binary = '';
    for (let i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return `data:image/svg+xml;base64,${btoa(binary)}`;
  } catch {
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgXml)}`;
  }
}

export function decodeSvgDataUri(dataUri: string): string | null {
  if (!isSvgDataUrl(dataUri)) return null;
  const commaIdx = dataUri.indexOf(',');
  if (commaIdx < 0) return null;
  const meta = dataUri.slice(0, commaIdx).toLowerCase();
  const payload = dataUri.slice(commaIdx + 1);
  try {
    if (meta.includes(';base64')) {
      const binary = atob(payload);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      return new TextDecoder().decode(bytes);
    }
    return decodeURIComponent(payload);
  } catch {
    return null;
  }
}

/**
 * Sanitizes untrusted SVG markup, strips active/scripted elements & event handlers,
 * ensures `xmlns` and synthesizes a `viewBox` from numeric `width`/`height` if absent.
 */
export function sanitizeSvgText(rawSvg: string): string | null {
  if (!rawSvg || typeof rawSvg !== 'string') return null;
  let svg = rawSvg.trim();
  const svgStart = svg.search(/<svg\b/i);
  if (svgStart < 0) return null;
  svg = svg.slice(svgStart);
  if (!/<\/svg\s*>/i.test(svg)) return null;

  // Strip dangerous/scripted blocks and event handlers
  svg = svg
    .replace(/<script\b[\s\S]*?<\/script\s*>/gi, '')
    .replace(/<script\b[^>]*\/\s*>/gi, '')
    .replace(/<foreignObject\b[\s\S]*?<\/foreignObject\s*>/gi, '')
    .replace(/<foreignObject\b[^>]*\/\s*>/gi, '')
    .replace(/<iframe\b[\s\S]*?<\/iframe\s*>/gi, '')
    .replace(/<iframe\b[^>]*\/\s*>/gi, '')
    .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(
      /\s+(?:xlink:)?href\s*=\s*(?:"\s*javascript:[^"]*"|'\s*javascript:[^']*'|javascript:[^\s>]+)/gi,
      ''
    );

  // Extract root <svg ...> tag to ensure xmlns and viewBox
  const openMatch = svg.match(/^<svg\b([^>]*)>/i);
  if (!openMatch) return null;
  let attrs = openMatch[1];

  if (!/\bxmlns\s*=/i.test(attrs)) {
    attrs += ' xmlns="http://www.w3.org/2000/svg"';
  }

  if (!/\bviewBox\s*=/i.test(attrs)) {
    const wMatch = attrs.match(/\bwidth\s*=\s*["']\s*([0-9]+(?:\.[0-9]+)?)(?:px)?\s*["']/i);
    const hMatch = attrs.match(/\bheight\s*=\s*["']\s*([0-9]+(?:\.[0-9]+)?)(?:px)?\s*["']/i);
    if (wMatch && hMatch) {
      const w = parseFloat(wMatch[1]);
      const h = parseFloat(hMatch[1]);
      if (w > 0 && h > 0) {
        attrs += ` viewBox="0 0 ${w} ${h}"`;
      }
    }
  }

  svg = `<svg${attrs}>` + svg.slice(openMatch[0].length);
  return svg;
}

function shouldKeepPaintValue(val: string): boolean {
  const clean = val.trim().toLowerCase();
  return (
    clean === 'none' ||
    clean === 'transparent' ||
    clean === 'inherit' ||
    clean.startsWith('url(')
  );
}

/**
 * Recolors SVG fills and strokes into a uniform `targetColor`, keeping `none`/`transparent`/`url(...)` intact
 * and adding `fill="${targetColor}"` to the root `<svg>` element so shapes without explicit fills match.
 */
export function recolorSvgXml(svgXml: string, targetColor: string): string {
  let out = svgXml;

  // Replace fill="..." / stroke="..." attributes (supporting double and single quotes)
  out = out.replace(
    /\b(fill|stroke)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi,
    (full, prop: string, dq: string | undefined, sq: string | undefined) => {
      const val = dq ?? sq ?? '';
      if (shouldKeepPaintValue(val)) return full;
      return `${prop}="${targetColor}"`;
    }
  );

  // Replace CSS declarations fill: ...; and stroke: ...; inside style="" or <style> blocks
  out = out.replace(
    /\b(fill|stroke)\s*:\s*([^;}"']+)/gi,
    (full, prop: string, val: string) => {
      if (shouldKeepPaintValue(val)) return full;
      const hasImportant = /!important/i.test(val);
      return `${prop}: ${targetColor}${hasImportant ? ' !important' : ''}`;
    }
  );

  // Ensure root <svg> has fill={targetColor} so untyped/default-black paths adopt targetColor
  out = out.replace(/^<svg\b([^>]*)>/i, (_m, attrs: string) => {
    if (/\bfill\s*=/i.test(attrs)) {
      const updated = attrs.replace(
        /\bfill\s*=\s*(?:"([^"]*)"|'([^']*)')/i,
        (full, dq: string | undefined, sq: string | undefined) => {
          const val = dq ?? sq ?? '';
          if (shouldKeepPaintValue(val) && val.trim().toLowerCase() !== 'none') return full;
          return `fill="${targetColor}"`;
        }
      );
      return `<svg${updated}>`;
    }
    return `<svg${attrs} fill="${targetColor}">`;
  });

  return out;
}

function normalizeColorTokenForMulticolorCheck(raw: string): string | null {
  const c = raw.trim().replace(/!important/i, '').trim().toLowerCase();
  if (
    !c ||
    c === 'none' ||
    c === 'transparent' ||
    c === 'inherit' ||
    c === 'currentcolor' ||
    c.startsWith('url(')
  ) {
    return null;
  }
  if (c === 'white' || c === '#fff' || c === '#ffffff') return null;
  if (c === 'black' || c === '#000' || c === '#000000') return null;
  if (c === 'rgb(255,255,255)' || c === 'rgb(255, 255, 255)') return null;
  if (c === 'rgb(0,0,0)' || c === 'rgb(0, 0, 0)') return null;
  return c;
}

export function detectLikelyMulticolorSvg(svgXml: string): boolean {
  const colors = new Set<string>();
  const attrMatches = svgXml.matchAll(/\b(?:fill|stroke)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi);
  for (const m of attrMatches) {
    const token = normalizeColorTokenForMulticolorCheck(m[1] ?? m[2] ?? '');
    if (token) colors.add(token);
  }
  const styleMatches = svgXml.matchAll(/\b(?:fill|stroke)\s*:\s*([^;}"']+)/gi);
  for (const m of styleMatches) {
    const token = normalizeColorTokenForMulticolorCheck(m[1] ?? '');
    if (token) colors.add(token);
  }
  return colors.size >= 2;
}

export async function readAndSanitizeLogoFile(
  file: File,
  lang: Language
): Promise<{ dataUri: string; isSvg: boolean; isLikelyMulticolor: boolean }> {
  if (file.size > MAX_LOGO_BYTES) {
    throw new Error(
      lang === 'tr'
        ? `Logo dosyası 250 KB sınırını aşıyor (${Math.round(file.size / 1024)} KB).`
        : `Logo exceeds 250 KB limit (${Math.round(file.size / 1024)} KB).`
    );
  }

  const isSvg =
    file.type === 'image/svg+xml' || file.name.toLowerCase().endsWith('.svg');

  if (isSvg) {
    const text = await file.text();
    const clean = sanitizeSvgText(text);
    if (!clean) {
      throw new Error(
        lang === 'tr'
          ? 'Geçersiz veya bozuk SVG dosyası (<svg> bulunamadı).'
          : 'Invalid SVG file (missing valid <svg> markup).'
      );
    }
    return {
      dataUri: encodeSvgToDataUri(clean),
      isSvg: true,
      isLikelyMulticolor: detectLikelyMulticolorSvg(clean),
    };
  }

  if (/^image\/(png|webp|jpeg|jpg)$/i.test(file.type)) {
    const dataUri = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') resolve(reader.result);
        else reject(new Error('Failed to read image'));
      };
      reader.onerror = () => reject(new Error('Failed to read image'));
      reader.readAsDataURL(file);
    });
    return {
      dataUri,
      isSvg: false,
      isLikelyMulticolor: true,
    };
  }

  throw new Error(
    lang === 'tr'
      ? 'Desteklenmeyen dosya türü. Lütfen SVG, PNG veya WebP yükleyin.'
      : 'Unsupported format. Please upload SVG, PNG, or WebP.'
  );
}
