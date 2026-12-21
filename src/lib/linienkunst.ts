// Strichgrafiken der Leistungen (SVG-Inhalt für viewBox 0 0 320 240, stroke-width 4).
// Genutzt von „Leistungen“ (Startseite) und „Leistungsübersicht“.
const W = 'stroke="#F4F3F2"';
const O = 'stroke="#EA551B"';
export const arts = [
  // Neukundengewinnung: Tischtelefon mit Signal
  `<path ${W} d="M86 186 L106 136 H214 L234 186 Z"/>
   <path ${W} stroke-width="14" d="M102 112 Q160 74 218 112"/>
   <path ${W} d="M92 104 h28 v22 h-28 z M200 104 h28 v22 h-28 z"/>
   <g fill="#F4F3F2" stroke="none"><circle cx="140" cy="152" r="3.5"/><circle cx="160" cy="152" r="3.5"/><circle cx="180" cy="152" r="3.5"/><circle cx="140" cy="168" r="3.5"/><circle cx="160" cy="168" r="3.5"/><circle cx="180" cy="168" r="3.5"/></g>
   <path ${O} d="M246 82 a22 22 0 0 1 0 34 M262 68 a42 42 0 0 1 0 62"/>
   <path ${W} d="M234 186 c18 0 12 -14 26 -14 s8 14 22 14"/>`,
  // Kundenbetreuung: Headset mit Sprechblasen
  `<path ${W} d="M92 138 a58 58 0 0 1 116 0"/>
   <rect ${W} x="78" y="128" width="28" height="44" rx="8"/>
   <rect ${W} x="194" y="128" width="28" height="44" rx="8"/>
   <path ${W} d="M208 172 q0 26 -36 26 h-12"/>
   <rect ${O} x="138" y="190" width="22" height="16" rx="6"/>
   <path ${W} d="M226 48 h54 a10 10 0 0 1 10 10 v26 a10 10 0 0 1 -10 10 h-30 l-14 12 v-12 h-10 a10 10 0 0 1 -10 -10 v-26 a10 10 0 0 1 10 -10 z"/>
   <g fill="#EA551B" stroke="none"><circle cx="240" cy="71" r="3.5"/><circle cx="253" cy="71" r="3.5"/><circle cx="266" cy="71" r="3.5"/></g>`,
  // Recherche & Daten: Tabelle mit Lupe
  `<rect ${W} x="60" y="54" width="160" height="140" rx="8"/>
   <path ${W} d="M60 86 H220 M84 112 H196 M84 136 H170 M84 160 H186"/>
   <g fill="#F4F3F2" stroke="none"><circle cx="76" cy="70" r="3.5"/><circle cx="90" cy="70" r="3.5"/></g>
   <circle ${O} cx="214" cy="140" r="34"/>
   <path ${O} stroke-width="8" d="M240 166 L272 198"/>
   <path ${O} d="M198 132 a18 18 0 0 1 14 -10"/>`,
  // Büro & Events: Kalender mit Termin und Einladung
  `<rect ${W} x="52" y="62" width="150" height="130" rx="8"/>
   <path ${W} d="M52 94 H202 M88 48 v26 M166 48 v26"/>
   <g fill="#F4F3F2" stroke="none"><circle cx="80" cy="118" r="3.5"/><circle cx="106" cy="118" r="3.5"/><circle cx="132" cy="118" r="3.5"/><circle cx="158" cy="118" r="3.5"/><circle cx="80" cy="142" r="3.5"/><circle cx="106" cy="142" r="3.5"/><circle cx="158" cy="142" r="3.5"/><circle cx="80" cy="166" r="3.5"/><circle cx="106" cy="166" r="3.5"/><circle cx="132" cy="166" r="3.5"/></g>
   <rect ${O} x="120" y="130" width="24" height="24" rx="6"/>
   <path ${O} d="M126 142 l5 5 l9 -10"/>
   <g transform="rotate(-8 240 150)"><rect ${W} x="200" y="122" width="84" height="58" rx="6"/><path ${W} d="M200 128 l42 30 l42 -30"/></g>`,
];


/** Auswahl im CMS: Name → Grafik */
export const artByName = { telefon: arts[0], headset: arts[1], tabelle: arts[2], kalender: arts[3] } as const;
export type ArtName = keyof typeof artByName;
