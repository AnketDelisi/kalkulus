import React, { useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { StudioModal } from '../components/StudioModal';
import {
  GitMerge,
  Landmark,
  Layers,
  Plus,
  Scale,
  Shield,
  Trash2,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { AlliancesTab } from '../components/rules/AlliancesTab';
import { ElectoralSystemTab } from '../components/rules/ElectoralSystemTab';
import { JointListsTab } from '../components/rules/JointListsTab';
import { PartiesTab } from '../components/rules/PartiesTab';
import { RulesAdapter } from '../components/rules/types';
import { KktcBaselineId } from './kktcData';
import { useKktcStore } from './useKktcStore';

interface KktcRulesModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type RulesTabId = 'system' | 'alliances' | 'parties' | 'joint' | 'seats' | 'buffs';

export const KktcRulesModal: React.FC<KktcRulesModalProps> = ({ isOpen, onClose }) => {
  const {

    lang,
    baselineId,
    swingMode,
    dhondtMode,
    thresholdPct,
    majorityBonus,
    parties,
    alliances,
    jointListRules,
    localBuffs,
    projection,
    setBaselineId,
    setSwingMode,
    setDHondtMode,
    setThresholdPct,
    setMajorityBonus,
    addCustomParty,
    updatePartyConfig,
    removeCustomParty,
    togglePartyHidden,
    resetPartyColors,
    addAlliance,
    updateAlliance,
    removeAlliance,
    addJointListRule,
    updateJointListRule,
    removeJointListRule,
    updateDistrictMpCount,
    addLocalBuff,
    updateLocalBuff,
    removeLocalBuff,
    toggleLocalBuff,
} = useKktcStore(
  useShallow((s) => ({
    lang: s.lang,
    baselineId: s.baselineId,
    swingMode: s.swingMode,
    dhondtMode: s.dhondtMode,
    thresholdPct: s.thresholdPct,
    majorityBonus: s.majorityBonus,
    parties: s.parties,
    alliances: s.alliances,
    jointListRules: s.jointListRules,
    localBuffs: s.localBuffs,
    projection: s.projection,
    setBaselineId: s.setBaselineId,
    setSwingMode: s.setSwingMode,
    setDHondtMode: s.setDHondtMode,
    setThresholdPct: s.setThresholdPct,
    setMajorityBonus: s.setMajorityBonus,
    addCustomParty: s.addCustomParty,
    updatePartyConfig: s.updatePartyConfig,
    removeCustomParty: s.removeCustomParty,
    togglePartyHidden: s.togglePartyHidden,
    resetPartyColors: s.resetPartyColors,
    addAlliance: s.addAlliance,
    updateAlliance: s.updateAlliance,
    removeAlliance: s.removeAlliance,
    addJointListRule: s.addJointListRule,
    updateJointListRule: s.updateJointListRule,
    removeJointListRule: s.removeJointListRule,
    updateDistrictMpCount: s.updateDistrictMpCount,
    addLocalBuff: s.addLocalBuff,
    updateLocalBuff: s.updateLocalBuff,
    removeLocalBuff: s.removeLocalBuff,
    toggleLocalBuff: s.toggleLocalBuff,
  }))
);

  const [activeTab, setActiveTab] = useState<RulesTabId>('system');

  // Local Buff form state for KKTC 6 districts
  const [buffDistId, setBuffDistId] = useState('01');
  const [buffTargetId, setBuffTargetId] = useState('UBP');
  const [buffSourceId, setBuffSourceId] = useState('');
  const [buffPp, setBuffPp] = useState(3.0);
  const [buffNote, setBuffNote] = useState('');

  const adapter: RulesAdapter = useMemo(
    () => ({
      lang,
      baselineId,
      baselineOptions: [
        {
          id: 'kktc_2026_tek_bolge',
          label:
            lang === 'tr'
              ? '6 Aralık 2026 · Güncel Tek Seçim Bölgesi'
              : '6 Dec 2026 · Current Single National List',
          description:
            lang === 'tr'
              ? '227.642 seçmen, yeni sandalye (16-12-12-5-3-2), TAM Parti pusulada ve karma oy kaldırılmış tek tip dağılım'
              : '227,642 voters, reapportioned seats (16-12-12-5-3-2), TAM Parti on ballot, uniform votes without karma oy',
        },
        {
          id: 'kktc_2022_tek_bolge',
          label:
            lang === 'tr'
              ? '23 Ocak 2022 · Resmî Tek Seçim Bölgesi'
              : '23 Jan 2022 · Official Single National Constituency',
          description:
            lang === 'tr'
              ? '203.792 seçmen, 105.412 geçerli pusula ve resmî YSK sandalye dağılımı (UBP 24, CTP 18, DP 3, HP 3, YDP 2)'
              : '203,792 voters, 105,412 valid ballots & exact official 2022 YSK seats (UBP 24, CTP 18, DP 3, HP 3, YDP 2)',
        },
        {
          id: 'kktc_2022_sandik_bolgesel',
          label:
            lang === 'tr'
              ? 'Bölgesel Senaryo (Sentetik İlçe Eğilimli)'
              : 'Regional What-If (Synthetic District Leans)',
          description:
            lang === 'tr'
              ? '2022 toplamlarını koruyup varsayımsal bölgesel katsayılarla ilçeleri bağımsız yarış olarak modeller'
              : 'Preserves 2022 totals while applying synthetic district multipliers for isolated district-by-district simulation',
        },
      ],
      setBaselineId: (id) => setBaselineId(id as KktcBaselineId),
      swingMode,
      setSwingMode,
      dhondtMode,
      setDHondtMode,
      thresholdPct,
      setThresholdPct,
      majorityBonus,
      setMajorityBonus,
      parties,
      alliances,
      jointListRules,
      projection,
      addCustomParty,
      updatePartyConfig,
      removeCustomParty,
      togglePartyHidden,
      resetPartyColors,
      addAlliance,
      updateAlliance,
      removeAlliance,
      addJointListRule,
      updateJointListRule,
      removeJointListRule,
      updateDistrictMpCount,
      defaultNewPartyColor: '#0EA5E9',
    }),
    [
      lang,
      baselineId,
      swingMode,
      dhondtMode,
      thresholdPct,
      majorityBonus,
      parties,
      alliances,
      jointListRules,
      projection,
      setBaselineId,
      setSwingMode,
      setDHondtMode,
      setThresholdPct,
      setMajorityBonus,
      addCustomParty,
      updatePartyConfig,
      removeCustomParty,
      togglePartyHidden,
      resetPartyColors,
      addAlliance,
      updateAlliance,
      removeAlliance,
      addJointListRule,
      updateJointListRule,
      removeJointListRule,
      updateDistrictMpCount,
    ]
  );

  if (!isOpen) return null;

  const districts = Object.values(projection.districtResults).sort((a, b) =>
    a.id.localeCompare(b.id, 'tr')
  );
  const visibleParties = parties.filter((p) => !p.isHidden);

  const tabs: { id: RulesTabId; icon: React.ReactNode; label: string }[] = [
    {
      id: 'system',
      icon: <Scale className="w-3.5 h-3.5" />,
      label: lang === 'tr' ? 'Seçim Sistemi' : 'Electoral System',
    },
    {
      id: 'alliances',
      icon: <Layers className="w-3.5 h-3.5" />,
      label: `${lang === 'tr' ? 'İttifaklar' : 'Alliances'} (${alliances.length})`,
    },
    {
      id: 'parties',
      icon: <Users className="w-3.5 h-3.5" />,
      label: `${lang === 'tr' ? 'Partiler' : 'Parties'} (${
        parties.filter((p) => !p.isOther && !p.isHidden).length
      })`,
    },
    {
      id: 'joint',
      icon: <GitMerge className="w-3.5 h-3.5" />,
      label: `${lang === 'tr' ? 'Ortak Liste' : 'Joint Lists'} (${jointListRules.length})`,
    },
    {
      id: 'seats',
      icon: <Landmark className="w-3.5 h-3.5" />,
      label: `6 ${lang === 'tr' ? 'İlçe' : 'Dist.'} (${projection.totalSeatsAllocated} MV)`,
    },
    {
      id: 'buffs',
      icon: <Zap className="w-3.5 h-3.5" />,
      label: `${lang === 'tr' ? 'Yerel Etki' : 'District Buffs'} (${localBuffs.length})`,
    },
  ];

  const handleAddBuff = (e: React.FormEvent) => {
    e.preventDefault();
    if (!buffDistId || !buffTargetId || buffPp === 0) return;
    addLocalBuff({
      enabled: true,
      mode: 'parliamentary',
      unitType: 'district',
      unitId: buffDistId,
      targetId: buffTargetId,
      sourceId: buffSourceId && buffSourceId !== buffTargetId ? buffSourceId : null,
      bonusPp: buffPp,
      label: buffNote.trim() || undefined,
    });
    setBuffNote('');
  };

  return (
    <StudioModal
      isOpen={isOpen}
      onClose={onClose}
      ariaLabel={
        lang === 'tr'
          ? 'KKTC Seçim Sistemi, İttifaklar & Kurallar'
          : 'TRNC Electoral System, Alliances & Rules'
      }
      maxWidthClass="max-w-5xl"
      maxHeightClass="max-h-[90vh]"
    >
        <div className="studio-dark-surface flex items-center justify-between px-5 py-3.5 bg-[#090A0F] text-white shrink-0">
          <div className="flex items-center gap-2.5">
            <Shield className="w-4 h-4 text-white" />
            <h2 className="text-title font-bold">
              {lang === 'tr'
                ? 'KKTC Seçim Sistemi, İttifaklar & Kurallar'
                : 'TRNC Electoral System, Alliances & Rules'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 border border-white/25 hover:bg-white hover:text-[#090A0F] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5 px-5 py-2.5 bg-[#F4F5F7] border-b-[1.5px] border-[#090A0F] text-micro sm:text-body font-bold shrink-0">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`studio-btn px-3 py-1.5 ${
                activeTab === tab.id ? 'studio-btn-primary' : 'bg-white'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        <div className="p-5 overflow-y-auto space-y-5 text-body flex-1 bg-white">
          {activeTab === 'system' && <ElectoralSystemTab adapter={adapter} />}
          {activeTab === 'alliances' && <AlliancesTab adapter={adapter} />}
          {activeTab === 'parties' && <PartiesTab adapter={adapter} />}
          {activeTab === 'joint' && <JointListsTab adapter={adapter} />}

          {activeTab === 'seats' && (
            <div className="space-y-3">
              <p className="text-slate-600 text-body">
                {lang === 'tr'
                  ? 'KKTC Cumhuriyet Meclisi için 6 seçim bölgesinin milletvekili kontenjanlarını düzenleyin:'
                  : 'Adjust MP counts across the 6 electoral districts of TRNC Assembly:'}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {districts.map((d) => (
                  <div
                    key={d.id}
                    className="bg-[#F4F5F7] border border-[#090A0F] px-3 py-2.5 flex items-center justify-between gap-2"
                  >
                    <div>
                      <span className="font-mono text-micro text-slate-500 font-bold mr-1.5">
                        {d.id}
                      </span>
                      <span className="font-bold text-[#090A0F]">{d.name}</span>
                    </div>
                    <input
                      type="number"
                      min={1}
                      max={30}
                      value={d.mpCount}
                      onChange={(e) =>
                        updateDistrictMpCount(d.id, parseInt(e.target.value, 10) || 1)
                      }
                      className="w-16 studio-input px-2 py-1 text-right font-mono font-bold text-[#090A0F] bg-white"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'buffs' && (
            <div className="space-y-4">
              <form
                onSubmit={handleAddBuff}
                className="bg-[#F4F5F7] border-[1.5px] border-[#090A0F] p-4 space-y-3"
              >
                <div className="font-bold text-title text-[#090A0F] flex items-center gap-2">
                  <Zap className="w-4 h-4 text-amber-600" />
                  <span>
                    {lang === 'tr'
                      ? 'İlçe Düzeyinde Aday / Yerel Etki (±pp)'
                      : 'District-Level Candidate / Local Strength (±pp)'}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <div className="sm:col-span-3">
                    <select
                      value={buffDistId}
                      onChange={(e) => setBuffDistId(e.target.value)}
                      className="w-full studio-input px-2 py-1.5 bg-white font-semibold"
                    >
                      {districts.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.id} · {d.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-3">
                    <select
                      value={buffTargetId}
                      onChange={(e) => setBuffTargetId(e.target.value)}
                      className="w-full studio-input px-2 py-1.5 bg-white font-bold"
                    >
                      {visibleParties
                        .filter((p) => !p.isOther)
                        .map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.shortName}
                          </option>
                        ))}
                    </select>
                  </div>
                  <div className="sm:col-span-3">
                    <select
                      value={buffSourceId}
                      onChange={(e) => setBuffSourceId(e.target.value)}
                      className="w-full studio-input px-2 py-1.5 bg-white"
                    >
                      <option value="">{lang === 'tr' ? 'Orantılı' : 'Prop.'}</option>
                      {visibleParties
                        .filter((p) => p.id !== buffTargetId)
                        .map((p) => (
                          <option key={p.id} value={p.id}>
                            ← {p.shortName}
                          </option>
                        ))}
                    </select>
                  </div>
                  <div className="sm:col-span-3 flex items-center gap-1.5">
                    <input
                      type="number"
                      step={0.5}
                      min={-30}
                      max={30}
                      value={buffPp}
                      onChange={(e) => setBuffPp(parseFloat(e.target.value) || 0)}
                      className="w-20 studio-input px-2 py-1.5 text-right font-mono font-bold bg-white"
                    />
                    <span className="text-micro font-mono">pp</span>
                    <button type="submit" className="studio-btn studio-btn-primary px-3 py-1.5 flex-1">
                      <Plus className="w-3.5 h-3.5" />
                      <span>{lang === 'tr' ? 'Ekle' : 'Add'}</span>
                    </button>
                  </div>
                </div>
                <input
                  type="text"
                  value={buffNote}
                  onChange={(e) => setBuffNote(e.target.value)}
                  placeholder={lang === 'tr' ? 'Açıklama (opsiyonel)' : 'Optional note'}
                  className="w-full studio-input px-2.5 py-1.5 bg-white text-micro"
                />
              </form>

              <div className="space-y-1.5">
                {localBuffs.map((b) => {
                  const distName =
                    projection.districtResults[b.unitId]?.name || b.unitId;
                  const tgt = parties.find((p) => p.id === b.targetId);
                  const src = b.sourceId ? parties.find((p) => p.id === b.sourceId) : null;
                  return (
                    <div
                      key={b.id}
                      className="border border-[#090A0F]/30 px-3 py-2 flex items-center justify-between gap-2 bg-white"
                    >
                      <label className="flex items-center gap-2 cursor-pointer text-micro">
                        <input
                          type="checkbox"
                          checked={b.enabled}
                          onChange={() => toggleLocalBuff(b.id)}
                          className="accent-[#090A0F]"
                        />
                        <span className="font-bold text-[#090A0F]">
                          {distName} · {tgt?.shortName || b.targetId}
                          {src ? ` ← ${src.shortName}` : ''}
                        </span>
                        {b.label && <span className="text-slate-500">({b.label})</span>}
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          step={0.5}
                          min={-30}
                          max={30}
                          value={b.bonusPp}
                          onChange={(e) =>
                            updateLocalBuff(b.id, { bonusPp: parseFloat(e.target.value) || 0 })
                          }
                          className="w-16 studio-input px-1.5 py-0.5 text-right font-mono font-bold text-micro"
                        />
                        <span className="text-[11px] font-mono">pp</span>
                        <button
                          type="button"
                          onClick={() => removeLocalBuff(b.id)}
                          className="p-1 text-slate-400 hover:text-rose-700"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
    </StudioModal>
  );
};
