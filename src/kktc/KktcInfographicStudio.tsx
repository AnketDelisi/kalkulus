import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { Check, Copy, Download, FileCode2, Image as ImageIcon, RefreshCw } from 'lucide-react';
import { InfographicSvgCanvas } from '../components/infographic/InfographicSvgCanvas';
import { buildInfographicDataModel } from '../components/infographic/infographicData';
import {
  InfographicAspect,
  InfographicConfig,
  InfographicGrouping,
  InfographicMapColor,
  InfographicTemplate,
  InfographicTheme,
} from '../components/infographic/infographicTypes';
import { GeoCollection, getCachedGeoLayer, loadKktcGeo } from '../data/geoCache';
import { preloadAllPartyLogos } from '../data/partyLogoCache';
import {
  ComputedLocalProjection,
  ComputedPresidentialProjection,
  Language,
  LocalDefectionConfig,
} from '../types/election';
import {
  copySvgElementAsPng,
  downloadSvgElement,
  downloadSvgElementAsPng,
} from '../utils/svgExport';
import { KktcBaselineId } from './kktcData';
import { useKktcStore } from './useKktcStore';

const STUB_PRESIDENTIAL: ComputedPresidentialProjection = {
  decidedInRound: 1,
  topTwoCandidateIds: ['', ''],
  winnerCandidateId: '',
  flippedProvinceIds: [],
  round1: {
    round: 1,
    totalRegisteredVoters: 0,
    totalValidVotes: 0,
    domesticValidVotes: 0,
    abroadValidVotes: 0,
    turnout: 0,
    candidateSummaries: [],
    leadingCandidateId: '',
    runnerUpCandidateId: '',
    marginVotes: 0,
    marginPct: 0,
    hasAbsoluteMajority: false,
    provinceResults: {},
    ilceResults: {},
    abroadCountryResults: {},
    closestProvinces: [],
  },
  round2: {
    round: 2,
    totalRegisteredVoters: 0,
    totalValidVotes: 0,
    domesticValidVotes: 0,
    abroadValidVotes: 0,
    turnout: 0,
    candidateSummaries: [],
    leadingCandidateId: '',
    runnerUpCandidateId: '',
    marginVotes: 0,
    marginPct: 0,
    hasAbsoluteMajority: false,
    provinceResults: {},
    ilceResults: {},
    abroadCountryResults: {},
    closestProvinces: [],
  },
};

const STUB_LOCAL: ComputedLocalProjection = {
  referenceBaseline: 'current',
  totalRegisteredVoters: 0,
  totalVotesCast: 0,
  totalValidVotes: 0,
  turnout: 0,
  nationalPartyVotes: {},
  nationalPartyShares: {},
  partySummaries: {},
  provinceResults: {},
  ilceResults: {},
  flippedProvinceIds: [],
  flippedIlceIds: [],
  closestProvinces: [],
  closestIlces: [],
};

const STUB_DEFECTIONS: LocalDefectionConfig = {
  referenceBaseline: 'current',
  includeKayyim: false,
  carryoverPct: 0,
  backlashPp: 0,
  entries: [],
};

function defaultTexts(lang: Language, totalSeats: number, baselineId: KktcBaselineId) {
  const modeNoteTr =
    baselineId === 'kktc_2026_tek_bolge'
      ? '6 Seçim Bölgesi · Karma Oy Yok · D\'Hondt'
      : baselineId === 'kktc_2022_tek_bolge'
      ? `6 Seçim Bölgesi · ${totalSeats} Milletvekili · D'Hondt`
      : `Bölgesel Senaryo · ${totalSeats} Milletvekili · D'Hondt`;
  const modeNoteEn =
    baselineId === 'kktc_2026_tek_bolge'
      ? "6 Electoral Districts · Uniform Ballot (No Karma Oy) · D'Hondt"
      : baselineId === 'kktc_2022_tek_bolge'
      ? `6 Electoral Districts · ${totalSeats} MPs · D'Hondt`
      : `Regional What-If · ${totalSeats} MPs · D'Hondt`;

  return {
    title:
      lang === 'tr'
        ? 'KKTC Cumhuriyet Meclisi Seçim Projeksiyonu'
        : 'TRNC Assembly Election Projection',
    subtitle:
      lang === 'tr'
        ? `${totalSeats} Milletvekili · ${modeNoteTr}`
        : `${totalSeats} MPs · ${modeNoteEn}`,
    footerNote: '',
  };
}

