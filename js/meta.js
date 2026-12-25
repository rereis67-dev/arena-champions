// События раундов, режимы, лиги, мастерство героев и достижения. Чистые данные и счёт, без графики.
export const ORDERS = {
  guard: { name: 'Щит', cost: 1, c: '#8fc4ff', d: 'Меньше секунды режет урон на 55%. Поставлен под коронный приём врага — отражает его и оглушает.' },
  fury: { name: 'Ярость', cost: 2, c: '#ff8a5c', d: 'На 3,5 с скорость атаки +45%, снимает замедление.' },
  focus: { name: 'Воля', cost: 2, c: '#ffdf7a', d: 'Сразу +40 энергии к коронному приёму.' },
};
export const WILL_MAX = 3, WILL_RATE = 1 / 4.5;
export const EVENTS = {
  moon: { name: 'Кровавая луна', d: 'Удары лечат обоих бойцов на 15% урона.', c: '#ff5a5a', i: '<path d="M16.500 4.500A8.500 8.500 0 1 0 19.500 16 7 7 0 0 1 16.500 4.500z"/>' },
  gold: { name: 'Золотой раунд', d: 'Победитель получает ещё 4 золота.', c: '#ffd35c', i: '<circle cx="12" cy="12" r="8"/><path d="M12 7.500v9M9.500 9.500h3.700a1.700 1.700 0 0 1 0 3.400H10"/>' },
  storm: { name: 'Гроза', d: 'Каждые 3 секунды молния бьёт случайного бойца.', c: '#a9c6ff', i: '<path d="M13 3 6 13.500h5L10 21l8-11h-5.500z"/>' },
  heat: { name: 'Раскалённые камни', d: 'Жара начинается уже на 12-й секунде.', c: '#ff9a4a', i: '<path d="M12 3c1 4 5 5.500 5 10.500a5 5 0 0 1-10 0C7 11 8.500 10 9 8c1.500 1 2 2 2 3 1.500-2 1.500-5 1-8z"/>' },
  crowd: { name: 'Рёв трибун', d: 'Щит, Ярость и Воля срабатывают вдвое чаще.', c: '#ffb0e0', i: '<path d="M4 10v4h3l6 4V6L7 10zM16.500 9a4 4 0 0 1 0 6M18.500 6.500a8 8 0 0 1 0 11"/>' },
  mist: { name: 'Туман', d: 'Оба бойца уклоняются на 14% чаще.', c: '#b9d6d8', i: '<path d="M4 8h11M8 12h12M4 16h9M16 16h4M18 8h2"/>' },
  mana: { name: 'Прилив силы', d: 'Бой начинается с 50 энергии.', c: '#c79bff', i: '<path d="M12 3l2 6.500 6.500 2.500-6.500 2.500L12 21l-2-6.500L3.500 12 10 9.500z"/>' },
  feud: { name: 'Кровная вражда', d: 'Проигравший теряет в полтора раза больше здоровья, победитель берёт 3 золота.', c: '#ff7a4a', i: '<path d="M5 4l12 13M19 4 7 17M4.500 15l4.500 4.500M19.500 15 15 19.500"/>' },
};
export const MODES = {
  quick: { name: 'Быстрый матч', d: 'Старт с 3-го ранга и реликвии. Около 5 минут.', life: 50 },
  full: { name: 'Полный матч', d: 'Сборка с нуля, все испытания. Около 12 минут.', life: 100 },
  daily: { name: 'Испытание дня', d: '', life: 50 },
};
export const LEAGUES = [['Новобранец', '#a9835c'], ['Боец', '#a8b6bf'], ['Ветеран', '#e2b75c'], ['Гладиатор', '#5fd0b0'], ['Чемпион', '#8f9dff'], ['Легенда', '#ff7a5c']].map(([name, c], i) => ({ name, c, i }));
export const LP = [0, 40, 26, 16, 8, -2, -8, -14, -20], STEP = 100;
export const leagueOf = lp => Math.min(LEAGUES.length - 1, Math.floor(lp / STEP));
// мастерство: опыт героя копится между матчами
export const MASTER_MAX = 8, need = l => 50 + 40 * l;
export const PERKS = { 2: '+2 золота на старте', 3: 'сияние героя в бою', 4: 'первое обновление лавки в раунде бесплатно', 6: 'Щит, Ярость и Воля срабатывают раньше', 8: 'золотые карты в лавке вдвое чаще' };
export function mastery(xp = 0) { let l = 1; while (l < MASTER_MAX && xp >= need(l)) { xp -= need(l); l++; } return { l, xp, need: l >= MASTER_MAX ? 0 : need(l) }; }
export const matchXp = (place, wins) => wins * 8 + [0, 120, 80, 60, 45, 30, 20, 15, 10][place];
export const ACH = [
  ['first', 'Первая кровь', 'Выиграйте бой', s => s.wins, 1], ['parry1', 'Зеркальный щит', 'Ваши герои отразили 10 коронных приёмов', s => s.parry, 10], ['parry2', 'Непробиваемый', 'Ваши герои отразили 100 коронных приёмов', s => s.parry, 100],
  ['champ', 'Чемпион арены', 'Займите первое место', s => s.first, 1], ['champ5', 'Династия', 'Займите первое место 5 раз', s => s.first, 5], ['streak', 'На волне', 'Выиграйте 6 боёв подряд', s => s.streak, 6],
  ['rev', 'Реванш', 'Отомстите обидчику 5 раз', s => s.rev, 5], ['lux', 'Золотые руки', 'Купите 10 золотых карт', s => s.lux, 10], ['bet', 'Знаток боёв', 'Выиграйте 5 ставок', s => s.bet, 5],
  ['wake', 'Пробудитель', 'Пробудите героев 3 раза', s => s.wake, 3], ['fast', 'Молния', 'Победите быстрее чем за 8 секунд', s => s.fast, 1], ['edge', 'На волоске', 'Победите, сохранив меньше 8% здоровья', s => s.edge, 1],
  ['many', 'Странник', 'Сыграйте пятью разными героями', s => Object.keys(s.h).length, 5], ['master', 'Мастер', 'Поднимите мастерство героя до 5-го уровня', s => Math.max(1, ...Object.values(s.h).map(x => mastery(x).l)), 5],
].map(([id, name, d, f, n]) => ({ id, name, d, f, n }));
export const ACH_XP = 60;
export const blank = () => ({ lp: 0, games: 0, wins: 0, parry: 0, first: 0, streak: 0, rev: 0, lux: 0, bet: 0, wake: 0, fast: 0, edge: 0, h: {}, a: {}, day: null });
export const today = (d = new Date()) => d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
// новые достижения: отмечает их в профиле и возвращает список
export function unlock(s) { const o = ACH.filter(a => !s.a[a.id] && a.f(s) >= a.n); for (const a of o) s.a[a.id] = 1; return o; }
// итог матча: очки лиги (из лиги не выпадают), опыт героя, достижения
export function finish(s, { place, wins, hero, mode, day }) {
  const lp0 = s.lp, lg0 = leagueOf(lp0), xp0 = s.h[hero] || 0; s.games++; if (place === 1) s.first++;
  s.lp = Math.max(lg0 * STEP, lp0 + LP[place]); let gain = matchXp(place, wins);
  const fresh = mode === 'daily' && s.day?.d !== day; if (mode === 'daily') { s.day = fresh ? { d: day, place } : { d: day, place: Math.min(place, s.day.place) }; if (fresh) gain *= 2; }
  s.h[hero] = xp0 + gain; const a = unlock(s); s.h[hero] += a.length * ACH_XP; a.push(...unlock(s));
  return { lp0, lp: s.lp, lg0, lg: leagueOf(s.lp), xp0, xp: s.h[hero], gain, ach: a, m0: mastery(xp0), m: mastery(s.h[hero]), fresh };
}
