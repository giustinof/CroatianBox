"use client";

import React from "react";

/**
 * DubroMascot - Mascotte ufficiale di CroatianBox
 * @param {Object} props
 * @param {'happy' | 'excited' | 'thinking' | 'shocked' | 'sunglasses'} [props.mood='happy']
 * @param {number} [props.size=120]
 * @param {string} [props.className='']
 */
export default function DubroMascot({ mood = "happy", size = 120, className = "" }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 200 200"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`select-none shrink-0 ${className}`}
      role="img"
      aria-label={`Dubro the seagull feeling ${mood}`}
    >
      <defs>
        {/* Sfondo Cerchio Mare Adriatico */}
        <linearGradient id="adriaticBg" x1="20" y1="15" x2="180" y2="185" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#00C4B4" />
          <stop offset="100%" stopColor="#028090" />
        </linearGradient>

        {/* Sfumatura piumaggio corpo */}
        <linearGradient id="bodyGrad" x1="100" y1="35" x2="100" y2="185" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="75%" stopColor="#F1F5F9" />
          <stop offset="100%" stopColor="#E2E8F0" />
        </linearGradient>

        {/* Sfumatura becco oro mediterraneo */}
        <linearGradient id="beakGrad" x1="75" y1="95" x2="125" y2="120" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFD166" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>

        {/* Clip path per il cerchio principale */}
        <clipPath id="avatarClip">
          <circle cx="100" cy="100" r="90" />
        </clipPath>
      </defs>

      {/* Cerchio di sfondo + bordo esterno */}
      <circle cx="100" cy="100" r="94" fill={mood === "angry" ? "#FF5A36" : "#00A896"} opacity="0.2" />
      <circle cx="100" cy="100" r="90" fill={mood === "angry" ? "#E04624" : "url(#adriaticBg)"} />

      {/* Onde stilizzate sullo sfondo */}
      <g clipPath="url(#avatarClip)" opacity="0.18">
        <path
          d="M0 145 Q 25 135, 50 145 T 100 145 T 150 145 T 200 145 L 200 200 L 0 200 Z"
          fill="#FFFFFF"
        />
        <path
          d="M0 162 Q 25 152, 50 162 T 100 162 T 150 162 T 200 162 L 200 200 L 0 200 Z"
          fill="#0B132B"
        />
      </g>

      {/* Gruppo principale del personaggio ritagliato nel cerchio */}
      <g clipPath="url(#avatarClip)">
        {/* Ala Sinistra (dinamica in base al mood) */}
        {mood === "excited" ? (
          <path
            d="M52 135 C 25 110, 22 78, 42 72 C 55 68, 62 95, 65 122 Z"
            fill="#CBD5E1"
            stroke="#94A3B8"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
        ) : mood === "thinking" ? (
          <path
            d="M55 138 C 36 142, 34 168, 52 175 C 62 178, 65 155, 64 138 Z"
            fill="#CBD5E1"
            stroke="#94A3B8"
            strokeWidth="2.5"
          />
        ) : (
          <path
            d="M54 134 C 34 142, 32 172, 50 178 C 60 181, 64 156, 64 136 Z"
            fill="#CBD5E1"
            stroke="#94A3B8"
            strokeWidth="2.5"
          />
        )}

        {/* Ala Destra (dinamica in base al mood) */}
        {mood === "excited" ? (
          <path
            d="M148 135 C 175 110, 178 78, 158 72 C 145 68, 138 95, 135 122 Z"
            fill="#CBD5E1"
            stroke="#94A3B8"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
        ) : mood === "thinking" ? (
          /* Ala portata al mento/becco mentre pensa */
          <path
            d="M142 136 C 165 125, 158 102, 132 108 C 120 111, 126 128, 138 138 Z"
            fill="#E2E8F0"
            stroke="#94A3B8"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
        ) : (
          <path
            d="M146 134 C 166 142, 168 172, 150 178 C 140 181, 136 156, 136 136 Z"
            fill="#CBD5E1"
            stroke="#94A3B8"
            strokeWidth="2.5"
          />
        )}

        {/* Ciuffo sulla testa */}
        <path
          d="M92 38 C 94 24, 106 22, 104 36 C 110 27, 118 30, 111 41"
          fill="#FFFFFF"
          stroke="#CBD5E1"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Corpo e Testa (silhouette unica morbida da gabbiano) */}
        <path
          d="M62 82 C 62 50, 138 50, 138 82 C 138 102, 146 125, 148 155 C 150 182, 130 198, 100 198 C 70 198, 50 182, 52 155 C 54 125, 62 102, 62 82 Z"
          fill="url(#bodyGrad)"
          stroke="#CBD5E1"
          strokeWidth="2.5"
        />

        {/* Ombreggiatura morbida sotto il collo */}
        <ellipse cx="100" cy="134" rx="34" ry="12" fill="#CBD5E1" opacity="0.45" />

        {/* --- SCIARPA A SCACCHI CROATI (Šahovnica) --- */}
        <g id="croatian-scarf">
          {/* Lembo svolazzante destro */}
          <g transform="translate(118, 132) rotate(12)">
            <rect x="0" y="0" width="24" height="36" rx="5" fill="#FFFFFF" stroke="#1E293B" strokeWidth="2.2" />
            {/* Scacchiera 3x4 sul lembo */}
            <rect x="2" y="2" width="6.6" height="8" fill="#EF4444" />
            <rect x="15.3" y="2" width="6.6" height="8" fill="#EF4444" />
            <rect x="8.6" y="10" width="6.7" height="8" fill="#EF4444" />
            <rect x="2" y="18" width="6.6" height="8" fill="#EF4444" />
            <rect x="15.3" y="18" width="6.6" height="8" fill="#EF4444" />
            <rect x="8.6" y="26" width="6.7" height="8" fill="#EF4444" />
            {/* Frange finali */}
            <line x1="5" y1="36" x2="5" y2="41" stroke="#EF4444" strokeWidth="2.2" strokeLinecap="round" />
            <line x1="12" y1="36" x2="12" y2="42" stroke="#1E293B" strokeWidth="2.2" strokeLinecap="round" />
            <line x1="19" y1="36" x2="19" y2="41" stroke="#EF4444" strokeWidth="2.2" strokeLinecap="round" />
          </g>

          {/* Fascia principale attorno al collo */}
          <rect
            x="61"
            y="122"
            width="78"
            height="18"
            rx="9"
            fill="#FFFFFF"
            stroke="#1E293B"
            strokeWidth="2.5"
          />
          {/* Scacchi sulla fascia */}
          <g>
            <rect x="65" y="123.5" width="11" height="7.5" rx="1.5" fill="#EF4444" />
            <rect x="88" y="123.5" width="11" height="7.5" rx="1.5" fill="#EF4444" />
            <rect x="111" y="123.5" width="11" height="7.5" rx="1.5" fill="#EF4444" />
            <rect x="76.5" y="131" width="11" height="7.5" rx="1.5" fill="#EF4444" />
            <rect x="99.5" y="131" width="11" height="7.5" rx="1.5" fill="#EF4444" />
            <rect x="122.5" y="131" width="11" height="7.5" rx="1.5" fill="#EF4444" />
          </g>
          {/* Bordo nitido della sciarpa */}
          <rect
            x="61"
            y="122"
            width="78"
            height="18"
            rx="9"
            fill="none"
            stroke="#1E293B"
            strokeWidth="2.5"
          />
        </g>

        {/* --- OCCHI & ESPRESSIONI --- */}
        {mood === "happy" && (
          <g id="eyes-happy">
            {/* Guance rosate */}
            <ellipse cx="72" cy="92" rx="6" ry="3.5" fill="#FDA4AF" opacity="0.7" />
            <ellipse cx="128" cy="92" rx="6" ry="3.5" fill="#FDA4AF" opacity="0.7" />
            {/* Occhi espressivi */}
            <circle cx="80" cy="80" r="7" fill="#0F172A" />
            <circle cx="82.5" cy="77.5" r="2.5" fill="#FFFFFF" />
            <circle cx="120" cy="80" r="7" fill="#0F172A" />
            <circle cx="122.5" cy="77.5" r="2.5" fill="#FFFFFF" />
            {/* Sopracciglia rilassate */}
            <path d="M73 69 Q 80 65, 87 69" stroke="#64748B" strokeWidth="2.5" strokeLinecap="round" fill="none" />
            <path d="M113 69 Q 120 65, 127 69" stroke="#64748B" strokeWidth="2.5" strokeLinecap="round" fill="none" />
          </g>
        )}

        {mood === "excited" && (
          <g id="eyes-excited">
            <ellipse cx="71" cy="92" rx="7" ry="4" fill="#FB7185" opacity="0.75" />
            <ellipse cx="129" cy="92" rx="7" ry="4" fill="#FB7185" opacity="0.75" />
            {/* Occhi a mezzaluna super felici */}
            <path d="M72 82 Q 80 71, 88 82" stroke="#0F172A" strokeWidth="3.5" strokeLinecap="round" fill="none" />
            <path d="M112 82 Q 120 71, 128 82" stroke="#0F172A" strokeWidth="3.5" strokeLinecap="round" fill="none" />
            {/* Stelline dorate ai lati */}
            <path d="M48 64 L50 69 L55 71 L50 73 L48 78 L46 73 L41 71 L46 69 Z" fill="#FFB703" />
            <path d="M152 60 L153.5 64 L157.5 65.5 L153.5 67 L152 71 L150.5 67 L146.5 65.5 L150.5 64 Z" fill="#FFB703" />
          </g>
        )}

        {mood === "thinking" && (
          <g id="eyes-thinking">
            {/* Occhi che guardano in alto a destra */}
            <circle cx="80" cy="80" r="7" fill="#0F172A" />
            <circle cx="83" cy="77" r="2.5" fill="#FFFFFF" />
            <circle cx="120" cy="80" r="7" fill="#0F172A" />
            <circle cx="123" cy="77" r="2.5" fill="#FFFFFF" />
            {/* Un sopracciglio alzato e uno corrucciato */}
            <path d="M73 71 L 87 68" stroke="#475569" strokeWidth="2.8" strokeLinecap="round" />
            <path d="M113 65 Q 120 60, 127 66" stroke="#475569" strokeWidth="2.8" strokeLinecap="round" fill="none" />
          </g>
        )}

        {mood === "shocked" && (
          <g id="eyes-shocked">
            {/* Occhi spalancati (perfetto per la sezione Psovke / Slang!) */}
            <circle cx="80" cy="80" r="9.5" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2.5" />
            <circle cx="80" cy="80" r="4" fill="#0F172A" />
            <circle cx="120" cy="80" r="9.5" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2.5" />
            <circle cx="120" cy="80" r="4" fill="#0F172A" />
            {/* Sopracciglia altissime */}
            <path d="M72 64 Q 80 58, 88 64" stroke="#0F172A" strokeWidth="2.5" strokeLinecap="round" fill="none" />
            <path d="M112 64 Q 120 58, 128 64" stroke="#0F172A" strokeWidth="2.5" strokeLinecap="round" fill="none" />
            {/* Gocciolina di sudore stile anime */}
            <path d="M144 68 C 144 68, 149 75, 149 78 C 149 81, 146.8 83, 144 83 C 141.2 83, 139 81, 139 78 C 139 75, 144 68, 144 68 Z" fill="#38BDF8" />
          </g>
        )}

        {mood === "sunglasses" && (
          <g id="eyes-sunglasses">
            {/* Occhiali da sole "Balkan Boss" */}
            <path d="M62 74 L 138 74" stroke="#0F172A" strokeWidth="3.5" strokeLinecap="round" />
            <path d="M66 74 H 95 L 92 90 C 91 93, 88 95, 84 95 H 74 C 70 95, 67 93, 66 90 Z" fill="#0F172A" />
            <path d="M105 74 H 134 L 134 90 C 133 93, 130 95, 126 95 H 116 C 112 95, 109 93, 108 90 Z" fill="#0F172A" />
            {/* Riflessi sulle lenti */}
            <line x1="72" y1="77" x2="69" y2="88" stroke="#38BDF8" strokeWidth="2.5" strokeLinecap="round" opacity="0.85" />
            <line x1="111" y1="77" x2="108" y2="88" stroke="#38BDF8" strokeWidth="2.5" strokeLinecap="round" opacity="0.85" />
          </g>
        )}

        {mood === "angry" && (
          <g id="eyes-angry">
            {/* Sguardo passivo-aggressivo alla Duolingo */}
            <circle cx="80" cy="82" r="7.5" fill="#0F172A" />
            <circle cx="82" cy="80" r="2.2" fill="#FF5A36" />
            <circle cx="120" cy="82" r="7.5" fill="#0F172A" />
            <circle cx="118" cy="80" r="2.2" fill="#FF5A36" />
            <path d="M68 68 L 91 76" stroke="#0F172A" strokeWidth="4.5" strokeLinecap="round" />
            <path d="M132 68 L 109 76" stroke="#0F172A" strokeWidth="4.5" strokeLinecap="round" />
          </g>
        )}

        {/* --- BECCO --- */}
        {mood === "excited" || mood === "shocked" ? (
          <g id="beak-open">
            {/* Parte superiore becco */}
            <path
              d="M84 96 C 84 90, 116 90, 116 96 C 116 102, 106 106, 100 106 C 94 106, 84 102, 84 96 Z"
              fill="url(#beakGrad)"
              stroke="#B45309"
              strokeWidth="2"
            />
            {/* Interno bocca */}
            <path
              d="M88 101 Q 100 118, 112 101 Z"
              fill="#E11D48"
              stroke="#B45309"
              strokeWidth="1.8"
            />
            {/* Punta rossa tipica del gabbiano reale */}
            <circle cx="107" cy="100" r="2.3" fill="#DC2626" />
          </g>
        ) : (
          <g id="beak-closed">
            {/* Becco chiuso sorridente */}
            <path
              d="M83 96 C 83 89, 117 89, 117 96 C 117 104, 107 112, 100 112 C 93 112, 83 104, 83 96 Z"
              fill="url(#beakGrad)"
              stroke="#B45309"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            {/* Linea del sorriso (o broncio passivo-aggressivo se angry) */}
            <path
              d={mood === "angry" ? "M87 104 Q 100 97, 113 104" : "M85 98 Q 100 104, 115 98"}
              stroke="#B45309"
              strokeWidth="2"
              strokeLinecap="round"
              fill="none"
            />
            {/* Macchiolina rossa tipica del gabbiano adriatico */}
            <circle cx="108" cy="103" r="2.4" fill="#DC2626" />
          </g>
        )}
      </g>

      {/* Bordo interno bianco nitido */}
      <circle cx="100" cy="100" r="90" stroke="#FFFFFF" strokeWidth="4" fill="none" />
    </svg>
  );
}

