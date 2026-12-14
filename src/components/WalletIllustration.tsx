export function WalletIllustration({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 180 140"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <filter id="walletShadow" x="10" y="30" width="160" height="110" filterUnits="userSpaceOnUse">
          <feDropShadow dx="0" dy="14" stdDeviation="12" floodColor="#1E3A8A" floodOpacity="0.22" />
        </filter>
        <linearGradient id="cardBlue1" x1="40" y1="10" x2="135" y2="70" gradientUnits="userSpaceOnUse">
          <stop stopColor="#93C5FD" />
          <stop offset="1" stopColor="#3B82F6" />
        </linearGradient>
        <linearGradient id="cardBlue2" x1="50" y1="22" x2="145" y2="80" gradientUnits="userSpaceOnUse">
          <stop stopColor="#60A5FA" />
          <stop offset="1" stopColor="#2563EB" />
        </linearGradient>
        <linearGradient id="walletBody" x1="25" y1="35" x2="148" y2="120" gradientUnits="userSpaceOnUse">
          <stop stopColor="#334155" />
          <stop offset="0.5" stopColor="#1E293B" />
          <stop offset="1" stopColor="#0F172A" />
        </linearGradient>
        <linearGradient id="walletFlap" x1="105" y1="58" x2="154" y2="92" gradientUnits="userSpaceOnUse">
          <stop stopColor="#3B4758" />
          <stop offset="1" stopColor="#1E293B" />
        </linearGradient>
      </defs>

      {/* Back card peeking out */}
      <g transform="rotate(-8 95 55)">
        <rect x="44" y="16" width="92" height="58" rx="10" fill="url(#cardBlue1)" />
        <rect x="54" y="25" width="22" height="6" rx="3" fill="white" fillOpacity="0.45" />
      </g>

      {/* Front card peeking out */}
      <g transform="rotate(-3 95 60)">
        <rect x="52" y="26" width="90" height="56" rx="10" fill="url(#cardBlue2)" />
        <rect x="62" y="34" width="28" height="5" rx="2.5" fill="white" fillOpacity="0.5" />
      </g>

      {/* Main leather wallet body */}
      <g filter="url(#walletShadow)">
        <rect x="26" y="42" width="120" height="80" rx="18" fill="url(#walletBody)" />
        {/* Subtle inner stitching highlight */}
        <rect
          x="30"
          y="46"
          width="112"
          height="72"
          rx="15"
          stroke="white"
          strokeOpacity="0.09"
          strokeWidth="1.5"
        />
      </g>

      {/* Wallet magnetic clasp strap */}
      <rect
        x="104"
        y="66"
        width="48"
        height="32"
        rx="14"
        fill="url(#walletFlap)"
        stroke="white"
        strokeOpacity="0.12"
        strokeWidth="1"
      />

      {/* Metallic button */}
      <circle cx="122" cy="82" r="7.5" fill="#F1F5F9" />
      <circle cx="122" cy="82" r="4.5" fill="#CBD5E1" />
    </svg>
  );
}
