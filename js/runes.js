import { tr } from './i18n.js';
// Руны: изредка появляются в лавке, одна покупка за раунд. use(g, p) — эффект, can — когда предлагать.
import { TECH } from './data.js';
const gildable = (p, id) => id && (p.techs[id] || 0) + 2 <= TECH[id].max;
export const RUNES = [
  { id: 'sale', i: 40, name: tr('Распродажа', 'Sale'), cost: 2, d: tr('До конца раунда приёмы дешевле на 1.', 'Spells cost 1 less gold for the rest of the round.'), use: (g, p) => { p.disc = 1; } },
  { id: 'rare', i: 5, name: tr('Мифический подвоз', 'Mythic Restock'), cost: 2, d: tr('Обновляет лавку только открытыми мифическими и легендарными приёмами.', 'Refreshes the shop with only unlocked mythic and legendary spells.'), can: (g, p) => g.spellPool(p, { min: 2 }).length > 0, use: (g, p) => g.roll(p, { min: 2 }) },
  { id: 'gild', i: 46, name: tr('Позолота', 'Gilding'), cost: 2, d: tr('Одна карта в лавке становится золотой и даёт на уровень больше.', 'Turns one card in the shop golden so it grants an extra level.'), can: (g, p) => p.lux < 0 && p.shop.some(id => gildable(p, id)), use: (g, p) => { const c = p.shop.map((id, i) => i).filter(i => gildable(p, p.shop[i])); p.lux = c.sort((a, b) => (p.techs[p.shop[b]] || 0) - (p.techs[p.shop[a]] || 0))[0]; } },
  { id: 'call', i: 9, name: tr('Зов школы', 'Call of the School'), cost: 2, d: tr('Обновляет лавку доступными приёмами вашей главной школы, включая общие с другими школами.', 'Refreshes the shop with available spells from your main school, including dual-school spells.'), can: (g, p) => Object.keys(p.techs).length > 1, use: (g, p) => g.roll(p, { school: g.main(p) }) },
  { id: 'primer', i: 38, name: tr('Наставник', 'Mentor'), cost: 4, d: tr('Даёт 7 опыта.', 'Grants 7 XP.'), can: (g, p) => p.rank < 6, use: (g, p) => g.addXp(p, 7) },
  { id: 'water', i: 37, name: tr('Живая вода', 'Living Water'), cost: 4, d: tr('Возвращает вам 6 здоровья.', 'Restores 6 health.'), can: (g, p) => p.life < g.life0, use: (g, p) => { p.life = Math.min(g.life0, p.life + 6); } },
  { id: 'edge', i: 35, name: tr('Острая кромка', 'Keen Edge'), cost: 2, d: tr('В следующем бою +12% урона.', '+12% damage in the next fight.'), use: (g, p) => { p.buff.out = 12; } },
  { id: 'stone', i: 33, name: tr('Каменная кожа', 'Stone Skin'), cost: 2, d: tr('В следующем бою щит на 12% здоровья.', 'Gain a shield equal to 12% of your health in the next fight.'), use: (g, p) => { p.buff.shield = 12; } },
];
export const RUNE = Object.fromEntries(RUNES.map(x => [x.id, x]));

// Земли: голосование перед первым раундом, бонус для всех до конца матча
export const LANDS = [
  { id: 'hoard', i: 45, name: tr('Щедрый край', 'Bountiful Land'), d: tr('Каждый сразу получает 8 золота.', 'Everyone immediately gains 8 gold.') },
  { id: 'mint', i: 40, name: tr('Монетный двор', 'Mint'), d: tr('Процент за накопленное золото растёт до 8, а не до 5.', 'The interest cap on saved gold rises from 5 to 8.') },
  { id: 'row', i: 22, name: tr('Торговый ряд', 'Market Row'), d: tr('Первое обновление лавки в каждом раунде бесплатно.', 'The first shop refresh each round is free.') },
  { id: 'smithy', i: 32, name: tr('Золотая кузница', 'Golden Forge'), d: tr('Золотые карты попадаются вдвое чаще.', 'Golden cards appear twice as often.') },
  { id: 'academy', i: 3, name: tr('Школа бойцов', 'Fighting Academy'), d: tr('Каждый раунд даёт ещё 2 опыта.', 'Gain 2 extra XP each round.') },
  { id: 'armory', i: 33, name: tr('Старый арсенал', 'Old Armory'), d: tr('Все реликвии на ступень сильнее.', 'All relics are one tier stronger.') },
  { id: 'grove', i: 41, name: tr('Тихая роща', 'Quiet Grove'), d: tr('Каждая победа возвращает 2 здоровья.', 'Each win restores 2 health.') },
  { id: 'blood', i: 35, name: tr('Кровавая земля', 'Bloodlands'), d: tr('Победа даёт ещё 2 золота, но поражение отнимает на 30% больше здоровья.', 'Wins grant 2 extra gold, but losses cost 30% more health.') },
  { id: 'giants', i: 14, name: tr('Долина великанов', 'Valley of Giants'), d: tr('У всех героев на 30% больше здоровья в бою.', 'All heroes have 30% more health in combat.') },
  { id: 'spring', i: 17, name: tr('Источник силы', 'Wellspring of Power'), d: tr('Все герои копят энергию на 25% быстрее.', 'All heroes gain energy 25% faster.') },
  { id: 'tempest', i: 19, name: tr('Земля бурь', 'Land of Storms'), d: tr('События случаются в каждом раунде, кроме испытаний.', 'Events occur every round except during trials.') },
];
export const LAND = Object.fromEntries(LANDS.map(x => [x.id, x]));
