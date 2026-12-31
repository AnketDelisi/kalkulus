import React from 'react';
import { getCommonDict } from '../../i18n/common';
import type { Language } from '../../types/election';

export const PanelFallback: React.FC<{ lang?: Language }> = ({ lang = 'tr' }) => {
  const c = getCommonDict(lang);
  return (
    <div className="bg-white border border-[#090A0F] p-6 text-center font-mono text-xs text-slate-500 uppercase tracking-wider">
      {c.loading}
    </div>
  );
};
