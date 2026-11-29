/**
 * Elegant hero illustration: a string of warm market lights draped over a stylised
 * Munich skyline (Frauenkirche's twin onion domes, gabled market stalls), with a star.
 * Pure inline SVG, no external assets; scales to its container width.
 */
export function HeroSkyline({ className = '' }: { className?: string }) {
  const bulbs = Array.from({ length: 13 }, (_, i) => {
    const x = 18 + i * 29.5
    // catenary-ish sag between two posts
    const tt = (x - 18) / (372 - 18)
    const y = 52 + Math.sin(tt * Math.PI) * 30
    return { x, y, d: (i % 4) * 0.45 }
  })
  return (
    <svg
      viewBox="0 0 390 210"
      className={className}
      role="img"
      aria-hidden
      style={{
        WebkitMaskImage: 'linear-gradient(180deg, #000 0%, #000 62%, transparent 100%)',
        maskImage: 'linear-gradient(180deg, #000 0%, #000 62%, transparent 100%)',
      }}
    >
      <defs>
        <linearGradient id="hs-tower" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1b2750" />
          <stop offset="1" stopColor="#0b1226" />
        </linearGradient>
        <linearGradient id="hs-stall" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#151f42" />
          <stop offset="1" stopColor="#070c1a" />
        </linearGradient>
        <linearGradient id="hs-dome" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#3a5a6a" />
          <stop offset="1" stopColor="#1c3140" />
        </linearGradient>
        <radialGradient id="hs-glow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#ffe6a3" stopOpacity="0.9" />
          <stop offset="0.35" stopColor="#f0c460" stopOpacity="0.35" />
          <stop offset="1" stopColor="#f0c460" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="hs-halo" cx="0.5" cy="0.62" r="0.55">
          <stop offset="0" stopColor="#f0c460" stopOpacity="0.22" />
          <stop offset="1" stopColor="#f0c460" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="hs-star" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff1c4" />
          <stop offset="0.5" stopColor="#f3cf72" />
          <stop offset="1" stopColor="#e0a93a" />
        </linearGradient>
        <style>{`
          @keyframes hs-twinkle { 0%,100% { opacity: .55 } 50% { opacity: 1 } }
          .hs-bulb { animation: hs-twinkle 2.6s ease-in-out infinite; }
          @keyframes hs-star { 0%,100% { transform: scale(1) } 50% { transform: scale(1.08) } }
          .hs-star { transform-origin: 195px 26px; animation: hs-star 3.2s ease-in-out infinite; }
        `}</style>
      </defs>

      {/* warm halo behind the towers */}
      <ellipse cx="195" cy="130" rx="190" ry="95" fill="url(#hs-halo)" />

      {/* star */}
      <g className="hs-star">
        <circle cx="195" cy="26" r="22" fill="url(#hs-glow)" />
        <path d="M195 12 L198.6 22.4 L209.5 22.6 L200.8 29.2 L204 39.6 L195 33.4 L186 39.6 L189.2 29.2 L180.5 22.6 L191.4 22.4 Z" fill="url(#hs-star)" />
      </g>

      {/* Frauenkirche: twin towers with onion domes */}
      {[163, 213].map((x) => (
        <g key={x}>
          {/* onion dome ("welsche Haube") */}
          <path
            d={`M${x + 1} 112 C${x - 4} 98 ${x + 3} 88 ${x + 8} 84 C${x + 12} 80 ${x + 13} 76 ${x + 14} 70 C${x + 15} 76 ${x + 16} 80 ${x + 20} 84 C${x + 25} 88 ${x + 32} 98 ${x + 27} 112 Z`}
            fill="url(#hs-dome)"
          />
          <path d={`M${x + 6} 100 C${x + 7} 92 ${x + 10} 88 ${x + 12} 86`} stroke="#8fb3bf" strokeOpacity="0.45" strokeWidth="1.4" fill="none" strokeLinecap="round" />
          <rect x={x + 13.1} y={58} width="1.8" height="13" rx="0.9" fill="#5d7d88" />
          <circle cx={x + 14} cy={57} r="2.4" fill="#f0c460" />
          <rect x={x - 1} y="110" width="30" height="100" rx="1" fill="url(#hs-tower)" />
          <rect x={x - 1} y="110" width="30" height="1.5" fill="#f6f8ff" opacity="0.35" />
          <circle cx={x + 14} cy={134} r="9" fill="url(#hs-glow)" opacity="0.55" />
          <rect x={x + 10} y="127" width="8" height="14" rx="4" fill="#ffd27a" opacity="0.9" />
          <rect x={x + 10} y="152" width="8" height="11" rx="4" fill="#ffd27a" opacity="0.45" />
        </g>
      ))}
      {/* nave */}
      <path d="M150 210 V158 L195 136 L240 158 V210 Z" fill="url(#hs-tower)" opacity="0.9" />
      <path d="M150 158 L195 136 L240 158" fill="none" stroke="#f6f8ff" strokeOpacity="0.3" strokeWidth="1.6" />

      {/* market stalls left & right */}
      {[
        [8, 160, 56],
        [62, 150, 60],
        [258, 152, 62],
        [318, 162, 64],
      ].map(([x, y, w], i) => (
        <g key={i}>
          <path d={`M${x} ${y} L${x + w / 2} ${y - 22} L${x + w} ${y} Z`} fill="#1d2a55" />
          <path d={`M${x} ${y} L${x + w / 2} ${y - 22} L${x + w} ${y}`} fill="none" stroke="#f6f8ff" strokeOpacity="0.55" strokeWidth="2.2" strokeLinejoin="round" />
          <rect x={x + 3} y={y} width={w - 6} height={210 - y} fill="url(#hs-stall)" />
          <ellipse cx={x + w / 2} cy={y + 18} rx={w / 2.2} ry="14" fill="url(#hs-glow)" opacity="0.45" />
          <rect x={x + 10} y={y + 10} width={w - 20} height="16" rx="3" fill="#ffc861" opacity="0.62" />
          <rect x={x + 10} y={y + 10} width={w - 20} height="4" rx="2" fill="#fff1c4" opacity="0.85" />
        </g>
      ))}

      {/* string lights */}
      <path
        d={`M18 52 ${bulbs.map((b) => `L${b.x} ${b.y}`).join(' ')}`}
        fill="none"
        stroke="#0f1830"
        strokeWidth="1.4"
      />
      <path d="M18 52 Q195 112 372 52" fill="none" stroke="#2a3866" strokeWidth="1.2" />
      {bulbs.map((b, i) => (
        <g key={i} className="hs-bulb" style={{ animationDelay: `${b.d}s` }}>
          <circle cx={b.x} cy={b.y + 4} r="11" fill="url(#hs-glow)" />
          <ellipse cx={b.x} cy={b.y + 4} rx="2.6" ry="3.4" fill={i % 3 === 1 ? '#ff9a9a' : '#ffe6a3'} />
        </g>
      ))}

    </svg>
  )
}
