import { tr } from './i18n.js';
// События раундов, режимы, лиги, мастерство героев и достижения. Чистые данные и счёт, без графики.
export const ORDERS = {
  guard: { name: tr('Щит', 'Shield'), cost: 1, c: '#8fc4ff', d: tr('Меньше секунды режет урон на 55%. Поставлен под коронный приём врага — отражает его и оглушает.', 'Reduces damage by 55% for just under a second. Time it against an enemy ultimate to reflect it and stun the enemy.') },
  fury: { name: tr('Ярость', 'Fury'), cost: 2, c: '#ff8a5c', d: tr('На 3,5 с скорость атаки +45%, снимает замедление.', 'Grants +45% attack speed for 3.5 seconds and removes slows.') },
  focus: { name: tr('Воля', 'Will'), cost: 2, c: '#ffdf7a', d: tr('Сразу +40 энергии к коронному приёму.', 'Instantly gain 40 energy toward your ultimate.') },
};
export const WILL_MAX = 3, WILL_RATE = 1 / 4.5;
export const EVENTS = {
  moon: { name: tr('Кровавая луна', 'Blood Moon'), d: tr('Удары лечат обоих бойцов на 15% урона.', 'Both fighters heal for 15% of the damage they deal with hits.'), c: '#ff5a5a', i: '<path d="M16.500 4.500A8.500 8.500 0 1 0 19.500 16 7 7 0 0 1 16.500 4.500z"/>' },
  gold: { name: tr('Золотой раунд', 'Golden Round'), d: tr('Победитель получает ещё 4 золота.', 'The winner gains 4 extra gold.'), c: '#ffd35c', i: '<circle cx="12" cy="12" r="8"/><path d="M12 7.500v9M9.500 9.500h3.700a1.700 1.700 0 0 1 0 3.400H10"/>' },
  storm: { name: tr('Гроза', 'Thunderstorm'), d: tr('Каждые 3 секунды молния бьёт случайного бойца.', 'Lightning strikes a random fighter every 3 seconds.'), c: '#a9c6ff', i: '<path d="M13 3 6 13.500h5L10 21l8-11h-5.500z"/>' },
  heat: { name: tr('Раскалённые камни', 'Scorching Stones'), d: tr('Жара начинается уже на 12-й секунде.', 'Heat starts just 12 seconds into combat.'), c: '#ff9a4a', i: '<path d="M12 3c1 4 5 5.500 5 10.500a5 5 0 0 1-10 0C7 11 8.500 10 9 8c1.500 1 2 2 2 3 1.500-2 1.500-5 1-8z"/>' },
  crowd: { name: tr('Рёв трибун', 'Roaring Crowd'), d: tr('Щит, Ярость и Воля срабатывают вдвое чаще.', 'Shield, Fury and Will trigger twice as often.'), c: '#ffb0e0', i: '<path d="M4 10v4h3l6 4V6L7 10zM16.500 9a4 4 0 0 1 0 6M18.500 6.500a8 8 0 0 1 0 11"/>' },
  mist: { name: tr('Туман', 'Fog'), d: tr('Оба бойца уклоняются на 14% чаще.', 'Both fighters gain +14% dodge chance.'), c: '#b9d6d8', i: '<path d="M4 8h11M8 12h12M4 16h9M16 16h4M18 8h2"/>' },
  mana: { name: tr('Прилив силы', 'Power Surge'), d: tr('Бой начинается с 50 энергии.', 'Start combat with 50 energy.'), c: '#c79bff', i: '<path d="M12 3l2 6.500 6.500 2.500-6.500 2.500L12 21l-2-6.500L3.500 12 10 9.500z"/>' },
  feud: { name: tr('Кровная вражда', 'Blood Feud'), d: tr('Проигравший теряет в полтора раза больше здоровья, победитель берёт 3 золота.', 'Defeat costs 50% more health. The winner gains 3 gold.'), c: '#ff7a4a', i: '<path d="M5 4l12 13M19 4 7 17M4.500 15l4.500 4.500M19.500 15 15 19.500"/>' },
};
export const MODES = {
  quick: { name: tr('Быстрый матч', 'Quick Match'), d: tr('Старт с 3-го ранга и реликвии. Около 5 минут.', 'Start at rank 3 with a relic. About 5 minutes.'), life: 50 },
  full: { name: tr('Полный матч', 'Full Match'), d: tr('Сборка с нуля, все испытания. Около 12 минут.', 'Build from scratch and face every trial. About 12 minutes.'), life: 100 },
  daily: { name: tr('Испытание дня', 'Daily Challenge'), d: '', life: 50 },
};
export const LEAGUES = [[tr('Новобранец', 'Recruit'), '#a9835c'], [tr('Боец', 'Fighter'), '#a8b6bf'], [tr('Ветеран', 'Veteran'), '#e2b75c'], [tr('Гладиатор', 'Gladiator'), '#5fd0b0'], [tr('Чемпион', 'Champion'), '#8f9dff'], [tr('Легенда', 'Legend'), '#ff7a5c']].map(([name, c], i) => ({ name, c, i }));
export const LP = [0, 40, 26, 16, 8, -2, -8, -14, -20], STEP = 100;
export const leagueOf = lp => Math.min(LEAGUES.length - 1, Math.floor(lp / STEP));
// мастерство: опыт героя копится между матчами
export const MASTER_MAX = 8, need = l => 50 + 40 * l;
export const PERKS = { 2: tr('+2 золота на старте', '+2 starting gold'), 3: tr('сияние героя в бою', 'your hero glows in combat'), 4: tr('первое обновление лавки в раунде бесплатно', 'first shop refresh each round is free'), 6: tr('Щит, Ярость и Воля срабатывают раньше', 'Shield, Fury and Will trigger sooner'), 8: tr('золотые карты в лавке вдвое чаще', 'golden cards appear twice as often in the shop') };
export function mastery(xp = 0) { let l = 1; while (l < MASTER_MAX && xp >= need(l)) { xp -= need(l); l++; } return { l, xp, need: l >= MASTER_MAX ? 0 : need(l) }; }
export const matchXp = (place, wins) => wins * 8 + [0, 120, 80, 60, 45, 30, 20, 15, 10][place];
export const ACH = [
  ['first', tr('Первая кровь', 'First Blood'), tr('Выиграйте бой', 'Win a fight'), s => s.wins, 1], ['parry1', tr('Зеркальный щит', 'Mirror Shield'), tr('Ваши герои отразили 10 коронных приёмов', 'Reflect 10 ultimates with your heroes'), s => s.parry, 10], ['parry2', tr('Непробиваемый', 'Impenetrable'), tr('Ваши герои отразили 100 коронных приёмов', 'Reflect 100 ultimates with your heroes'), s => s.parry, 100],
  ['champ', tr('Чемпион арены', 'Arena Champion'), tr('Займите первое место', 'Finish in first place'), s => s.first, 1], ['champ5', tr('Династия', 'Dynasty'), tr('Займите первое место 5 раз', 'Finish in first place 5 times'), s => s.first, 5], ['streak', tr('На волне', 'On a Roll'), tr('Выиграйте 6 боёв подряд', 'Win 6 fights in a row'), s => s.streak, 6],
  ['rev', tr('Реванш', 'Payback'), tr('Отомстите обидчику 5 раз', 'Get revenge 5 times'), s => s.rev, 5], ['lux', tr('Золотые руки', 'Golden Touch'), tr('Купите 10 золотых карт', 'Buy 10 golden cards'), s => s.lux, 10], ['bet', tr('Знаток боёв', 'Fight Expert'), tr('Выиграйте 5 ставок', 'Win 5 bets'), s => s.bet, 5],
  ['wake', tr('Пробудитель', 'Awakener'), tr('Пробудите героев 3 раза', 'Awaken heroes 3 times'), s => s.wake, 3], ['fast', tr('Молния', 'Lightning Fast'), tr('Победите быстрее чем за 8 секунд', 'Win in under 8 seconds'), s => s.fast, 1], ['edge', tr('На волоске', 'By a Thread'), tr('Победите, сохранив меньше 8% здоровья', 'Win with less than 8% health left'), s => s.edge, 1],
  ['many', tr('Странник', 'Wanderer'), tr('Сыграйте пятью разными героями', 'Play as five different heroes'), s => Object.keys(s.h).length, 5], ['master', tr('Мастер', 'Master'), tr('Поднимите мастерство героя до 5-го уровня', 'Reach mastery level 5 with a hero'), s => Math.max(1, ...Object.values(s.h).map(x => mastery(x).l)), 5],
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
