import React, { useEffect, useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import {
  AlertTriangle,
  ArrowRightLeft,
  Layers,
  Map as MapIcon,
  Paintbrush,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Split,
  Trash2,
  X,
} from 'lucide-react';
import { getCachedBaseline, getCachedLocalBaseline } from '../data/baselineCache';
import { useElectionStore } from '../store/useElectionStore';
import type { CustomDistrictSpec, CustomMapConfig, CustomProvinceDef } from '../types/election';
import {
  CUSTOM_PROVINCE_MERGE_PRESETS,
  CUSTOM_PROVINCE_PRESETS,
  FULL_TURKEY_MAP_PRESETS,
  applyCustomMapToBaseline,
  apportionProvinceSeatsToDistricts,
  computeMpReapportionmentDiff,
  getNextCustomProvincePlate,
  hasCustomMapChanges,
  reconcileCustomProvincesOnSave,
  validateCustomProvinceDraft,
} from '../utils/customProvinces';
import { formatInt } from '../utils/format';

export type CustomProvincesModalTab = 'provinces' | 'districts' | 'presets';
export type CustomProvinceActionMode = 'create' | 'reassign';

interface CustomProvincesModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialIlceIds?: string[];
  initialName?: string;
  initialAction?: CustomProvinceActionMode;
  onCreatedFromSelection?: () => void;
  onStartDistrictBrush?: () => void;
}

function foldTr(s: string): string {
  return s
    .replace(/İ/g, 'i')
    .replace(/I/g, 'i')
    .toLowerCase()
    .replace(/\u0307/g, '')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .trim();
}

