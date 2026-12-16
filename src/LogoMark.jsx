import React, { useId } from 'react';

/** شعار M92 المتجهي: أحرف هندسية وزر تشغيل داخل الرقم 9، يتلوّن بلون الثيم تلقائيًا ويصلح لأي حجم */
export function LogoMark({ className = '', title = 'M92' }) {
  const id = useId().replace(/:/g, '');
  return <svg className={`logo-mark ${className}`} viewBox="0 0 276 100" role="img" aria-label={title} xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id={`${id}g`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="276" y2="100">
        <stop offset="0" style={{ stopColor: 'color-mix(in srgb, var(--accent) 60%, #ffffff)' }} />
        <stop offset=".5" style={{ stopColor: 'var(--accent)' }} />
        <stop offset="1" style={{ stopColor: 'color-mix(in srgb, var(--accent) 78%, #000000)' }} />
      </linearGradient>
      <clipPath id={`${id}c`}><rect x="0" y="8" width="276" height="84" /></clipPath>
      <g id={`${id}l`}>
        <g fill="none" strokeWidth="14" strokeMiterlimit="10" clipPath={`url(#${id}c)`}>
          <path d="M15 100V15L60 70L105 15V100" />
          <circle cx="160" cy="39" r="24" />
          <path d="M184 39V58C184 76 170 85 150 85" />
          <path d="M212 39A24 24 0 0 1 260 39C260 54 248 64 212 85" />
        </g>
        <rect x="205" y="78" width="63" height="14" />
        <path d="M153 28V50L172 39Z" />
      </g>
    </defs>
    <use href={`#${id}l`} x="2.5" y="3" fill="none" stroke="#000" opacity=".45" />
    <use href={`#${id}l`} stroke={`url(#${id}g)`} fill={`url(#${id}g)`} />
  </svg>;
}
