import React, { useMemo, useState } from 'react';
import { Check, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { JointListRule } from '../../types/election';
import { formatPct } from '../../utils/format';
import { PartyLogo } from '../PartyLogo';
import { RulesAdapter } from './types';

interface JointListsTabProps {
  adapter: RulesAdapter;
}

export const JointListsTab: React.FC<JointListsTabProps> = ({ adapter }) => {
  const {
    lang,
    parties,
    jointListRules,
    projection,
    addJointListRule,
    updateJointListRule,
    removeJointListRule,
  } = adapter;

  const activeParties = useMemo(
    () => parties.filter((p) => !p.isOther && !p.isHidden),
    [parties]
  );

  const sortedDistricts = useMemo(
    () =>
      Object.values(projection.districtResults).sort((a, b) =>
        a.id.localeCompare(b.id, 'tr')
      ),
    [projection.districtResults]
  );

  const districtCount = sortedDistricts.length;
  const partyById = useMemo(
    () => Object.fromEntries(parties.map((p) => [p.id, p])),
    [parties]
  );

  // Add Form State
  const [jlSource, setJlSource] = useState(
    () => activeParties.find((p) => p.id === 'TIP')?.id || activeParties[1]?.id || activeParties[0]?.id || ''
  );
  const [jlTarget, setJlTarget] = useState(
    () => activeParties.find((p) => p.id === 'DEM')?.id || activeParties[0]?.id || ''
  );
  const [jlMode, setJlMode] = useState<'ALL' | 'SMALL' | 'CUSTOM'>('SMALL');
  const [jlMaxMp, setJlMaxMp] = useState(5);
  const [jlCustomIds, setJlCustomIds] = useState<string[]>([]);
  const [jlDistSearch, setJlDistSearch] = useState('');
  const [jlEfficiency, setJlEfficiency] = useState(90);
  const [jlReserved, setJlReserved] = useState(0);

  // Inline Rule Edit State
  const [editingRuleId, setEditingRuleId] = useState<string | null>(null);
  const [editSource, setEditSource] = useState('');
  const [editTarget, setEditTarget] = useState('');
  const [editMode, setEditMode] = useState<'ALL' | 'SMALL' | 'CUSTOM'>('SMALL');
  const [editMaxMp, setEditMaxMp] = useState(5);
  const [editCustomIds, setEditCustomIds] = useState<string[]>([]);
  const [editSearch, setEditSearch] = useState('');
  const [editEfficiency, setEditEfficiency] = useState(90);
  const [editReserved, setEditReserved] = useState(0);

  const effectiveSource = activeParties.some((p) => p.id === jlSource)
    ? jlSource
    : activeParties[0]?.id || '';
  const effectiveTarget = activeParties.some((p) => p.id === jlTarget)
    ? jlTarget
    : activeParties[1]?.id || activeParties[0]?.id || '';

  const previewMatchedCount = useMemo(() => {
    if (jlMode === 'ALL') return districtCount;
    if (jlMode === 'SMALL') {
      return sortedDistricts.filter((d) => d.mpCount <= jlMaxMp).length;
    }
    return jlCustomIds.filter((id) => projection.districtResults[id]).length;
  }, [jlMode, jlMaxMp, jlCustomIds, districtCount, sortedDistricts, projection.districtResults]);

  const countRuleMatches = (rule: JointListRule) => {
    if (rule.districtIds.includes('ALL')) return sortedDistricts;
    if (rule.maxDistrictMpThreshold && rule.maxDistrictMpThreshold > 0) {
      return sortedDistricts.filter((d) => d.mpCount <= rule.maxDistrictMpThreshold!);
    }
    const idSet = new Set(rule.districtIds);
    return sortedDistricts.filter((d) => idSet.has(d.id));
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveSource || !effectiveTarget || effectiveSource === effectiveTarget) return;
    addJointListRule({
      enabled: true,
      sourcePartyId: effectiveSource,
      targetPartyId: effectiveTarget,
      districtIds:
        jlMode === 'ALL'
          ? ['ALL']
          : jlMode === 'CUSTOM'
          ? jlCustomIds
          : [],
      maxDistrictMpThreshold: jlMode === 'SMALL' ? jlMaxMp : undefined,
      transferEfficiency: Math.max(0, Math.min(100, jlEfficiency)),
      reservedSeatsPerDistrict: Math.max(0, Math.min(10, jlReserved)),
    });
  };

  const beginEditRule = (rule: JointListRule) => {
    setEditingRuleId(rule.id);
    setEditSource(rule.sourcePartyId);
    setEditTarget(rule.targetPartyId);
    setEditEfficiency(rule.transferEfficiency);
    setEditReserved(rule.reservedSeatsPerDistrict);
    if (rule.districtIds.includes('ALL')) {
      setEditMode('ALL');
      setEditMaxMp(5);
      setEditCustomIds([]);
    } else if (rule.maxDistrictMpThreshold && rule.maxDistrictMpThreshold > 0) {
      setEditMode('SMALL');
      setEditMaxMp(rule.maxDistrictMpThreshold);
      setEditCustomIds([]);
    } else {
      setEditMode('CUSTOM');
      setEditMaxMp(5);
      setEditCustomIds([...rule.districtIds]);
    }
    setEditSearch('');
  };

  const saveEditRule = (ruleId: string) => {
    if (!editSource || !editTarget || editSource === editTarget) return;
    updateJointListRule(ruleId, {
      sourcePartyId: editSource,
      targetPartyId: editTarget,
      districtIds:
        editMode === 'ALL'
          ? ['ALL']
          : editMode === 'CUSTOM'
          ? editCustomIds
          : [],
      maxDistrictMpThreshold: editMode === 'SMALL' ? editMaxMp : undefined,
      transferEfficiency: Math.max(0, Math.min(100, editEfficiency)),
      reservedSeatsPerDistrict: Math.max(0, Math.min(10, editReserved)),
    });
    setEditingRuleId(null);
  };

  const renderDistrictPicker = (
    selectedIds: string[],
    setSelectedIds: React.Dispatch<React.SetStateAction<string[]>>,
    searchTerm: string,
    setSearchTerm: React.Dispatch<React.SetStateAction<string>>
  ) => {
    const q = searchTerm.trim().toLowerCase();
    const filtered = sortedDistricts.filter(
      (d) => !q || d.name.toLowerCase().includes(q) || d.id.toLowerCase().includes(q)
    );
    const selectedSet = new Set(selectedIds);

    return (
      <div className="bg-white border border-[#090A0F]/40 p-2.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="relative flex-1 min-w-[160px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={lang === 'tr' ? 'Seçim çevresi ara...' : 'Filter districts...'}
              className="w-full studio-input pl-7 pr-2 py-1 text-micro bg-slate-50"
            />
          </div>
          <div className="flex items-center gap-1.5 text-[11px] font-bold">
            <span className="font-mono text-[#090A0F]">
              {selectedIds.length} / {districtCount}
            </span>
            <button
              type="button"
              onClick={() =>
                setSelectedIds((prev) =>
                  Array.from(new Set([...prev, ...filtered.map((d) => d.id)]))
                )
              }
              className="px-2 py-0.5 border border-[#090A0F]/35 hover:bg-slate-100"
            >
              {lang === 'tr' ? 'Görünenleri Seç' : 'Select Visible'}
            </button>
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="px-2 py-0.5 border border-[#090A0F]/35 hover:bg-slate-100"
            >
              {lang === 'tr' ? 'Temizle' : 'Clear'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-1.5 max-h-40 overflow-y-auto pr-1">
          {filtered.map((d) => {
            const checked = selectedSet.has(d.id);
            return (
              <button
                key={d.id}
                type="button"
                onClick={() =>
                  setSelectedIds((prev) =>
                    prev.includes(d.id) ? prev.filter((x) => x !== d.id) : [...prev, d.id]
                  )
                }
                className={`flex items-center justify-between gap-1 px-2 py-1 text-[11px] border text-left transition-colors ${
                  checked
                    ? 'bg-[#090A0F] text-white border-[#090A0F] font-bold'
                    : 'bg-white text-[#090A0F] border-slate-300 hover:border-[#090A0F]'
                }`}
              >
                <span className="truncate">
                  <span className="font-mono opacity-75 mr-1">{d.id}</span>
                  {d.name}
                </span>
                <span className="font-mono text-[10px] opacity-80 shrink-0">{d.mpCount}</span>
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <form
        onSubmit={handleAdd}
        className="bg-[#F4F5F7] border-[1.5px] border-[#090A0F] p-4 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-title font-bold text-[#090A0F]">
            {lang === 'tr'
              ? 'Ortak Aday Listesi & Fermuar / Taktik Oy Transferi'
              : 'Joint Candidate List & Tactical Vote Transfer'}
          </h3>
          <span className="px-2 py-0.5 bg-white border border-[#090A0F]/35 text-micro font-mono font-bold text-[#090A0F]">
            {lang === 'tr'
              ? `${previewMatchedCount} bölge eşleşiyor`
              : `${previewMatchedCount} districts match`}
          </span>
        </div>

        <p className="text-slate-600 text-micro">
          {lang === 'tr'
            ? 'Bir partinin seçilen seçim çevrelerinde kendi logosu yerine ev sahibi partinin listesinden girmesini ve seçilen kontenjan vekillerinin geri aktarılmasını simüle eder.'
            : 'Simulates a guest party running on a host party’s ballot list in selected districts with optional reserved seat transfer.'}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block eyebrow mb-1">
              {lang === 'tr' ? 'Çekilen / Misafir Parti' : 'Guest Party'}
            </label>
            <select
              value={effectiveSource}
              onChange={(e) => setJlSource(e.target.value)}
              className="w-full studio-input px-2.5 py-1.5 bg-white font-semibold"
            >
              {activeParties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.shortName} — {p.fullName}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block eyebrow mb-1">
              {lang === 'tr' ? 'Çatı / Ev Sahibi Parti' : 'Host Party'}
            </label>
            <select
              value={effectiveTarget}
              onChange={(e) => setJlTarget(e.target.value)}
              className="w-full studio-input px-2.5 py-1.5 bg-white font-semibold"
            >
              {activeParties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.shortName} — {p.fullName}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block eyebrow mb-1">
              {lang === 'tr' ? 'Oy geçiş verimi (%)' : 'Transfer efficiency (%)'}
            </label>
            <input
              type="number"
              min={0}
              max={100}
              value={jlEfficiency}
              onChange={(e) => setJlEfficiency(parseInt(e.target.value, 10) || 0)}
              className="w-full studio-input px-2.5 py-1.5 bg-white font-mono font-bold"
            />
          </div>

          <div>
            <label className="block eyebrow mb-1">
              {lang === 'tr' ? 'Bölge başı kontenjan MV' : 'Reserved MPs / district'}
            </label>
            <input
              type="number"
              min={0}
              max={10}
              value={jlReserved}
              onChange={(e) => setJlReserved(parseInt(e.target.value, 10) || 0)}
              className="w-full studio-input px-2.5 py-1.5 bg-white font-mono font-bold"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
          <div>
            <label className="block eyebrow mb-1">
              {lang === 'tr' ? 'Uygulama Kapsamı' : 'District Scope'}
            </label>
            <select
              value={jlMode}
              onChange={(e) => setJlMode(e.target.value as 'ALL' | 'SMALL' | 'CUSTOM')}
              className="w-full studio-input px-2.5 py-1.5 bg-white font-medium"
            >
              <option value="SMALL">
                {lang === 'tr'
                  ? 'Küçük seçim çevreleri (MV sayısına göre)'
                  : 'Small districts (by max MPs)'}
              </option>
              <option value="ALL">
                {lang === 'tr'
                  ? `Tüm ${districtCount} seçim çevresi`
                  : `All ${districtCount} districts`}
              </option>
              <option value="CUSTOM">
                {lang === 'tr' ? 'Belirli seçim çevrelerini seç' : 'Pick specific districts'}
              </option>
            </select>
          </div>

          {jlMode === 'SMALL' && (
            <div>
              <label className="block eyebrow mb-1">
                {lang === 'tr' ? 'En fazla MV sayısı (≤ N MV)' : 'Max district MPs (≤ N)'}
              </label>
              <input
                type="number"
                min={1}
                max={36}
                value={jlMaxMp}
                onChange={(e) => setJlMaxMp(Math.max(1, parseInt(e.target.value, 10) || 5))}
                className="w-full studio-input px-2.5 py-1.5 bg-white font-mono font-bold"
              />
            </div>
          )}
        </div>

        {jlMode === 'CUSTOM' &&
          renderDistrictPicker(jlCustomIds, setJlCustomIds, jlDistSearch, setJlDistSearch)}

        <div className="flex items-center justify-between flex-wrap gap-2">
          {effectiveSource === effectiveTarget ? (
            <span className="text-micro font-bold text-rose-700">
              {lang === 'tr'
                ? 'Misafir ve ev sahibi parti farklı olmalıdır.'
                : 'Guest and host parties must differ.'}
            </span>
          ) : (
            <span />
          )}
          <button
            type="submit"
            disabled={
              !effectiveSource ||
              !effectiveTarget ||
              effectiveSource === effectiveTarget ||
              (jlMode === 'CUSTOM' && jlCustomIds.length === 0)
            }
            className="studio-btn studio-btn-primary px-4 py-2 disabled:opacity-40"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{lang === 'tr' ? 'Ortak Liste Kuralı Ekle' : 'Add Joint List Rule'}</span>
          </button>
        </div>
      </form>

      {/* Active Rules List */}
      <div className="space-y-2">
        <div className="text-micro font-bold uppercase tracking-wider text-slate-600">
          {lang === 'tr' ? 'Aktif Ortak Liste Kuralları' : 'Configured Joint List Rules'} (
          {jointListRules.length})
        </div>

        {jointListRules.length === 0 ? (
          <div className="border border-dashed border-slate-300 p-4 text-center text-micro text-slate-500">
            {lang === 'tr'
              ? 'Henüz ortak liste kuralı eklenmedi.'
              : 'No joint list rules added yet.'}
          </div>
        ) : (
          jointListRules.map((rule) => {
            const src = partyById[rule.sourcePartyId];
            const tgt = partyById[rule.targetPartyId];
            const matched = countRuleMatches(rule);
            const transferredSeatsTotal = rule.enabled
              ? matched.reduce(
                  (acc, d) =>
                    acc + Math.min(rule.reservedSeatsPerDistrict, d.partySeats[rule.sourcePartyId] || 0),
                  0
                )
              : 0;
            const isEditing = editingRuleId === rule.id;

            return (
              <div key={rule.id} className="bg-white border-[1.5px] border-[#090A0F] p-3 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <input
                      type="checkbox"
                      checked={rule.enabled}
                      onChange={(e) => updateJointListRule(rule.id, { enabled: e.target.checked })}
                      className="accent-[#090A0F] w-4 h-4 shrink-0"
                    />
                    <div className="inline-flex items-center gap-1.5 font-bold text-[#090A0F]">
                      {src && (
                        <PartyLogo
                          logoUrl={src.logoUrl}
                          color={src.color}
                          preserveColors={src.logoPreserveColors}
                          alt={src.shortName}
                          className="w-4 h-4"
                          fallbackSwatch
                        />
                      )}
                      <span>{src?.shortName || rule.sourcePartyId}</span>
                      <span className="text-slate-400">→</span>
                      {tgt && (
                        <PartyLogo
                          logoUrl={tgt.logoUrl}
                          color={tgt.color}
                          preserveColors={tgt.logoPreserveColors}
                          alt={tgt.shortName}
                          className="w-4 h-4"
                          fallbackSwatch
                        />
                      )}
                      <span>{tgt?.shortName || rule.targetPartyId}</span>
                    </div>

                    <span className="px-2 py-0.5 bg-slate-100 border border-slate-300 text-micro font-mono">
                      {rule.districtIds.includes('ALL')
                        ? `${districtCount} ${lang === 'tr' ? 'bölge' : 'dist'}`
                        : rule.maxDistrictMpThreshold
                        ? `≤${rule.maxDistrictMpThreshold} MV (${matched.length})`
                        : `${matched.length} ${lang === 'tr' ? 'bölge' : 'dist'}`}
                    </span>

                    <span className="text-micro font-mono text-slate-600">
                      {lang === 'tr' ? 'Verim' : 'Eff'}:{' '}
                      {formatPct(rule.transferEfficiency, lang, 0)} ·{' '}
                      {lang === 'tr' ? 'Kontenjan' : 'Res'}: {rule.reservedSeatsPerDistrict}
                    </span>

                    {rule.reservedSeatsPerDistrict > 0 && rule.enabled && (
                      <span className="px-2 py-0.5 bg-emerald-100 text-emerald-900 text-[11px] font-mono font-bold">
                        {lang === 'tr'
                          ? `Aktarılan: ${transferredSeatsTotal} MV`
                          : `Transferred: ${transferredSeatsTotal} MPs`}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => (isEditing ? setEditingRuleId(null) : beginEditRule(rule))}
                      className="studio-btn p-1.5"
                      title={lang === 'tr' ? 'Düzenle' : 'Edit'}
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeJointListRule(rule.id)}
                      className="studio-btn p-1.5 text-rose-700"
                      title={lang === 'tr' ? 'Sil' : 'Delete'}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {isEditing && (
                  <div className="border-t border-slate-200 pt-2.5 space-y-2.5 bg-slate-50/75 p-2.5">
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-micro">
                      <select
                        value={editSource}
                        onChange={(e) => setEditSource(e.target.value)}
                        className="studio-input px-2 py-1 bg-white font-semibold"
                      >
                        {activeParties.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.shortName}
                          </option>
                        ))}
                      </select>
                      <select
                        value={editTarget}
                        onChange={(e) => setEditTarget(e.target.value)}
                        className="studio-input px-2 py-1 bg-white font-semibold"
                      >
                        {activeParties.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.shortName}
                          </option>
                        ))}
                      </select>
                      <div className="flex items-center gap-1">
                        <span className="text-[11px] text-slate-600">%</span>
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={editEfficiency}
                          onChange={(e) => setEditEfficiency(parseInt(e.target.value, 10) || 0)}
                          className="w-full studio-input px-2 py-1 bg-white font-mono"
                        />
                      </div>
                      <div className="flex items-center gap-1">
                        <span className="text-[11px] text-slate-600">MV</span>
                        <input
                          type="number"
                          min={0}
                          max={10}
                          value={editReserved}
                          onChange={(e) => setEditReserved(parseInt(e.target.value, 10) || 0)}
                          className="w-full studio-input px-2 py-1 bg-white font-mono"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-micro">
                      <select
                        value={editMode}
                        onChange={(e) => setEditMode(e.target.value as 'ALL' | 'SMALL' | 'CUSTOM')}
                        className="studio-input px-2 py-1 bg-white"
                      >
                        <option value="SMALL">{lang === 'tr' ? '≤ N MV' : '≤ N MPs'}</option>
                        <option value="ALL">{lang === 'tr' ? 'Tümü' : 'All'}</option>
                        <option value="CUSTOM">{lang === 'tr' ? 'Özel Seçim' : 'Custom Pick'}</option>
                      </select>
                      {editMode === 'SMALL' && (
                        <input
                          type="number"
                          min={1}
                          max={36}
                          value={editMaxMp}
                          onChange={(e) =>
                            setEditMaxMp(Math.max(1, parseInt(e.target.value, 10) || 5))
                          }
                          className="studio-input px-2 py-1 bg-white font-mono"
                        />
                      )}
                    </div>

                    {editMode === 'CUSTOM' &&
                      renderDistrictPicker(editCustomIds, setEditCustomIds, editSearch, setEditSearch)}

                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingRuleId(null)}
                        className="studio-btn px-2.5 py-1 text-micro"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>{lang === 'tr' ? 'İptal' : 'Cancel'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => saveEditRule(rule.id)}
                        className="studio-btn studio-btn-primary px-3 py-1 text-micro"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>{lang === 'tr' ? 'Değişiklikleri Kaydet' : 'Save Rule'}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
