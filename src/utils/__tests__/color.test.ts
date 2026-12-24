import { describe, expect, it } from 'vitest';
import {
  findSimilarColorEntry,
  getBattlegroundMarginColor,
  getColorDistance,
  getContrastTextColor,
  getDivergingSwingColor,
  getDynamicPartyBoxTheme,
  getPartyHeatmapColor,
  hexToHsv,
  hsvToHex,
  interpolateHex,
  normalizeHex,
} from '../color';

describe('Color utilities & map scales', () => {
  it('interpolates hex colors cleanly at 0, 0.5, and 1', () => {
    expect(interpolateHex('#000000', '#FFFFFF', 0)).toBe('#000000');
    expect(interpolateHex('#000000', '#FFFFFF', 1)).toBe('#FFFFFF');
    expect(interpolateHex('#000000', '#FFFFFF', 0.5)).toBe('#808080');
  });

  it('produces distinct battleground margin colors from toss-up to safe', () => {
    const tossup = getBattlegroundMarginColor(0.5);
    const competitive = getBattlegroundMarginColor(3.5);
    const safe = getBattlegroundMarginColor(25);
    expect(tossup).not.toBe(competitive);
    expect(competitive).not.toBe(safe);
    expect(safe).toBe('#1E293B');
  });

  it('produces diverging swing colors centered on #F1F5F9', () => {
    expect(getDivergingSwingColor(0.05)).toBe('#F1F5F9');
    expect(getDivergingSwingColor(6)).not.toBe(getDivergingSwingColor(-6));
  });

  it('produces sequential party heatmap colors from #F1F5F9 to partyHex', () => {
    expect(getPartyHeatmapColor('#ED1C24', 0)).toBe('#F1F5F9');
    expect(getPartyHeatmapColor('#ED1C24', 50)).toBe('#ED1C24');
  });

  it('picks high-contrast ink for light and dark backgrounds', () => {
    expect(getContrastTextColor('#090A0F')).toBe('#FFFFFF');
    expect(getContrastTextColor('#FDE047')).toBe('#090A0F');
  });

  it('builds party box themes with crisp white ink on saturated colors and dark ink on pale colors', () => {
    expect(getDynamicPartyBoxTheme('YENI', '#ED1C24')).toEqual({
      bg: '#ED1C24',
      fg: '#FFFFFF',
      border: '#ED1C24',
    });
    expect(getDynamicPartyBoxTheme('IYI', '#0EA5E9')).toEqual({
      bg: '#0EA5E9',
      fg: '#FFFFFF',
      border: '#0EA5E9',
    });
    expect(getDynamicPartyBoxTheme('AKP', '#F59300')).toEqual({
      bg: '#F59300',
      fg: '#FFFFFF',
      border: '#F59300',
    });
    expect(getDynamicPartyBoxTheme('DARK', '#090A0F')).toEqual({
      bg: '#090A0F',
      fg: '#FFFFFF',
      border: '#090A0F',
    });
    expect(getDynamicPartyBoxTheme('YELLOW', '#FDE047')).toEqual({
      bg: '#FDE047',
      fg: '#090A0F',
      border: '#FDE047',
    });
    expect(getDynamicPartyBoxTheme('WHITE', '#FFFFFF')).toEqual({
      bg: '#FFFFFF',
      fg: '#090A0F',
      border: '#FFFFFF',
    });
  });

  it('normalizes short and full hex values and rejects invalid inputs', () => {
    expect(normalizeHex('f0a')).toBe('#FF00AA');
    expect(normalizeHex(' #090a0f ')).toBe('#090A0F');
    expect(normalizeHex('#1234')).toBeNull();
    expect(normalizeHex('not-hex')).toBeNull();
  });

  it('roundtrips hex <-> HSV cleanly for primary and neutral tones', () => {
    const samples = ['#FF0000', '#00FF00', '#0000FF', '#F59300', '#090A0F', '#FFFFFF'];
    for (const hex of samples) {
      const hsv = hexToHsv(hex);
      expect(hsvToHex(hsv.h, hsv.s, hsv.v)).toBe(hex);
    }
  });

  it('measures perceptual color distances and flags nearby competing party colors', () => {
    expect(getColorDistance('#ED1C24', '#ED1C24')).toBe(0);
    const closeDist = getColorDistance('#ED1C24', '#EB1E28');
    const farDist = getColorDistance('#ED1C24', '#0EA5E9');
    expect(closeDist).toBeLessThan(45);
    expect(farDist).toBeGreaterThan(150);

    const entries = [
      { id: 'CHP', label: 'CHP', color: '#F25F5C' },
      { id: 'IYI', label: 'İYİ', color: '#0EA5E9' },
    ];
    const collision = findSimilarColorEntry('#F45E5A', entries);
    expect(collision?.id).toBe('CHP');
    expect(findSimilarColorEntry('#F45E5A', entries, 'CHP')).toBeNull();
    expect(findSimilarColorEntry('#14804A', entries)).toBeNull();
  });
});
