import { useId, type FC } from 'react';

interface EarthLogoProps {
  isDark: boolean;
}

export const EarthLogo: FC<EarthLogoProps> = ({ isDark }) => {
  const instanceId = useId().replace(/:/g, '');
  const clipPathId = `${instanceId}-earth-clip`;
  const glowId = `${instanceId}-city-glow`;

  return (
    <svg
      width="32"
      height="32"
      viewBox="0 0 36 36"
      role="img"
      aria-label={isDark ? 'Earth at night' : 'Daytime Earth'}
    >
      <defs>
        <clipPath id={clipPathId}>
          <circle cx="18" cy="18" r="15.3" />
        </clipPath>
        <filter id={glowId} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="0.45" result="softGlow" />
          <feMerge>
            <feMergeNode in="softGlow" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      <circle
        cx="18"
        cy="18"
        r="16"
        fill={isDark ? '#060d1f' : '#0284c7'}
        stroke={isDark ? '#1e3a5f' : '#38bdf8'}
        strokeWidth="1.2"
      />

      {isDark ? (
        <g clipPath={`url(#${clipPathId})`}>
          <path
            d="M7.1 9.6 9.3 7.9l3.2.2 2.4 1.4 1.5 2.2-1.7 1.4-.8 2.1-1.8.5-1.2 2-1.7-1.1-.8-2.1-2.1-.8-1-2.1z"
            fill="#111c33"
          />
          <path
            d="m13.3 16.7 1.8.8 1.1 2.2-.3 2.2 1.1 2.5-.9 3.5-1.5 2.5-1.2-2.2-.4-2.8-1-2.2.2-2.5-.7-2.2z"
            fill="#111c33"
          />
          <path
            d="m17.1 10.7 1.4-1.1 1.8.2 1.2 1.1-.8 1.5-1.7.5-1.4-.8z"
            fill="#111c33"
          />
          <path
            d="m18.7 13 2.9-.5 2.1 1.1 1 2.1-.9 2.5-1.2 2.8-1.7 2.9-1.4-1.4-.5-2.4-1.5-2-.5-2.7z"
            fill="#111c33"
          />
          <path
            d="m21.3 9.2 2.5-.9 3 .6 2.5 1.7 2 2.1-1.2 1.4-2.5-.2-1.3 1.2-2.3-.6-1.6-1.4-2-.4-1-1.8z"
            fill="#111c33"
          />
          <path
            d="m27.9 22.4 2 .3 1.5 1.8-.8 1.9-2.1.3-1.4-1.3z"
            fill="#111c33"
          />

          <g fill="#fbbf24" filter={`url(#${glowId})`}>
            <circle cx="9.4" cy="10.1" r="0.7" />
            <circle cx="10.8" cy="10.8" r="1" />
            <circle cx="12.2" cy="11.5" r="0.6" />
            <circle cx="11" cy="12.3" r="0.8" />
            <circle cx="13.2" cy="12.2" r="0.6" />
            <circle cx="12.1" cy="13.8" r="0.7" />
            <circle cx="13.3" cy="15.1" r="0.5" />
            <circle cx="14.2" cy="17.1" r="0.7" />
            <circle cx="14.8" cy="19.2" r="0.8" />
            <circle cx="15.3" cy="21.4" r="0.6" />
            <circle cx="14.8" cy="23.4" r="0.7" />
            <circle cx="18.2" cy="10.8" r="0.5" />
            <circle cx="19.3" cy="11.3" r="0.8" />
            <circle cx="20.5" cy="11.9" r="0.6" />
            <circle cx="19.1" cy="13" r="0.7" />
            <circle cx="19.1" cy="14.7" r="0.6" />
            <circle cx="20.4" cy="15.8" r="1.1" />
            <circle cx="21.4" cy="17" r="0.7" />
            <circle cx="20.2" cy="18.4" r="0.6" />
            <circle cx="21.2" cy="19.8" r="0.8" />
            <circle cx="22.3" cy="13.2" r="0.6" />
            <circle cx="23.6" cy="11.2" r="0.7" />
            <circle cx="24.8" cy="12.1" r="0.9" />
            <circle cx="26.2" cy="12.8" r="0.6" />
            <circle cx="27.8" cy="13.8" r="0.8" />
            <circle cx="24.1" cy="14" r="0.5" />
            <circle cx="25.6" cy="14.8" r="0.7" />
            <circle cx="27.2" cy="16.1" r="0.6" />
          </g>
          <g fill="#f59e0b">
            <circle cx="11.8" cy="10.5" r="0.5" />
            <circle cx="12.8" cy="12.8" r="0.6" />
            <circle cx="19.8" cy="10.4" r="0.5" />
            <circle cx="21.2" cy="12.5" r="0.6" />
            <circle cx="20.9" cy="16.5" r="0.5" />
            <circle cx="23.3" cy="13.4" r="0.6" />
            <circle cx="26.4" cy="14.2" r="0.5" />
          </g>
        </g>
      ) : (
        <g clipPath={`url(#${clipPathId})`}>
          <path
            d="M7.1 9.6 9.3 7.9l3.2.2 2.4 1.4 1.5 2.2-1.7 1.4-.8 2.1-1.8.5-1.2 2-1.7-1.1-.8-2.1-2.1-.8-1-2.1z"
            fill="#10b981"
            stroke="#059669"
            strokeWidth="0.35"
          />
          <path
            d="m13.3 16.7 1.8.8 1.1 2.2-.3 2.2 1.1 2.5-.9 3.5-1.5 2.5-1.2-2.2-.4-2.8-1-2.2.2-2.5-.7-2.2z"
            fill="#059669"
            stroke="#10b981"
            strokeWidth="0.35"
          />
          <path
            d="m17.1 10.7 1.4-1.1 1.8.2 1.2 1.1-.8 1.5-1.7.5-1.4-.8z"
            fill="#10b981"
            stroke="#059669"
            strokeWidth="0.35"
          />
          <path
            d="m18.7 13 2.9-.5 2.1 1.1 1 2.1-.9 2.5-1.2 2.8-1.7 2.9-1.4-1.4-.5-2.4-1.5-2-.5-2.7z"
            fill="#059669"
            stroke="#10b981"
            strokeWidth="0.35"
          />
          <path
            d="m21.3 9.2 2.5-.9 3 .6 2.5 1.7 2 2.1-1.2 1.4-2.5-.2-1.3 1.2-2.3-.6-1.6-1.4-2-.4-1-1.8z"
            fill="#10b981"
            stroke="#059669"
            strokeWidth="0.35"
          />
          <path
            d="m27.9 22.4 2 .3 1.5 1.8-.8 1.9-2.1.3-1.4-1.3z"
            fill="#059669"
            stroke="#059669"
            strokeWidth="0.35"
          />

          <g
            fill="none"
            stroke="rgba(255,255,255,0.45)"
            strokeLinecap="round"
            strokeWidth="0.7"
          >
            <path d="M5.2 18.2c2.5-1.4 4.8-1.5 7.3-.3" />
            <path d="M19.2 8.5c2.4-1 4.8-.7 6.7.5" />
            <path d="M23.7 19.9c2.2-.9 4.1-.7 6 .4" />
          </g>
        </g>
      )}
    </svg>
  );
};
