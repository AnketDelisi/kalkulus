export interface ShareOgCardItem {
  name: string;
  color: string;
  share: number;
  seats?: number;
}

export interface ShareOgCardSummary {
  mode: string;
  items: ShareOgCardItem[];
}

function truncateLine(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let clipped = text;
  while (clipped.length > 1 && ctx.measureText(`${clipped}…`).width > maxWidth) {
    clipped = clipped.slice(0, -1);
  }
  return `${clipped.trimEnd()}…`;
}

function getModeLabel(mode: string): string {
  if (mode === 'presidential') return 'CUMHURBAŞKANLIĞI';
  if (mode === 'local') return 'YEREL SEÇİM';
  return 'GENEL SEÇİM';
}

/**
 * Renders a crisp 1200x630 editorial OpenGraph PNG card client-side for `/og/:id.png`
 * so X/Twitter, WhatsApp, and Telegram display live scenario bars instead of a static image.
 * Returns raw base64 PNG data (without the `data:image/png;base64,` prefix), or null.
 */
export function renderShareOgPngBase64(
  title: string,
  summary: ShareOgCardSummary
): string | null {
  if (typeof document === 'undefined') return null;
  let canvas: HTMLCanvasElement | null = null;
  try {
    canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 630;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    // White background with bold dark editorial frame
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, 1200, 630);
    ctx.strokeStyle = '#090A0F';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, 1192, 622);

    // Top monochrome header bar
    ctx.fillStyle = '#090A0F';
    ctx.fillRect(0, 0, 1200, 92);

    // Left brand mark
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 32px Inter, system-ui, -apple-system, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText('KALKÜLÜS', 48, 47);

    // Center mode badge
    const modeLabel = getModeLabel(summary.mode);
    ctx.font = '700 18px Inter, system-ui, -apple-system, sans-serif';
    const badgeW = ctx.measureText(modeLabel).width + 32;
    const badgeX = 278;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(badgeX, 27, badgeW, 38);
    ctx.fillStyle = '#090A0F';
    ctx.textAlign = 'center';
    ctx.fillText(modeLabel, badgeX + badgeW / 2, 47);

    // Right domain URL
    ctx.fillStyle = '#CBD5E1';
    ctx.font = '700 24px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'right';
    ctx.fillText('kalkulus.org', 1152, 47);

    // Scenario title
    ctx.fillStyle = '#090A0F';
    ctx.textAlign = 'left';
    ctx.font = '800 38px Inter, system-ui, -apple-system, sans-serif';
    ctx.fillText(truncateLine(ctx, title.trim() || 'Kalkülüs Seçim Projeksiyonu', 1104), 48, 146);

    // Thin divider rule under title
    ctx.fillStyle = '#090A0F';
    ctx.fillRect(48, 182, 1104, 2);

    // Top 5 ranked horizontal bar rows
    const items = summary.items.slice(0, 5);
    const maxShare = Math.max(
      1,
      ...items.map((it) => Math.max(0, Number(it.share) || 0))
    );
    const startY = 228;
    const rowH = 68;
    const hasSeats = items.some((it) => typeof it.seats === 'number');
    const seatUnit = summary.mode === 'local' ? 'İl' : 'MV';
    const barX = 248;
    const barW = hasSeats ? 580 : 720;

    items.forEach((item, idx) => {
      const y = startY + idx * rowH;
      const color = /^#[0-9a-fA-F]{6}$/.test(item.color) ? item.color : '#64748B';
      const share = Math.max(0, Number(item.share) || 0);

      // Swatch square
      ctx.fillStyle = color;
      ctx.fillRect(48, y - 16, 22, 32);
      ctx.strokeStyle = '#090A0F';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(48, y - 16, 22, 32);

      // Party / candidate name
      ctx.fillStyle = '#090A0F';
      ctx.font = '800 28px Inter, system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(truncateLine(ctx, item.name || '—', 152), 84, y + 1);

      // Bar track
      ctx.fillStyle = '#F1F5F9';
      ctx.fillRect(barX, y - 16, barW, 32);
      const fillW = Math.max(share > 0 ? 6 : 0, Math.round((share / maxShare) * barW));
      ctx.fillStyle = color;
      ctx.fillRect(barX, y - 16, fillW, 32);
      ctx.strokeStyle = '#090A0F';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(barX, y - 16, barW, 32);

      // Share %
      const shareX = barX + barW + 24;
      ctx.fillStyle = '#090A0F';
      ctx.font = '800 28px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'left';
      ctx.fillText(`%${share.toFixed(1).replace('.', ',')}`, shareX, y + 1);

      // Optional seats / provinces won
      if (hasSeats && typeof item.seats === 'number') {
        ctx.fillStyle = '#334155';
        ctx.font = '700 24px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.textAlign = 'right';
        ctx.fillText(`${item.seats} ${seatUnit}`, 1152, y + 1);
      }
    });

    // Bottom footer strip
    ctx.fillStyle = '#F4F5F7';
    ctx.fillRect(8, 566, 1184, 56);
    ctx.fillStyle = '#090A0F';
    ctx.fillRect(8, 566, 1184, 2);
    ctx.fillStyle = '#475569';
    ctx.font = '700 18px Inter, system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('kalkulus.org · İnteraktif Seçim Simülatörü', 48, 595);
    ctx.textAlign = 'right';
    ctx.fillText('Senaryoyu açmak için bağlantıya tıklayın →', 1152, 595);

    const dataUrl = canvas.toDataURL('image/png');
    const prefix = 'data:image/png;base64,';
    if (!dataUrl.startsWith(prefix)) return null;
    const base64 = dataUrl.slice(prefix.length);
    if (!base64.startsWith('iVBORw0KGgo') || base64.length > 170000) return null;
    return base64;
  } catch {
    return null;
  } finally {
    if (canvas) {
      canvas.width = 0;
      canvas.height = 0;
    }
  }
}
