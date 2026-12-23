import React from 'react';
import type { Sponsor } from '../../sim/sponsors';

/** A sponsor's logo at 2:1, the way it is painted on the field. */
export const SponsorLogo: React.FC<{ sponsor: Sponsor; width?: number }> = ({ sponsor, width = 76 }) => (
  <svg viewBox="0 0 76 38" width={width} height={width / 2} role="img" aria-label={sponsor.name} style={{ flex: '0 0 auto' }}>
    <rect x="1" y="1" width="74" height="36" rx="5" fill={sponsor.plate} stroke={sponsor.ink} strokeWidth="1.2" />
    <text x="38" y="17" textAnchor="middle" dominantBaseline="central" fontSize="17" fontWeight="900" fill={sponsor.ink}>
      {sponsor.mark}
    </text>
    <text x="38" y="30" textAnchor="middle" dominantBaseline="central" fontSize="6.5" fontWeight="800" fill={sponsor.ink} textLength={Math.min(66, sponsor.name.length * 3.6)} lengthAdjust="spacingAndGlyphs">
      {sponsor.name.toUpperCase()}
    </text>
  </svg>
);
