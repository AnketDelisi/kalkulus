import { escapeXml, safeColor } from './security.mjs';

export function formatSharePct(val) {
  const n = Number(val);
  if (!Number.isFinite(n)) return '0.0';
  return n.toFixed(1).replace('.', ',');
}

export function sanitizeShareSummary(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const mode =
    raw.mode === 'presidential' || raw.mode === 'local' || raw.mode === 'parliamentary'
      ? raw.mode
      : 'parliamentary';
  const items = Array.isArray(raw.items)
    ? raw.items
        .slice(0, 8)
        .map((it) => {
          if (!it || typeof it !== 'object') return null;
          const shareNum = Number(it.share);
          const seatsNum = it.seats !== undefined ? Number(it.seats) : undefined;
          const displayName = String(it.name ?? it.label ?? it.shortName ?? '').slice(0, 24);
          return {
            name: displayName,
            label: String(it.label ?? displayName).slice(0, 24),
            shortName: String(it.shortName ?? displayName).slice(0, 24),
            color: safeColor(it.color),
            share: Number.isFinite(shareNum)
              ? Math.max(0, Math.min(100, Number(shareNum.toFixed(2))))
              : 0,
            ...(seatsNum !== undefined && Number.isFinite(seatsNum)
              ? { seats: Math.max(0, Math.min(600, Math.round(seatsNum))) }
              : {}),
          };
        })
        .filter(Boolean)
    : [];
  return { mode, items };
}

export function buildOgSvg(record, id) {
  const title = record?.title ? String(record.title).slice(0, 64) : 'Kalkülüs — Seçim Projeksiyonu';
  const summary = record?.summary || {};
  const modeLabel =
    summary.mode === 'presidential'
      ? 'CUMHURBAŞKANLIĞI PROJEKSİYONU'
      : summary.mode === 'local'
      ? 'YEREL SEÇİM PROJEKSİYONU'
      : 'TBMM GENEL SEÇİM PROJEKSİYONU';
  const items = Array.isArray(summary.items) ? summary.items.slice(0, 5) : [];
  const maxShare = items.reduce((m, it) => Math.max(m, Number(it.share) || 0), 1);

  let barsSvg = '';
  if (items.length === 0) {
    barsSvg = `
      <text x="64" y="340" font-family="ui-sans-serif, system-ui, sans-serif" font-size="30" font-weight="700" fill="#090A0F">
        81 İl · 87 Seçim Çevresi · 973 İlçe · D'Hondt Simülatörü
      </text>
      <text x="64" y="388" font-family="ui-monospace, SFMono-Regular, monospace" font-size="22" fill="#475569">
        kalkulus.org — İnteraktif Türkiye &amp; KKTC Seçim Analiz Stüdyosu
      </text>
    `;
  } else {
    items.forEach((item, idx) => {
      const y = 248 + idx * 62;
      const name = escapeXml(String(item.name || item.shortName || item.label || '').slice(0, 14));
      const color = safeColor(item.color);
      const share = Number(item.share) || 0;
      const seats = Number.isFinite(Number(item.seats)) ? Number(item.seats) : null;
      const barWidth = Math.max(18, Math.round((share / maxShare) * 620));
      const statRight =
        seats !== null && summary.mode === 'parliamentary'
          ? `${seats} MV`
          : seats !== null && summary.mode === 'local'
          ? `${seats} İL`
          : `%${formatSharePct(share)}`;
      const statSub =
        seats !== null && (summary.mode === 'parliamentary' || summary.mode === 'local')
          ? `%${formatSharePct(share)}`
          : '';

      barsSvg += `
        <rect x="64" y="${y}" width="12" height="40" fill="${color}" />
        <text x="90" y="${y + 29}" font-family="ui-sans-serif, system-ui, sans-serif" font-size="24" font-weight="800" fill="#090A0F">${name}</text>
        <rect x="260" y="${y + 5}" width="620" height="30" fill="#E2E8F0" />
        <rect x="260" y="${y + 5}" width="${barWidth}" height="30" fill="${color}" />
        <text x="910" y="${y + 29}" font-family="ui-monospace, SFMono-Regular, monospace" font-size="26" font-weight="800" fill="#090A0F">${escapeXml(statRight)}</text>
        ${
          statSub
            ? `<text x="1136" y="${y + 28}" text-anchor="end" font-family="ui-monospace, SFMono-Regular, monospace" font-size="20" font-weight="600" fill="#475569">${escapeXml(statSub)}</text>`
            : ''
        }
      `;
    });
  }

  const footerUrl = id ? `kalkulus.org/s/${escapeXml(id)}` : 'kalkulus.org';
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#FAF7F0" />
  <rect x="20" y="20" width="1160" height="590" fill="#FFFFFF" stroke="#090A0F" stroke-width="4" />
  <rect x="20" y="20" width="1160" height="84" fill="#090A0F" />
  <text x="64" y="73" font-family="ui-sans-serif, system-ui, sans-serif" font-size="30" font-weight="900" letter-spacing="4" fill="#FFFFFF">KALKÜLÜS</text>
  <text x="1136" y="70" text-anchor="end" font-family="ui-monospace, SFMono-Regular, monospace" font-size="18" font-weight="700" letter-spacing="1.5" fill="#CBD5E1">${escapeXml(modeLabel)}</text>
  <text x="64" y="176" font-family="ui-sans-serif, system-ui, sans-serif" font-size="40" font-weight="900" fill="#090A0F">${escapeXml(title)}</text>
  <line x1="64" y1="206" x2="1136" y2="206" stroke="#090A0F" stroke-width="2" />
  ${barsSvg}
  <line x1="64" y1="556" x2="1136" y2="556" stroke="#CBD5E1" stroke-width="1.5" />
  <text x="64" y="586" font-family="ui-monospace, SFMono-Regular, monospace" font-size="18" font-weight="700" fill="#090A0F">${footerUrl}</text>
  <text x="1136" y="586" text-anchor="end" font-family="ui-sans-serif, system-ui, sans-serif" font-size="17" font-weight="600" fill="#64748B">Türkiye Seçim Projeksiyon Stüdyosu</text>
</svg>`;
}

export function buildDescription(record) {
  const items = Array.isArray(record?.summary?.items) ? record.summary.items.slice(0, 4) : [];
  if (items.length === 0) {
    return '81 il, 87 seçim çevresi ve 973 ilçe verisiyle interaktif Türkiye seçim projeksiyonu.';
  }
  const mode = record?.summary?.mode;
  return items
    .map((it) => {
      const displayName = String(it.name || it.shortName || it.label || '').trim() || '—';
      const share = `%${formatSharePct(it.share)}`;
      if (mode === 'parliamentary' && Number.isFinite(Number(it.seats))) {
        return `${displayName}: ${it.seats} MV (${share})`;
      }
      if (mode === 'local' && Number.isFinite(Number(it.seats))) {
        return `${displayName}: ${it.seats} İl (${share})`;
      }
      return `${displayName}: ${share}`;
    })
    .join(' · ');
}
