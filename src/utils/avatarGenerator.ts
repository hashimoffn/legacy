import type { Gender, LineageSide } from '../types/family';

export function getInitials(firstName: string, lastName: string): string {
  const f = (firstName || '').trim().charAt(0).toUpperCase();
  const l = (lastName || '').trim().charAt(0).toUpperCase();
  return `${f}${l}` || 'A';
}

export function createStylizedPortraitSvg(
  firstName: string,
  lastName: string,
  gender: Gender,
  side: LineageSide = 'center',
  seedIndex = 0
): string {
  const initials = getInitials(firstName, lastName);
  const palettes = [
    { bg1: '#1D1914', bg2: '#0B0C11', accent: '#D6B66D', soft: '#F0DDA9' },
    { bg1: '#171B24', bg2: '#090B10', accent: '#DFC99B', soft: '#F5E7C6' },
    { bg1: '#211A17', bg2: '#0A0B0F', accent: '#C8A55C', soft: '#EAD4A0' },
    { bg1: '#161D1E', bg2: '#090B0E', accent: '#D2B576', soft: '#EFE0B9' }
  ];
  const p = palettes[Math.abs(seedIndex) % palettes.length];
  const ringTone = side === 'maternal' ? '#E5D3AC' : p.accent;

  const silhouettePath =
    gender === 'female'
      ? `<path d="M100 62 C82 62 72 76 72 93 C72 108 79 118 85 123 C66 131 54 149 51 174 L149 174 C146 149 134 131 115 123 C121 118 128 108 128 93 C128 76 118 62 100 62 Z" fill="url(#silGrad)" opacity="0.34"/>`
      : `<path d="M100 64 C84 64 75 76 75 91 C75 106 83 117 100 117 C117 117 125 106 125 91 C125 76 116 64 100 64 Z M50 175 C54 145 73 128 100 128 C127 128 146 145 150 175 Z" fill="url(#silGrad)" opacity="0.34"/>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="400" height="400">
    <defs>
      <radialGradient id="bgGrad" cx="50%" cy="35%" r="70%">
        <stop offset="0%" stop-color="${p.bg1}" />
        <stop offset="100%" stop-color="${p.bg2}" />
      </radialGradient>
      <linearGradient id="silGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${p.soft}" />
        <stop offset="100%" stop-color="${ringTone}" />
      </linearGradient>
    </defs>
    <rect width="200" height="200" fill="url(#bgGrad)" />
    <circle cx="100" cy="100" r="88" fill="none" stroke="${ringTone}" stroke-opacity="0.22" stroke-width="1" />
    <circle cx="100" cy="76" r="52" fill="${ringTone}" fill-opacity="0.05" />
    ${silhouettePath}
    <text x="100" y="114" text-anchor="middle" fill="${p.soft}" font-family="Georgia, 'Times New Roman', serif" font-size="44" font-weight="600" letter-spacing="3">${initials}</text>
  </svg>`;
}

export function createArchivalPhotoSvgBlob(
  title: string,
  subtitle: string,
  year: string,
  variant: 'mountain' | 'city' | 'courtyard' = 'mountain'
): Blob {
  const sceneSvg =
    variant === 'mountain'
      ? `<path d="M0 320 L140 190 L260 275 L410 145 L560 265 L690 185 L800 295 L800 480 L0 480 Z" fill="#1B1916" stroke="#D6B66D" stroke-opacity="0.35" stroke-width="1.5"/>
         <circle cx="610" cy="125" r="38" fill="#F0DDA9" fill-opacity="0.16"/>`
      : variant === 'city'
        ? `<g stroke="#D6B66D" stroke-opacity="0.3" fill="#15171E" stroke-width="1.2">
             <rect x="90" y="190" width="95" height="230"/>
             <rect x="205" y="150" width="125" height="270"/>
             <path d="M267 105 L230 150 L305 150 Z"/>
             <rect x="355" y="210" width="140" height="210"/>
             <rect x="520" y="165" width="110" height="255"/>
             <circle cx="575" cy="135" r="30" fill="#D6B66D" fill-opacity="0.12"/>
           </g>`
        : `<g stroke="#D6B66D" stroke-opacity="0.32" fill="none" stroke-width="1.4">
             <path d="M160 390 L160 220 Q400 120 640 220 L640 390 Z" fill="#171614"/>
             <circle cx="400" cy="245" r="48" fill="#D6B66D" fill-opacity="0.1"/>
             <line x1="80" y1="390" x2="720" y2="390"/>
           </g>`;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 500" width="800" height="500">
    <defs>
      <radialGradient id="archBg" cx="50%" cy="38%" r="72%">
        <stop offset="0%" stop-color="#231E17"/>
        <stop offset="100%" stop-color="#0B0C10"/>
      </radialGradient>
    </defs>
    <rect width="800" height="500" fill="url(#archBg)"/>
    <rect x="24" y="24" width="752" height="452" fill="none" stroke="#D6B66D" stroke-opacity="0.36" stroke-width="1.2"/>
    <rect x="32" y="32" width="736" height="436" fill="none" stroke="#D6B66D" stroke-opacity="0.14" stroke-width="1"/>
    ${sceneSvg}
    <rect x="0" y="376" width="800" height="124" fill="#08090D" fill-opacity="0.82"/>
    <text x="56" y="422" fill="#F0DDA9" font-family="Georgia, serif" font-size="26" font-weight="600">${escapeXml(title)}</text>
    <text x="56" y="452" fill="#999BA3" font-family="Segoe UI, sans-serif" font-size="15">${escapeXml(subtitle)}</text>
    <text x="740" y="426" text-anchor="end" fill="#D6B66D" font-family="Georgia, serif" font-size="24" letter-spacing="2">${escapeXml(year)}</text>
  </svg>`;

  return new Blob([svg], { type: 'image/svg+xml' });
}

export function createPortraitBlob(
  firstName: string,
  lastName: string,
  gender: Gender,
  side: LineageSide,
  seedIndex: number
): Blob {
  const svg = createStylizedPortraitSvg(firstName, lastName, gender, side, seedIndex);
  return new Blob([svg], { type: 'image/svg+xml' });
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
