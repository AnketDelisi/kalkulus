import React from 'react';
import { RefreshCw } from 'lucide-react';
import { getInfographicDict } from '../../../i18n/infographic';
import type { InfographicStudioContext } from './studioTypes';

export const StudioTextTab: React.FC<{ ctx: InfographicStudioContext }> = ({ ctx }) => {
  const { lang, config, setConfig, setCustomTextsEdited, handleSyncTexts } = ctx;
  const ig = getInfographicDict(lang);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-micro font-bold uppercase tracking-wider text-slate-600">
          {ig.headlinesFooter}
        </span>
        <button
          type="button"
          onClick={handleSyncTexts}
          className="text-micro font-bold text-[#090A0F] inline-flex items-center gap-1 hover:underline"
        >
          <RefreshCw className="w-3 h-3" />
          <span>{ig.syncDefaults}</span>
        </button>
      </div>
      <div>
        <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
          {ig.headlineLabel}
        </label>
        <input
          type="text"
          value={config.title}
          onChange={(e) => {
            setCustomTextsEdited(true);
            setConfig((p) => ({ ...p, title: e.target.value }));
          }}
          placeholder={ig.headlineLabel}
          className="w-full studio-input px-2.5 py-1.5 text-body font-bold"
        />
      </div>
      <div>
        <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
          {ig.subtitleLabel}
        </label>
        <input
          type="text"
          value={config.subtitle}
          onChange={(e) => {
            setCustomTextsEdited(true);
            setConfig((p) => ({ ...p, subtitle: e.target.value }));
          }}
          placeholder={ig.subtitleLabel}
          className="w-full studio-input px-2.5 py-1.5 text-body"
        />
      </div>
      <div>
        <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
          {ig.footerLabel}
        </label>
        <input
          type="text"
          value={config.footerNote}
          onChange={(e) => {
            setCustomTextsEdited(true);
            setConfig((p) => ({ ...p, footerNote: e.target.value }));
          }}
          placeholder={ig.footerPlaceholder}
          className="w-full studio-input px-2.5 py-1.5 text-body"
        />
      </div>
    </div>
  );
};
