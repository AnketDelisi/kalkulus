import React, { useEffect, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { BookmarkPlus, Check, Copy, Download, FileUp, FolderOpen, Share2, Trash2, Upload, X } from 'lucide-react';
import { translations } from '../i18n/translations';
import { useElectionStore } from '../store/useElectionStore';
import { hasCustomSelection } from '../utils/customSelection';
import { renderShareOgPngBase64 } from '../utils/ogCardRenderer';
import { StudioModal } from './StudioModal';
import {
  SavedScenarioSlot,
  buildCustomSelectionCsv,
  buildLocalCsv,
  buildParliamentaryCsv,
  buildPresidentialCsv,
  clearAutoSaveDraft,
  deleteSavedScenarioSlot,
  loadAutoSaveDraft,
  loadAutoSaveEnabled,
  loadSavedScenarioSlots,
  saveAutoSaveDraft,
  saveAutoSaveEnabled,
  saveNamedScenarioSlot,
} from '../utils/scenarioPersistence';

interface ScenarioModalProps {
  isOpen: boolean;
  onClose: () => void;
}

function downloadCsvFile(csv: string, filename: string) {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const ScenarioModal: React.FC<ScenarioModalProps> = ({ isOpen, onClose }) => {
  const {
    lang,
    electionMode,
    parties,
    presCandidates,
    presRoundView,
    projection,
    baselineProjection,
    presidentialProjection,
    localProjection,
    customSelection,
    exportScenarioJson,
    importScenarioJson,
    loadCustomBaseline,
  } = useElectionStore(
    useShallow((s) => ({
      lang: s.lang,
      electionMode: s.electionMode,
      parties: s.parties,
      presCandidates: s.presCandidates,
      presRoundView: s.presRoundView,
      projection: s.projection,
      baselineProjection: s.baselineProjection,
      presidentialProjection: s.presidentialProjection,
      localProjection: s.localProjection,
      customSelection: s.customSelection,
      exportScenarioJson: s.exportScenarioJson,
      importScenarioJson: s.importScenarioJson,
      loadCustomBaseline: s.loadCustomBaseline,
    }))
  );

  const [jsonText, setJsonText] = useState('');
  const [slotName, setSlotName] = useState('');
  const [slots, setSlots] = useState<SavedScenarioSlot[]>([]);
  const [copied, setCopied] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [statusIsError, setStatusIsError] = useState(false);
  const [autoSaveEnabled, setAutoSaveEnabled] = useState<boolean>(() => loadAutoSaveEnabled());
  const [hasDraft, setHasDraft] = useState<boolean>(() => Boolean(loadAutoSaveDraft()));
  const [shareTitle, setShareTitle] = useState('');
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [shareCopied, setShareCopied] = useState(false);
  const [isSharing, setIsSharing] = useState(false);
  const [shareError, setShareError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setSlots(loadSavedScenarioSlots());
      setAutoSaveEnabled(loadAutoSaveEnabled());
      setHasDraft(Boolean(loadAutoSaveDraft()));
    }
  }, [isOpen]);

  if (!isOpen) return null;
  const t = translations[lang];
  const districtCount = Object.keys(projection.districtResults).length || 87;
  const hasSel = hasCustomSelection(customSelection);

  const handleSaveSlot = () => {
    const json = exportScenarioJson();
    const next = saveNamedScenarioSlot(slotName, electionMode, json);
    setSlots(next);
    setSlotName('');
    setStatusIsError(false);
    setStatusMsg(lang === 'tr' ? 'Senaryo tarayıcıya kaydedildi.' : 'Scenario saved to browser.');
  };

  const handleLoadSlot = (slot: SavedScenarioSlot) => {
    const ok = importScenarioJson(slot.json);
    if (ok) {
      setStatusIsError(false);
      setStatusMsg(
        lang === 'tr' ? `"${slot.name}" yüklendi.` : `Loaded "${slot.name}".`
      );
      setTimeout(() => {
        setStatusMsg(null);
        onClose();
      }, 700);
    } else {
      setStatusIsError(true);
      setStatusMsg(lang === 'tr' ? 'Kayıtlı senaryo okunamadı.' : 'Failed to load saved slot.');
    }
  };

  const handleDeleteSlot = (id: string) => {
    setSlots(deleteSavedScenarioSlot(id));
  };

  const handleToggleAutoSave = () => {
    const next = !autoSaveEnabled;
    saveAutoSaveEnabled(next);
    setAutoSaveEnabled(next);
    if (next) {
      saveAutoSaveDraft(exportScenarioJson());
      setHasDraft(true);
      setStatusIsError(false);
      setStatusMsg(lang === 'tr' ? 'Otomatik kayıt açıldı.' : 'Auto-save enabled.');
    } else {
      setHasDraft(false);
      setStatusIsError(false);
      setStatusMsg(
        lang === 'tr'
          ? 'Otomatik kayıt kapatıldı ve taslak temizlendi.'
          : 'Auto-save disabled and draft cleared.'
      );
    }
  };

  const handleClearDraft = () => {
    clearAutoSaveDraft();
    setHasDraft(false);
    setStatusIsError(false);
    setStatusMsg(
      lang === 'tr'
        ? 'Otomatik kayıt taslağı temizlendi.'
        : 'Auto-save draft cleared.'
    );
  };

  const handleCreateShareLink = async () => {
    setIsSharing(true);
    setShareError(null);
    setShareUrl(null);
    try {
      const scenario = JSON.parse(exportScenarioJson());
      let items: Array<{ name: string; color: string; share: number; seats?: number }> = [];
      if (electionMode === 'presidential') {
        const res =
          presRoundView === 'round2'
            ? presidentialProjection.round2
            : presidentialProjection.round1;
        const summaryMap = new Map(res.candidateSummaries.map((s) => [s.candidateId, s.share]));
        items = presCandidates
          .map((c) => ({
            name: c.shortName,
            color: c.color,
            share: Number((summaryMap.get(c.id) ?? 0).toFixed(2)),
          }))
          .sort((a, b) => b.share - a.share)
          .slice(0, 5);
      } else if (electionMode === 'local') {
        items = parties
          .filter((p) => !p.isHidden)
          .map((p) => ({
            name: p.shortName,
            color: p.color,
            share: Number((localProjection.nationalPartyShares[p.id] ?? 0).toFixed(2)),
            seats: localProjection.partySummaries[p.id]?.totalProvinceWins ?? 0,
          }))
          .sort((a, b) => b.share - a.share)
          .slice(0, 5);
      } else {
        items = parties
          .filter((p) => !p.isHidden)
          .map((p) => ({
            name: p.shortName,
            color: p.color,
            share: Number((projection.nationalPartyShares[p.id] ?? 0).toFixed(2)),
            seats: projection.partyTotalSeats[p.id] ?? 0,
          }))
          .sort((a, b) => (b.seats ?? 0) - (a.seats ?? 0) || b.share - a.share)
          .slice(0, 5);
      }

      const defaultTitle =
        electionMode === 'presidential'
          ? lang === 'tr'
            ? 'Cumhurbaşkanlığı Projeksiyonu'
            : 'Presidential Projection'
          : electionMode === 'local'
          ? lang === 'tr'
            ? 'Yerel Seçim Projeksiyonu'
            : 'Local Election Projection'
          : lang === 'tr'
          ? 'Genel Seçim Projeksiyonu'
          : 'General Election Projection';

      const finalTitle = shareTitle.trim() || defaultTitle;
      const ogPngBase64 = renderShareOgPngBase64(finalTitle, {
        mode: electionMode,
        items,
      });

      const res = await fetch('/api/share', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: finalTitle,
          summary: { mode: electionMode, items },
          ...(ogPngBase64 ? { ogPngBase64 } : {}),
          scenario,
        }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.url) {
        if (res.status === 503 && data?.error === 'KV_NOT_CONFIGURED') {
          setShareError(
            lang === 'tr'
              ? 'Paylaşım depolaması (Cloudflare KV "SCENARIOS") henüz bağlanmadı.'
              : 'Share storage (Cloudflare KV binding "SCENARIOS") is not configured yet.'
          );
        } else if (res.status === 404) {
          setShareError(
            lang === 'tr'
              ? 'Kısa link servisi yalnızca canlı ortamda (kalkulus.org) aktiftir.'
              : 'Short link API is available on live deployment (kalkulus.org).'
          );
        } else {
          setShareError(
            lang === 'tr'
              ? 'Link oluşturulamadı. Lütfen JSON dışa aktarmayı deneyin.'
              : 'Could not create share link. Try JSON export instead.'
          );
        }
        return;
      }

      const nextUrl = String(data.url);
      setShareUrl(nextUrl);
      if (navigator.clipboard?.writeText) {
        navigator.clipboard
          .writeText(nextUrl)
          .then(() => {
            setShareCopied(true);
            setTimeout(() => setShareCopied(false), 2500);
          })
          .catch(() => {});
      }
    } catch {
      setShareError(
        lang === 'tr'
          ? 'Paylaşım servisine ulaşılamadı.'
          : 'Failed to reach share service.'
      );
    } finally {
      setIsSharing(false);
    }
  };

  const handleCopyShareUrl = () => {
    if (!shareUrl) return;
    navigator.clipboard?.writeText(shareUrl);
    setShareCopied(true);
    setTimeout(() => setShareCopied(false), 2000);
  };

  const handleCopyScenario = () => {
    const data = exportScenarioJson();
    setJsonText(data);
    navigator.clipboard?.writeText(data);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadJson = () => {
    const data = exportScenarioJson();
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kalkulus-senaryo-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadModeCsv = () => {
    if (electionMode === 'presidential') {
      const { csv, filename } = buildPresidentialCsv(
        presidentialProjection,
        presCandidates,
        presRoundView
      );
      downloadCsvFile(csv, filename);
      return;
    }
    if (electionMode === 'local') {
      const { csv, filename } = buildLocalCsv(localProjection, parties);
      downloadCsvFile(csv, filename);
      return;
    }
    const { csv, filename } = buildParliamentaryCsv(projection, parties);
    downloadCsvFile(csv, filename);
  };

  const handleDownloadCustomCsv = () => {
    const res = buildCustomSelectionCsv({
      customSelection,
      electionMode,
      projection,
      baselineProjection,
      presidentialProjection,
      localProjection,
      parties,
      presCandidates,
      roundView: presRoundView,
    });
    if (res) downloadCsvFile(res.csv, res.filename);
  };

  const modeCsvLabel =
    electionMode === 'presidential'
      ? lang === 'tr'
        ? '81 il CB (.csv)'
        : '81 prov. Pres (.csv)'
      : electionMode === 'local'
      ? lang === 'tr'
        ? '81 il Yerel (.csv)'
        : '81 prov. Local (.csv)'
      : lang === 'tr'
      ? `${districtCount} bölge (.csv)`
      : `${districtCount} districts (.csv)`;

  const handleImportScenario = () => {
    if (!jsonText.trim()) return;
    const ok = importScenarioJson(jsonText);
    if (ok) {
      setStatusIsError(false);
      setStatusMsg(lang === 'tr' ? 'Senaryo başarıyla yüklendi.' : 'Scenario loaded successfully.');
      setTimeout(() => {
        setStatusMsg(null);
        onClose();
      }, 900);
    } else {
      setStatusIsError(true);
      setStatusMsg(
        lang === 'tr'
          ? 'Hata: geçersiz Türkiye senaryosu JSON formatı.'
          : 'Error: invalid Turkey scenario JSON format.'
      );
    }
  };

  const handleCustomDatasetFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(String(ev.target?.result || ''));
        if (parsed && parsed.ilceler && parsed.districts) {
          loadCustomBaseline(parsed);
          setStatusIsError(false);
          setStatusMsg(lang === 'tr' ? 'Özel baz veri seti yüklendi.' : 'Custom baseline loaded.');
        } else if (parsed && parsed.nationalTargetShares) {
          const ok = importScenarioJson(JSON.stringify(parsed));
          if (ok) {
            setStatusIsError(false);
            setStatusMsg(lang === 'tr' ? 'Senaryo dosyası yüklendi.' : 'Scenario file loaded.');
          } else {
            setStatusIsError(true);
            setStatusMsg(
              lang === 'tr'
                ? 'Hata: uyumsuz veya geçersiz senaryo dosyası.'
                : 'Error: incompatible or invalid scenario file.'
            );
          }
        } else {
          setStatusIsError(true);
          setStatusMsg(lang === 'tr' ? 'Dosya formatı tanınmadı.' : 'Unrecognized file format.');
        }
      } catch {
        setStatusIsError(true);
        setStatusMsg(lang === 'tr' ? 'Dosya okunamadı.' : 'Failed to read file.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <StudioModal
      isOpen={isOpen}
      onClose={onClose}
      ariaLabel={t.exportImportBtn}
      maxWidthClass="max-w-2xl"
      maxHeightClass="max-h-[92vh]"
    >
      <div className="studio-dark-surface flex items-center justify-between px-5 py-3.5 bg-[#090A0F] text-white shrink-0">
          <h2 className="text-title font-bold">{t.exportImportBtn}</h2>
          <button
            onClick={onClose}
            className="p-1 border border-white/25 hover:bg-white hover:text-[#090A0F] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-body bg-white overflow-y-auto">
          {/* Short Link Sharing (Cloudflare Workers + KV) */}
          <div className="border-[1.5px] border-[#090A0F] bg-white p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="eyebrow inline-flex items-center gap-1.5">
                <Share2 className="w-3.5 h-3.5" />
                <span>
                  {lang === 'tr'
                    ? 'Kısa Link ile Paylaş (kalkulus.org/s/...)'
                    : 'Share Short Link (kalkulus.org/s/...)'}
                </span>
              </span>
            </div>
            <div className="flex flex-wrap sm:flex-nowrap gap-2">
              <input
                type="text"
                value={shareTitle}
                onChange={(e) => setShareTitle(e.target.value)}
                maxLength={80}
                placeholder={
                  lang === 'tr'
                    ? 'Senaryo başlığı (ör. Aralık 2026 Projeksiyonu)'
                    : 'Scenario title (e.g. Dec 2026 Projection)'
                }
                className="flex-1 min-w-[180px] studio-input px-2.5 py-1.5 text-micro"
              />
              <button
                type="button"
                onClick={() => void handleCreateShareLink()}
                disabled={isSharing}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-micro font-bold bg-[#090A0F] text-white hover:bg-[#090A0F]/85 disabled:opacity-50 shrink-0"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>
                  {isSharing
                    ? lang === 'tr'
                      ? 'Oluşturuluyor...'
                      : 'Creating...'
                    : lang === 'tr'
                    ? 'Link Oluştur'
                    : 'Create Link'}
                </span>
              </button>
            </div>
            {shareUrl && (
              <div className="space-y-2">
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    readOnly
                    value={shareUrl}
                    onFocus={(e) => e.currentTarget.select()}
                    className="flex-1 min-w-0 px-2.5 py-1.5 text-micro font-mono font-bold bg-[#F4F5F7] border border-[#090A0F]/40 text-[#090A0F]"
                  />
                  <button
                    type="button"
                    onClick={handleCopyShareUrl}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-micro font-bold border border-[#090A0F] bg-white text-[#090A0F] hover:bg-[#090A0F] hover:text-white transition-colors shrink-0"
                  >
                    {shareCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{shareCopied ? (lang === 'tr' ? 'Kopyalandı' : 'Copied') : lang === 'tr' ? 'Kopyala' : 'Copy'}</span>
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <a
                    href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(
                      (shareTitle.trim() || 'Kalkülüs Seçim Projeksiyonu') + ' — kalkulus.org'
                    )}&url=${encodeURIComponent(shareUrl)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-micro font-bold bg-[#090A0F] text-white hover:opacity-85 transition-opacity"
                  >
                    <span>{lang === 'tr' ? "X'te Paylaş" : 'Share on X'}</span>
                  </a>
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(
                      `${shareTitle.trim() || 'Kalkülüs Seçim Projeksiyonu'} — ${shareUrl}`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-micro font-bold border border-[#090A0F] bg-white text-[#090A0F] hover:bg-[#090A0F] hover:text-white transition-colors"
                  >
                    <span>WhatsApp</span>
                  </a>
                </div>
              </div>
            )}
            {shareError && (
              <div className="text-[11px] font-medium px-2.5 py-1.5 bg-amber-50 border border-amber-400 text-amber-900">
                {shareError}
              </div>
            )}
          </div>

          {/* Named Saved Scenario Slots */}
          <div className="bg-[#F4F5F7] border-[1.5px] border-[#090A0F] p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="eyebrow">
                {lang === 'tr' ? 'Kayıtlı Senaryolarım (Otomatik + Yerel)' : 'Saved Scenario Slots'}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleToggleAutoSave}
                  className={`px-2 py-0.5 border text-[11px] font-mono font-bold transition-colors ${
                    autoSaveEnabled
                      ? 'bg-[#090A0F] text-white border-[#090A0F]'
                      : 'bg-white text-slate-600 border-[#090A0F]/40 hover:border-[#090A0F]'
                  }`}
                >
                  {lang === 'tr'
                    ? `Otomatik Kayıt: ${autoSaveEnabled ? 'Açık' : 'Kapalı'}`
                    : `Auto-save: ${autoSaveEnabled ? 'On' : 'Off'}`}
                </button>
                {autoSaveEnabled && hasDraft && (
                  <button
                    type="button"
                    onClick={handleClearDraft}
                    className="px-2 py-0.5 border border-[#090A0F]/40 bg-white text-slate-700 hover:bg-slate-100 hover:border-[#090A0F] text-[11px] font-mono font-bold transition-colors"
                  >
                    {lang === 'tr' ? 'Taslağı Sil' : 'Clear Draft'}
                  </button>
                )}
              </div>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={slotName}
                onChange={(e) => setSlotName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSaveSlot();
                }}
                placeholder={
                  lang === 'tr'
                    ? 'Senaryo adı (ör. CHP %34, İttifaksız)...'
                    : 'Scenario name...'
                }
                className="flex-1 studio-input px-2.5 py-1.5 text-micro"
              />
              <button
                type="button"
                onClick={handleSaveSlot}
                className="studio-btn studio-btn-primary px-3 py-1.5 text-micro font-bold whitespace-nowrap"
              >
                <BookmarkPlus className="w-3.5 h-3.5" />
                <span>{lang === 'tr' ? 'Kaydet' : 'Save'}</span>
              </button>
            </div>

            {slots.length === 0 ? (
              <p className="text-micro text-slate-500">
                {autoSaveEnabled
                  ? lang === 'tr'
                    ? 'Henüz kayıtlı senaryo yok. Mevcut çalışmanız sayfa yenilense bile otomatik korunur.'
                    : 'No saved slots yet. Your current draft auto-saves across reloads.'
                  : lang === 'tr'
                  ? 'Otomatik kayıt kapalı. Değişiklikleri saklamak için yukarıdan isimlendirip kaydedin veya JSON dışa aktarın.'
                  : 'Auto-save is off. Save a named slot above or export JSON to keep your work.'}
              </p>
            ) : (
              <div className="max-h-36 overflow-y-auto divide-y divide-slate-200 border border-[#090A0F]/25 bg-white">
                {slots.map((slot) => (
                  <div
                    key={slot.id}
                    className="px-2.5 py-1.5 flex items-center justify-between gap-2 text-micro"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-[#090A0F] truncate">{slot.name}</div>
                      <div className="text-[10px] font-mono text-slate-500">
                        {slot.electionMode.toUpperCase()} ·{' '}
                        {new Date(slot.savedAt).toLocaleString(lang === 'tr' ? 'tr-TR' : 'en-US', {
                          dateStyle: 'short',
                          timeStyle: 'short',
                        })}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleLoadSlot(slot)}
                        className="studio-btn px-2 py-1 text-[11px] font-bold"
                      >
                        <FolderOpen className="w-3 h-3" />
                        <span>{lang === 'tr' ? 'Yükle' : 'Load'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteSlot(slot.id)}
                        className="studio-btn p-1 text-rose-700 hover:bg-rose-600 hover:text-white"
                        title={lang === 'tr' ? 'Sil' : 'Delete'}
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            <button onClick={handleCopyScenario} className="studio-btn studio-btn-primary py-2.5 px-3">
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              <span>
                {copied
                  ? lang === 'tr'
                    ? 'Kopyalandı'
                    : 'Copied'
                  : lang === 'tr'
                  ? 'Senaryo JSON kopyala'
                  : 'Copy scenario JSON'}
              </span>
            </button>

            <button onClick={handleDownloadJson} className="studio-btn py-2.5 px-3">
              <Download className="w-4 h-4" />
              <span>{lang === 'tr' ? 'Senaryo (.json) indir' : 'Download (.json)'}</span>
            </button>

            <button onClick={handleDownloadModeCsv} className="studio-btn py-2.5 px-3">
              <Download className="w-4 h-4 text-emerald-700" />
              <span>{modeCsvLabel}</span>
            </button>

            {hasSel && (
              <button
                onClick={handleDownloadCustomCsv}
                className="studio-btn py-2.5 px-3 sm:col-span-2 lg:col-span-3"
              >
                <Download className="w-4 h-4 text-emerald-700" />
                <span>
                  {lang === 'tr' ? 'Özel Seçim Sonuçları (.csv)' : 'Custom Selection (.csv)'}
                </span>
              </button>
            )}
          </div>

          <div className="bg-[#F4F5F7] border-[1.5px] border-[#090A0F] p-3.5 flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2.5">
              <FileUp className="w-4 h-4 text-[#090A0F]" />
              <span className="text-[#090A0F] font-bold text-body">
                {lang === 'tr'
                  ? 'Bilgisayardan senaryo veya özel baz veri (.json) yükle'
                  : 'Upload scenario or custom baseline (.json)'}
              </span>
            </div>
            <label className="studio-btn px-3 py-1.5 cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>{lang === 'tr' ? 'Dosya seç' : 'Choose file'}</span>
              <input
                type="file"
                accept=".json"
                onChange={handleCustomDatasetFile}
                className="hidden"
              />
            </label>
          </div>

          <div className="space-y-2">
            <label className="block eyebrow">
              {lang === 'tr'
                ? 'Senaryo JSON metni (yapıştırıp yükleyebilirsiniz)'
                : 'Scenario JSON text (paste to load)'}
            </label>
            <textarea
              rows={5}
              value={jsonText}
              onChange={(e) => setJsonText(e.target.value)}
              placeholder='{"version": "1.0", "nationalTargetShares": ...}'
              className="w-full studio-input p-2.5 font-mono text-micro"
            />
            <div className="flex items-center justify-between pt-1">
              {statusMsg ? (
                <span
                  className={`font-bold ${statusIsError ? 'text-rose-700' : 'text-emerald-700'}`}
                >
                  {statusMsg}
                </span>
              ) : (
                <span />
              )}
              <button onClick={handleImportScenario} className="studio-btn studio-btn-primary px-4 py-2">
                {lang === 'tr' ? 'Metinden Yükle' : 'Load from JSON'}
              </button>
            </div>
          </div>
        </div>
    </StudioModal>
  );
};
