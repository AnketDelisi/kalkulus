import type { CustomSelection } from '../store/storeTypes';
import type {
  ComputedElectionProjection,
  ComputedLocalProjection,
  ComputedPresidentialProjection,
  ElectionMode,
  PartyConfig,
  PresidentialCandidateConfig,
  PresidentialRoundView,
} from '../types/election';
import {
  computeLocalSelectionSummary,
  computeParliamentarySelectionSummary,
  computePresidentialSelectionSummary,
  hasCustomSelection,
} from './customSelection';

export const KALKULUS_AUTOSAVE_KEY = 'kalkulus:autosave:v2';
export const KALKULUS_AUTOSAVE_ENABLED_KEY = 'kalkulus:autosave_enabled';
export const KALKULUS_SLOTS_KEY = 'kalkulus:slots:v1';
export const KALKULUS_THEME_KEY = 'kalkulus:theme';

export interface SavedScenarioSlot {
  id: string;
  name: string;
  electionMode: ElectionMode;
  savedAt: string;
  json: string;
}

function getStorage(): Storage | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

export function saveAutoSaveDraft(json: string): void {
  const s = getStorage();
  if (!s) return;
  try {
    s.setItem(KALKULUS_AUTOSAVE_KEY, json);
  } catch {
    // Ignore quota / private browsing errors
  }
}

export function loadAutoSaveDraft(): string | null {
  const s = getStorage();
  if (!s) return null;
  try {
    return s.getItem(KALKULUS_AUTOSAVE_KEY);
  } catch {
    return null;
  }
}

export function clearAutoSaveDraft(): void {
  const s = getStorage();
  if (!s) return;
  try {
    s.removeItem(KALKULUS_AUTOSAVE_KEY);
  } catch {
    // Ignore
  }
}

export function loadAutoSaveEnabled(): boolean {
  const s = getStorage();
  if (!s) return true;
  try {
    return s.getItem(KALKULUS_AUTOSAVE_ENABLED_KEY) !== 'false';
  } catch {
    return true;
  }
}

export function saveAutoSaveEnabled(enabled: boolean): void {
  const s = getStorage();
  if (s) {
    try {
      s.setItem(KALKULUS_AUTOSAVE_ENABLED_KEY, enabled ? 'true' : 'false');
    } catch {
      // Ignore
    }
  }
  if (!enabled) {
    clearAutoSaveDraft();
  }
}

export function loadSavedScenarioSlots(): SavedScenarioSlot[] {
  const s = getStorage();
  if (!s) return [];
  try {
    const raw = s.getItem(KALKULUS_SLOTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedScenarioSlot[]) : [];
  } catch {
    return [];
  }
}

