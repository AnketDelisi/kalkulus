import React, { useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { Check, Copy, Download, Upload, X } from 'lucide-react';
import { StudioModal } from '../components/StudioModal';
import { useKktcStore } from './useKktcStore';

interface KktcScenarioModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const KktcScenarioModal: React.FC<KktcScenarioModalProps> = ({ isOpen, onClose }) => {
  const {
 lang, parties, projection, exportScenarioJson, importScenarioJson
} = useKktcStore(
  useShallow((s) => ({
    lang: s.lang,
    parties: s.parties,
    projection: s.projection,
    exportScenarioJson: s.exportScenarioJson,
    importScenarioJson: s.importScenarioJson,
  }))
);
  const [jsonText, setJsonText] = useState('');
  const [copied, setCopied] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [statusIsError, setStatusIsError] = useState(false);

  if (!isOpen) return null;

  const handleCopy = () => {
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
    a.download = `kalkulus-kktc-senaryo-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadCsv = () => {
    const nonOther = parties.filter((p) => !p.isOther && !p.isHidden);
    const headers = [
      'IlceKodu',
      'Ilce',
      'MV_Sayisi',
      'Secmen',
      'Katilim_Pct',
      'Gecerli_Oy',
      ...nonOther.map((p) => `${p.shortName}_Pct`),
      ...nonOther.map((p) => `${p.shortName}_MV`),
    ];
    const rows = Object.values(projection.districtResults)
      .sort((a, b) => a.id.localeCompare(b.id, 'tr'))
      .map((d) => [
        d.id,
        `"${d.name}"`,
        d.mpCount,
        d.registeredVoters,
        d.turnout.toFixed(2),
        d.totalValidVotes,
        ...nonOther.map((p) => (d.partyShares[p.id] || 0).toFixed(2)),
        ...nonOther.map((p) => d.partySeats[p.id] || 0),
      ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'kalkulus-kktc-6-ilce-sonuclar.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = () => {
    if (!jsonText.trim()) return;
    if (importScenarioJson(jsonText)) {
      setStatusIsError(false);
      setStatusMsg(lang === 'tr' ? 'Senaryo başarıyla yüklendi.' : 'Scenario loaded.');
      setTimeout(() => {
        setStatusMsg(null);
        onClose();
      }, 900);
    } else {
      setStatusIsError(true);
      setStatusMsg(
        lang === 'tr'
          ? 'Hata: geçersiz veya uyumsuz KKTC senaryo JSON formatı.'
          : 'Error: invalid or incompatible TRNC scenario JSON format.'
      );
    }
  };

  return (
    <StudioModal
      isOpen={isOpen}
      onClose={onClose}
      ariaLabel={lang === 'tr' ? 'KKTC Senaryosu Dışa / İçe Aktar' : 'Export / Import TRNC Scenario'}
      maxWidthClass="max-w-2xl"
      maxHeightClass="max-h-[92vh]"
    >
        <div className="studio-dark-surface flex items-center justify-between px-5 py-3.5 bg-[#090A0F] text-white shrink-0">
          <h2 className="text-title font-bold">
            {lang === 'tr'
              ? 'KKTC Senaryosu Dışa / İçe Aktar'
              : 'Export / Import TRNC Scenario'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1 border border-white/25 hover:bg-white hover:text-[#090A0F] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-body bg-white">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <button onClick={handleCopy} className="studio-btn studio-btn-primary py-2.5 px-3">
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              <span>
                {copied
                  ? lang === 'tr'
                    ? 'Kopyalandı'
                    : 'Copied'
                  : lang === 'tr'
                  ? 'JSON Kopyala'
                  : 'Copy JSON'}
              </span>
            </button>
            <button onClick={handleDownloadJson} className="studio-btn py-2.5 px-3">
              <Download className="w-4 h-4" />
              <span>{lang === 'tr' ? 'Senaryo JSON İndir' : 'Download JSON'}</span>
            </button>
            <button onClick={handleDownloadCsv} className="studio-btn py-2.5 px-3">
              <Download className="w-4 h-4" />
              <span>{lang === 'tr' ? '6 İlçe CSV İndir' : 'Download CSV'}</span>
            </button>
          </div>

          <div>
            <label className="block eyebrow mb-1.5">
              {lang === 'tr' ? 'Senaryo JSON Verisi' : 'Scenario JSON Payload'}
            </label>
            <textarea
              value={jsonText}
              onChange={(e) => setJsonText(e.target.value)}
              placeholder={lang === 'tr' ? 'KKTC senaryo JSON yapıştırın...' : 'Paste KKTC scenario JSON...'}
              rows={8}
              className="w-full studio-input p-3 text-micro font-mono"
            />
          </div>

          {statusMsg && (
            <div
              className={`px-3 py-2 border font-bold text-micro ${
                statusIsError
                  ? 'border-rose-700 bg-rose-50 text-rose-700'
                  : 'border-[#090A0F] bg-[#F4F5F7] text-emerald-700'
              }`}
            >
              {statusMsg}
            </div>
          )}

          <div className="flex justify-end gap-2">
            <button onClick={onClose} className="studio-btn px-4 py-2">
              {lang === 'tr' ? 'Kapat' : 'Close'}
            </button>
            <button onClick={handleImport} className="studio-btn studio-btn-primary px-4 py-2">
              <Upload className="w-4 h-4" />
              <span>{lang === 'tr' ? 'Senaryoyu Yükle' : 'Load Scenario'}</span>
            </button>
          </div>
        </div>
    </StudioModal>
  );
};
