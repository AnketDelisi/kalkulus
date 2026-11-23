import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { PartyConfig } from '../../types/election';
import { formatPct } from '../../utils/format';
import { ColorPicker } from '../ColorPicker';
import { LogoPicker } from '../LogoPicker';
import { PartyLogo } from '../PartyLogo';
import { RulesAdapter } from './types';

interface PartiesTabProps {
  adapter: RulesAdapter;
}

export const PartiesTab: React.FC<PartiesTabProps> = ({ adapter }) => {
  const {
    lang,
    parties,
    alliances,
    addCustomParty,
    updatePartyConfig,
    removeCustomParty,
    togglePartyHidden,
    resetPartyColors,
    defaultNewPartyColor = '#0D9488',
  } = adapter;

  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [donorPickById, setDonorPickById] = useState<Record<string, string>>({});

  // Add Custom Party form state
  const [newShort, setNewShort] = useState('');
  const [newFull, setNewFull] = useState('');
  const [newColor, setNewColor] = useState(defaultNewPartyColor);
  const [newAlliance, setNewAlliance] = useState('');
  const [newExempt, setNewExempt] = useState(false);
  const [newLogoUrl, setNewLogoUrl] = useState<string | undefined>(undefined);
  const [newLogoPreserveColors, setNewLogoPreserveColors] = useState(false);
  const [newProxyWeights, setNewProxyWeights] = useState<Record<string, number>>({});
  const [newDonorPick, setNewDonorPick] = useState('');

  const manageableParties = useMemo(
    () => parties.filter((p) => !p.isOther),
    [parties]
  );

  const visibleParties = useMemo(() => {
    const q = search.trim().toLowerCase();
    return manageableParties
      .filter((p) => !p.isHidden)
      .filter(
        (p) =>
          !q ||
          p.shortName.toLowerCase().includes(q) ||
          p.fullName.toLowerCase().includes(q)
      );
  }, [manageableParties, search]);

  const hiddenParties = useMemo(
    () => manageableParties.filter((p) => p.isHidden),
    [manageableParties]
  );

  const activeDonors = useMemo(
    () => manageableParties.filter((p) => !p.isHidden),
    [manageableParties]
  );

  const existingColorEntries = useMemo(
    () => activeDonors.map((p) => ({ id: p.id, label: p.shortName, color: p.color })),
    [activeDonors]
  );

  const normalizeWeights = (weights: Record<string, number>): Record<string, number> => {
    const sum = Object.values(weights).reduce((acc, w) => acc + Math.max(0, w), 0);
    if (sum <= 0) return weights;
    const out: Record<string, number> = {};
    for (const [k, v] of Object.entries(weights)) {
      if (v > 0) out[k] = Number((v / sum).toFixed(4));
    }
    return out;
  };

  const handleAddProxyDonor = (party: PartyConfig) => {
    const candidates = activeDonors.filter(
      (d) => d.id !== party.id && !(d.id in (party.proxyWeights || {}))
    );
    const chosenId =
      donorPickById[party.id] && candidates.some((c) => c.id === donorPickById[party.id])
        ? donorPickById[party.id]
        : candidates[0]?.id;
    if (!chosenId) return;
    const nextWeights = { ...(party.proxyWeights || {}), [chosenId]: 0.5 };
    updatePartyConfig(party.id, {
      proxyWeights: normalizeWeights(nextWeights),
      useProxyOverride: true,
    });
  };

  const handleUpdateProxyPct = (party: PartyConfig, donorId: string, pct: number) => {
    const clamped = Math.max(0, Math.min(100, pct));
    const nextWeights = { ...(party.proxyWeights || {}), [donorId]: clamped / 100 };
    updatePartyConfig(party.id, {
      proxyWeights: nextWeights,
      useProxyOverride: true,
    });
  };

  const handleRemoveProxyDonor = (party: PartyConfig, donorId: string) => {
    const nextWeights = { ...(party.proxyWeights || {}) };
    delete nextWeights[donorId];
    const hasLeft = Object.keys(nextWeights).length > 0;
    updatePartyConfig(party.id, {
      proxyWeights: hasLeft ? normalizeWeights(nextWeights) : undefined,
      useProxyOverride: hasLeft ? true : false,
    });
  };

  const handleCreateCustomParty = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newShort.trim()) return;
    const hasProxy = Object.keys(newProxyWeights).length > 0;
    addCustomParty(
      newShort.trim(),
      newFull.trim() || newShort.trim(),
      newColor,
      newAlliance || null,
      hasProxy ? normalizeWeights(newProxyWeights) : undefined,
      {
        ...(newLogoUrl ? { logoUrl: newLogoUrl } : {}),
        ...(newLogoUrl && newLogoPreserveColors ? { logoPreserveColors: true } : {}),
        ...(newExempt ? { thresholdExempt: true } : {}),
      }
    );
    setNewShort('');
    setNewFull('');
    setNewAlliance('');
    setNewExempt(false);
    setNewLogoUrl(undefined);
    setNewLogoPreserveColors(false);
    setNewProxyWeights({});
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Left: Party Directory */}
      <div className="lg:col-span-7 space-y-3">
        <div className="bg-[#F4F5F7] border-[1.5px] border-[#090A0F] p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-title font-bold text-[#090A0F]">
              {lang === 'tr' ? 'Parti Dizini, Logo & Coğrafi Vekil' : 'Party Directory, Logos & Proxy'}
            </h3>
            <button
              type="button"
              onClick={resetPartyColors}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-micro font-semibold border border-[#090A0F] bg-white hover:bg-[#090A0F] hover:text-white transition-colors"
            >
              <RotateCcw className="w-3 h-3" />
              <span>{lang === 'tr' ? 'Varsayılan Renkler' : 'Reset Colors'}</span>
            </button>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={lang === 'tr' ? 'Parti ara...' : 'Search parties...'}
              className="w-full studio-input pl-8 pr-2.5 py-1.5 text-body bg-white"
            />
          </div>

          <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
            {visibleParties.map((p) => {
              const expanded = expandedId === p.id;
              const weightsEntries = Object.entries(p.proxyWeights || {});
              const proxySumPct = weightsEntries.reduce((acc, [, w]) => acc + w * 100, 0);
              const availableDonors = activeDonors.filter(
                (d) => d.id !== p.id && !(d.id in (p.proxyWeights || {}))
              );

              return (
                <div key={p.id} className="bg-white border border-[#090A0F]">
                  {/* Summary Row */}
                  <div className="px-3 py-2 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <ColorPicker
                        value={p.color}
                        onChange={(color) => updatePartyConfig(p.id, { color })}
                        lang={lang}
                        size="sm"
                        label={p.shortName}
                        logoUrl={p.logoUrl}
                        logoPreserveColors={p.logoPreserveColors}
                        existingColors={existingColorEntries}
                        excludeId={p.id}
                        title={lang === 'tr' ? 'Renk' : 'Color'}
                      />
                      <PartyLogo
                        logoUrl={p.logoUrl}
                        color={p.color}
                        preserveColors={p.logoPreserveColors}
                        alt={p.shortName}
                        className="w-5 h-5"
                        fallbackSwatch
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-bold text-[#090A0F]">{p.shortName}</span>
                          {p.isCustom && (
                            <span className="px-1 py-0.2 text-[9px] font-mono font-bold bg-teal-100 text-teal-900 border border-teal-700/30">
                              {lang === 'tr' ? 'ÖZEL' : 'CUSTOM'}
                            </span>
                          )}
                          {p.thresholdExempt && (
                            <span className="px-1 py-0.2 text-[9px] font-mono font-bold bg-amber-100 text-amber-900 border border-amber-700/30">
                              {lang === 'tr' ? 'MUAF' : 'EXEMPT'}
                            </span>
                          )}
                          {(p.useProxyOverride || (p.isCustom && weightsEntries.length > 0)) && (
                            <span className="px-1 py-0.2 text-[9px] font-mono font-bold bg-indigo-100 text-indigo-900 border border-indigo-700/30">
                              {lang === 'tr' ? 'VEKİL' : 'PROXY'}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">{p.fullName}</div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <select
                        value={p.allianceId || ''}
                        onChange={(e) =>
                          updatePartyConfig(p.id, {
                            allianceId: e.target.value ? e.target.value : null,
                          })
                        }
                        className="studio-input px-2 py-1 text-micro max-w-[130px]"
                      >
                        <option value="">{lang === 'tr' ? 'İttifaksız' : 'Independent'}</option>
                        {alliances.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.shortName}
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        onClick={() => setExpandedId(expanded ? null : p.id)}
                        className={`p-1.5 border transition-colors ${
                          expanded
                            ? 'bg-[#090A0F] text-white border-[#090A0F]'
                            : 'border-[#090A0F]/25 text-[#090A0F] hover:bg-slate-100'
                        }`}
                        title={lang === 'tr' ? 'Detaylar' : 'Details'}
                      >
                        {expanded ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </button>

                      {p.isCustom ? (
                        <button
                          type="button"
                          onClick={() => removeCustomParty(p.id)}
                          className="p-1.5 border border-[#090A0F]/25 text-rose-700 hover:bg-rose-600 hover:text-white transition-colors"
                          title={lang === 'tr' ? 'Özel partiyi sil' : 'Delete custom party'}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => togglePartyHidden(p.id)}
                          className="p-1.5 border border-[#090A0F]/25 text-slate-600 hover:bg-slate-800 hover:text-white transition-colors"
                          title={
                            lang === 'tr'
                              ? 'Simülasyondan gizle (oyunu Diğere aktar)'
                              : 'Hide from simulation'
                          }
                        >
                          <EyeOff className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Expanded Party Details Drawer */}
                  {expanded && (
                    <div className="border-t border-[#090A0F]/20 bg-slate-50/75 p-3 space-y-3 text-micro">
                      {/* Rename & Baraj Exempt */}
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
                        <div className="sm:col-span-3">
                          <label className="block text-[10px] font-bold uppercase text-slate-500 mb-0.5">
                            {lang === 'tr' ? 'Kısa Ad' : 'Short'}
                          </label>
                          <input
                            type="text"
                            value={p.shortName}
                            onChange={(e) => updatePartyConfig(p.id, { shortName: e.target.value })}
                            className="w-full studio-input px-2 py-1 text-micro font-bold bg-white"
                          />
                        </div>
                        <div className="sm:col-span-6">
                          <label className="block text-[10px] font-bold uppercase text-slate-500 mb-0.5">
                            {lang === 'tr' ? 'Tam Ad' : 'Full Name'}
                          </label>
                          <input
                            type="text"
                            value={p.fullName}
                            onChange={(e) => updatePartyConfig(p.id, { fullName: e.target.value })}
                            className="w-full studio-input px-2 py-1 text-micro bg-white"
                          />
                        </div>
                        <div className="sm:col-span-3">
                          <label className="inline-flex items-center gap-1.5 cursor-pointer py-1 font-bold text-[#090A0F]">
                            <input
                              type="checkbox"
                              checked={Boolean(p.thresholdExempt)}
                              onChange={(e) =>
                                updatePartyConfig(p.id, { thresholdExempt: e.target.checked })
                              }
                              className="accent-[#090A0F] w-3.5 h-3.5"
                            />
                            <span>{lang === 'tr' ? 'Baraj Muaf' : 'Baraj Exempt'}</span>
                          </label>
                        </div>
                      </div>

                      {/* Logo Picker & Upload */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-[#090A0F]">
                            {lang === 'tr' ? 'Parti Logosu:' : 'Party Logo:'}
                          </span>
                          <LogoPicker
                            logoUrl={p.logoUrl}
                            logoPreserveColors={p.logoPreserveColors}
                            color={p.color}
                            lang={lang}
                            onChange={(next) => updatePartyConfig(p.id, next)}
                          />
                        </div>
                        <span className="text-[10px] text-slate-500">
                          {lang === 'tr' ? '55 SVG galeri veya yükleme' : '55 SVGs or upload'}
                        </span>
                      </div>

                      {/* Geographic Proxy Builder */}
                      <div className="pt-2 border-t border-slate-200 space-y-2">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-[#090A0F]">
                              {lang === 'tr' ? 'Coğrafi Vekil Dağılımı' : 'Geographic Proxy Weights'}
                            </span>
                            {!p.isCustom && weightsEntries.length > 0 && (
                              <label className="inline-flex items-center gap-1 cursor-pointer text-[11px] font-semibold text-indigo-900">
                                <input
                                  type="checkbox"
                                  checked={Boolean(p.useProxyOverride)}
                                  onChange={(e) =>
                                    updatePartyConfig(p.id, { useProxyOverride: e.target.checked })
                                  }
                                  className="accent-[#090A0F] w-3 h-3"
                                />
                                <span>{lang === 'tr' ? 'Baz yerine kullan' : 'Override baseline'}</span>
                              </label>
                            )}
                          </div>
                          {weightsEntries.length > 0 && Math.abs(proxySumPct - 100) > 0.2 && (
                            <button
                              type="button"
                              onClick={() =>
                                updatePartyConfig(p.id, {
                                  proxyWeights: normalizeWeights(p.proxyWeights || {}),
                                  useProxyOverride: true,
                                })
                              }
                              className="px-1.5 py-0.5 text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-700/40"
                            >
                              {lang === 'tr'
                                ? `Toplam ${formatPct(proxySumPct, lang, 0)} → %100 yap`
                                : `Sum ${formatPct(proxySumPct, lang, 0)} → 100%`}
                            </button>
                          )}
                        </div>

                        {weightsEntries.length > 0 && (
                          <div className="space-y-1">
                            {weightsEntries.map(([dId, w]) => {
                              const donor = parties.find((x) => x.id === dId);
                              return (
                                <div key={dId} className="flex items-center gap-2">
                                  <span
                                    className="w-2.5 h-2.5 rounded-full shrink-0"
                                    style={{ backgroundColor: donor?.color || '#64748b' }}
                                  />
                                  <span className="font-bold w-16 truncate">
                                    {donor?.shortName || dId}
                                  </span>
                                  <input
                                    type="range"
                                    min={0}
                                    max={100}
                                    step={1}
                                    value={Math.round(w * 100)}
                                    onChange={(e) =>
                                      handleUpdateProxyPct(
                                        p,
                                        dId,
                                        parseInt(e.target.value, 10) || 0
                                      )
                                    }
                                    className="flex-1 accent-[#090A0F]"
                                  />
                                  <input
                                    type="number"
                                    min={0}
                                    max={100}
                                    value={Math.round(w * 100)}
                                    onChange={(e) =>
                                      handleUpdateProxyPct(
                                        p,
                                        dId,
                                        parseInt(e.target.value, 10) || 0
                                      )
                                    }
                                    className="w-14 studio-input px-1.5 py-0.5 text-right font-mono font-bold bg-white"
                                  />
                                  <span className="text-[10px] text-slate-500">%</span>
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveProxyDonor(p, dId)}
                                    className="p-0.5 text-slate-400 hover:text-rose-700"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        )}

                        {availableDonors.length > 0 && (
                          <div className="flex items-center gap-1.5">
                            <select
                              value={donorPickById[p.id] || availableDonors[0]?.id || ''}
                              onChange={(e) =>
                                setDonorPickById((prev) => ({ ...prev, [p.id]: e.target.value }))
                              }
                              className="studio-input px-2 py-1 text-micro bg-white"
                            >
                              {availableDonors.map((d) => (
                                <option key={d.id} value={d.id}>
                                  {d.shortName}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              onClick={() => handleAddProxyDonor(p)}
                              className="inline-flex items-center gap-1 px-2 py-1 border border-[#090A0F] bg-white hover:bg-[#090A0F] hover:text-white font-semibold"
                            >
                              <Plus className="w-3 h-3" />
                              <span>{lang === 'tr' ? 'Vekil Ekle' : 'Add Donor'}</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Hidden Built-in Parties Restore Tray */}
        {hiddenParties.length > 0 && (
          <div className="bg-slate-50 border border-[#090A0F]/30 p-3 space-y-2">
            <div className="text-micro font-bold uppercase tracking-wider text-slate-600">
              {lang === 'tr' ? 'Gizlenen Partiler' : 'Hidden Parties'} ({hiddenParties.length})
            </div>
            <div className="flex flex-wrap gap-1.5">
              {hiddenParties.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => togglePartyHidden(p.id)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white border border-[#090A0F] text-micro font-bold hover:bg-[#090A0F] hover:text-white transition-colors"
                >
                  <Eye className="w-3 h-3" />
                  <span>{p.shortName}</span>
                  <span className="text-[10px] opacity-75">
                    ({lang === 'tr' ? 'Geri Al' : 'Restore'})
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Right: Add Custom Party Form */}
      <form
        onSubmit={handleCreateCustomParty}
        className="lg:col-span-5 bg-[#F4F5F7] border-[1.5px] border-[#090A0F] p-4 space-y-3 h-fit"
      >
        <div className="flex items-center gap-2 text-title font-bold text-[#090A0F]">
          <Sparkles className="w-4 h-4" />
          <span>{lang === 'tr' ? 'Özel Parti Oluştur' : 'Create Custom Party'}</span>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="block eyebrow mb-1">
              {lang === 'tr' ? 'Kısa Ad *' : 'Short Name *'}
            </label>
            <input
              type="text"
              placeholder={lang === 'tr' ? 'örn: DEVA' : 'e.g. NEW'}
              value={newShort}
              onChange={(e) => setNewShort(e.target.value)}
              className="w-full studio-input px-2.5 py-1.5 bg-white font-bold"
            />
          </div>
          <div>
            <label className="block eyebrow mb-1">
              {lang === 'tr' ? 'Renk & İttifak' : 'Color & Alliance'}
            </label>
            <div className="flex items-center gap-1.5">
              <ColorPicker
                value={newColor}
                onChange={setNewColor}
                lang={lang}
                size="md"
                label={newShort.trim() || (lang === 'tr' ? 'YENİ' : 'NEW')}
                logoUrl={newLogoUrl}
                logoPreserveColors={newLogoPreserveColors}
                existingColors={existingColorEntries}
              />
              <select
                value={newAlliance}
                onChange={(e) => setNewAlliance(e.target.value)}
                className="flex-1 min-w-0 studio-input px-2 py-1.5 bg-white text-micro"
              >
                <option value="">{lang === 'tr' ? 'İttifaksız' : 'No alliance'}</option>
                {alliances.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.shortName}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div>
          <label className="block eyebrow mb-1">
            {lang === 'tr' ? 'Tam Parti Adı' : 'Full Party Name'}
          </label>
          <input
            type="text"
            placeholder={lang === 'tr' ? 'Partinin resmi veya tam adı' : 'Full party name'}
            value={newFull}
            onChange={(e) => setNewFull(e.target.value)}
            className="w-full studio-input px-2.5 py-1.5 bg-white"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <label className="inline-flex items-center gap-1.5 text-micro font-bold text-[#090A0F] cursor-pointer">
            <input
              type="checkbox"
              checked={newExempt}
              onChange={(e) => setNewExempt(e.target.checked)}
              className="accent-[#090A0F] w-3.5 h-3.5"
            />
            <span>{lang === 'tr' ? 'Seçim barajından muaf' : 'Threshold exempt'}</span>
          </label>

          <LogoPicker
            logoUrl={newLogoUrl}
            logoPreserveColors={newLogoPreserveColors}
            color={newColor}
            lang={lang}
            onChange={(next) => {
              setNewLogoUrl(next.logoUrl);
              setNewLogoPreserveColors(Boolean(next.logoPreserveColors));
            }}
          />
        </div>

        {/* Optional Geographic Proxy Donor Selection */}
        <div className="border-t border-[#090A0F]/20 pt-2.5 space-y-2">
          <div className="text-micro font-bold text-[#090A0F]">
            {lang === 'tr'
              ? 'Coğrafi Dağılım Vekili (Opsiyonel)'
              : 'Geographic Proxy Donors (Optional)'}
          </div>
          {Object.keys(newProxyWeights).length > 0 && (
            <div className="space-y-1">
              {Object.entries(newProxyWeights).map(([dId, w]) => {
                const donor = activeDonors.find((x) => x.id === dId);
                return (
                  <div key={dId} className="flex items-center gap-2 text-micro">
                    <span className="font-bold w-16 truncate">{donor?.shortName || dId}</span>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={Math.round(w * 100)}
                      onChange={(e) =>
                        setNewProxyWeights((prev) => ({
                          ...prev,
                          [dId]: (parseInt(e.target.value, 10) || 0) / 100,
                        }))
                      }
                      className="w-16 studio-input px-1.5 py-0.5 text-right font-mono bg-white"
                    />
                    <span className="text-[10px] text-slate-500">%</span>
                    <button
                      type="button"
                      onClick={() =>
                        setNewProxyWeights((prev) => {
                          const nxt = { ...prev };
                          delete nxt[dId];
                          return nxt;
                        })
                      }
                      className="text-slate-400 hover:text-rose-700"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
          <div className="flex items-center gap-1.5">
            <select
              value={newDonorPick || activeDonors[0]?.id || ''}
              onChange={(e) => setNewDonorPick(e.target.value)}
              className="flex-1 studio-input px-2 py-1 text-micro bg-white"
            >
              {activeDonors
                .filter((d) => !(d.id in newProxyWeights))
                .map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.shortName} — {d.fullName}
                  </option>
                ))}
            </select>
            <button
              type="button"
              onClick={() => {
                const avail = activeDonors.filter((d) => !(d.id in newProxyWeights));
                const pick =
                  newDonorPick && avail.some((d) => d.id === newDonorPick)
                    ? newDonorPick
                    : avail[0]?.id;
                if (!pick) return;
                setNewProxyWeights((prev) => ({ ...prev, [pick]: 0.5 }));
              }}
              className="px-2 py-1 text-micro font-bold border border-[#090A0F] bg-white hover:bg-slate-100"
            >
              +{lang === 'tr' ? 'Vekil' : 'Proxy'}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={!newShort.trim()}
          className="studio-btn studio-btn-primary w-full py-2 disabled:opacity-40"
        >
          <Plus className="w-4 h-4" />
          <span>{lang === 'tr' ? 'Partiyi Simülasyona Ekle' : 'Add Party to Simulation'}</span>
        </button>
      </form>
    </div>
  );
};