export function saveNamedScenarioSlot(
  name: string,
  electionMode: ElectionMode,
  json: string
): SavedScenarioSlot[] {
  const s = getStorage();
  const cleanName = name.trim() || `Senaryo ${new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}`;
  const slot: SavedScenarioSlot = {
    id: `slot-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: cleanName,
    electionMode,
    savedAt: new Date().toISOString(),
    json,
  };
  const next = [slot, ...loadSavedScenarioSlots()].slice(0, 25);
  if (s) {
    try {
      s.setItem(KALKULUS_SLOTS_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota errors
    }
  }
  return next;
}

export function deleteSavedScenarioSlot(id: string): SavedScenarioSlot[] {
  const s = getStorage();
  const next = loadSavedScenarioSlots().filter((slot) => slot.id !== id);
  if (s) {
    try {
      s.setItem(KALKULUS_SLOTS_KEY, JSON.stringify(next));
    } catch {
      // Ignore
    }
  }
  return next;
}

export function loadSavedTheme(): 'light' | 'dark' {
  const s = getStorage();
  try {
    const saved = s?.getItem(KALKULUS_THEME_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
    if (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches
    ) {
      return 'dark';
    }
    return 'light';
  } catch {
    return 'light';
  }
}

export function saveThemePreference(theme: 'light' | 'dark'): void {
  const s = getStorage();
  if (!s) return;
  try {
    s.setItem(KALKULUS_THEME_KEY, theme);
  } catch {
    // Ignore
  }
}

function csvCell(val: string | number): string {
  const s = String(val);
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function buildParliamentaryCsv(
  projection: ComputedElectionProjection,
  parties: PartyConfig[]
): { csv: string; filename: string } {
  const nonOther = parties.filter((p) => !p.isOther);
  const districtCount = Object.keys(projection.districtResults).length || 87;
  const headers = [
    'BolgeKodu',
    'SecimCevresi',
    'MV_Sayisi',
    'Secmen',
    'Katilim_Pct',
    'Gecerli_Oy',
    ...nonOther.map((p) => `${p.shortName}_Pct`),
    ...nonOther.map((p) => `${p.shortName}_MV`),
  ];
  const rows = Object.values(projection.districtResults).map((d) => [
    d.id,
    csvCell(d.name),
    d.mpCount,
    d.registeredVoters,
    d.turnout.toFixed(2),
    d.totalValidVotes,
    ...nonOther.map((p) => (d.partyShares[p.id] || 0).toFixed(2)),
    ...nonOther.map((p) => d.partySeats[p.id] || 0),
  ]);
  return {
    csv: [headers.join(','), ...rows.map((r) => r.join(','))].join('\n'),
    filename: `kalkulus-${districtCount}-bolge-sonuclar.csv`,
  };
}

export function buildPresidentialCsv(
  presidentialProjection: ComputedPresidentialProjection,
  candidates: PresidentialCandidateConfig[],
  roundView: PresidentialRoundView
): { csv: string; filename: string } {
  const effectiveRound = presidentialProjection.decidedInRound === 2 ? roundView : 'round1';
  const roundData =
    effectiveRound === 'round2' ? presidentialProjection.round2 : presidentialProjection.round1;
  const cands = candidates.filter((c) =>
    effectiveRound === 'round2'
      ? presidentialProjection.topTwoCandidateIds.includes(c.id)
      : !c.isOther
  );
  const headers = [
    'Plaka',
    'Il',
    'Secmen',
    'Katilim_Pct',
    'Gecerli_Oy',
    'Kazanan',
    ...cands.map((c) => `${c.shortName}_Pct`),
    ...cands.map((c) => `${c.shortName}_Oy`),
  ];
  const candNameMap = Object.fromEntries(candidates.map((c) => [c.id, c.shortName]));
  const rows = Object.values(roundData.provinceResults)
    .sort((a, b) => (a.plateCode ?? 0) - (b.plateCode ?? 0))
    .map((p) => [
      p.id,
      csvCell(p.name),
      p.registeredVoters,
      p.turnout.toFixed(2),
      p.validVotes,
      csvCell(candNameMap[p.leadingCandidateId] || p.leadingCandidateId),
      ...cands.map((c) => (p.candidateShares[c.id] || 0).toFixed(2)),
      ...cands.map((c) => Math.round(p.candidateVotes[c.id] || 0)),
    ]);
  return {
    csv: [headers.join(','), ...rows.map((r) => r.join(','))].join('\n'),
    filename: `kalkulus-cb-${effectiveRound === 'round2' ? 'tur2' : 'tur1'}-il-sonuclar.csv`,
  };
}

export function buildLocalCsv(
  localProjection: ComputedLocalProjection,
  parties: PartyConfig[]
): { csv: string; filename: string } {
  const nonOther = parties.filter((p) => !p.isOther);
  const partyNameMap = Object.fromEntries(parties.map((p) => [p.id, p.shortName]));
  const headers = [
    'Plaka',
    'Il',
    'Buyuksehir',
    'Secmen',
    'Katilim_Pct',
    'Gecerli_Oy',
    'Kazanan',
    ...nonOther.map((p) => `${p.shortName}_Pct`),
  ];
  const rows = Object.values(localProjection.provinceResults)
    .sort((a, b) => a.plateCode - b.plateCode)
    .map((p) => [
      p.id,
      csvCell(p.name),
      p.isBuyuksehir ? 'Evet' : 'Hayir',
      p.registeredVoters,
      p.turnout.toFixed(2),
      p.validVotes,
      csvCell(partyNameMap[p.winnerPartyId] || p.winnerPartyId),
      ...nonOther.map((party) => (p.partyShares[party.id] || 0).toFixed(2)),
    ]);
  return {
    csv: [headers.join(','), ...rows.map((r) => r.join(','))].join('\n'),
    filename: `kalkulus-yerel-il-sonuclar.csv`,
  };
}

export function buildCustomSelectionCsv(params: {
  customSelection: CustomSelection;
  electionMode: ElectionMode;
  projection: ComputedElectionProjection;
  baselineProjection: ComputedElectionProjection;
  presidentialProjection: ComputedPresidentialProjection;
  localProjection: ComputedLocalProjection;
  parties: PartyConfig[];
  presCandidates: PresidentialCandidateConfig[];
  roundView: PresidentialRoundView;
}): { csv: string; filename: string } | null {
  const { customSelection, electionMode, parties, presCandidates, roundView } = params;
  if (!hasCustomSelection(customSelection)) return null;

  if (electionMode === 'presidential') {
    const sum = computePresidentialSelectionSummary({
      selection: customSelection,
      presidentialProjection: params.presidentialProjection,
      candidates: presCandidates,
      parlIlceResults: params.projection.ilceResults,
      parlDistrictResults: params.projection.districtResults,
      lang: 'tr',
    });
    const isR2 = params.presidentialProjection.decidedInRound === 2 && roundView === 'round2';
    const r = isR2 ? sum.round2 : sum.round1;
    const headers = ['Secim', 'Aday', 'Oy_Pct', 'Oy_Sayisi', 'Il_Kazanilan', 'Ilce_Kazanilan'];
    const rows = presCandidates.map((c) => [
      csvCell(sum.label),
      csvCell(c.shortName),
      (r.candidateShares[c.id] || 0).toFixed(2),
      Math.round(r.candidateVotes[c.id] || 0),
      r.provincesWon[c.id] || 0,
      r.ilcelerWon[c.id] || 0,
    ]);
    return {
      csv: [headers.join(','), ...rows.map((x) => x.join(','))].join('\n'),
      filename: 'kalkulus-ozel-secim-cb.csv',
    };
  }

  if (electionMode === 'local') {
    const sum = computeLocalSelectionSummary({
      selection: customSelection,
      localProjection: params.localProjection,
      parties,
      parlIlceResults: params.projection.ilceResults,
      parlDistrictResults: params.projection.districtResults,
      lang: 'tr',
    });
    const headers = ['Secim', 'Parti', 'Oy_Pct', 'Oy_Sayisi', 'Il_Bel', 'Ilce_Bel'];
    const rows = parties.map((p) => [
      csvCell(sum.label),
      csvCell(p.shortName),
      (sum.partyShares[p.id] || 0).toFixed(2),
      Math.round(sum.partyVotes[p.id] || 0),
      sum.provincesWon[p.id] || 0,
      sum.ilcelerWon[p.id] || 0,
    ]);
    return {
      csv: [headers.join(','), ...rows.map((x) => x.join(','))].join('\n'),
      filename: 'kalkulus-ozel-secim-yerel.csv',
    };
  }

  const sum = computeParliamentarySelectionSummary({
    selection: customSelection,
    projection: params.projection,
    baselineProjection: params.baselineProjection,
    parties,
    lang: 'tr',
  });
  const headers = ['Secim', 'Parti', 'Oy_Pct', 'Oy_Sayisi', sum.seatsPartial ? 'MV_Kismi' : 'MV'];
  const rows = parties.map((p) => [
    csvCell(sum.label),
    csvCell(p.shortName),
    (sum.partyShares[p.id] || 0).toFixed(2),
    Math.round(sum.partyVotes[p.id] || 0),
    sum.hasExactSeats ? sum.partySeats[p.id] || 0 : '',
  ]);
  return {
    csv: [headers.join(','), ...rows.map((x) => x.join(','))].join('\n'),
    filename: 'kalkulus-ozel-secim-genel.csv',
  };
}
