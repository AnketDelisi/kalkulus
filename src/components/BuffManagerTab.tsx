import React, { useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { ChevronDown, ChevronRight, Minus, Plus, RotateCcw, Search, Trash2, Zap } from 'lucide-react';
import { useElectionStore } from '../store/useElectionStore';
import { estimateMultiplierFromPp } from '../engine/buffs';
import type { BuffEffectType, BuffUnitType, LocalBuffRule } from '../types/election';
import { REGION_ORDER_TURKEY } from '../utils/customProvinces';
import { normalizeTr } from '../utils/text';

const MULTIPLIER_PRESETS = [0.75, 0.9, 1.15, 1.35];

function formatMultiplier(m: number): string {
  return `${m.toFixed(2)}×`;
}

function computeBuffImpactPreview(
  currentSharePct: number | undefined,
  effectType: BuffEffectType,
  multiplier: number,
  bonusPp: number,
  isApplied: boolean
): { beforePct: number; afterPct: number; deltaPp: number } | null {
  if (currentSharePct === undefined || !Number.isFinite(currentSharePct)) return null;
  if (currentSharePct <= 0 && effectType === 'multiplier') return null;

  if (effectType === 'multiplier') {
    const m = Math.max(0.25, Math.min(4.0, Number(multiplier) || 1));
    if (Math.abs(m - 1) < 0.005) return null;
    if (isApplied) {
      const pAfter = Math.max(0.0001, Math.min(0.9999, currentSharePct / 100));
      const pBefore = (pAfter / m) / (pAfter / m + (1 - pAfter));
      const beforePct = pBefore * 100;
      const afterPct = currentSharePct;
      return { beforePct, afterPct, deltaPp: afterPct - beforePct };
    }
    const pBefore = Math.max(0.0001, Math.min(0.9999, currentSharePct / 100));
    const pAfter = (pBefore * m) / (pBefore * m + (1 - pBefore));
    const beforePct = currentSharePct;
    const afterPct = pAfter * 100;
    return { beforePct, afterPct, deltaPp: afterPct - beforePct };
  }

  const pp = Number(bonusPp) || 0;
  if (Math.abs(pp) < 0.05) return null;
  if (isApplied) {
    const beforePct = Math.max(0, Math.min(100, currentSharePct - pp));
    return { beforePct, afterPct: currentSharePct, deltaPp: currentSharePct - beforePct };
  }
  const afterPct = Math.max(0, Math.min(100, currentSharePct + pp));
  return { beforePct: currentSharePct, afterPct, deltaPp: afterPct - currentSharePct };
}

export const BuffManagerTab: React.FC = () => {
  const {
    lang,
    electionMode,
    parties,
    presCandidates,
    localBuffs,
    buffPreserveNational,
    projection,
    presidentialProjection,
    localProjection,
    addLocalBuff,
    updateLocalBuff,
    removeLocalBuff,
    toggleLocalBuff,
    setLocalBuffsEnabledForTarget,
    setBuffPreserveNational,
    resetLocalBuffsToDefault,
  } = useElectionStore(
    useShallow((s) => ({
      lang: s.lang,
      electionMode: s.electionMode,
      parties: s.parties,
      presCandidates: s.presCandidates,
      localBuffs: s.localBuffs,
      buffPreserveNational: s.buffPreserveNational,
      projection: s.projection,
      presidentialProjection: s.presidentialProjection,
      localProjection: s.localProjection,
      addLocalBuff: s.addLocalBuff,
      updateLocalBuff: s.updateLocalBuff,
      removeLocalBuff: s.removeLocalBuff,
      toggleLocalBuff: s.toggleLocalBuff,
      setLocalBuffsEnabledForTarget: s.setLocalBuffsEnabledForTarget,
      setBuffPreserveNational: s.setBuffPreserveNational,
      resetLocalBuffsToDefault: s.resetLocalBuffsToDefault,
    }))
  );

  const [unitType, setUnitType] = useState<BuffUnitType>('province');
  const [unitSearch, setUnitSearch] = useState('');
  const [selectedUnitId, setSelectedUnitId] = useState('34');
  const [targetId, setTargetId] = useState(() =>
    electionMode === 'presidential' ? presCandidates[0]?.id ?? '' : parties[0]?.id ?? ''
  );
  const [sourceId, setSourceId] = useState('');
  const [effectType, setEffectType] = useState<BuffEffectType>('multiplier');
  const [multiplier, setMultiplier] = useState(1.2);
  const [bonusPp, setBonusPp] = useState(3.5);
  const [label, setLabel] = useState('');

  // List filter & group collapse state
  const [filterQuery, setFilterQuery] = useState('');
  const [filterUnitType, setFilterUnitType] = useState<'all' | BuffUnitType>('all');
  const [filterTargetId, setFilterTargetId] = useState<string>('all');
  const [collapsedTargets, setCollapsedTargets] = useState<Record<string, boolean>>({});

  const entities = useMemo(
    () =>
      electionMode === 'presidential'
        ? presCandidates.map((c) => ({
            id: c.id,
            shortName: c.shortName,
            name: c.name,
            color: c.color,
          }))
        : parties.map((p) => ({
            id: p.id,
            shortName: p.shortName,
            name: p.fullName,
            color: p.color,
          })),
    [electionMode, parties, presCandidates]
  );

  const entityById = useMemo(() => {
    const map: Record<string, (typeof entities)[number]> = {};
    for (const e of entities) map[e.id] = e;
    return map;
  }, [entities]);

  const getUnitSharePct = (
    uType: BuffUnitType,
    uId: string,
    tId: string
  ): number | undefined => {
    if (uType === 'region') return undefined;
    if (electionMode === 'presidential') {
      if (uType === 'province') {
        return presidentialProjection.round1.provinceResults[uId]?.candidateShares[tId];
      }
      if (uType === 'ilce') {
        return presidentialProjection.round1.ilceResults[uId]?.candidateShares[tId];
      }
      return undefined;
    }
    if (electionMode === 'local') {
      if (uType === 'province') {
        return localProjection.provinceResults[uId]?.partyShares[tId];
      }
      if (uType === 'ilce') {
        return localProjection.ilceResults[uId]?.partyShares[tId];
      }
      return undefined;
    }
    if (uType === 'province') {
      return projection.provinceResults[uId]?.partyShares[tId];
    }
    if (uType === 'district') {
      return projection.districtResults[uId]?.partyShares[tId];
    }
    return projection.ilceResults[uId]?.partyShares[tId];
  };

  const unitOptions = useMemo(() => {
    const q = normalizeTr(unitSearch);
    if (unitType === 'region') {
      return REGION_ORDER_TURKEY.map((reg) => ({ id: reg, label: reg })).filter(
        (o) => !q || normalizeTr(o.label).includes(q)
      );
    }
    if (unitType === 'province') {
      const provs =
        electionMode === 'local'
          ? Object.values(localProjection.provinceResults)
          : electionMode === 'presidential'
          ? Object.values(presidentialProjection.round1.provinceResults)
          : Object.values(projection.provinceResults);
      return provs
        .map((p) => ({ id: p.id, label: `${p.plateCode} · ${p.name}` }))
        .filter((o) => !q || normalizeTr(o.label).includes(q))
        .sort((a, b) => a.label.localeCompare(b.label, 'tr'));
    }
    if (unitType === 'district' && electionMode === 'parliamentary') {
      return Object.values(projection.districtResults)
        .map((d) => ({ id: d.id, label: `${d.id} · ${d.name}` }))
        .filter((o) => !q || normalizeTr(o.label).includes(q))
        .sort((a, b) => a.label.localeCompare(b.label, 'tr'));
    }
    const ilceler =
      electionMode === 'local'
        ? Object.values(localProjection.ilceResults)
        : electionMode === 'presidential'
        ? Object.values(presidentialProjection.round1.ilceResults)
        : Object.values(projection.ilceResults);
    const provMap =
      electionMode === 'local'
        ? localProjection.provinceResults
        : electionMode === 'presidential'
        ? presidentialProjection.round1.provinceResults
        : projection.provinceResults;
    return ilceler
      .map((i) => ({
        id: i.id,
        label: `${i.name} (${provMap[i.ilId || '']?.name || i.ilId || ''})`,
      }))
      .filter((o) => !q || normalizeTr(o.label).includes(q))
      .sort((a, b) => a.label.localeCompare(b.label, 'tr'))
      .slice(0, 120);
  }, [unitType, unitSearch, electionMode, projection, presidentialProjection, localProjection]);

  const unitNameLookup = useMemo(() => {
    const map: Record<string, string> = {};
    for (const reg of REGION_ORDER_TURKEY) map[`region:${reg}`] = reg;
    const provMap =
      electionMode === 'local'
        ? localProjection.provinceResults
        : electionMode === 'presidential'
        ? presidentialProjection.round1.provinceResults
        : projection.provinceResults;
    const ilceMap =
      electionMode === 'local'
        ? localProjection.ilceResults
        : electionMode === 'presidential'
        ? presidentialProjection.round1.ilceResults
        : projection.ilceResults;
    for (const p of Object.values(provMap)) map[`province:${p.id}`] = `${p.plateCode} · ${p.name}`;
    for (const d of Object.values(projection.districtResults))
      map[`district:${d.id}`] = `${d.id} · ${d.name}`;
    for (const i of Object.values(ilceMap))
      map[`ilce:${i.id}`] = `${i.name} (${provMap[i.ilId]?.name || i.ilId})`;
    return map;
  }, [electionMode, projection, presidentialProjection, localProjection]);

  const effectiveUnitId = unitOptions.some((o) => o.id === selectedUnitId)
    ? selectedUnitId
    : unitOptions[0]?.id ?? '';
  const effectiveTargetId = entityById[targetId] ? targetId : entities[0]?.id ?? '';

  const addPreview = useMemo(() => {
    if (!effectiveUnitId || !effectiveTargetId) return null;
    const current = getUnitSharePct(unitType, effectiveUnitId, effectiveTargetId);
    return computeBuffImpactPreview(current, effectType, multiplier, bonusPp, false);
  }, [
    unitType,
    effectiveUnitId,
    effectiveTargetId,
    effectType,
    multiplier,
    bonusPp,
    electionMode,
    projection,
    presidentialProjection,
    localProjection,
  ]);

  const modeBuffs = useMemo(
    () => localBuffs.filter((b) => b.mode === electionMode),
    [localBuffs, electionMode]
  );

  const targetCounts = useMemo(() => {
    const map: Record<string, { total: number; enabled: number }> = {};
    for (const b of modeBuffs) {
      if (!map[b.targetId]) map[b.targetId] = { total: 0, enabled: 0 };
      map[b.targetId].total += 1;
      if (b.enabled) map[b.targetId].enabled += 1;
    }
    return map;
  }, [modeBuffs]);

  const partyChips = useMemo(
    () => entities.filter((e) => targetCounts[e.id]?.total > 0),
    [entities, targetCounts]
  );

  const filteredBuffs = useMemo(() => {
    const q = filterQuery.trim().toLocaleLowerCase('tr');
    return modeBuffs.filter((b) => {
      if (filterTargetId !== 'all' && b.targetId !== filterTargetId) return false;
      if (filterUnitType !== 'all' && b.unitType !== filterUnitType) return false;
      if (!q) return true;
      const unitLabel = (unitNameLookup[`${b.unitType}:${b.unitId}`] || b.unitId).toLocaleLowerCase('tr');
      const note = (b.label || '').toLocaleLowerCase('tr');
      const partyName = (entityById[b.targetId]?.shortName || b.targetId).toLocaleLowerCase('tr');
      return unitLabel.includes(q) || note.includes(q) || partyName.includes(q);
    });
  }, [modeBuffs, filterTargetId, filterUnitType, filterQuery, unitNameLookup, entityById]);

  const groupedBuffs = useMemo(() => {
    const byTarget: Record<string, LocalBuffRule[]> = {};
    for (const b of filteredBuffs) {
      if (!byTarget[b.targetId]) byTarget[b.targetId] = [];
      byTarget[b.targetId].push(b);
    }
    const order = entities.map((e) => e.id).filter((id) => byTarget[id]);
    for (const id of Object.keys(byTarget)) {
      if (!order.includes(id)) order.push(id);
    }
    return order.map((tId) => ({
      targetId: tId,
      entity: entityById[tId],
      rules: byTarget[tId],
    }));
  }, [filteredBuffs, entities, entityById]);

  const legacyPpBuffs = useMemo(
    () => modeBuffs.filter((b) => b.effectType !== 'multiplier'),
    [modeBuffs]
  );

  const handleConvertLegacyToMultipliers = () => {
    for (const b of legacyPpBuffs) {
      const baseShare = getUnitSharePct(b.unitType, b.unitId, b.targetId) ?? 20;
      const estimated = estimateMultiplierFromPp(b.bonusPp, baseShare);
      updateLocalBuff(b.id, {
        effectType: 'multiplier',
        multiplier: estimated,
        bonusPp: 0,
      });
    }
  };

  const isSubmitDisabled =
    !effectiveUnitId ||
    !effectiveTargetId ||
    (effectType === 'multiplier' ? Math.abs(multiplier - 1) < 0.005 : bonusPp === 0);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitDisabled) return;
    addLocalBuff({
      enabled: true,
      mode: electionMode,
      unitType,
      unitId: effectiveUnitId,
      targetId: effectiveTargetId,
      sourceId: sourceId && sourceId !== effectiveTargetId ? sourceId : null,
      effectType,
      multiplier: effectType === 'multiplier' ? Math.max(0.4, Math.min(2.5, multiplier)) : undefined,
      bonusPp: effectType === 'additive' ? Math.max(-30, Math.min(30, bonusPp)) : 0,
      label: label.trim() || undefined,
    });
    setLabel('');
  };

  const toggleGroupCollapsed = (tId: string) => {
    setCollapsedTargets((prev) => ({ ...prev, [tId]: !prev[tId] }));
  };

  return (
    <div className="space-y-4">
      <div className="bg-slate-50 border border-[#090A0F]/25 p-3 text-micro text-slate-700 space-y-2.5">
        <div className="flex items-start gap-2">
          <Zap className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <div className="font-bold text-[#090A0F]">
              {lang === 'tr'
                ? 'Yerel Güç — Oran Çarpanı & Bölgesel Etki'
                : 'Local Strength — Odds-Ratio Multiplier & Regional Cascade'}
            </div>
            <p className="mt-0.5 text-slate-600">
              {lang === 'tr'
                ? 'Bölge, il, seçim çevresi veya ilçe düzeyinde aday/lider etkisi ekleyin. Oran çarpanı parti büyüklüğüne göre ölçeklenir ve bölge → il → seçim çevresi → ilçe sırasıyla kilitli olmayan birimlere devreder.'
                : 'Apply candidate/leader effects at region, province, district, or ilce level. Odds-ratio multipliers scale with party size and cascade region → province → district → ilce.'}
            </p>
          </div>
        </div>

        <label className="flex items-start justify-between gap-3 pt-2 border-t border-[#090A0F]/15 cursor-pointer">
          <div>
            <div className="font-bold text-[#090A0F]">
              {lang === 'tr'
                ? 'Ulusal Hedefi Koru (Sıfır Toplamlı IPF)'
                : 'Preserve National Targets (Zero-Sum IPF)'}
            </div>
            <div className="text-[11px] text-slate-600 mt-0.5">
              {lang === 'tr'
                ? 'Aktifken yerel çarpanlar bölgesel avantajı korur; ancak Türkiye geneli oy oranları IPF dengelemesiyle sabit kalır.'
                : 'When enabled, boosted regions keep their relative multiplier advantage while national vote shares remain locked via IPF.'}
            </div>
          </div>
          <input
            type="checkbox"
            checked={buffPreserveNational}
            onChange={(e) => setBuffPreserveNational(e.target.checked)}
            className="accent-[#090A0F] w-4 h-4 mt-0.5 shrink-0"
          />
        </label>
      </div>

      {/* Add Form */}
      <form onSubmit={handleAdd} className="border border-[#090A0F] p-3 bg-white space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-micro font-bold uppercase tracking-wider text-[#090A0F]">
            {lang === 'tr' ? 'Yeni Yerel Güç Kuralı Ekle' : 'Add Local Strength Rule'}
          </div>
          <div className="inline-flex border border-[#090A0F] text-[10px] font-bold uppercase">
            <button
              type="button"
              onClick={() => setEffectType('multiplier')}
              className={`px-2 py-0.5 transition-colors ${
                effectType === 'multiplier'
                  ? 'bg-[#090A0F] text-white'
                  : 'bg-white text-[#090A0F] hover:bg-slate-100'
              }`}
            >
              {lang === 'tr' ? '× Çarpan' : '× Multiplier'}
            </button>
            <button
              type="button"
              onClick={() => setEffectType('additive')}
              className={`px-2 py-0.5 border-l border-[#090A0F] transition-colors ${
                effectType === 'additive'
                  ? 'bg-[#090A0F] text-white'
                  : 'bg-white text-[#090A0F] hover:bg-slate-100'
              }`}
            >
              {lang === 'tr' ? '± Puan' : '± Points'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
          <div className="sm:col-span-3">
            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
              {lang === 'tr' ? 'Birim Tipi' : 'Unit Level'}
            </label>
            <select
              value={unitType}
              onChange={(e) => {
                setUnitType(e.target.value as BuffUnitType);
                setUnitSearch('');
              }}
              className="w-full px-2 py-1.5 text-micro font-medium border border-[#090A0F]/40 bg-white"
            >
              <option value="region">{lang === 'tr' ? 'Bölge (7 Bölge)' : 'Region (7 Regions)'}</option>
              <option value="province">{lang === 'tr' ? 'İl' : 'Province'}</option>
              {electionMode === 'parliamentary' && (
                <option value="district">
                  {lang === 'tr' ? 'Seçim Çevresi' : 'Electoral District'}
                </option>
              )}
              <option value="ilce">{lang === 'tr' ? 'İlçe' : 'District (İlçe)'}</option>
            </select>
          </div>

          <div className="sm:col-span-5">
            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
              {lang === 'tr' ? 'Birim Ara & Seç' : 'Search & Select Unit'}
            </label>
            <div className="flex gap-1">
              {unitType !== 'region' && (
                <input
                  type="text"
                  value={unitSearch}
                  onChange={(e) => setUnitSearch(e.target.value)}
                  placeholder={lang === 'tr' ? 'Ara...' : 'Filter...'}
                  className="w-24 px-2 py-1.5 text-micro border border-[#090A0F]/30 bg-slate-50"
                />
              )}
              <select
                value={effectiveUnitId}
                onChange={(e) => setSelectedUnitId(e.target.value)}
                className="flex-1 min-w-0 px-2 py-1.5 text-micro font-medium border border-[#090A0F]/40 bg-white"
              >
                {unitOptions.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="sm:col-span-2">
            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
              {electionMode === 'presidential'
                ? lang === 'tr'
                  ? 'Aday'
                  : 'Candidate'
                : lang === 'tr'
                ? 'Parti'
                : 'Party'}
            </label>
            <select
              value={effectiveTargetId}
              onChange={(e) => setTargetId(e.target.value)}
              className="w-full px-2 py-1.5 text-micro font-bold border border-[#090A0F]/40 bg-white"
            >
              {entities.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.shortName}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
              {lang === 'tr' ? 'Kaynak' : 'Source'}
            </label>
            <select
              value={sourceId}
              onChange={(e) => setSourceId(e.target.value)}
              className="w-full px-1.5 py-1.5 text-micro border border-[#090A0F]/40 bg-white"
            >
              <option value="">{lang === 'tr' ? 'Orantılı' : 'Prop.'}</option>
              {entities
                .filter((e) => e.id !== effectiveTargetId)
                .map((e) => (
                  <option key={e.id} value={e.id}>
                    ← {e.shortName}
                  </option>
                ))}
            </select>
          </div>
        </div>

        {effectType === 'multiplier' ? (
          <div className="flex flex-wrap items-center gap-2.5 pt-1 border-t border-slate-200">
            <span className="text-[10px] font-bold uppercase text-slate-500 shrink-0">
              {lang === 'tr' ? 'Çarpan' : 'Multiplier'}
            </span>
            <input
              type="range"
              min={0.5}
              max={2.0}
              step={0.05}
              value={Math.max(0.5, Math.min(2.0, multiplier))}
              onChange={(e) => setMultiplier(parseFloat(e.target.value))}
              className="flex-1 min-w-[120px] accent-[#090A0F]"
            />
            <span className="w-14 text-right text-micro font-mono font-bold text-[#090A0F]">
              {formatMultiplier(multiplier)}
            </span>
            <div className="flex items-center gap-1">
              {MULTIPLIER_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setMultiplier(preset)}
                  className={`px-1.5 py-0.5 text-[10px] font-mono font-bold border transition-colors ${
                    Math.abs(multiplier - preset) < 0.005
                      ? 'bg-[#090A0F] text-white border-[#090A0F]'
                      : 'bg-white text-[#090A0F] border-[#090A0F]/35 hover:bg-slate-100'
                  }`}
                >
                  {formatMultiplier(preset)}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2 pt-1 border-t border-slate-200">
            <span className="text-[10px] font-bold uppercase text-slate-500">
              {lang === 'tr' ? 'Etki (±pp)' : 'Bonus (±pp)'}
            </span>
            <input
              type="number"
              step={0.5}
              min={-30}
              max={30}
              value={bonusPp}
              onChange={(e) => setBonusPp(parseFloat(e.target.value) || 0)}
              className="w-20 px-2 py-1 text-micro font-mono font-bold text-right border border-[#090A0F]/40 bg-white"
            />
            <span className="text-[10px] font-mono text-slate-500">pp</span>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder={
              lang === 'tr'
                ? 'Açıklama (ör. Karadeniz bölgesel rüzgarı)'
                : 'Optional note'
            }
            className="flex-1 min-w-[160px] px-2.5 py-1.5 text-micro border border-[#090A0F]/30 bg-white"
          />
          {addPreview && (
            <span
              className={`px-2 py-1 text-[10px] font-mono font-bold border shrink-0 ${
                addPreview.deltaPp >= 0
                  ? 'bg-emerald-50 border-emerald-700/30 text-emerald-800'
                  : 'bg-rose-50 border-rose-700/30 text-rose-800'
              }`}
            >
              {lang === 'tr' ? 'Önizleme: ' : 'Preview: '}
              %{addPreview.beforePct.toFixed(1)} → %{addPreview.afterPct.toFixed(1)} (
              {addPreview.deltaPp >= 0 ? '+' : ''}
              {addPreview.deltaPp.toFixed(1)}pp)
            </span>
          )}
          <button
            type="submit"
            disabled={isSubmitDisabled}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-micro font-bold bg-[#090A0F] text-white hover:bg-[#090A0F]/85 disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{lang === 'tr' ? 'Kural Ekle' : 'Add Rule'}</span>
          </button>
        </div>
      </form>

      {/* Active Rules List */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-micro font-bold text-[#090A0F]">
          <span>
            {lang === 'tr' ? 'Tanımlı Yerel Güç Kuralları' : 'Configured Local Strength Rules'} (
            {filteredBuffs.length}
            {filteredBuffs.length !== modeBuffs.length ? ` / ${modeBuffs.length}` : ''})
          </span>
          <div className="flex items-center gap-1.5">
            {legacyPpBuffs.length > 0 && (
              <button
                type="button"
                onClick={handleConvertLegacyToMultipliers}
                className="px-2 py-0.5 text-[10px] font-bold border border-[#090A0F] bg-white text-[#090A0F] hover:bg-[#090A0F] hover:text-white transition-colors"
              >
                {lang === 'tr'
                  ? `±pp → × Çevir (${legacyPpBuffs.length})`
                  : `Convert ±pp → × (${legacyPpBuffs.length})`}
              </button>
            )}
            <button
              type="button"
              onClick={resetLocalBuffsToDefault}
              className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold border border-[#090A0F]/40 bg-white text-[#090A0F] hover:border-[#090A0F] hover:bg-slate-100 transition-colors"
              title={
                lang === 'tr'
                  ? 'Bu modun yerel güç kurallarını varsayılana döndür'
                  : "Reset this mode's buff rules to default"
              }
            >
              <RotateCcw className="w-3 h-3" />
              <span>{lang === 'tr' ? 'Varsayılana Dön' : 'Reset Defaults'}</span>
            </button>
          </div>
        </div>

        {/* Search + Unit Level Filter + Party Chips */}
        {modeBuffs.length > 0 && (
          <div className="space-y-2 border border-[#090A0F]/20 bg-slate-50/70 p-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[160px]">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={filterQuery}
                  onChange={(e) => setFilterQuery(e.target.value)}
                  placeholder={lang === 'tr' ? 'İl, ilçe veya not ara...' : 'Search unit or note...'}
                  className="w-full pl-7 pr-2 py-1 text-micro border border-[#090A0F]/30 bg-white focus:outline-none focus:border-[#090A0F]"
                />
              </div>
              <div className="inline-flex border border-[#090A0F]/40 bg-white text-[10px] font-bold uppercase">
                {(
                  [
                    ['all', lang === 'tr' ? 'Tümü' : 'All'],
                    ['region', lang === 'tr' ? 'Bölge' : 'Reg'],
                    ['province', lang === 'tr' ? 'İl' : 'Prov'],
                    ...(electionMode === 'parliamentary'
                      ? [['district', lang === 'tr' ? 'Çevre' : 'Dist'] as const]
                      : []),
                    ['ilce', lang === 'tr' ? 'İlçe' : 'İlçe'],
                  ] as const
                ).map(([k, lbl], idx) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setFilterUnitType(k as 'all' | BuffUnitType)}
                    className={`px-2 py-1 transition-colors ${
                      idx > 0 ? 'border-l border-[#090A0F]/25' : ''
                    } ${
                      filterUnitType === k
                        ? 'bg-[#090A0F] text-white'
                        : 'text-[#090A0F] hover:bg-slate-100'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            {partyChips.length > 1 && (
              <div className="flex flex-wrap gap-1">
                <button
                  type="button"
                  onClick={() => setFilterTargetId('all')}
                  className={`px-2 py-0.5 text-[10px] font-bold border transition-colors ${
                    filterTargetId === 'all'
                      ? 'bg-[#090A0F] text-white border-[#090A0F]'
                      : 'bg-white text-[#090A0F] border-[#090A0F]/30 hover:bg-slate-100'
                  }`}
                >
                  {lang === 'tr' ? 'Tümü' : 'All'} ({modeBuffs.length})
                </button>
                {partyChips.map((e) => {
                  const counts = targetCounts[e.id];
                  const active = filterTargetId === e.id;
                  return (
                    <button
                      key={e.id}
                      type="button"
                      onClick={() => setFilterTargetId(active ? 'all' : e.id)}
                      className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold border transition-colors ${
                        active
                          ? 'bg-[#090A0F] text-white border-[#090A0F]'
                          : 'bg-white text-[#090A0F] border-[#090A0F]/30 hover:bg-slate-100'
                      }`}
                    >
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: e.color }}
                      />
                      <span>{e.shortName}</span>
                      <span className="font-mono opacity-75">
                        {counts.enabled}/{counts.total}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {modeBuffs.length === 0 ? (
          <div className="border border-dashed border-slate-300 p-4 text-center text-micro text-slate-500">
            {lang === 'tr'
              ? 'Bu seçim modu için henüz yerel güç kuralı eklenmedi.'
              : 'No local strength rules defined for this election mode yet.'}
          </div>
        ) : groupedBuffs.length === 0 ? (
          <div className="border border-dashed border-slate-300 p-4 text-center text-micro text-slate-500">
            {lang === 'tr'
              ? 'Filtreye uyan kural bulunamadı.'
              : 'No rules match the current filter.'}
          </div>
        ) : (
          <div className="space-y-2">
            {groupedBuffs.map((group) => {
              const isCollapsed = Boolean(collapsedTargets[group.targetId]);
              const counts = targetCounts[group.targetId] || {
                total: group.rules.length,
                enabled: group.rules.filter((r) => r.enabled).length,
              };
              const allEnabled = counts.enabled === counts.total;

              return (
                <div key={group.targetId} className="border border-[#090A0F]/35 bg-white">
                  <div className="px-2.5 py-1.5 bg-slate-50 border-b border-[#090A0F]/15 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => toggleGroupCollapsed(group.targetId)}
                      className="flex items-center gap-2 min-w-0 text-left hover:opacity-80"
                    >
                      {isCollapsed ? (
                        <ChevronRight className="w-3.5 h-3.5 text-[#090A0F] shrink-0" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5 text-[#090A0F] shrink-0" />
                      )}
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: group.entity?.color || '#64748b' }}
                      />
                      <span className="text-micro font-bold text-[#090A0F] truncate">
                        {group.entity?.shortName || group.targetId}
                      </span>
                      <span className="text-[10px] font-mono font-bold text-slate-500">
                        {counts.enabled}/{counts.total}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setLocalBuffsEnabledForTarget(electionMode, group.targetId, !allEnabled)
                      }
                      className="px-2 py-0.5 text-[10px] font-bold border border-[#090A0F]/35 bg-white text-[#090A0F] hover:border-[#090A0F] hover:bg-slate-100 shrink-0 transition-colors"
                    >
                      {allEnabled
                        ? lang === 'tr'
                          ? 'Tümünü Kapat'
                          : 'Disable All'
                        : lang === 'tr'
                        ? 'Tümünü Aç'
                        : 'Enable All'}
                    </button>
                  </div>

                  {!isCollapsed && (
                    <div className="divide-y divide-slate-200">
                      {group.rules.map((b) => {
                        const target = entityById[b.targetId];
                        const source = b.sourceId ? entityById[b.sourceId] : null;
                        const isMult = b.effectType === 'multiplier';
                        const unitLabel =
                          unitNameLookup[`${b.unitType}:${b.unitId}`] || `${b.unitType}:${b.unitId}`;
                        const currentPct = getUnitSharePct(b.unitType, b.unitId, b.targetId);
                        const preview = computeBuffImpactPreview(
                          currentPct,
                          isMult ? 'multiplier' : 'additive',
                          b.multiplier ?? 1,
                          b.bonusPp,
                          b.enabled
                        );

                        return (
                          <div
                            key={b.id}
                            className={`px-3 py-2 flex items-center justify-between gap-2 ${
                              b.enabled ? '' : 'opacity-55 bg-slate-50'
                            }`}
                          >
                            <label className="flex items-center gap-2.5 min-w-0 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={b.enabled}
                                onChange={() => toggleLocalBuff(b.id)}
                                className="accent-[#090A0F] w-3.5 h-3.5 shrink-0"
                              />
                              <div className="min-w-0">
                                <div className="text-micro font-bold text-[#090A0F] truncate flex items-center gap-1.5 flex-wrap">
                                  {b.unitType === 'region' && (
                                    <span className="px-1 py-0.2 text-[9px] font-bold uppercase tracking-wider bg-[#090A0F] text-white shrink-0">
                                      {lang === 'tr' ? 'BÖLGE' : 'REG'}
                                    </span>
                                  )}
                                  <span className="truncate">
                                    {unitLabel}
                                    {source ? (
                                      <span className="font-normal text-slate-500">
                                        {' '}
                                        ← {source.shortName}
                                      </span>
                                    ) : null}
                                  </span>
                                  {preview && (
                                    <span
                                      className={`text-[10px] font-mono font-semibold px-1 py-0.2 border shrink-0 ${
                                        preview.deltaPp >= 0
                                          ? 'bg-emerald-50/70 border-emerald-700/25 text-emerald-800'
                                          : 'bg-rose-50/70 border-rose-700/25 text-rose-800'
                                      }`}
                                    >
                                      %{preview.beforePct.toFixed(1)}→%{preview.afterPct.toFixed(1)} (
                                      {preview.deltaPp >= 0 ? '+' : ''}
                                      {preview.deltaPp.toFixed(1)})
                                    </span>
                                  )}
                                </div>
                                {b.label && (
                                  <div className="text-[11px] text-slate-500 truncate">
                                    {b.label}
                                  </div>
                                )}
                              </div>
                            </label>

                            <div className="flex items-center gap-1.5 shrink-0">
                              {isMult ? (
                                (() => {
                                  const m = Math.max(0.4, Math.min(2.5, b.multiplier ?? 1));
                                  const stepMult = (delta: number) => {
                                    const nextVal = Math.max(
                                      0.4,
                                      Math.min(2.5, Math.round((m + delta) * 20) / 20)
                                    );
                                    updateLocalBuff(b.id, { multiplier: nextVal });
                                  };
                                  const isBoost = m > 1.001;
                                  const isDebuff = m < 0.999;
                                  const fillWidthPct = isBoost
                                    ? Math.min(50, ((m - 1) / 1.5) * 50)
                                    : isDebuff
                                    ? Math.min(50, ((1 - m) / 0.6) * 50)
                                    : 0;
                                  return (
                                    <div className="flex items-center gap-1.5">
                                      <input
                                        type="range"
                                        min={0.4}
                                        max={2.5}
                                        step={0.05}
                                        value={m}
                                        onChange={(e) =>
                                          updateLocalBuff(b.id, {
                                            multiplier: Math.max(
                                              0.4,
                                              Math.min(2.5, parseFloat(e.target.value))
                                            ),
                                          })
                                        }
                                        className="hidden sm:block w-24 accent-[#090A0F] cursor-pointer"
                                        aria-label={
                                          lang === 'tr' ? 'Çarpan kaydırıcı' : 'Multiplier slider'
                                        }
                                      />
                                      <div className="flex items-center border border-[#090A0F]/40 bg-white">
                                        <button
                                          type="button"
                                          onClick={() => stepMult(-0.05)}
                                          disabled={m <= 0.4}
                                          className="px-1.5 py-1 text-[#090A0F] hover:bg-slate-100 disabled:opacity-35 disabled:cursor-not-allowed"
                                          aria-label="Decrease multiplier"
                                        >
                                          <Minus className="w-3 h-3" />
                                        </button>
                                        <div className="w-[54px] px-1 pt-0.5 pb-1 text-center border-x border-[#090A0F]/20">
                                          <div className="text-[11px] font-mono font-bold leading-none text-[#090A0F]">
                                            {formatMultiplier(m)}
                                          </div>
                                          <div className="relative h-1 w-full bg-slate-200 mt-1 overflow-hidden">
                                            <div className="absolute left-1/2 top-0 bottom-0 w-px bg-[#090A0F]/50 z-10" />
                                            {fillWidthPct > 0 && (
                                              <div
                                                className="absolute top-0 bottom-0"
                                                style={{
                                                  left: isBoost ? '50%' : `${50 - fillWidthPct}%`,
                                                  width: `${fillWidthPct}%`,
                                                  backgroundColor: isBoost
                                                    ? target?.color || '#090A0F'
                                                    : '#64748b',
                                                }}
                                              />
                                            )}
                                          </div>
                                        </div>
                                        <button
                                          type="button"
                                          onClick={() => stepMult(0.05)}
                                          disabled={m >= 2.5}
                                          className="px-1.5 py-1 text-[#090A0F] hover:bg-slate-100 disabled:opacity-35 disabled:cursor-not-allowed"
                                          aria-label="Increase multiplier"
                                        >
                                          <Plus className="w-3 h-3" />
                                        </button>
                                      </div>
                                    </div>
                                  );
                                })()
                              ) : (
                                (() => {
                                  const pp = Math.max(-30, Math.min(30, b.bonusPp));
                                  const stepPp = (delta: number) => {
                                    const nextVal = Math.max(
                                      -30,
                                      Math.min(30, Math.round((pp + delta) * 2) / 2)
                                    );
                                    updateLocalBuff(b.id, { bonusPp: nextVal });
                                  };
                                  return (
                                    <div className="flex items-center border border-[#090A0F]/40 bg-white">
                                      <button
                                        type="button"
                                        onClick={() => stepPp(-0.5)}
                                        disabled={pp <= -30}
                                        className="px-1.5 py-1 text-[#090A0F] hover:bg-slate-100 disabled:opacity-35 disabled:cursor-not-allowed"
                                        aria-label="Decrease points"
                                      >
                                        <Minus className="w-3 h-3" />
                                      </button>
                                      <span className="w-[54px] px-1 py-1 text-[11px] font-mono font-bold text-center border-x border-[#090A0F]/20 text-[#090A0F]">
                                        {pp > 0 ? `+${pp.toFixed(1)}` : pp.toFixed(1)}pp
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => stepPp(0.5)}
                                        disabled={pp >= 30}
                                        className="px-1.5 py-1 text-[#090A0F] hover:bg-slate-100 disabled:opacity-35 disabled:cursor-not-allowed"
                                        aria-label="Increase points"
                                      >
                                        <Plus className="w-3 h-3" />
                                      </button>
                                    </div>
                                  );
                                })()
                              )}
                              <button
                                type="button"
                                onClick={() => removeLocalBuff(b.id)}
                                className="p-1 text-slate-400 hover:text-rose-600"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
