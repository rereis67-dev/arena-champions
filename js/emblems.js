import { SCHOOLS } from './data.js';

// Оригинальные знаки школ, сетка 24 × 24.
const marks = {
  butcher: '<path d="M12 2C10 6 5 11 5 15a7 7 0 0 0 14 0c0-4-5-9-7-13Z" fill="currentColor"/><path d="M9 15q0 3 3 3" stroke="#39131b"/>',
  wall: '<path d="m12 2 9 4v6q0 6-9 10-9-4-9-10V6Z"/><path d="M7 9v4h10V9m-5 0v4M9 13v3m6-3v3"/>',
  shadow: '<path d="M21 15A10 10 0 0 1 9 3a10 10 0 1 0 12 12Z" fill="currentColor"/><path d="m17 3 1.3 3.7L22 8l-3.7 1.3L17 13l-1.3-3.7L12 8l3.7-1.3Z" fill="currentColor" stroke="none"/>',
  evasion: '<path d="M2 8h6M3 12h3m-5 4h7M10 4l8 8-8 8m6-16 6 8-6 8" stroke-width="2.5"/>',
  healing: '<path d="M12 21C9 18 2 13 2 8a5.5 5.5 0 0 1 10-3 5.5 5.5 0 0 1 10 3c0 5-7 10-10 13Z"/><path d="M9 11h6m-3-3v6" stroke-width="3"/>',
  brazier: '<path d="M11 2c8 4 3 8 6 9l2-4c6 12-2 15-7 15S0 18 6 9l2 4c4-3 4-7 3-11Z" fill="currentColor"/><path d="M12 13q-6 7 0 8 6-1 0-8" fill="#492312" stroke="none"/>',
  snake: '<path d="M5 21c0-6 14 0 14-6S5 15 5 9q0-4 7-4" stroke-width="3"/><path d="m12 3 6-1 4 3-4 3-6-1Z" fill="currentColor"/><path d="M17 4h.2" stroke="#1c3010"/>',
  storm: '<path d="M14 2 4 14h7l-1 8L21 9h-8Z" fill="currentColor"/>',
  pack: '<g fill="currentColor" stroke="none"><path d="M12 10c-3 0-10 8-7 11 2 2 4-1 7-1s5 3 7 1c3-3-4-11-7-11"/><ellipse cx="4" cy="10" rx="2.2" ry="3.2"/><ellipse cx="9" cy="5" rx="2.3" ry="3.4"/><ellipse cx="15" cy="5" rx="2.3" ry="3.4"/><ellipse cx="20" cy="10" rx="2.2" ry="3.2"/></g>',
  chain: '<path d="m10 7 3-3a5 5 0 0 1 7 7l-3 3m-3 3-3 3a5 5 0 0 1-7-7l3-3m1 6 8-8" stroke-width="3.2"/>'
};

export function emblem(s) {
  return `<svg class="emblem" viewBox="0 0 24 24" aria-hidden="true" style="--school:${SCHOOLS[s].color}">${marks[s]}</svg>`;
}
