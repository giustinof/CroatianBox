import { NextResponse } from 'next/server';

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const streak = Math.max(0, parseInt(searchParams.get('streak') || '1', 10) || 1);
  const xp = Math.max(0, parseInt(searchParams.get('xp') || '0', 10) || 0);
  const mins = Math.max(0, parseInt(searchParams.get('mins') || '0', 10) || 0);
  const done = searchParams.get('done') === '1' || mins >= 5;
  const format = searchParams.get('format') || 'svg';

  const hour = new Date().getHours();
  const mood = done ? 'sunglasses' : hour >= 19 ? 'angry' : hour >= 14 ? 'shocked' : 'happy';

  const headline = done
    ? `${streak} GIORNI!`
    : hour >= 19
    ? `${streak} GIORNI A RISCHIO!`
    : `${streak} GIORNI DI SERIE`;

  const quote = done
    ? 'Svaka čast! Dubro è fiero di te oggi.'
    : hour >= 19
    ? 'Dubro ti fissa. Fai 2 min ORA o perdi tutto!'
    : 'Hai 2 minuti per il Croato? Tocca qui!';

  const bgStart = done ? '#00C4B4' : hour >= 19 ? '#FF4B4B' : '#FF5A36';
  const bgEnd = done ? '#028090' : hour >= 19 ? '#991B1B' : '#C93B1B';

  if (format === 'json') {
    return NextResponse.json({
      app: 'CroatianBox',
      device: 'Xiaomi 17T Pro / HyperOS',
      streak,
      xp,
      todayMins: mins,
      doneToday: done,
      mood,
      headline,
      quote,
      bgStart,
      bgEnd,
      iconPath: `/dubro-${mood}.svg`,
      updatedAt: new Date().toISOString(),
    });
  }

  // Dynamic 800x380 High-DPI SVG Home Widget Card for Xiaomi HyperOS / KWGT / Image Widgets
  const svg = `<svg width="800" height="380" viewBox="0 0 800 380" fill="none" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="wBg" x1="0" y1="0" x2="800" y2="380" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${bgStart}"/>
      <stop offset="100%" stop-color="${bgEnd}"/>
    </linearGradient>
    <clipPath id="dubroClip"><circle cx="155" cy="190" r="112"/></clipPath>
  </defs>

  <!-- Rounded HyperOS Widget Card -->
  <rect width="800" height="380" rx="68" fill="url(#wBg)"/>
  <rect x="8" y="8" width="784" height="364" rx="60" stroke="#FFFFFF" stroke-opacity="0.22" stroke-width="4"/>

  <!-- Dubro Mascot Circle -->
  <circle cx="155" cy="190" r="116" fill="#0B132B" fill-opacity="0.22"/>
  <g clip-path="url(#dubroClip)">
    <circle cx="155" cy="190" r="112" fill="${done ? '#00A896' : '#DC2626'}"/>
    <!-- Seagull Body -->
    <path d="M100 170 C 100 124, 210 124, 210 170 C 210 198, 220 230, 224 275 C 226 305, 195 320, 155 320 C 115 320, 84 305, 86 275 C 90 230, 100 198, 100 170 Z" fill="#FFFFFF" stroke="#0F172A" stroke-width="5"/>
    <!-- Croatian Checkerboard Scarf -->
    <rect x="98" y="226" width="114" height="26" rx="13" fill="#FFFFFF" stroke="#0F172A" stroke-width="4"/>
    <rect x="106" y="229" width="16" height="10" fill="#EF4444"/>
    <rect x="138" y="229" width="16" height="10" fill="#EF4444"/>
    <rect x="170" y="229" width="16" height="10" fill="#EF4444"/>
    <rect x="122" y="239" width="16" height="10" fill="#EF4444"/>
    <rect x="154" y="239" width="16" height="10" fill="#EF4444"/>
    <rect x="186" y="239" width="16" height="10" fill="#EF4444"/>

    ${
      done
        ? `<!-- Cool Balkan Boss Sunglasses -->
           <path d="M98 160 L 212 160" stroke="#0F172A" stroke-width="6" stroke-linecap="round"/>
           <rect x="105" y="158" width="42" height="28" rx="8" fill="#0F172A"/>
           <rect x="163" y="158" width="42" height="28" rx="8" fill="#0F172A"/>
           <line x1="115" y1="163" x2="110" y2="179" stroke="#38BDF8" stroke-width="4" stroke-linecap="round"/>
           <line x1="173" y1="163" x2="168" y2="179" stroke="#38BDF8" stroke-width="4" stroke-linecap="round"/>`
        : `<!-- Passive-Aggressive Glaring Eyes -->
           <circle cx="128" cy="168" r="10" fill="#0F172A"/>
           <circle cx="131" cy="165" r="3" fill="#FF5A36"/>
           <circle cx="182" cy="168" r="10" fill="#0F172A"/>
           <circle cx="179" cy="165" r="3" fill="#FF5A36"/>
           <path d="M110 148 L 143 160" stroke="#0F172A" stroke-width="7" stroke-linecap="round"/>
           <path d="M200 148 L 167 160" stroke="#0F172A" stroke-width="7" stroke-linecap="round"/>`
    }

    <!-- Beak -->
    <path d="M132 192 C 132 182, 178 182, 178 192 C 178 203, 165 213, 155 213 C 145 213, 132 203, 132 192 Z" fill="#FFC800" stroke="#92400E" stroke-width="4"/>
    <path d="${done ? 'M138 196 Q 155 205, 172 196' : 'M138 203 Q 155 193, 172 203'}" stroke="#92400E" stroke-width="3.5" stroke-linecap="round" fill="none"/>
  </g>
  <circle cx="155" cy="190" r="112" stroke="#FFFFFF" stroke-width="6" fill="none"/>

  <!-- Right Side Streak & Motivation Info -->
  <g font-family="system-ui, -apple-system, Segoe UI, Roboto, sans-serif">
    <!-- Top Pill -->
    <rect x="300" y="54" width="230" height="42" rx="21" fill="#0B132B" fill-opacity="0.28"/>
    <text x="322" y="81" fill="#FFC800" font-size="21" font-weight="900">CROATIANBOX · ${xp} XP</text>

    <!-- Big Streak Number -->
    <text x="300" y="182" fill="#FFFFFF" font-size="84" font-weight="900">🔥 ${streak}</text>
    <text x="515" y="172" fill="#FFFFFF" fill-opacity="0.92" font-size="30" font-weight="900">${
      streak === 1 ? 'GIORNO' : 'GIORNI'
    }</text>

    <!-- Quote -->
    <text x="302" y="236" fill="#FFFFFF" font-size="25" font-weight="800">${quote}</text>

    <!-- Progress Bar Today -->
    <rect x="302" y="268" width="436" height="32" rx="16" fill="#0B132B" fill-opacity="0.32"/>
    <rect x="306" y="272" width="${Math.max(36, Math.min(428, Math.round((mins / 35) * 428)))}" height="24" rx="12" fill="${
    done ? '#58CC02' : '#FFC800'
  }"/>
    <text x="304" y="328" fill="#FFFFFF" fill-opacity="0.88" font-size="20" font-weight="800">Oggi: ${mins}/35 min · ${
    done ? 'SERIE SALVA ✓' : 'TOCCA PER SALVARLA!'
  }</text>
  </g>
</svg>`;

  return new NextResponse(svg, {
    headers: {
      'Content-Type': 'image/svg+xml; charset=utf-8',
      'Cache-Control': 'no-store, max-age=0',
    },
  });
}
