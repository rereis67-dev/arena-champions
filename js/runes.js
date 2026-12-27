// Руны: изредка появляются в лавке, одна покупка за раунд. use(g, p) — эффект, can — когда предлагать.
import { TECH } from './data.js';
const gildable = (p, id) => id && (p.techs[id] || 0) + 2 <= TECH[id].max;
export const RUNES = [
  { id: 'sale', i: 40, name: 'Распродажа', cost: 2, d: 'До конца раунда приёмы дешевле на 1.', use: (g, p) => { p.disc = 1; } },
  { id: 'rare', i: 5, name: 'Мифический подвоз', cost: 2, d: 'Обновляет лавку только открытыми мифическими и легендарными приёмами.', can: (g, p) => g.spellPool(p, { min: 2 }).length > 0, use: (g, p) => g.roll(p, { min: 2 }) },
  { id: 'gild', i: 46, name: 'Позолота', cost: 2, d: 'Одна карта в лавке становится золотой и даёт на уровень больше.', can: (g, p) => p.lux < 0 && p.shop.some(id => gildable(p, id)), use: (g, p) => { const c = p.shop.map((id, i) => i).filter(i => gildable(p, p.shop[i])); p.lux = c.sort((a, b) => (p.techs[p.shop[b]] || 0) - (p.techs[p.shop[a]] || 0))[0]; } },
  { id: 'call', i: 9, name: 'Зов школы', cost: 2, d: 'Обновляет лавку доступными приёмами вашей главной школы, включая общие с другими школами.', can: (g, p) => Object.keys(p.techs).length > 1, use: (g, p) => g.roll(p, { school: g.main(p) }) },
  { id: 'primer', i: 38, name: 'Наставник', cost: 4, d: 'Даёт 7 опыта.', can: (g, p) => p.rank < 6, use: (g, p) => g.addXp(p, 7) },
  { id: 'water', i: 37, name: 'Живая вода', cost: 4, d: 'Возвращает вам 6 здоровья.', can: (g, p) => p.life < g.life0, use: (g, p) => { p.life = Math.min(g.life0, p.life + 6); } },
  { id: 'edge', i: 35, name: 'Острая кромка', cost: 2, d: 'В следующем бою +12% урона.', use: (g, p) => { p.buff.out = 12; } },
  { id: 'stone', i: 33, name: 'Каменная кожа', cost: 2, d: 'В следующем бою щит на 12% здоровья.', use: (g, p) => { p.buff.shield = 12; } },
];
export const RUNE = Object.fromEntries(RUNES.map(x => [x.id, x]));

// Земли: голосование перед первым раундом, бонус для всех до конца матча
export const LANDS = [
  { id: 'hoard', i: 45, name: 'Щедрый край', d: 'Каждый сразу получает 8 золота.' },
  { id: 'mint', i: 40, name: 'Монетный двор', d: 'Процент за накопленное золото растёт до 8, а не до 5.' },
  { id: 'row', i: 22, name: 'Торговый ряд', d: 'Первое обновление лавки в каждом раунде бесплатно.' },
  { id: 'smithy', i: 32, name: 'Золотая кузница', d: 'Золотые карты попадаются вдвое чаще.' },
  { id: 'academy', i: 3, name: 'Школа бойцов', d: 'Каждый раунд даёт ещё 2 опыта.' },
  { id: 'armory', i: 33, name: 'Старый арсенал', d: 'Все реликвии на ступень сильнее.' },
  { id: 'grove', i: 41, name: 'Тихая роща', d: 'Каждая победа возвращает 2 здоровья.' },
  { id: 'blood', i: 35, name: 'Кровавая земля', d: 'Победа даёт ещё 2 золота, но поражение отнимает на 30% больше здоровья.' },
  { id: 'giants', i: 14, name: 'Долина великанов', d: 'У всех героев на 30% больше здоровья в бою.' },
  { id: 'spring', i: 17, name: 'Источник силы', d: 'Все герои копят энергию на 25% быстрее.' },
  { id: 'tempest', i: 19, name: 'Земля бурь', d: 'События случаются в каждом раунде, кроме испытаний.' },
];
export const LAND = Object.fromEntries(LANDS.map(x => [x.id, x]));
