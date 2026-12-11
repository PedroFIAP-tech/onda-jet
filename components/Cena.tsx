// Faixa do topo da tela "Hoje": jet ski na represa ao pôr do sol (mesmo desenho do protótipo).
export default function Cena() {
  return (
    <svg className="scene" viewBox="0 0 1200 190" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Jet ski na represa ao pôr do sol">
      <defs>
        <linearGradient id="cena-ceu" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0a2a44" />
          <stop offset=".7" stopColor="#7a4a2a" />
          <stop offset="1" stopColor="#e08a2c" />
        </linearGradient>
        <linearGradient id="cena-agua" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1b5d7e" />
          <stop offset="1" stopColor="#04131f" />
        </linearGradient>
        <linearGradient id="cena-casco" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffd25a" />
          <stop offset="1" stopColor="#e09a00" />
        </linearGradient>
        <radialGradient id="cena-sol">
          <stop offset="0" stopColor="#ffe08a" />
          <stop offset="1" stopColor="#ffb400" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="1200" height="190" fill="url(#cena-ceu)" />
      <circle cx="1010" cy="96" r="90" fill="url(#cena-sol)" />
      <circle cx="1010" cy="96" r="26" fill="#ffd66b" />
      <path d="M0 100 L140 62 L260 92 L400 50 L560 96 L700 66 L860 100 L1000 74 L1200 98 V122 H0Z" fill="#0b2a3e" />
      <path d="M0 112 L200 88 L360 112 L540 84 L720 116 L940 92 L1200 114 V126 H0Z" fill="#071d2c" />
      <rect y="122" width="1200" height="68" fill="url(#cena-agua)" />
      <path d="M900 130 L1120 130" stroke="#ffcf6b" strokeWidth="3" opacity=".5" />
      <path d="M940 140 L1080 140" stroke="#ffcf6b" strokeWidth="2" opacity=".35" />
      <g transform="translate(330 96) scale(.62)">
        <path d="M-260 92 C-170 64 -70 76 10 84 L-10 100 C-100 106 -190 106 -260 92Z" fill="#dff8ff" opacity=".8" />
        <path d="M-40 70 C-20 30 10 10 40 0 M-10 76 C0 40 20 20 60 6" stroke="#fff" strokeWidth="5" fill="none" strokeLinecap="round" opacity=".55" />
        <ellipse cx="120" cy="100" rx="150" ry="10" fill="#000" opacity=".45" />
        <path d="M0 80 L230 80 C255 80 268 70 272 58 L250 60 C220 62 120 50 40 52 L10 60Z" fill="url(#cena-casco)" />
        <path d="M0 80 L230 80 C250 80 262 74 268 66 L20 70Z" fill="#b97a00" />
        <path d="M60 52 C80 26 150 22 196 40 L210 56 C160 50 100 50 60 52Z" fill="#f4f8fa" />
        <path d="M78 46 C100 30 140 30 170 38 L150 46Z" fill="#10202c" />
        <path d="M182 36 L214 14 L222 20 L196 42Z" fill="#10202c" />
        <rect x="208" y="10" width="26" height="7" rx="3" fill="#10202c" />
      </g>
    </svg>
  );
}
