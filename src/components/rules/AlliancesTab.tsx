import React, { useMemo, useState } from 'react';
import { Check, CheckCircle2, Pencil, Plus, ShieldAlert, Trash2, Users, X } from 'lucide-react';
import { formatPct } from '../../utils/format';
import { ColorPicker } from '../ColorPicker';
import { PartyLogo } from '../PartyLogo';
import { RulesAdapter } from './types';

interface AlliancesTabProps {
  adapter: RulesAdapter;
}

export const AlliancesTab: React.FC<AlliancesTabProps> = ({ adapter }) => {
  const {
    lang,
    thresholdPct,
    parties,
    alliances,
    projection,
    addAlliance,
    updateAlliance,
    removeAlliance,
    updatePartyConfig,
  } = adapter;

  const [newShort, setNewShort] = useState('');
  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState('#F97316');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editShort, setEditShort] = useState('');
  const [editName, setEditName] = useState('');
  const [editColor, setEditColor] = useState('#090A0F');

  const activeParties = parties.filter((p) => !p.isOther && !p.isHidden);
  const independentParties = activeParties.filter((p) => !p.allianceId);
  const allianceById = Object.fromEntries(alliances.map((a) => [a.id, a]));
  const existingAllianceColors = useMemo(
    () => alliances.map((a) => ({ id: a.id, label: a.shortName, color: a.color })),
    [alliances]
  );

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newShort.trim()) return;
    addAlliance(newName.trim() || newShort.trim(), newShort.trim().toUpperCase(), newColor);
    setNewShort('');
    setNewName('');
  };

  const beginEdit = (id: string) => {
    const a = allianceById[id];
    if (!a) return;
    setEditingId(id);
    setEditShort(a.shortName);
    setEditName(a.name);
    setEditColor(a.color);
  };

  const saveEdit = (id: string) => {
    if (!editShort.trim()) return;
    updateAlliance(id, {
      shortName: editShort.trim().toUpperCase(),
      name: editName.trim() || editShort.trim(),
      color: editColor,
    });
    setEditingId(null);
  };

  return (
    <div className="space-y-5">
      {/* Create Alliance Form */}
      <form
        onSubmit={handleCreate}
        className="bg-[#F4F5F7] border-[1.5px] border-[#090A0F] p-4 space-y-3"
      >
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h3 className="text-title font-bold text-[#090A0F] flex items-center gap-2">
            <Users className="w-4 h-4" />
            <span>{lang === 'tr' ? 'Yeni İttifak Oluştur' : 'Create New Alliance'}</span>
          </h3>
          <span className="text-[11px] font-mono text-slate-600">
            {lang === 'tr'
              ? `Seçim Barajı: %${thresholdPct.toFixed(1)}`
              : `Threshold: ${thresholdPct.toFixed(1)}%`}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
          <div className="sm:col-span-3">
            <input
              type="text"
              placeholder={lang === 'tr' ? 'Kısa kod (örn: MERKEZ)' : 'Short code (e.g. CENTER)'}
              value={newShort}
              onChange={(e) => setNewShort(e.target.value)}
              className="w-full studio-input px-2.5 py-1.5 text-body font-bold"
            />
          </div>
          <div className="sm:col-span-5">
            <input
              type="text"
              placeholder={lang === 'tr' ? 'İttifak tam adı' : 'Full alliance name'}
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="w-full studio-input px-2.5 py-1.5 text-body"
            />
          </div>
          <div className="sm:col-span-4 flex items-center gap-2">
            <ColorPicker
              value={newColor}
              onChange={setNewColor}
              lang={lang}
              size="md"
              label={newShort.trim() || (lang === 'tr' ? 'İTTİFAK' : 'BLOC')}
              existingColors={existingAllianceColors}
              title={lang === 'tr' ? 'İttifak rengi' : 'Alliance color'}
            />
            <button type="submit" className="studio-btn studio-btn-primary px-3 py-2 flex-1">
              <Plus className="w-3.5 h-3.5" />
              <span>{lang === 'tr' ? 'İttifak Ekle' : 'Add Alliance'}</span>
            </button>
          </div>
        </div>
      </form>

      {/* Visual Alliance Cards */}
      {alliances.length === 0 ? (
        <div className="border border-dashed border-[#090A0F]/35 p-6 text-center text-slate-500 text-body">
          {lang === 'tr'
            ? 'Aktif ittifak bulunmuyor. Tüm partiler barajı tek başına aşmaya çalışıyor — yukarıdan yeni ittifak kurabilirsiniz.'
            : 'No active alliances configured. Use the form above to form a coalition alliance.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {alliances.map((alliance) => {
            const members = activeParties.filter((p) => p.allianceId === alliance.id);
            const combinedShare = members.reduce(
              (acc, p) => acc + (projection.nationalPartyShares[p.id] || 0),
              0
            );
            const combinedSeats = members.reduce(
              (acc, p) => acc + (projection.partyTotalSeats[p.id] || 0),
              0
            );
            const passed =
              thresholdPct <= 0 ||
              (members.length > 0 && combinedShare >= thresholdPct - 1e-9);
            const isEditing = editingId === alliance.id;

            return (
              <div
                key={alliance.id}
                className="bg-white border-[1.5px] border-[#090A0F] flex flex-col justify-between shadow-[2px_2px_0px_rgba(9,10,15,0.08)]"
              >
                {/* Color Top Bar */}
                <div className="h-1.5 w-full" style={{ backgroundColor: alliance.color }} />

                <div className="p-3.5 space-y-3">
                  {/* Card Header */}
                  {isEditing ? (
                    <div className="space-y-2 bg-slate-50 p-2 border border-[#090A0F]/25">
                      <div className="flex items-center gap-2">
                        <ColorPicker
                          value={editColor}
                          onChange={setEditColor}
                          lang={lang}
                          size="sm"
                          label={editShort.trim() || alliance.shortName}
                          existingColors={existingAllianceColors}
                          excludeId={alliance.id}
                          title={lang === 'tr' ? 'İttifak rengi' : 'Alliance color'}
                        />
                        <input
                          type="text"
                          value={editShort}
                          onChange={(e) => setEditShort(e.target.value)}
                          className="w-28 studio-input px-2 py-1 text-micro font-bold"
                        />
                        <input
                          type="text"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          className="flex-1 min-w-0 studio-input px-2 py-1 text-micro"
                        />
                      </div>
                      <div className="flex justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="studio-btn px-2 py-1 text-micro"
                        >
                          <X className="w-3 h-3" />
                          <span>{lang === 'tr' ? 'İptal' : 'Cancel'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => saveEdit(alliance.id)}
                          className="studio-btn studio-btn-primary px-2.5 py-1 text-micro"
                        >
                          <Check className="w-3 h-3" />
                          <span>{lang === 'tr' ? 'Kaydet' : 'Save'}</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span
                            className="px-1.5 py-0.5 text-[10px] font-mono font-bold border border-[#090A0F]"
                            style={{ backgroundColor: alliance.color, color: '#FFFFFF' }}
                          >
                            {alliance.shortName}
                          </span>
                          <h4 className="font-bold text-title text-[#090A0F]">{alliance.name}</h4>
                        </div>
                        <div className="mt-1 flex items-center gap-2.5 text-micro font-mono tabular-nums">
                          <span className="font-bold text-[#090A0F]">
                            {formatPct(combinedShare, lang, 2)}
                          </span>
                          <span className="text-slate-500">·</span>
                          <span className="font-bold text-[#090A0F]">
                            {combinedSeats} {lang === 'tr' ? 'MV' : 'MPs'}
                          </span>
                          {thresholdPct > 0 && (
                            <span
                              className={`inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-bold ${
                                passed
                                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-700/30'
                                  : 'bg-rose-100 text-rose-800 border border-rose-700/30'
                              }`}
                            >
                              {passed ? (
                                <CheckCircle2 className="w-3 h-3" />
                              ) : (
                                <ShieldAlert className="w-3 h-3" />
                              )}
                              {passed
                                ? lang === 'tr'
                                  ? 'Barajı Geçti'
                                  : 'Clears'
                                : lang === 'tr'
                                ? 'Baraj Altı'
                                : 'Below'}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => beginEdit(alliance.id)}
                          className="p-1.5 border border-[#090A0F]/25 text-[#090A0F] hover:bg-slate-100 transition-colors"
                          title={lang === 'tr' ? 'İttifakı düzenle' : 'Edit alliance'}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeAlliance(alliance.id)}
                          className="p-1.5 border border-[#090A0F]/25 text-rose-700 hover:bg-rose-600 hover:text-white transition-colors"
                          title={lang === 'tr' ? 'İttifakı feshet / sil' : 'Dissolve alliance'}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Clickable Member Party Toggle Chips */}
                  <div className="space-y-1.5">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      {lang === 'tr'
                        ? 'Üye Partileri Tıkla / Ekle / Çıkar'
                        : 'Click Parties to Assign / Unassign'}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {activeParties.map((p) => {
                        const isMember = p.allianceId === alliance.id;
                        const otherAlliance =
                          p.allianceId && p.allianceId !== alliance.id
                            ? allianceById[p.allianceId]
                            : null;
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() =>
                              updatePartyConfig(p.id, {
                                allianceId: isMember ? null : alliance.id,
                              })
                            }
                            className={`inline-flex items-center gap-1.5 px-2 py-1 text-micro font-bold border transition-all ${
                              isMember
                                ? 'bg-[#090A0F] text-white border-[#090A0F]'
                                : otherAlliance
                                ? 'bg-slate-50 text-slate-500 border-slate-300 hover:border-[#090A0F] hover:text-[#090A0F]'
                                : 'bg-white text-[#090A0F] border-[#090A0F]/35 hover:border-[#090A0F] hover:bg-slate-50'
                            }`}
                            title={
                              otherAlliance
                                ? `${p.shortName} (${otherAlliance.shortName})`
                                : p.fullName
                            }
                          >
                            <PartyLogo
                              logoUrl={p.logoUrl}
                              color={isMember ? '#FFFFFF' : p.color}
                              preserveColors={p.logoPreserveColors}
                              alt={p.shortName}
                              className="w-3.5 h-3.5"
                              fallbackSwatch
                            />
                            <span>{p.shortName}</span>
                            {otherAlliance && (
                              <span className="text-[9px] font-mono opacity-75">
                                ({otherAlliance.shortName})
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Independent (Non-Aligned) Parties Strip */}
      {independentParties.length > 0 && (
        <div className="bg-slate-50 border border-[#090A0F]/25 p-3.5 space-y-2">
          <div className="text-micro font-bold uppercase tracking-wider text-slate-600">
            {lang === 'tr' ? 'İttifaksız Giren Partiler' : 'Independent (Non-Aligned) Parties'} (
            {independentParties.length})
          </div>
          <div className="flex flex-wrap gap-2">
            {independentParties.map((p) => {
              const share = projection.nationalPartyShares[p.id] || 0;
              const seats = projection.partyTotalSeats[p.id] || 0;
              const passed =
                thresholdPct <= 0 || Boolean(p.thresholdExempt) || share >= thresholdPct - 1e-9;
              return (
                <div
                  key={p.id}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white border border-[#090A0F]/30 text-micro"
                >
                  <PartyLogo
                    logoUrl={p.logoUrl}
                    color={p.color}
                    preserveColors={p.logoPreserveColors}
                    alt={p.shortName}
                    className="w-3.5 h-3.5"
                    fallbackSwatch
                  />
                  <span className="font-bold text-[#090A0F]">{p.shortName}</span>
                  <span className="font-mono text-slate-600">{formatPct(share, lang, 1)}</span>
                  <span
                    className={`font-mono font-bold px-1 py-0.2 ${
                      passed ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-50 text-rose-700'
                    }`}
                  >
                    {seats} MV
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
