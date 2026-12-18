import type { CSSProperties } from 'react';

function hexToRgb(hex: string): [number, number, number] | null {
  const clean = hex.trim().replace('#', '');
  if (clean.length !== 6) return null;
  const r = Number.parseInt(clean.slice(0, 2), 16);
  const g = Number.parseInt(clean.slice(2, 4), 16);
  const b = Number.parseInt(clean.slice(4, 6), 16);
  if ([r, g, b].some(Number.isNaN)) return null;
  return [r, g, b];
}

export function glassBadgeStyle(fgHex: string, bgHex?: string): CSSProperties {
  const fgRgb = hexToRgb(fgHex);
  const bgRgb = bgHex ? hexToRgb(bgHex) : null;

  const tint = bgRgb
    ? `rgba(${bgRgb[0]}, ${bgRgb[1]}, ${bgRgb[2]}, 0.9)`
    : fgRgb
      ? `rgba(${fgRgb[0]}, ${fgRgb[1]}, ${fgRgb[2]}, 0.16)`
      : 'rgba(226, 232, 240, 0.78)';

  const rim = fgRgb
    ? `rgba(${fgRgb[0]}, ${fgRgb[1]}, ${fgRgb[2]}, 0.34)`
    : 'rgba(148, 163, 184, 0.34)';

  const glow = fgRgb
    ? `rgba(${fgRgb[0]}, ${fgRgb[1]}, ${fgRgb[2]}, 0.18)`
    : 'rgba(100, 116, 139, 0.14)';

  return {
    '--badge-tint': tint,
    '--badge-rim': rim,
    '--badge-glow': glow,
    '--badge-fg': fgHex,
  } as CSSProperties;
}