export function BrandLogo({ size = 34 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 512 512"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0 select-none"
    >
      <rect width="512" height="512" rx="130" fill="#028090" />
      <rect x="18" y="14" width="476" height="464" rx="116" fill="#00C4B4" />
      <rect x="92" y="210" width="328" height="196" rx="38" fill="#FFFFFF" stroke="#0F172A" strokeWidth="18" />
      <rect x="110" y="220" width="58" height="42" fill="#EF4444" />
      <rect x="168" y="220" width="58" height="42" fill="#FFFFFF" />
      <rect x="226" y="220" width="58" height="42" fill="#EF4444" />
      <rect x="284" y="220" width="58" height="42" fill="#FFFFFF" />
      <rect x="342" y="220" width="60" height="42" fill="#EF4444" />
      <path
        d="M80 210C80 152 124 114 178 114H334C388 114 432 152 432 210H80Z"
        fill="#00A896"
        stroke="#0F172A"
        strokeWidth="18"
      />
      <circle cx="256" cy="298" r="74" fill="#0F172A" />
      <path
        d="M276 202L206 298H254L236 386L314 280H264L276 202Z"
        fill="#FFD166"
        stroke="#0F172A"
        strokeWidth="12"
        strokeLinejoin="round"
      />
    </svg>
  );
}
