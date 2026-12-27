import { SCHOOLS, TECHS } from './data.js';

// Оригинальные знаки школ, сетка 24 × 24.
const marks = {
  attack: 'M8 11 17 2 23 1 22 7 13 16ZM3 10l2-2 11 11-2 2-4-4-6 6-3-3 6-6Z',
  evasion: 'M1 3h6l7 9-7 9H1l7-9ZM11 3h6l6 9-6 9h-6l6-9Z',
  crit: 'M12 0l3 7 7-4-4 7 6 3-7 2 3 7-7-4-4 6-1-7-8 2 5-7-5-5 8 1Z',
  health: 'M12 22C9 19 1 14 1 8a6 6 0 0 1 11-3 6 6 0 0 1 11 3c0 6-8 11-11 14Z',
  healing: 'M8 1h8v7h7v8h-7v7H8v-7H1V8h7Z',
  ultimate: 'M1 5l7 5 4-9 4 9 7-5-3 12H4ZM4 19h16v3H4Z',
  poison: 'M6 1h12v3h-2v5l6 10q2 4-3 4H5q-5 0-3-4L8 9V4H6ZM11 5v5l-3 5h8l-3-5V5Z',
  frost: 'M10 1h4v8l7-4 2 4-7 3 7 3-2 4-7-4v8h-4v-8l-7 4-2-4 7-3-7-3 2-4 7 4Z',
  shield: 'M12 1 22 5v6q0 7-10 12Q2 18 2 11V5ZM12 5v14q6-4 6-8V8Z',
  injury: 'M0 18 7 3h3L4 18ZM5 23 15 1h4L10 21ZM14 21l7-15h3l-5 13Z',
  ward: 'M0 12Q12-6 24 12 12 30 0 12ZM7 12a5 5 0 1 0 10 0 5 5 0 1 0-10 0Zm3 0a2 2 0 1 0 4 0 2 2 0 1 0-4 0Z',
  fury: 'M10 0q7 3 7 11l3-4q6 15-8 16Q-2 22 4 8l3 4q5-5 3-12ZM12 12q-7 8 0 9 7-1 0-9Z',
  chaos: 'M11 1h10l-7 8h8L6 24l4-10H2Z',
};

const mark = s => `<path fill="currentColor" stroke="none" fill-rule="evenodd" d="${marks[s]}"/>`;

export function emblem(s) {
  return `<svg class="emblem" viewBox="0 0 24 24" aria-hidden="true" style="--school:${SCHOOLS[s].color}">${mark(s)}</svg>`;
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
    <g transform="${b ? 'translate(1 5) scale(.9)' : 'translate(6 6) scale(1.17)'}">${mark(a)}</g>
    ${b ? `<g transform="translate(19 17) scale(.8)" style="color:${SCHOOLS[b].color}">
      <circle cx="12" cy="12" r="14" fill="#080f1b" stroke="none"/>${mark(b)}</g>` : ''}
  </svg>`);
}

export function techIcon(t, level, cls, border) {
  const pips = level ? `<span class="lv">${Array.from({ length: t.max }, (_, i) => `<i class="${i < level ? 'f' : ''}"></i>`).join('')}</span>` : '';
  return `<span class="ic seal ${cls}" style="--school:${SCHOOLS[t.school].color};--c:${border || SCHOOLS[t.school].color}">${seals.get(t.id)}${pips}</span>`;
}
