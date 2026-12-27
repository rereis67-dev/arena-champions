import { SCHOOLS, TECHS } from './data.js';

// Оригинальные знаки школ, сетка 24 × 24.
const marks = {
  attack: '<path d="m8 13 8-9 6-2-2 6-9 8M5 11l8 8M3 21l5-5m-6 3 3 3"/>',
  evasion: '<path d="M2 8h6M3 12h3m-5 4h7M10 4l8 8-8 8m6-16 6 8-6 8" stroke-width="2.5"/>',
  crit: '<path d="m12 2 2 7 7-4-4 7 5 2-7 1-2 7-3-7-8 3 5-7-4-7 7 5Z" fill="currentColor"/>',
  health: '<path d="M12 21C9 18 2 13 2 8a5.5 5.5 0 0 1 10-3 5.5 5.5 0 0 1 10 3c0 5-7 10-10 13Z" fill="currentColor"/>',
  healing: '<path d="M9 2h6v7h7v6h-7v7H9v-7H2V9h7Z"/>',
  ultimate: '<path d="M3 6l5 5 4-9 4 9 5-5-3 11H6ZM7 21h10"/>',
  poison: '<path d="M8 2h8m-6 1v6L3 19q-1 3 2 3h14q3 0 2-3L14 9V3M7 14h10"/><path d="M10 18h.5m3 1h.5" stroke-width="3"/>',
  frost: '<path d="M12 1v22M3 7l18 10M3 17 21 7M9 4l3 3 3-3M9 20l3-3 3 3M3 11l4-2-1-4m15 6-4-2 1-4M3 13l4 2-1 4m15-6-4 2 1 4"/>',
  shield: '<path d="m12 2 9 4v6q0 6-9 10-9-4-9-10V6Z"/><path d="M12 6v11q5-3 5-6V8Z" fill="currentColor"/>',
  injury: '<path d="M2 16 9 4 6 14ZM6 21 17 2l-6 16ZM14 21l8-14-4 12Z" fill="currentColor"/>',
  ward: '<path d="M12 14v8m-4 0h8M2 8Q12-4 22 8 12 20 2 8Z"/><circle cx="12" cy="8" r="2.5" fill="currentColor"/>',
  fury: '<path d="M11 2c8 4 3 8 6 9l2-4c6 12-2 15-7 15S0 18 6 9l2 4c4-3 4-7 3-11Z" fill="currentColor"/><path d="M12 13q-6 7 0 8 6-1 0-8" fill="#492312" stroke="none"/>',
  chaos: '<path d="m9 1 7 7-9 3 6 6 4-9 6 6M1 10l6 6 8 7M7 16l-4 5m14-5 4 5M7 8 3 3m14 5 4-5"/>',
};

export function emblem(s) {
  return `<svg class="emblem" viewBox="0 0 24 24" aria-hidden="true" style="--school:${SCHOOLS[s].color}">${marks[s]}</svg>`;
}

// У родственных приёмов совпадают печати, но различаются руны на ободе.
const runes = ['M-3 0h6', 'M-3 1l3-3 3 3', 'M0-2 2 0 0 2-2 0Z', 'M-3 2l2-4m2 4 2-4', 'M-3 0h6M0-2v4'];
const variants = {};
const seals = new Map();
for (const t of TECHS) {
  const [a, b] = t.schools;
  const family = t.schools.join('/');
  const n = variants[family] || 0;
  variants[family] = n + 1;
  const rune = (x, i) => `<path transform="translate(${x} 4)" d="${runes[i % runes.length]}"/>`;
  seals.set(t.id, `<svg viewBox="0 0 40 40" aria-hidden="true">
    <g stroke="var(--rim)" stroke-width="1.5">${rune(7, n)}${rune(33, Math.floor(n / runes.length))}</g>
    <g transform="${b ? 'translate(2 6)' : 'translate(6 6) scale(1.17)'}">${marks[a]}</g>
    ${b ? `<g transform="translate(18 15) scale(.85)" style="color:color-mix(in srgb,${SCHOOLS[b].color} 55%,white)">
      <circle cx="12" cy="12" r="12" fill="#101820" stroke="none"/>${marks[b]}</g>` : ''}
  </svg>`);
}

export function techIcon(t, level, cls, border) {
  const pips = level ? `<span class="lv">${Array.from({ length: t.max }, (_, i) => `<i class="${i < level ? 'f' : ''}"></i>`).join('')}</span>` : '';
  return `<span class="ic seal ${cls}" style="--school:${SCHOOLS[t.school].color};--c:${border || SCHOOLS[t.school].color}">${seals.get(t.id)}${pips}</span>`;
}