export const CustomProvincesModal: React.FC<CustomProvincesModalProps> = ({
  isOpen,
  onClose,
  initialIlceIds,
  initialName,
  initialAction = 'create',
  onCreatedFromSelection,
  onStartDistrictBrush,
}) => {
  const {
    lang,
    activeArchiveId,
    electionMode,
    baselineId,
    localBaselineId,
    customBaseline,
    customProvinces,
    ilceReassignments,
    customDistrictSplits,
    autoSplitLargeProvinces,
    dhondtMode,
    setDHondtMode,
    addCustomProvince,
    updateCustomProvince,
    removeCustomProvince,
    reassignIlcesToProvince,
    setProvinceDistrictSplit,
    setAutoSplitLargeProvinces,
    applyFullTurkeyMapPreset,
    clearCustomProvinces,
  } = useElectionStore(
    useShallow((s) => ({
      lang: s.lang,
      activeArchiveId: s.activeArchiveId,
      electionMode: s.electionMode,
      baselineId: s.baselineId,
      localBaselineId: s.localBaselineId,
      customBaseline: s.customBaseline,
      customProvinces: s.customProvinces,
      ilceReassignments: s.ilceReassignments,
      customDistrictSplits: s.customDistrictSplits,
      autoSplitLargeProvinces: s.autoSplitLargeProvinces,
      dhondtMode: s.dhondtMode,
      setDHondtMode: s.setDHondtMode,
      addCustomProvince: s.addCustomProvince,
      updateCustomProvince: s.updateCustomProvince,
      removeCustomProvince: s.removeCustomProvince,
      reassignIlcesToProvince: s.reassignIlcesToProvince,
      setProvinceDistrictSplit: s.setProvinceDistrictSplit,
      setAutoSplitLargeProvinces: s.setAutoSplitLargeProvinces,
      applyFullTurkeyMapPreset: s.applyFullTurkeyMapPreset,
      clearCustomProvinces: s.clearCustomProvinces,
    }))
  );

  const [tab, setTab] = useState<CustomProvincesModalTab>('provinces');
  const [actionMode, setActionMode] = useState<CustomProvinceActionMode>('create');
  const [targetExistingIlId, setTargetExistingIlId] = useState<string>('01');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [selectedIlceIds, setSelectedIlceIds] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Manual Electoral Districts editor state
  const [splitProvId, setSplitProvId] = useState<string>('34');
  const [draftDistricts, setDraftDistricts] = useState<CustomDistrictSpec[]>([]);

  const baseline = useMemo(
    () =>
      activeArchiveId && customBaseline
        ? customBaseline
        : electionMode === 'local'
        ? getCachedLocalBaseline(localBaselineId)
        : getCachedBaseline(baselineId, customBaseline),
    [activeArchiveId, electionMode, baselineId, localBaselineId, customBaseline]
  );
  const isModern81 = baseline.provinces.length === 81;

  const currentMapConfig: CustomMapConfig = useMemo(
    () => ({
      customProvinces,
      ilceReassignments,
      customDistrictSplits,
      autoSplitLargeProvinces,
    }),
    [customProvinces, ilceReassignments, customDistrictSplits, autoSplitLargeProvinces]
  );

  const hasAnyChanges = hasCustomMapChanges(currentMapConfig);

  const resolvedBaseline = useMemo(
    () => applyCustomMapToBaseline(baseline, currentMapConfig),
    [baseline, currentMapConfig]
  );

  const provById = useMemo(
    () => new Map(baseline.provinces.map((p) => [p.id, p])),
    [baseline.provinces]
  );
  const ilceById = useMemo(
    () => new Map(baseline.ilceler.map((i) => [i.id, i])),
    [baseline.ilceler]
  );

  const ilceIdsByProv = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const ilce of baseline.ilceler) {
      if (!m.has(ilce.ilId)) m.set(ilce.ilId, []);
      m.get(ilce.ilId)!.push(ilce.id);
    }
    return m;
  }, [baseline.ilceler]);

  const votersByOrigProv = useMemo(() => {
    const m = new Map<string, number>();
    for (const ilce of baseline.ilceler) {
      m.set(ilce.ilId, (m.get(ilce.ilId) || 0) + ilce.registeredVoters);
    }
    return m;
  }, [baseline.ilceler]);

  // Sync prefilled ilçeler & action mode whenever modal opens
  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg(null);
    setQuery('');
    setTab('provinces');
    setActionMode(initialAction);
    if (initialIlceIds && initialIlceIds.length > 0) {
      const filtered = Array.from(new Set(initialIlceIds)).filter((id) => ilceById.has(id));
      setEditingId(null);
      setSelectedIlceIds(filtered);
      const firstIlce = filtered[0] ? ilceById.get(filtered[0]) : undefined;
      setName(initialName?.trim() || (firstIlce ? firstIlce.name : ''));
      if (firstIlce && initialAction === 'reassign') {
        const otherProv = baseline.provinces.find((p) => p.id !== firstIlce.ilId);
        if (otherProv) setTargetExistingIlId(otherProv.id);
      }
    } else {
      setEditingId(null);
      setSelectedIlceIds([]);
      setName('');
    }
  }, [isOpen, initialIlceIds, initialName, initialAction, ilceById, baseline.provinces]);

  // Sync splitProvId & draftDistricts when opening Districts tab or changing province
  const activeProvList = useMemo(
    () => [...resolvedBaseline.provinces].sort((a, b) => a.plateCode - b.plateCode),
    [resolvedBaseline.provinces]
  );

  useEffect(() => {
    if (!isOpen || tab !== 'districts') return;
    const validProv = activeProvList.find((p) => p.id === splitProvId) ?? activeProvList[0];
    if (!validProv) return;
    if (validProv.id !== splitProvId) setSplitProvId(validProv.id);
    const pIlces = resolvedBaseline.ilceler.filter((i) => i.ilId === validProv.id);
    const dists = resolvedBaseline.districts.filter((d) => d.ilId === validProv.id);
    setDraftDistricts(
      dists.map((d) => ({
        id: d.id,
        name: d.name,
        ilceIds: pIlces.filter((i) => i.districtId === d.id).map((i) => i.id),
      }))
    );
  }, [isOpen, tab, splitProvId, activeProvList, resolvedBaseline]);

  // Close on Escape
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const claimedByOtherMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const cp of customProvinces) {
      if (cp.id === editingId) continue;
      for (const id of cp.ilceIds) m.set(id, cp.name);
    }
    return m;
  }, [customProvinces, editingId]);

  const searchProvinceMatches = useMemo(() => {
    const q = foldTr(query);
    if (!q) return [];
    const selectedSet = new Set(selectedIlceIds);
    const out: {
      id: string;
      name: string;
      plateCode: number;
      totalIlces: number;
      availableIds: string[];
      allSelected: boolean;
      voters: number;
      isCustom: boolean;
    }[] = [];

    for (const cp of customProvinces) {
      if (cp.id === editingId) continue;
      const plate = String(cp.plateCode).padStart(2, '0');
      if (foldTr(cp.name).includes(q) || plate === q || String(cp.plateCode) === q) {
        const voters = cp.ilceIds.reduce(
          (sum, id) => sum + (ilceById.get(id)?.registeredVoters || 0),
          0
        );
        out.push({
          id: cp.id,
          name: cp.name,
          plateCode: cp.plateCode,
          totalIlces: cp.ilceIds.length,
          availableIds: cp.ilceIds,
          allSelected: cp.ilceIds.length > 0 && cp.ilceIds.every((id) => selectedSet.has(id)),
          voters,
          isCustom: true,
        });
      }
    }

    for (const prov of baseline.provinces) {
      const plate = String(prov.plateCode).padStart(2, '0');
      if (foldTr(prov.name).includes(q) || plate === q || String(prov.plateCode) === q) {
        const allIds = ilceIdsByProv.get(prov.id) || [];
        out.push({
          id: prov.id,
          name: prov.name,
          plateCode: prov.plateCode,
          totalIlces: allIds.length,
          availableIds: allIds,
          allSelected: allIds.length > 0 && allIds.every((id) => selectedSet.has(id)),
          voters: votersByOrigProv.get(prov.id) || 0,
          isCustom: false,
        });
        if (out.length >= 8) break;
      }
    }
    return out;
  }, [query, customProvinces, editingId, ilceById, baseline.provinces, ilceIdsByProv, votersByOrigProv, selectedIlceIds]);

  const collapsedChips = useMemo(() => {
    const selectedSet = new Set(selectedIlceIds);
    const consumed = new Set<string>();
    const chips: Array<
      | { kind: 'custom_prov'; provId: string; plateCode: number; label: string; ilceIds: string[] }
      | { kind: 'whole_prov'; provId: string; label: string; ilceIds: string[] }
      | { kind: 'ilce'; ilceId: string; label: string; provName?: string }
    > = [];

    for (const cp of customProvinces) {
      if (cp.id === editingId) continue;
      if (cp.ilceIds.length > 0 && cp.ilceIds.every((id) => selectedSet.has(id))) {
        chips.push({
          kind: 'custom_prov',
          provId: cp.id,
          plateCode: cp.plateCode,
          label: cp.name,
          ilceIds: cp.ilceIds,
        });
        for (const id of cp.ilceIds) consumed.add(id);
      }
    }

    const byProv = new Map<string, string[]>();
    for (const id of selectedIlceIds) {
      if (consumed.has(id)) continue;
      const ilce = ilceById.get(id);
      if (!ilce) continue;
      if (!byProv.has(ilce.ilId)) byProv.set(ilce.ilId, []);
      byProv.get(ilce.ilId)!.push(id);
    }
    for (const [provId, ids] of byProv.entries()) {
      const prov = provById.get(provId);
      const totalForProv = ilceIdsByProv.get(provId) || [];
      if (
        totalForProv.length > 0 &&
        totalForProv.length === ids.length &&
        totalForProv.every((id) => selectedSet.has(id))
      ) {
        chips.push({
          kind: 'whole_prov',
          provId,
          label: prov?.name || provId,
          ilceIds: totalForProv,
        });
      } else {
        for (const id of ids) {
          const i = ilceById.get(id);
          chips.push({
            kind: 'ilce',
            ilceId: id,
            label: i?.name || id,
            provName: prov?.name,
          });
        }
      }
    }
    return chips;
  }, [selectedIlceIds, customProvinces, editingId, ilceById, provById, ilceIdsByProv]);

  const searchResults = useMemo(() => {
    const q = foldTr(query);
    if (!q) return [];
    const selectedSet = new Set(selectedIlceIds);
    const matches: {
      id: string;
      name: string;
      provName: string;
      voters: number;
      claimedBy?: string;
      selected: boolean;
    }[] = [];
    for (const ilce of baseline.ilceler) {
      const prov = provById.get(ilce.ilId);
      const pName = prov?.name || ilce.ilId;
      if (foldTr(ilce.name).includes(q) || foldTr(pName).includes(q)) {
        matches.push({
          id: ilce.id,
          name: ilce.name,
          provName: pName,
          voters: ilce.registeredVoters,
          claimedBy: claimedByOtherMap.get(ilce.id),
          selected: selectedSet.has(ilce.id),
        });
        if (matches.length >= 24) break;
      }
    }
    return matches;
  }, [query, baseline.ilceler, provById, claimedByOtherMap, selectedIlceIds]);

  const diff = useMemo(
    () => computeMpReapportionmentDiff(baseline, currentMapConfig),
    [baseline, currentMapConfig]
  );

  const nextPlate = editingId
    ? customProvinces.find((c) => c.id === editingId)?.plateCode ??
      getNextCustomProvincePlate(customProvinces)
    : getNextCustomProvincePlate(customProvinces);

  const draftPreview = useMemo(() => {
    if (selectedIlceIds.length === 0) return null;
    if (actionMode === 'reassign') {
      const nextReassign = { ...ilceReassignments };
      const moveSet = new Set(selectedIlceIds);
      const nextCp = customProvinces
        .map((cp) => {
          const rem = cp.ilceIds.filter((id) => !moveSet.has(id));
          return rem.length === 0 ? null : { ...cp, ilceIds: rem };
        })
        .filter((cp): cp is CustomProvinceDef => cp !== null);
      for (const id of moveSet) {
        if (ilceById.get(id)?.ilId === targetExistingIlId) delete nextReassign[id];
        else nextReassign[id] = targetExistingIlId;
      }
      const pDiff = computeMpReapportionmentDiff(baseline, {
        ...currentMapConfig,
        customProvinces: nextCp,
        ilceReassignments: nextReassign,
      });
      return { row: pDiff.allRows.find((r) => r.id === targetExistingIlId) };
    }
    const cleanName = name.trim();
    if (!cleanName) return null;
    const check = validateCustomProvinceDraft(baseline, customProvinces, {
      name: cleanName,
      ilceIds: selectedIlceIds,
    });
    if (!check.ok) return null;
    const draftDef: CustomProvinceDef = {
      id: editingId ?? String(nextPlate),
      plateCode: nextPlate,
      name: cleanName,
      ilceIds: selectedIlceIds,
      merkezIlceId: selectedIlceIds[0],
    };
    const nextList = reconcileCustomProvincesOnSave(
      customProvinces,
      draftDef,
      editingId ?? undefined
    );
    const previewDiff = computeMpReapportionmentDiff(baseline, {
      ...currentMapConfig,
      customProvinces: nextList,
    });
    return { row: previewDiff.allRows.find((r) => r.id === draftDef.id) };
  }, [
    actionMode,
    targetExistingIlId,
    ilceReassignments,
    ilceById,
    baseline,
    customProvinces,
    currentMapConfig,
    name,
    selectedIlceIds,
    editingId,
    nextPlate,
  ]);

  const toggleIlce = (id: string) => {
    setErrorMsg(null);
    setSelectedIlceIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleWholeProvince = (provIlceIds: string[], allCurrentlySelected: boolean) => {
    setErrorMsg(null);
    if (allCurrentlySelected) {
      const removeSet = new Set(provIlceIds);
      setSelectedIlceIds((prev) => prev.filter((x) => !removeSet.has(x)));
    } else {
      setSelectedIlceIds((prev) => Array.from(new Set([...prev, ...provIlceIds])));
    }
  };

  const applyMergePreset = (preset: (typeof CUSTOM_PROVINCE_MERGE_PRESETS)[number]) => {
    const ilceIds: string[] = [];
    for (const pId of preset.sourceProvinceIds) {
      const ids = ilceIdsByProv.get(pId) || [];
      for (const id of ids) ilceIds.push(id);
    }
    setActionMode('create');
    setEditingId(null);
    setName(preset.name);
    setSelectedIlceIds(ilceIds);
    setErrorMsg(null);
  };

  const applyPreset = (preset: (typeof CUSTOM_PROVINCE_PRESETS)[number]) => {
    const validIds = preset.ilceIds.filter((id) => ilceById.has(id));
    setActionMode('create');
    setEditingId(null);
    setName(preset.name);
    setSelectedIlceIds(validIds);
    setErrorMsg(null);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedIlceIds.length === 0) {
      setErrorMsg(
        lang === 'tr' ? 'En az bir ilçe seçmelisiniz.' : 'Please select at least one ilçe.'
      );
      return;
    }

    if (actionMode === 'reassign') {
      reassignIlcesToProvince(targetExistingIlId, Array.from(new Set(selectedIlceIds)));
      if (initialIlceIds && initialIlceIds.length > 0 && onCreatedFromSelection) {
        onCreatedFromSelection();
      }
      setSelectedIlceIds([]);
      setQuery('');
      setErrorMsg(null);
      return;
    }

    const check = validateCustomProvinceDraft(
      baseline,
      customProvinces,
      { name, ilceIds: selectedIlceIds },
      editingId ?? undefined
    );
    if (!check.ok) {
      setErrorMsg(lang === 'tr' ? check.errorTr || '' : check.errorEn || '');
      return;
    }

    const cleanName = name.trim();
    if (editingId) {
      updateCustomProvince(editingId, {
        name: cleanName,
        ilceIds: Array.from(new Set(selectedIlceIds)),
        merkezIlceId: selectedIlceIds[0],
      });
    } else {
      const plateCode = getNextCustomProvincePlate(customProvinces);
      addCustomProvince({
        id: String(plateCode),
        plateCode,
        name: cleanName,
        ilceIds: Array.from(new Set(selectedIlceIds)),
        merkezIlceId: selectedIlceIds[0],
      });
      if (initialIlceIds && initialIlceIds.length > 0 && onCreatedFromSelection) {
        onCreatedFromSelection();
      }
    }

    setEditingId(null);
    setName('');
    setSelectedIlceIds([]);
    setQuery('');
    setErrorMsg(null);
  };

  const handleStartEdit = (cp: CustomProvinceDef) => {
    setTab('provinces');
    setActionMode('create');
    setEditingId(cp.id);
    setName(cp.name);
    setSelectedIlceIds([...cp.ilceIds]);
    setQuery('');
    setErrorMsg(null);
  };

  // Manual district editor helpers
  const splitProvObj = activeProvList.find((p) => p.id === splitProvId);
  const splitProvIlces = useMemo(
    () =>
      resolvedBaseline.ilceler
        .filter((i) => i.ilId === splitProvId)
        .sort((a, b) => a.name.localeCompare(b.name, 'tr')),
    [resolvedBaseline.ilceler, splitProvId]
  );
  const splitProvSeats = useMemo(() => {
    const row = diff.allRows.find((r) => r.id === splitProvId);
    return row?.afterMp ?? 1;
  }, [diff.allRows, splitProvId]);
  const draftDistSeats = useMemo(() => {
    const votersById = new Map(splitProvIlces.map((i) => [i.id, i.registeredVoters]));
    return apportionProvinceSeatsToDistricts(
      draftDistricts.map((d) => ({
        id: d.id,
        voters: d.ilceIds.reduce((s, id) => s + (votersById.get(id) || 0), 0),
      })),
      splitProvSeats
    );
  }, [draftDistricts, splitProvIlces, splitProvSeats]);

  const assignIlceToDraftDist = (ilceId: string, targetDistIdx: number) => {
    setDraftDistricts((prev) =>
      prev.map((d, idx) => {
        const filtered = d.ilceIds.filter((x) => x !== ilceId);
        return idx === targetDistIdx
          ? { ...d, ilceIds: [...filtered, ilceId] }
          : { ...d, ilceIds: filtered };
      })
    );
  };

  const addDraftDistrict = () => {
    if (!splitProvObj) return;
    const nextIdx = draftDistricts.length + 1;
    setDraftDistricts((prev) => [
      ...prev,
      {
        id: `${splitProvObj.id}-${nextIdx}`,
        name: `${splitProvObj.name} ${nextIdx}. Bölge`,
        ilceIds: [],
      },
    ]);
  };

  const removeDraftDistrict = (idx: number) => {
    if (draftDistricts.length <= 1) return;
    setDraftDistricts((prev) => {
      const removed = prev[idx];
      const kept = prev.filter((_, i) => i !== idx);
      // Move orphaned ilçeler into the first remaining district
      kept[0] = {
        ...kept[0],
        ilceIds: [...kept[0].ilceIds, ...removed.ilceIds],
      };
      return kept;
    });
  };

  const reassignmentCount = Object.keys(ilceReassignments).length;
  const manualSplitCount = Object.keys(customDistrictSplits).length;

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={lang === 'tr' ? 'İl & Seçim Çevresi Düzenleyici' : 'Redistricting Studio'}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white border-[1.5px] border-[#090A0F] w-full max-w-5xl max-h-[90vh] flex flex-col shadow-[6px_6px_0px_#090A0F]">
        {/* Header */}
        <div className="studio-dark-surface px-4 py-3 border-b-[1.5px] border-[#090A0F] bg-[#090A0F] text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Layers className="w-4 h-4 text-amber-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="text-heading font-bold truncate">
                {lang === 'tr' ? 'İl & Seçim Çevresi Düzenleyici' : 'Redistricting & Custom Map'}
              </h2>
              <p className="text-[11px] text-slate-300 truncate">
                {lang === 'tr'
                  ? `${diff.totalProvinces} il · ${resolvedBaseline.districts.length} seçim çevresi · ${diff.totalSeats} MV (YSK formülü)`
                  : `${diff.totalProvinces} provinces · ${resolvedBaseline.districts.length} districts · ${diff.totalSeats} MPs (YSK formula)`}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {electionMode === 'parliamentary' && onStartDistrictBrush && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onStartDistrictBrush();
                }}
                className="px-2.5 py-1.5 border border-white/30 bg-white text-[#090A0F] text-micro font-bold inline-flex items-center gap-1.5 hover:bg-slate-200 transition-colors"
                title={
                  lang === 'tr'
                    ? 'Haritada ilçeleri tıklayarak seçim çevrelerine boya'
                    : 'Paint ilçeler directly into constituencies on the map'
                }
              >
                <Paintbrush className="w-3.5 h-3.5" />
                <span>{lang === 'tr' ? 'Haritada Boya' : 'Paint on Map'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 border border-white/25 hover:bg-white hover:text-[#090A0F] transition-colors shrink-0"
              aria-label={lang === 'tr' ? 'Kapat' : 'Close'}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="px-4 border-b-[1.5px] border-[#090A0F] bg-slate-50 flex items-center gap-1 overflow-x-auto">
          {(
            [
              ['provinces', lang === 'tr' ? 'İller (Oluştur / Birleştir)' : 'Provinces (Split / Merge)', Layers],
              ['districts', lang === 'tr' ? 'Seçim Çevreleri' : 'Electoral Districts', Split],
              ['presets', lang === 'tr' ? 'Hazır Haritalar' : 'Map Presets', MapIcon],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-3 py-2 text-micro font-bold inline-flex items-center gap-1.5 border-b-2 transition-colors whitespace-nowrap ${
                tab === id
                  ? 'border-[#090A0F] text-[#090A0F] bg-white'
                  : 'border-transparent text-slate-500 hover:text-[#090A0F]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left: Active Tab Content */}
          <div className="lg:col-span-7 flex flex-col gap-3">
            {tab === 'provinces' && (
              <form onSubmit={handleSave} className="flex flex-col gap-3">
                <div className="border-[1.5px] border-[#090A0F] bg-white p-3 space-y-3">
                  {/* Action Mode Toggle */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="inline-flex border border-[#090A0F] text-micro font-bold">
                      <button
                        type="button"
                        onClick={() => {
                          setActionMode('create');
                          setErrorMsg(null);
                        }}
                        className={`px-2.5 py-1 inline-flex items-center gap-1 transition-colors ${
                          actionMode === 'create'
                            ? 'bg-[#090A0F] text-white'
                            : 'bg-white text-[#090A0F] hover:bg-slate-100'
                        }`}
                      >
                        <Plus className="w-3 h-3" />
                        <span>{lang === 'tr' ? 'Yeni İl Oluştur' : 'New Province'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setActionMode('reassign');
                          setEditingId(null);
                          setErrorMsg(null);
                        }}
                        className={`px-2.5 py-1 border-l border-[#090A0F] inline-flex items-center gap-1 transition-colors ${
                          actionMode === 'reassign'
                            ? 'bg-[#090A0F] text-white'
                            : 'bg-white text-[#090A0F] hover:bg-slate-100'
                        }`}
                      >
                        <ArrowRightLeft className="w-3 h-3" />
                        <span>{lang === 'tr' ? 'Mevcut İle Ekle' : 'Merge into Existing'}</span>
                      </button>
                    </div>
                    {draftPreview?.row && (
                      <span className="px-2 py-0.5 bg-[#090A0F] text-white font-mono text-[11px] font-bold">
                        {formatInt(draftPreview.row.voters, lang)}{' '}
                        {lang === 'tr' ? 'seçmen' : 'voters'} · {draftPreview.row.afterMp} MV
                      </span>
                    )}
                  </div>

                  {actionMode === 'create' ? (
                    <div className="grid grid-cols-12 gap-2">
                      <div className="col-span-3 sm:col-span-2">
                        <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1">
                          {lang === 'tr' ? 'Plaka' : 'Plate'}
                        </label>
                        <div className="px-2 py-1.5 border border-[#090A0F] bg-slate-100 font-mono font-bold text-body text-center">
                          {String(nextPlate).padStart(2, '0')}
                        </div>
                      </div>
                      <div className="col-span-9 sm:col-span-10">
                        <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1">
                          {lang === 'tr' ? 'İl Adı' : 'Province Name'}
                        </label>
                        <input
                          type="text"
                          value={name}
                          onChange={(e) => {
                            setName(e.target.value);
                            setErrorMsg(null);
                          }}
                          placeholder={
                            lang === 'tr'
                              ? 'Örn. Tarsus, Gebze, Batı Karadeniz...'
                              : 'e.g. Tarsus, Gebze, Bolu–Düzce...'
                          }
                          className="w-full studio-input border-[#090A0F] px-2.5 py-1.5 text-body font-bold text-[#090A0F]"
                        />
                      </div>
                    </div>
                  ) : (
                    <div>
                      <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1">
                        {lang === 'tr'
                          ? 'Hedef Mevcut İl (Plakası korunur)'
                          : 'Target Existing Province (Keeps its plate)'}
                      </label>
                      <select
                        value={targetExistingIlId}
                        onChange={(e) => setTargetExistingIlId(e.target.value)}
                        className="w-full studio-input border-[#090A0F] px-2.5 py-1.5 text-body font-bold text-[#090A0F] cursor-pointer"
                      >
                        {[...baseline.provinces]
                          .sort((a, b) => a.plateCode - b.plateCode)
                          .map((p) => (
                            <option key={p.id} value={p.id}>
                              {String(p.plateCode).padStart(2, '0')} · {p.name}
                            </option>
                          ))}
                      </select>
                    </div>
                  )}

                  {/* Searchable Province + İlçe Picker */}
                  <div>
                    <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1">
                      {lang === 'tr' ? 'İl veya İlçe Ara ve Ekle' : 'Search & Add Province or İlçe'}
                    </label>
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder={
                          lang === 'tr'
                            ? 'İl veya ilçe adı yazın (örn. Tarsus, Bayburt, Gebze)...'
                            : 'Type province or ilçe (e.g. Tarsus, Bayburt, Gebze)...'
                        }
                        className="w-full studio-input border-[#090A0F] pl-8 pr-3 py-1.5 text-micro"
                      />
                    </div>

                    {(searchProvinceMatches.length > 0 || searchResults.length > 0) && (
                      <div className="mt-1 max-h-48 overflow-y-auto border border-[#090A0F] bg-white divide-y divide-slate-200">
                        {searchProvinceMatches.map((pm) => (
                          <button
                            key={`wp-${pm.isCustom ? 'c-' : ''}${pm.id}`}
                            type="button"
                            onClick={() => toggleWholeProvince(pm.availableIds, pm.allSelected)}
                            className={`w-full px-2.5 py-1.5 flex items-center justify-between text-left text-micro transition-colors ${
                              pm.allSelected
                                ? 'bg-[#090A0F] text-white'
                                : 'bg-slate-50 hover:bg-slate-200 text-[#090A0F]'
                            }`}
                          >
                            <div className="min-w-0">
                              <span className="font-mono text-[10px] mr-1.5 opacity-75">
                                {String(pm.plateCode).padStart(2, '0')}
                              </span>
                              <span className="font-bold">{pm.name}</span>
                              <span
                                className={`ml-1.5 text-[10px] font-mono ${
                                  pm.allSelected ? 'text-amber-300' : 'text-slate-600'
                                }`}
                              >
                                {pm.isCustom
                                  ? lang === 'tr'
                                    ? `(Özel il · ${pm.totalIlces})`
                                    : `(Custom · ${pm.totalIlces})`
                                  : lang === 'tr'
                                  ? `(Tüm il · ${pm.totalIlces})`
                                  : `(Whole prov · ${pm.totalIlces})`}
                              </span>
                            </div>
                            <span className="font-mono text-[10px] shrink-0 ml-2">
                              {formatInt(pm.voters, lang)} {pm.allSelected ? '✓' : '+ALL'}
                            </span>
                          </button>
                        ))}
                        {searchResults.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => toggleIlce(item.id)}
                            className={`w-full px-2.5 py-1.5 flex items-center justify-between text-left text-micro transition-colors ${
                              item.selected
                                ? 'bg-[#090A0F] text-white'
                                : 'hover:bg-slate-100 text-[#090A0F]'
                            }`}
                          >
                            <div className="min-w-0">
                              <span className="font-bold">{item.name}</span>
                              <span
                                className={`ml-1.5 text-[10px] ${
                                  item.selected ? 'text-slate-300' : 'text-slate-500'
                                }`}
                              >
                                {item.provName}
                              </span>
                              {item.claimedBy && (
                                <span
                                  className={`ml-1.5 text-[10px] font-mono ${
                                    item.selected ? 'text-amber-300' : 'text-amber-700'
                                  }`}
                                >
                                  ({item.claimedBy})
                                </span>
                              )}
                            </div>
                            <span className="font-mono text-[10px] shrink-0 ml-2">
                              {formatInt(item.voters, lang)} {item.selected ? '✓' : '+'}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Selected Chips */}
                  <div>
                    <div className="text-[10px] font-mono uppercase text-slate-500 mb-1">
                      {lang === 'tr'
                        ? `Seçili İlçeler (${selectedIlceIds.length})`
                        : `Selected İlçeler (${selectedIlceIds.length})`}
                    </div>
                    {selectedIlceIds.length === 0 ? (
                      <p className="text-micro text-slate-500 border border-dashed border-slate-300 px-2.5 py-2 bg-slate-50">
                        {lang === 'tr'
                          ? 'Yukarıdan il veya ilçe arayın, hazır şablon seçin veya Çoklu Seçim’den gelin.'
                          : 'Search provinces/ilçeler above, pick a preset, or open from Multi-Select.'}
                      </p>
                    ) : (
                      <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                        {collapsedChips.map((chip) =>
                          chip.kind === 'custom_prov' ? (
                            <button
                              key={`cp-chip-${chip.provId}`}
                              type="button"
                              onClick={() => toggleWholeProvince(chip.ilceIds, true)}
                              className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#090A0F] text-white text-micro font-bold border border-[#090A0F] hover:bg-slate-800"
                            >
                              <span className="font-mono text-[10px] opacity-75">
                                {String(chip.plateCode).padStart(2, '0')}
                              </span>
                              <span>{chip.label}</span>
                              <span className="text-[10px] text-amber-300 font-mono">
                                ({chip.ilceIds.length})
                              </span>
                              <X className="w-3 h-3" />
                            </button>
                          ) : chip.kind === 'whole_prov' ? (
                            <button
                              key={`wp-chip-${chip.provId}`}
                              type="button"
                              onClick={() => toggleWholeProvince(chip.ilceIds, true)}
                              className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#090A0F] text-white text-micro font-bold border border-[#090A0F] hover:bg-slate-800"
                            >
                              <span>{chip.label}</span>
                              <span className="text-[10px] text-amber-300 font-mono">
                                ({lang === 'tr' ? `Tüm il · ${chip.ilceIds.length}` : `All · ${chip.ilceIds.length}`})
                              </span>
                              <X className="w-3 h-3" />
                            </button>
                          ) : (
                            <button
                              key={chip.ilceId}
                              type="button"
                              onClick={() => toggleIlce(chip.ilceId)}
                              className="inline-flex items-center gap-1 px-2 py-0.5 bg-white text-[#090A0F] text-micro font-bold border border-[#090A0F] hover:bg-slate-100"
                            >
                              <span>{chip.label}</span>
                              {chip.provName && (
                                <span className="text-[10px] text-slate-500 font-normal">
                                  ({chip.provName})
                                </span>
                              )}
                              <X className="w-3 h-3" />
                            </button>
                          )
                        )}
                      </div>
                    )}
                  </div>

                  {errorMsg && (
                    <div className="flex items-start gap-2 px-2.5 py-2 bg-rose-50 border border-rose-700 text-rose-800 text-micro font-medium">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span>{errorMsg}</span>
                    </div>
                  )}

                  <div className="flex items-center justify-end gap-2 pt-1">
                    {editingId && actionMode === 'create' && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(null);
                          setName('');
                          setSelectedIlceIds([]);
                          setErrorMsg(null);
                        }}
                        className="studio-btn px-3 py-1.5 text-micro font-bold"
                      >
                        {lang === 'tr' ? 'İptal' : 'Cancel'}
                      </button>
                    )}
                    <button
                      type="submit"
                      className="px-3 py-1.5 bg-[#090A0F] text-white border-[1.5px] border-[#090A0F] text-micro font-bold inline-flex items-center gap-1.5 hover:bg-slate-800 transition-colors"
                    >
                      {actionMode === 'reassign' ? (
                        <>
                          <ArrowRightLeft className="w-3.5 h-3.5" />
                          <span>
                            {lang === 'tr'
                              ? `${provById.get(targetExistingIlId)?.name || ''} İline Aktar`
                              : `Move to ${provById.get(targetExistingIlId)?.name || ''}`}
                          </span>
                        </>
                      ) : (
                        <>
                          <Plus className="w-3.5 h-3.5" />
                          <span>
                            {editingId
                              ? lang === 'tr'
                                ? 'Değişiklikleri Kaydet'
                                : 'Save Changes'
                              : lang === 'tr'
                              ? `İli Oluştur ve ${diff.totalSeats} MV Hesapla`
                              : `Create & Recalc ${diff.totalSeats} MPs`}
                          </span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* Quick Chips (modern 81-province layouts) */}
                {isModern81 && (
                <div className="border border-[#090A0F] bg-slate-50 p-3 space-y-2.5">
                  <div>
                    <div className="eyebrow mb-1.5">
                      {lang === 'tr' ? 'BİRLEŞTİRME ŞABLONLARI (81-)' : 'MERGE PRESETS (81-)'}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {CUSTOM_PROVINCE_MERGE_PRESETS.map((preset) => (
                        <button
                          key={preset.key}
                          type="button"
                          onClick={() => applyMergePreset(preset)}
                          className="px-2 py-1 border text-micro font-bold bg-white text-[#090A0F] border-[#090A0F] hover:bg-[#090A0F] hover:text-white transition-colors"
                          title={lang === 'tr' ? preset.regionHintTr : preset.regionHintEn}
                        >
                          {preset.name}{' '}
                          <span className="font-normal text-[10px] opacity-70">
                            ({preset.sourceProvinceIds.length}→1)
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="border-t border-slate-300 pt-2">
                    <div className="eyebrow mb-1.5">
                      {lang === 'tr' ? 'POPÜLER 82. İL ADAYLARI (81+)' : '82ND PROVINCE PRESETS (81+)'}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {CUSTOM_PROVINCE_PRESETS.map((preset) => (
                        <button
                          key={preset.key}
                          type="button"
                          onClick={() => applyPreset(preset)}
                          className="px-2 py-1 border text-micro font-bold bg-white text-[#090A0F] border-[#090A0F] hover:bg-[#090A0F] hover:text-white transition-colors"
                          title={lang === 'tr' ? preset.regionHintTr : preset.regionHintEn}
                        >
                          {preset.name}{' '}
                          <span className="font-normal text-[10px] opacity-70">
                            ({preset.ilceIds.length})
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
                )}
              </form>
            )}

            {tab === 'districts' && (
              <div className="flex flex-col gap-3">
                {/* Auto-Split Toggle Card */}
                <label className="border-[1.5px] border-[#090A0F] bg-white p-3 flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoSplitLargeProvinces}
                    onChange={(e) => setAutoSplitLargeProvinces(e.target.checked)}
                    className="mt-1 accent-[#090A0F] w-4 h-4 shrink-0"
                  />
                  <div>
                    <div className="text-body font-bold text-[#090A0F]">
                      {lang === 'tr'
                        ? 'YSK Otomatik Seçim Çevresi Bölme (>18 MV → 2, >35 MV → 3)'
                        : 'YSK Auto-Split Large Provinces (>18 MPs → 2, >35 MPs → 3)'}
                    </div>
                    <p className="text-micro text-slate-600 mt-0.5">
                      {lang === 'tr'
                        ? 'Açık olduğunda büyük iller (veya 7 Bölge gibi birleştirilmiş mega iller) coğrafi olarak dengeli seçim çevrelerine otomatik bölünür. Kapalıyken birleştirilen iller tek seçim çevresi kalır.'
                        : 'When ON, large or merged mega-provinces automatically split into geographically balanced electoral districts. When OFF, merged provinces stay as a single electoral district.'}
                    </p>
                  </div>
                </label>

                {/* Manual District Split Editor */}
                <div className="border-[1.5px] border-[#090A0F] bg-white p-3 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="eyebrow">
                      {lang === 'tr' ? 'MANUEL SEÇİM ÇEVRESİ DÜZENLEYİCİ' : 'MANUAL DISTRICT EDITOR'}
                    </span>
                    <span className="font-mono text-[11px] font-bold text-[#090A0F]">
                      {splitProvSeats} MV
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <select
                      value={splitProvId}
                      onChange={(e) => setSplitProvId(e.target.value)}
                      className="flex-1 studio-input border-[#090A0F] px-2.5 py-1.5 text-body font-bold text-[#090A0F] cursor-pointer"
                    >
                      {activeProvList.map((p) => (
                        <option key={p.id} value={p.id}>
                          {String(p.plateCode).padStart(2, '0')} · {p.name} ({p.districtIds.length}{' '}
                          {lang === 'tr' ? 'bölge' : 'dist'})
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={addDraftDistrict}
                      className="studio-btn px-2.5 py-1.5 text-micro font-bold shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{lang === 'tr' ? 'Bölge Ekle' : 'Add District'}</span>
                    </button>
                  </div>

                  <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                    {draftDistricts.map((dist, dIdx) => {
                      const voters = dist.ilceIds.reduce(
                        (s, id) => s + (ilceById.get(id)?.registeredVoters || 0),
                        0
                      );
                      return (
                        <div key={dist.id} className="border border-[#090A0F] p-2 bg-slate-50 space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <input
                              type="text"
                              value={dist.name}
                              onChange={(e) =>
                                setDraftDistricts((prev) =>
                                  prev.map((d, i) => (i === dIdx ? { ...d, name: e.target.value } : d))
                                )
                              }
                              className="flex-1 studio-input border-[#090A0F] px-2 py-1 text-micro font-bold bg-white"
                            />
                            <span className="font-mono text-[11px] font-bold text-[#090A0F] shrink-0">
                              {formatInt(voters, lang)} · {draftDistSeats[dist.id] ?? 0} MV
                            </span>
                            {draftDistricts.length > 1 && (
                              <button
                                type="button"
                                onClick={() => removeDraftDistrict(dIdx)}
                                className="p-1 border border-slate-300 text-rose-700 hover:bg-rose-50"
                                title={lang === 'tr' ? 'Bölgeyi sil' : 'Remove district'}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                          <div className="flex flex-wrap gap-1">
                            {splitProvIlces.map((ilce) => {
                              const here = dist.ilceIds.includes(ilce.id);
                              return (
                                <button
                                  key={ilce.id}
                                  type="button"
                                  onClick={() => assignIlceToDraftDist(ilce.id, dIdx)}
                                  className={`px-1.5 py-0.5 text-[10px] font-bold border transition-colors ${
                                    here
                                      ? 'bg-[#090A0F] text-white border-[#090A0F]'
                                      : 'bg-white text-slate-600 border-slate-300 hover:border-[#090A0F] hover:text-[#090A0F]'
                                  }`}
                                >
                                  {ilce.name}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    {customDistrictSplits[splitProvId] ? (
                      <button
                        type="button"
                        onClick={() => setProvinceDistrictSplit(splitProvId, null)}
                        className="studio-btn px-2.5 py-1.5 text-micro font-bold text-rose-700"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>{lang === 'tr' ? 'Varsayılana Dön' : 'Reset Province'}</span>
                      </button>
                    ) : (
                      <span />
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        const nonEmpty = draftDistricts.filter((d) => d.ilceIds.length > 0);
                        setProvinceDistrictSplit(
                          splitProvId,
                          nonEmpty.length > 0 ? nonEmpty : null
                        );
                      }}
                      className="px-3 py-1.5 bg-[#090A0F] text-white border-[1.5px] border-[#090A0F] text-micro font-bold hover:bg-slate-800 transition-colors"
                    >
                      {lang === 'tr' ? 'Bölgeleri Kaydet' : 'Save Districts'}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {tab === 'presets' && (
              <div className="space-y-3">
                {electionMode === 'parliamentary' && (
                  <div
                    className={`border-[1.5px] border-[#090A0F] p-2.5 flex items-center justify-between gap-2 text-micro ${
                      dhondtMode === 'fptp_district' ? 'bg-amber-50' : 'bg-slate-50'
                    }`}
                  >
                    <span className="font-semibold text-[#090A0F]">
                      {dhondtMode === 'fptp_district'
                        ? lang === 'tr'
                          ? 'FPTP (Kazanan Hepsini Alır) sistemi aktif'
                          : 'FPTP (Winner-Take-All) system active'
                        : lang === 'tr'
                        ? 'Aktif sistem: Orantılı (D’Hondt / diğer)'
                        : 'Active system: Proportional (D’Hondt / other)'}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setDHondtMode(
                          dhondtMode === 'fptp_district' ? '2022_separate' : 'fptp_district'
                        )
                      }
                      className="px-2.5 py-1 border border-[#090A0F] bg-white text-[#090A0F] font-bold hover:bg-[#090A0F] hover:text-white transition-colors shrink-0"
                    >
                      {dhondtMode === 'fptp_district'
                        ? lang === 'tr'
                          ? 'D’Hondt’a Geç'
                          : 'Switch to D’Hondt'
                        : lang === 'tr'
                        ? 'FPTP’ye Geç'
                        : 'Switch to FPTP'}
                    </button>
                  </div>
                )}
                <div className="grid grid-cols-1 gap-2.5">
                  {FULL_TURKEY_MAP_PRESETS.filter(
                    (preset) =>
                      isModern81 ||
                      preset.id === '7_bolge' ||
                      preset.id === 'dar_bolge_fptp' ||
                      preset.id === 'daraltilmis_bolge'
                  ).map((preset) => (
                    <div
                      key={preset.id}
                      className="border-[1.5px] border-[#090A0F] bg-white p-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="px-1.5 py-0.5 bg-[#090A0F] text-white font-mono text-[10px] font-bold">
                            {preset.badge}
                          </span>
                          <h3 className="text-body font-bold text-[#090A0F]">
                            {lang === 'tr' ? preset.titleTr : preset.titleEn}
                          </h3>
                        </div>
                        <p className="text-micro text-slate-600 mt-1">
                          {lang === 'tr' ? preset.subtitleTr : preset.subtitleEn}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => applyFullTurkeyMapPreset(preset.id)}
                        className="px-3 py-1.5 bg-white text-[#090A0F] border-[1.5px] border-[#090A0F] text-micro font-bold hover:bg-[#090A0F] hover:text-white transition-colors shrink-0"
                      >
                        {lang === 'tr' ? 'Uygula' : 'Apply'}
                      </button>
                    </div>
                  ))}
                </div>

                {hasAnyChanges && (
                  <div className="border border-[#090A0F] bg-slate-50 p-3 flex items-center justify-between gap-2">
                    <span className="text-micro font-medium text-slate-700">
                      {lang === 'tr'
                        ? `Standart ${baseline.provinces.length} il düzenine geri dön.`
                        : `Reset back to the standard ${baseline.provinces.length} provinces.`}
                    </span>
                    <button
                      type="button"
                      onClick={() => clearCustomProvinces()}
                      className="studio-btn px-3 py-1.5 text-micro font-bold text-rose-700 shrink-0"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>
                        {lang === 'tr'
                          ? `${baseline.provinces.length} İl’e Sıfırla`
                          : `Reset ${baseline.provinces.length}`}
                      </span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right Rail: Active Changes + Live 600-MV Diff (Always Visible) */}
          <div className="lg:col-span-5 flex flex-col gap-3">
            <div className="border-[1.5px] border-[#090A0F] bg-white p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="eyebrow">
                  {lang === 'tr' ? 'AKTİF DEĞİŞİKLİKLER' : 'ACTIVE CHANGES'}
                </span>
                {hasAnyChanges && (
                  <button
                    type="button"
                    onClick={() => clearCustomProvinces()}
                    className="text-[11px] font-bold text-rose-700 hover:underline inline-flex items-center gap-1"
                  >
                    <Trash2 className="w-3 h-3" />
                    {lang === 'tr' ? 'Tümünü Sıfırla' : 'Reset All'}
                  </button>
                )}
              </div>

              {!hasAnyChanges ? (
                <p className="text-micro text-slate-500 py-2.5 text-center border border-dashed border-slate-300 bg-slate-50">
                  {lang === 'tr'
                    ? 'Türkiye standart 81 il · 87 bölge düzeninde.'
                    : 'Using standard 81 provinces · 87 districts.'}
                </p>
              ) : (
                <div className="space-y-1.5">
                  {(reassignmentCount > 0 || manualSplitCount > 0 || autoSplitLargeProvinces) && (
                    <div className="flex flex-wrap gap-1 text-[10px] font-mono">
                      {reassignmentCount > 0 && (
                        <span className="px-1.5 py-0.5 bg-slate-100 border border-[#090A0F] font-bold">
                          {reassignmentCount} {lang === 'tr' ? 'ilçe aktarıldı' : 'ilçe moved'}
                        </span>
                      )}
                      {manualSplitCount > 0 && (
                        <span className="px-1.5 py-0.5 bg-slate-100 border border-[#090A0F] font-bold">
                          {manualSplitCount} {lang === 'tr' ? 'manuel bölge' : 'custom split'}
                        </span>
                      )}
                      {autoSplitLargeProvinces && (
                        <span className="px-1.5 py-0.5 bg-amber-200 border border-[#090A0F] font-bold">
                          {lang === 'tr' ? 'YSK oto-bölme AÇIK' : 'Auto-split ON'}
                        </span>
                      )}
                    </div>
                  )}

                  {customProvinces.length > 0 && (
                    <div className="max-h-40 overflow-y-auto divide-y divide-slate-200 border border-[#090A0F]">
                      {customProvinces.map((cp) => {
                        const row = diff.allRows.find((r) => r.id === cp.id);
                        return (
                          <div key={cp.id} className="p-2 flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="px-1.5 py-0.5 bg-[#090A0F] text-white font-mono text-[10px] font-bold">
                                  {String(cp.plateCode).padStart(2, '0')}
                                </span>
                                <span className="font-bold text-micro text-[#090A0F] truncate">
                                  {cp.name}
                                </span>
                              </div>
                              <div className="text-[10px] text-slate-500 font-mono mt-0.5">
                                {cp.ilceIds.length} ilçe · {row?.afterMp ?? 1} MV
                              </div>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => handleStartEdit(cp)}
                                className="p-1 border border-slate-300 hover:border-[#090A0F] hover:bg-slate-100"
                                title={lang === 'tr' ? 'Düzenle' : 'Edit'}
                              >
                                <Pencil className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  if (editingId === cp.id) {
                                    setEditingId(null);
                                    setName('');
                                    setSelectedIlceIds([]);
                                  }
                                  removeCustomProvince(cp.id);
                                }}
                                className="p-1 border border-slate-300 text-rose-700 hover:border-rose-700 hover:bg-rose-50"
                                title={lang === 'tr' ? 'Sil' : 'Delete'}
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* 600-MP Reapportionment Diff */}
            <div className="border-[1.5px] border-[#090A0F] bg-white p-3 space-y-2 flex-1 flex flex-col">
              <div className="flex items-center justify-between gap-2">
                <span className="eyebrow">
                  {lang === 'tr'
                    ? `${diff.totalSeats} MV DAĞILIM DEĞİŞİMİ`
                    : `${diff.totalSeats}-MP REAPPORTIONMENT DIFF`}
                </span>
                <span className="font-mono text-[11px] font-bold text-[#090A0F]">
                  {diff.totalSeats} MV · {diff.totalProvinces} {lang === 'tr' ? 'il' : 'prov'}
                </span>
              </div>

              {diff.changes.length === 0 ? (
                <p className="text-micro text-slate-500 py-2">
                  {lang === 'tr'
                    ? 'Bir il oluşturulduğunda, birleştirildiğinde veya ilçe aktarıldığında ±MV farkları burada görünür.'
                    : 'MP gains/losses appear here once provinces are split, merged, or reassigned.'}
                </p>
              ) : (
                <div className="max-h-64 overflow-y-auto divide-y divide-slate-200 border border-slate-300">
                  {diff.changes.map((r) => (
                    <div
                      key={r.id}
                      className="px-2.5 py-1.5 flex items-center justify-between text-micro"
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="font-mono text-[10px] text-slate-500 w-5 shrink-0">
                          {String(r.plateCode).padStart(2, '0')}
                        </span>
                        <span className="font-bold text-[#090A0F] truncate">{r.name}</span>
                        {r.isCustom && (
                          <span className="px-1 py-0 bg-amber-300 text-[#090A0F] text-[9px] font-mono font-bold uppercase shrink-0">
                            {lang === 'tr' ? 'YENİ' : 'NEW'}
                          </span>
                        )}
                        {r.isRemoved && (
                          <span className="px-1 py-0 bg-slate-200 text-rose-700 border border-rose-300 text-[9px] font-mono font-bold uppercase shrink-0">
                            {lang === 'tr' ? 'BİRLEŞTİ' : 'MERGED'}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 font-mono tabular-nums shrink-0">
                        <span className="text-slate-500">
                          {r.beforeMp} → <strong className="text-[#090A0F]">{r.afterMp}</strong>
                        </span>
                        <span
                          className={`w-8 text-right font-bold ${
                            r.delta > 0
                              ? 'text-emerald-700'
                              : r.delta < 0
                              ? 'text-rose-700'
                              : 'text-slate-400'
                          }`}
                        >
                          {r.delta > 0 ? `+${r.delta}` : r.delta}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
