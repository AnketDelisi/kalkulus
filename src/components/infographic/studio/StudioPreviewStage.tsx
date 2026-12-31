import React from 'react';
import { Check, Copy, Download, FileCode2 } from 'lucide-react';
import { getCommonDict } from '../../../i18n/common';
import { getInfographicDict } from '../../../i18n/infographic';
import { InfographicSvgCanvas } from '../InfographicSvgCanvas';
import type { InfographicStudioContext } from './studioTypes';

export const StudioPreviewStage: React.FC<{ ctx: InfographicStudioContext }> = ({ ctx }) => {
  const {
    lang,
    config,
    effectiveComparisonId,
    comparisonLoading,
    comparisonError,
    comparisonArchiveData,
    loadComparisonArchive,
    customSelection,
    exportScale,
    setExportScale,
    isExporting,
    exportBlocked,
    copiedBanner,
    exportError,
    setExportError,
    handleDownloadPng,
    handleDownloadSvg,
    handleCopyClipboard,
    svgRef,
    finalDataModel,
    activeProvincesGeo,
    activeDistricts87Geo,
    activeIlcelerGeo,
    comparisonGeo,
    worldGeo,
    logosLoadedTick,
  } = ctx;

  const c = getCommonDict(lang);
  const ig = getInfographicDict(lang);

  return (
    <div className="order-1 lg:order-2 lg:col-span-8 flex flex-col gap-4">
      <div className="studio-panel p-3.5 flex flex-wrap items-center justify-between gap-3 bg-white">
        <div className="flex items-center gap-2 text-body">
          <span className="font-bold text-[#090A0F]">{ig.livePreview}</span>
          <span className="px-2 py-0.5 bg-[#F4F5F7] border border-[#090A0F]/20 font-mono text-micro text-slate-700">
            {config.aspect}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex border-[1.5px] border-[#090A0F] text-micro font-mono font-bold">
            {([1, 2, 3] as const).map((s, idx) => (
              <button
                key={s}
                onClick={() => setExportScale(s)}
                className={`px-2 py-1.5 transition-colors ${
                  idx > 0 ? 'border-l border-[#090A0F]' : ''
                } ${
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
            onClick={handleDownloadPng}
            disabled={isExporting || exportBlocked}
            className="studio-btn-solid px-3 py-1.5 text-body inline-flex items-center gap-1.5 disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{c.downloadPng}</span>
          </button>

          <button
            onClick={handleDownloadSvg}
            disabled={exportBlocked}
            className="studio-btn px-3 py-1.5 text-body disabled:opacity-50"
            title={c.svgTitle}
          >
            <FileCode2 className="w-3.5 h-3.5" />
            <span>{c.svg}</span>
          </button>

          <button
            onClick={handleCopyClipboard}
            disabled={isExporting || exportBlocked}
            className="studio-btn px-3 py-1.5 text-body disabled:opacity-50"
          >
            {copiedBanner ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                <span>{c.copied}</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>{c.copy}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {exportError && (
        <div className="px-3 py-2 border border-rose-600 bg-rose-50 text-rose-800 text-micro font-medium flex items-center justify-between gap-2">
          <span>{exportError}</span>
          <button
            type="button"
            onClick={() => setExportError(null)}
            className="font-bold underline shrink-0"
          >
            {c.dismiss}
          </button>
        </div>
      )}

      {/* SVG Stage Container */}
      <div className="studio-panel p-4 studio-map-grid relative flex items-center justify-center overflow-hidden min-h-[260px]">
        {config.template === 'comparison' &&
          (comparisonLoading || comparisonError || !comparisonArchiveData) && (
            <div className="absolute inset-0 z-10 bg-white/90 flex flex-col items-center justify-center gap-2 p-6 text-center">
              {comparisonError ? (
                <>
                  <p className="text-body font-bold text-rose-700">{comparisonError}</p>
                  <button
                    type="button"
                    onClick={() => loadComparisonArchive(effectiveComparisonId)}
                    className="studio-btn px-3 py-1.5 text-micro font-bold"
                  >
                    {c.retry}
                  </button>
                </>
              ) : (
                <p className="text-body font-mono font-semibold text-[#090A0F]">
                  {ig.loadingComparison}
                </p>
              )}
            </div>
          )}
        <div
          style={
            config.transparentBg
              ? {
                  backgroundImage:
                    'linear-gradient(45deg, #cbd5e1 25%, transparent 25%), linear-gradient(-45deg, #cbd5e1 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #cbd5e1 75%), linear-gradient(-45deg, transparent 75%, #cbd5e1 75%)',
                  backgroundSize: '16px 16px',
                  backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
                  backgroundColor: '#f8fafc',
                }
              : undefined
          }
          className={`w-full shadow-[6px_6px_0px_rgba(9,10,15,0.16)] border border-[#090A0F] ${
            config.aspect === '9:16'
              ? 'max-w-[440px]'
              : config.aspect === '4:5'
              ? 'max-w-[620px]'
              : config.aspect === '1:1'
              ? 'max-w-[700px]'
              : 'max-w-full'
          }`}
        >
          <InfographicSvgCanvas
            svgRef={svgRef}
            config={config}
            data={finalDataModel}
            lang={lang}
            provincesGeo={activeProvincesGeo}
            districts87Geo={activeDistricts87Geo}
            ilcelerGeo={activeIlcelerGeo}
            comparisonProvincesGeo={comparisonGeo?.provincesGeo ?? null}
            comparisonDistricts87Geo={comparisonGeo?.districts87Geo ?? null}
            comparisonIlcelerGeo={comparisonGeo?.ilcelerGeo ?? null}
            worldGeo={worldGeo}
            logosLoadedTick={logosLoadedTick}
            customSelection={customSelection}
          />
        </div>
      </div>
    </div>
  );
};
