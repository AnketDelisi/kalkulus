import React, { useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import {
  GitMerge,
  Landmark,
  Layers,
  Scale,
  Shield,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { translations } from '../i18n/translations';
import { useElectionStore } from '../store/useElectionStore';
import { BaselineId } from '../types/election';
import { BuffManagerTab } from './BuffManagerTab';
import { LocalDynamicsModal } from './LocalDynamicsModal';
import { AlliancesTab } from './rules/AlliancesTab';
import { ElectoralSystemTab } from './rules/ElectoralSystemTab';
import { JointListsTab } from './rules/JointListsTab';
import { PartiesTab } from './rules/PartiesTab';
import { RulesAdapter } from './rules/types';
import { StudioModal } from './StudioModal';

interface AllianceAndRulesModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type RulesTabId = 'system' | 'alliances' | 'parties' | 'joint' | 'seats' | 'buffs';

export const AllianceAndRulesModal: React.FC<AllianceAndRulesModalProps> = ({
  isOpen,
  onClose,
}) => {
  const {

    lang,
    electionMode,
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
} = useElectionStore(
  useShallow((s) => ({
    lang: s.lang,
    electionMode: s.electionMode,
    baselineId: s.baselineId,
    swingMode: s.swingMode,
    dhondtMode: s.dhondtMode,
    thresholdPct: s.thresholdPct,
    majorityBonus: s.majorityBonus,
    parties: s.parties,
    alliances: s.alliances,
    jointListRules: s.jointListRules,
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
  }))
);

  const [activeTab, setActiveTab] = useState<RulesTabId>('system');

  const t = translations[lang];

  const adapter: RulesAdapter = useMemo(
    () => ({
      lang,
      baselineId,
      baselineOptions: [
        {
          id: 'blended_90_10',
          label: t.baselineBlended,
          description:
            lang === 'tr'
              ? '2023 Genel + 2024 Yerel harmanı (güncel oy coğrafyası)'
              : 'Blended 2023 General + 2024 Local geography',
        },
        {
          id: '2023_general',
          label: t.baseline2023,
          description:
            lang === 'tr'
              ? '14 Mayıs 2023 resmî YSK sandık sonuçları'
              : 'Official 14 May 2023 YSK results',
        },
        {
          id: 'custom',
          label: t.baselineCustom,
        },
      ],
      setBaselineId: (id) => setBaselineId(id as BaselineId),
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
      defaultNewPartyColor: '#14B8A6',
    }),
    [
      lang,
      baselineId,
      t.baselineBlended,
      t.baseline2023,
      t.baselineCustom,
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

  if (electionMode === 'local') {
    return <LocalDynamicsModal isOpen={isOpen} onClose={onClose} initialTab="tactical" />;
  }

  const districtCount = Object.keys(projection.districtResults).length || 87;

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
      label:
        lang === 'tr'
          ? `${districtCount} Çevre (${projection.totalSeatsAllocated} MV)`
          : `${districtCount} Dist. (${projection.totalSeatsAllocated} MPs)`,
    },
    {
      id: 'buffs',
      icon: <Zap className="w-3.5 h-3.5" />,
      label: lang === 'tr' ? 'Yerel Güç' : 'Local Strength',
    },
  ];

  return (
    <StudioModal
      isOpen={isOpen}
      onClose={onClose}
      ariaLabel={t.rulesAndAlliancesBtn}
      maxWidthClass="max-w-5xl"
      maxHeightClass="max-h-[90vh]"
    >
        {/* Modal Header */}
        <div className="studio-dark-surface flex items-center justify-between px-5 py-3.5 bg-[#090A0F] text-white shrink-0">
          <div className="flex items-center gap-2.5">
            <Shield className="w-4 h-4 text-white" />
            <h2 className="text-title font-bold">{t.rulesAndAlliancesBtn}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 border border-white/25 hover:bg-white hover:text-[#090A0F] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Sub-navigation Tabs */}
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

        {/* Modal Body */}
        <div className="p-5 overflow-y-auto space-y-5 text-body flex-1 bg-white">
          {activeTab === 'system' && <ElectoralSystemTab adapter={adapter} />}
          {activeTab === 'alliances' && <AlliancesTab adapter={adapter} />}
          {activeTab === 'parties' && <PartiesTab adapter={adapter} />}
          {activeTab === 'joint' && <JointListsTab adapter={adapter} />}

          {activeTab === 'seats' && (
            <div className="space-y-3">
              <p className="text-slate-600 text-body">
                {lang === 'tr'
                  ? `${districtCount} seçim çevresinin çıkardığı milletvekili sayılarını YSK güncellemelerine veya özel senaryolara göre aşağıdan değiştirebilirsiniz.`
                  : `Adjust MP allocations across ${districtCount} electoral districts below.`}
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 max-h-[460px] overflow-y-auto pr-1">
                {Object.values(projection.districtResults)
                  .sort((a, b) => a.id.localeCompare(b.id))
                  .map((d) => (
                    <div
                      key={d.id}
                      className="bg-[#F4F5F7] border border-[#090A0F] px-3 py-2 flex items-center justify-between gap-2"
                    >
                      <div className="truncate">
                        <span className="font-mono text-micro text-slate-500 font-bold mr-1.5">
                          {d.id}
                        </span>
                        <span className="font-bold text-[#090A0F]">{d.name}</span>
                      </div>
                      <input
                        type="number"
                        min={1}
                        max={50}
                        value={d.mpCount}
                        onChange={(e) =>
                          updateDistrictMpCount(d.id, parseInt(e.target.value, 10) || 1)
                        }
                        className="w-14 studio-input px-2 py-1 text-right font-bold text-[#090A0F] bg-white"
                      />
                    </div>
                  ))}
              </div>
            </div>
          )}

          {activeTab === 'buffs' && <BuffManagerTab />}
        </div>
    </StudioModal>
  );
};
