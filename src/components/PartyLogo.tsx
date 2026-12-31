import React from 'react';
import { isDataImageUrl, resolveAssetUrl } from '../utils/assetUrl';
import { isSvgDataUrl } from '../utils/svgLogoUtils';
import { getRelativeLuminance } from '../utils/color';

interface PartyLogoProps {
  logoUrl?: string;
  color: string;
  alt: string;
  className?: string;
  fallbackSwatch?: boolean;
  preserveColors?: boolean;
}

export const PartyLogo: React.FC<PartyLogoProps> = ({
  logoUrl,
  color,
  alt,
  className = 'w-4 h-4',
  fallbackSwatch = false,
  preserveColors = false,
}) => {
  if (logoUrl) {
    const resolved = resolveAssetUrl(logoUrl);
    const isBuiltIn = !isDataImageUrl(logoUrl);
    const shouldUseMask = isBuiltIn || (isSvgDataUrl(logoUrl) && !preserveColors);

    if (shouldUseMask) {
      const isDarkTone = getRelativeLuminance(color) < 0.08;
      return (
        <span
          role="img"
          aria-label={alt}
          className={`${className} shrink-0 inline-block${isDarkTone ? ' party-logo-dark-lift' : ''}`}
          style={{
            backgroundColor: color,
            WebkitMaskImage: `url("${resolved}")`,
            maskImage: `url("${resolved}")`,
            WebkitMaskSize: 'contain',
            maskSize: 'contain',
            WebkitMaskRepeat: 'no-repeat',
            maskRepeat: 'no-repeat',
            WebkitMaskPosition: 'center',
            maskPosition: 'center',
          }}
        />
      );
    }

    return (
      <img
        src={resolved}
        alt={alt}
        className={`${className} object-contain shrink-0 select-none`}
      />
    );
  }

  if (fallbackSwatch) {
    return (
      <span
        className="w-2.5 h-4 shrink-0 border border-[#090A0F] inline-block"
        style={{ backgroundColor: color }}
      />
    );
  }

  return null;
};