export const KktcInfographicStudio: React.FC = () => {
  const {
 lang, baselineId, parties, alliances, projection, baselineProjection
} = useKktcStore(
  useShallow((s) => ({
    lang: s.lang,
    baselineId: s.baselineId,
    parties: s.parties,
    alliances: s.alliances,
    projection: s.projection,
    baselineProjection: s.baselineProjection,
  }))
);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [kktcGeo, setKktcGeo] = useState<GeoCollection | null>(() => getCachedGeoLayer('kktc'));
  const [logosLoadedTick, setLogosLoadedTick] = useState(0);
  const [exportScale, setExportScale] = useState<1 | 2 | 3>(2);
  const [copiedBanner, setCopiedBanner] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [customTextsEdited, setCustomTextsEdited] = useState(false);

  const visibleParties = useMemo(() => parties.filter((p) => !p.isHidden), [parties]);
  const totalSeats = projection.totalSeatsAllocated || 50;

  const sortedDistricts = useMemo(
    () =>
      Object.values(projection.districtResults).sort((a, b) =>
        a.id.localeCompare(b.id, 'tr')
      ),
    [projection.districtResults]
  );

  const [config, setConfig] = useState<InfographicConfig>(() => ({
    template: 'wiki_sheet',
    theme: 'wiki_light',
    aspect: '16:10',
    grouping: 'party',
    mapLayer: '87_district',
    mapColorMode: 'leader',
    spotlightProvinceId: '01',
    minVoteCutoffPct: 0.5,
    showMap: true,
    showSeatCircles: true,
    showPartyLogos: true,
    showVisualSummary: true,
    showTable: true,
    showDeltaColumn: true,
    showSeatBars: true,
    showWatermark: true,
    ...defaultTexts(lang, totalSeats, baselineId),
  }));

  useEffect(() => {
    if (!kktcGeo) {
      loadKktcGeo()
        .then(setKktcGeo)
        .catch(() => {});
    }
  }, [kktcGeo]);

  useEffect(() => {
    void preloadAllPartyLogos(visibleParties).then(() => {
      setLogosLoadedTick((t) => t + 1);
    });
  }, [visibleParties]);

  useEffect(() => {
    if (customTextsEdited) return;
    const texts = defaultTexts(lang, totalSeats, baselineId);
    setConfig((prev) => ({
      ...prev,
      ...texts,
    }));
  }, [lang, totalSeats, baselineId, customTextsEdited]);

  const dataModel = useMemo(() => {
    const base = buildInfographicDataModel({
      config,
      lang,
      electionMode: 'parliamentary',
      parties: visibleParties,
      alliances,
      projection,
      baselineProjection,
      presCandidates: [],
      presRoundView: 'round1',
      presidentialProjection: STUB_PRESIDENTIAL,
      localProjection: STUB_LOCAL,
      localDefections: STUB_DEFECTIONS,
    });
    return {
      ...base,
      modeBadge: lang === 'tr' ? 'KKTC MECLİS SEÇİMİ' : 'TRNC PARLIAMENT',
      parliamentLabel:
        lang === 'tr' ? 'CUMHURİYET MECLİSİ KOLTUK DAĞILIMI' : 'ASSEMBLY SEAT COMPOSITION',
    };
  }, [config, lang, visibleParties, alliances, projection, baselineProjection]);

  const handleDownloadPng = async () => {
    if (!svgRef.current || isExporting) return;
    setIsExporting(true);
    try {
      const bg = config.theme === 'kalkulus_dark' ? '#090A0F' : '#FFFFFF';
      await downloadSvgElementAsPng(
        svgRef.current,
        `kalkulus-kktc-${config.template}-${exportScale}x.png`,
        exportScale,
        bg
      );
    } finally {
      setIsExporting(false);
    }
  };

  const handleCopy = async () => {
    if (!svgRef.current || isExporting) return;
    setIsExporting(true);
    try {
      const bg = config.theme === 'kalkulus_dark' ? '#090A0F' : '#FFFFFF';
      const ok = await copySvgElementAsPng(svgRef.current, exportScale, bg);
      if (ok) {
        setCopiedBanner(true);
        setTimeout(() => setCopiedBanner(false), 2000);
      }
    } finally {
      setIsExporting(false);
    }
  };

  const handleDownloadSvg = () => {
    if (!svgRef.current) return;
    downloadSvgElement(svgRef.current, `kalkulus-kktc-${config.template}.svg`);
  };

  const templateOptions: [InfographicTemplate, string][] = [
    ['wiki_sheet', lang === 'tr' ? 'Tam Sayfa' : 'Full Sheet'],
    ['top_cards', lang === 'tr' ? 'Üst Kartlar' : 'Top Cards'],
    ['social_card', lang === 'tr' ? 'Sosyal Kart' : 'Social Card'],
    ['province_spotlight', lang === 'tr' ? 'Bölge Sonucu' : 'District'],
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left Controls */}
      <div className="order-2 lg:order-1 lg:col-span-4 studio-panel p-4 space-y-4">
        <div className="border-b-[1.5px] border-[#090A0F] pb-3 flex items-center justify-between">
          <div>
            <div className="eyebrow">
              {lang === 'tr' ? 'Görsel Üretimi' : 'Graphic Generator'}
            </div>
            <h2 className="text-heading font-bold text-[#090A0F]">
              {lang === 'tr' ? 'İnfografik Stüdyo' : 'Infographic Studio'}
            </h2>
          </div>
          <ImageIcon className="w-5 h-5 text-[#090A0F]" />
        </div>

        {/* Template */}
        <div className="space-y-1.5">
          <span className="text-micro font-bold uppercase tracking-wider text-slate-600">
            {lang === 'tr' ? 'Şablon Düzeni' : 'Template Layout'}
          </span>
          <div className="grid grid-cols-2 border-[1.5px] border-[#090A0F] text-micro font-bold">
            {templateOptions.map(([id, lbl], idx) => (
              <button
                key={id}
                type="button"
                onClick={() =>
                  setConfig((p) => ({
                    ...p,
                    template: id,
                    aspect:
                      id === 'social_card'
                        ? '4:5'
                        : p.aspect === '16:9'
                        ? '16:9'
                        : '16:10',
                  }))
                }
                className={`py-2 px-2 transition-colors ${
                  idx % 2 === 1 ? 'border-l-[1.5px] border-[#090A0F]' : ''
                } ${idx >= 2 ? 'border-t-[1.5px] border-[#090A0F]' : ''} ${
                  config.template === id
                    ? 'bg-[#090A0F] text-white'
                    : 'bg-white text-[#090A0F] hover:bg-slate-100'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        {/* District Spotlight selector */}
        {config.template === 'province_spotlight' && (
          <div>
            <span className="block text-micro font-bold uppercase tracking-wider text-slate-600 mb-1">
              {lang === 'tr' ? 'Seçim Bölgesi (Bölge Sonucu)' : 'Select District'}
            </span>
            <select
              value={config.spotlightProvinceId}
              onChange={(e) =>
                setConfig((p) => ({ ...p, spotlightProvinceId: e.target.value }))
              }
              className="w-full studio-input border-[#090A0F] px-2.5 py-1.5 text-micro font-bold"
            >
              {sortedDistricts.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.id} · {d.name} ({d.mpCount} MV)
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Aspect Ratio & Color Theme */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <span className="block text-micro font-bold uppercase tracking-wider text-slate-600 mb-1">
              {lang === 'tr' ? 'En-Boy Oranı' : 'Aspect Ratio'}
            </span>
            <select
              value={config.aspect}
              onChange={(e) =>
                setConfig((p) => ({ ...p, aspect: e.target.value as InfographicAspect }))
              }
              className="w-full studio-input border-[#090A0F] px-2.5 py-1.5 text-micro font-bold font-mono"
            >
              <option value="16:10">16:10 (1600×1000)</option>
              <option value="16:9">16:9 (1600×900 · X/Web)</option>
              <option value="4:5">4:5 (1200×1500 · Portre)</option>
              <option value="1:1">1:1 (1200×1200 · Kare)</option>
            </select>
          </div>
          <div>
            <span className="block text-micro font-bold uppercase tracking-wider text-slate-600 mb-1">
              {lang === 'tr' ? 'Renk Teması' : 'Theme'}
            </span>
            <select
              value={config.theme}
              onChange={(e) =>
                setConfig((p) => ({ ...p, theme: e.target.value as InfographicTheme }))
              }
              className="w-full studio-input border-[#090A0F] px-2.5 py-1.5 text-micro font-bold"
            >
              <option value="wiki_light">{lang === 'tr' ? 'Açık' : 'Light'}</option>
              <option value="kalkulus_dark">{lang === 'tr' ? 'Koyu' : 'Dark'}</option>
            </select>
          </div>
        </div>

        {/* Grouping & Map Coloring */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <span className="block text-micro font-bold uppercase tracking-wider text-slate-600 mb-1">
              {lang === 'tr' ? 'Tablo / Meclis Gruplama' : 'Grouping'}
            </span>
            <select
              value={config.grouping}
              onChange={(e) =>
                setConfig((p) => ({ ...p, grouping: e.target.value as InfographicGrouping }))
              }
              className="w-full studio-input border-[#090A0F] px-2.5 py-1.5 text-micro font-bold"
            >
              <option value="party">{lang === 'tr' ? 'Parti Bazlı' : 'By Party'}</option>
              <option value="alliance">{lang === 'tr' ? 'İttifak Blokları' : 'By Alliance'}</option>
            </select>
          </div>
          <div>
            <span className="block text-micro font-bold uppercase tracking-wider text-slate-600 mb-1">
              {lang === 'tr' ? 'Renklendirme' : 'Map Coloring'}
            </span>
            <select
              value={config.mapColorMode}
              onChange={(e) =>
                setConfig((p) => ({ ...p, mapColorMode: e.target.value as InfographicMapColor }))
              }
              className="w-full studio-input border-[#090A0F] px-2.5 py-1.5 text-micro font-bold"
            >
              <option value="leader">{lang === 'tr' ? 'Kazanan Parti' : 'Leading Winner'}</option>
              <option value="alliance">{lang === 'tr' ? 'İttifak Bloğu' : 'Alliance Bloc'}</option>
              <option value="margin">{lang === 'tr' ? 'Fark Şiddeti' : 'Victory Margin'}</option>
            </select>
          </div>
        </div>

        {/* Minor party cutoff slider */}
        <div className="space-y-1.5 border-t border-slate-200 pt-2.5">
          <div className="flex items-center justify-between text-micro">
            <span className="font-bold uppercase tracking-wider text-slate-600">
              {lang === 'tr' ? 'Alt Sınır (Diğer)' : 'Cutoff Filter'}
            </span>
            <span className="font-mono font-bold text-[#090A0F]">
              %{config.minVoteCutoffPct.toFixed(1)}
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={5}
            step={0.5}
            value={config.minVoteCutoffPct}
            onChange={(e) =>
              setConfig((p) => ({ ...p, minVoteCutoffPct: Number(e.target.value) }))
            }
            className="w-full studio-slider"
          />
        </div>

        {/* Display Checkboxes */}
        <div className="grid grid-cols-2 gap-1.5 text-micro border-t border-slate-200 pt-2.5">
          {(
            [
              ['showMap', lang === 'tr' ? 'Harita Modülü' : 'Show Map'],
              ['showSeatCircles', lang === 'tr' ? 'MV Daireleri' : 'Seat Circles'],
              ['showPartyLogos', lang === 'tr' ? 'Parti Logoları' : 'Party Logos'],
              ['showVisualSummary', lang === 'tr' ? 'Meclis / Özet Bar' : 'Hemicycle / Bar'],
              ['showTable', lang === 'tr' ? 'Sonuç Tablosu' : 'Results Table'],
              ['showDeltaColumn', lang === 'tr' ? '± Fark Sütunu' : '± Delta Column'],
              ['showSeatBars', lang === 'tr' ? 'Tablo Çubukları' : 'Inline Bars'],
              ['showWatermark', lang === 'tr' ? 'Kalkülüs Logosu' : 'Kalkülüs Logo'],
            ] as [keyof InfographicConfig, string][]
          ).map(([key, label]) => (
            <label key={key} className="flex items-center gap-2 cursor-pointer py-0.5 text-[#090A0F]">
              <input
                type="checkbox"
                checked={Boolean(config[key])}
                onChange={(e) => setConfig((p) => ({ ...p, [key]: e.target.checked }))}
                className="accent-[#090A0F] w-3.5 h-3.5"
              />
              <span className="font-medium">{label}</span>
            </label>
          ))}
        </div>

        {/* Headlines */}
        <div className="space-y-2 border-t border-slate-200 pt-2.5">
          <div className="flex items-center justify-between">
            <span className="text-micro font-bold uppercase tracking-wider text-slate-600">
              {lang === 'tr' ? 'Başlık Metinleri' : 'Headlines'}
            </span>
            <button
              type="button"
              onClick={() => {
                setCustomTextsEdited(false);
                setConfig((p) => ({ ...p, ...defaultTexts(lang, totalSeats, baselineId) }));
              }}
              className="text-micro font-bold inline-flex items-center gap-1 hover:underline text-[#090A0F]"
            >
              <RefreshCw className="w-3 h-3" />
              <span>{lang === 'tr' ? 'Otomatik Doldur' : 'Sync Defaults'}</span>
            </button>
          </div>
          <input
            type="text"
            value={config.title}
            onChange={(e) => {
              setCustomTextsEdited(true);
              setConfig((p) => ({ ...p, title: e.target.value }));
            }}
            placeholder={lang === 'tr' ? 'Ana Başlık' : 'Headline'}
            className="w-full studio-input border-[#090A0F] px-2.5 py-1.5 text-body font-bold"
          />
          <input
            type="text"
            value={config.subtitle}
            onChange={(e) => {
              setCustomTextsEdited(true);
              setConfig((p) => ({ ...p, subtitle: e.target.value }));
            }}
            placeholder={lang === 'tr' ? 'Alt Başlık / Tarih' : 'Subtitle'}
            className="w-full studio-input border-[#090A0F] px-2.5 py-1.5 text-body"
          />
        </div>
      </div>

      {/* Right Vector Preview */}
      <div className="order-1 lg:order-2 lg:col-span-8 flex flex-col gap-4">
        <div className="studio-panel p-3.5 flex flex-wrap items-center justify-between gap-3 bg-white">
          <div className="flex items-center gap-2 text-body">
            <span className="font-bold text-[#090A0F]">
              {lang === 'tr' ? 'Canlı Önizleme' : 'Live Vector Preview'}
            </span>
            <span className="px-2 py-0.5 bg-[#F4F5F7] border border-[#090A0F]/20 font-mono text-micro">
              {config.aspect}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex border-[1.5px] border-[#090A0F] text-micro font-mono font-bold">
              {([1, 2, 3] as const).map((s, idx) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setExportScale(s)}
                  className={`px-2 py-1.5 ${idx > 0 ? 'border-l border-[#090A0F]' : ''} ${
                    exportScale === s
                      ? 'bg-[#090A0F] text-white'
                      : 'bg-white text-[#090A0F] hover:bg-slate-100'
                  }`}
                >
                  {s}x
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleDownloadPng}
              disabled={isExporting}
              className="studio-btn-solid px-3 py-1.5 text-body inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{lang === 'tr' ? 'PNG İndir' : 'Download PNG'}</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadSvg}
              className="studio-btn px-3 py-1.5 text-body"
              title={lang === 'tr' ? 'Wikimedia uyumlu vektör SVG indir' : 'Download vector SVG'}
            >
              <FileCode2 className="w-3.5 h-3.5" />
              <span>SVG</span>
            </button>

            <button
              type="button"
              onClick={handleCopy}
              disabled={isExporting}
              className="studio-btn px-3 py-1.5 text-body disabled:opacity-50"
            >
              {copiedBanner ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span>{lang === 'tr' ? 'Kopyalandı' : 'Copied'}</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>{lang === 'tr' ? 'Kopyala' : 'Copy'}</span>
                </>
              )}
            </button>
          </div>
        </div>

        <div className="studio-panel p-4 studio-map-grid flex items-center justify-center overflow-hidden">
          <div
            className={`w-full shadow-[6px_6px_0px_rgba(9,10,15,0.16)] border border-[#090A0F] ${
              config.aspect === '4:5'
                ? 'max-w-[620px]'
                : config.aspect === '1:1'
                ? 'max-w-[700px]'
                : 'max-w-full'
            }`}
          >
            <InfographicSvgCanvas
              svgRef={svgRef}
              config={config}
              data={dataModel}
              lang={lang}
              provincesGeo={kktcGeo}
              districts87Geo={kktcGeo}
              ilcelerGeo={null}
              logosLoadedTick={logosLoadedTick}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default KktcInfographicStudio;
