// Земли, руны, клятвы, осколки и диковины. i — ячейка второго листа иконок.
export const LANDS = [
  { id: 'mint', i: 40, name: 'Монетный двор', d: 'Процент за накопленное золото растёт до 8 вместо 5.' },
  { id: 'row', i: 18, name: 'Торговый ряд', d: 'Каждый раунд первое обновление лавки бесплатно.' },
  { id: 'smithy', i: 32, name: 'Золотая кузница', d: 'Золотые карты попадаются вдвое чаще.' },
  { id: 'academy', i: 38, name: 'Школа бойцов', d: 'Все получают ещё 2 опыта за раунд.' },
  { id: 'blood', i: 35, name: 'Кровавая земля', d: 'Поражение отнимает на 30% больше здоровья, победа даёт ещё 2 золота.' },
  { id: 'grove', i: 41, name: 'Тихая роща', d: 'Победа возвращает 2 здоровья.' },
  { id: 'tempest', i: 19, name: 'Земля бурь', d: 'События случаются в каждом раунде, начиная со следующего.' },
  { id: 'temple', i: 24, name: 'Скрытый храм', d: 'Клятвы не нужны: осколок выдают сразу.' },
  { id: 'armory', i: 33, name: 'Старый арсенал', d: 'Все новые реликвии на ступень выше.' },
  { id: 'dice', i: 10, name: 'Дом костей', d: 'Руны вдвое дешевле.' },
  { id: 'giants', i: 14, name: 'Долина великанов', d: 'У всех бойцов на 30% больше здоровья.' },
  { id: 'spring', i: 17, name: 'Источник силы', d: 'Все бойцы копят энергию на 25% быстрее.' },
];
export const LAND = Object.fromEntries(LANDS.map(x => [x.id, x]));

// Руны: одна покупка за раунд. use(g, p) — сработать сразу; can — когда предлагать.
const own = p => Object.keys(p.techs);
export const RUNES = [
  { id: 'sale', i: 40, name: 'Распродажа', cost: 2, d: 'До конца раунда приёмы дешевле на 1.', use: (g, p) => { p.disc = 1; } },
  { id: 'twin', i: 25, name: 'Двойник', cost: 3, d: 'Следующий купленный приём получает на уровень больше.', use: (g, p) => { p.dbl = 1; } },
  { id: 'rare', i: 5, name: 'Редкий подвоз', cost: 2, d: 'Обновляет лавку: все приёмы редкие или легендарные.', use: (g, p) => g.roll(p, { min: 2 }) },
  { id: 'gild', i: 46, name: 'Позолота', cost: 2, d: 'Одна карта в лавке становится золотой и даёт на уровень больше.', can: (g, p) => p.lux < 0, use: (g, p) => { const c = p.shop.map((id, i) => i).filter(i => p.shop[i] && (p.techs[p.shop[i]] || 0) < 3); if (c.length) p.lux = c.sort((a, b) => (p.techs[p.shop[b]] || 0) - (p.techs[p.shop[a]] || 0))[0]; } },
  { id: 'call', i: 9, name: 'Зов школы', cost: 2, d: 'Обновляет лавку приёмами вашей главной школы.', can: (g, p) => own(p).length > 1, use: (g, p) => g.roll(p, { school: g.main(p) }) },
  { id: 'primer', i: 38, name: 'Наставник', cost: 4, d: 'Даёт 7 опыта.', can: (g, p) => p.rank < 6, use: (g, p) => g.addXp(p, 7) },
  { id: 'water', i: 37, name: 'Живая вода', cost: 4, d: 'Возвращает вам 6 здоровья.', can: (g, p) => p.life < g.life0, use: (g, p) => { p.life = Math.min(g.life0, p.life + 6); } },
  { id: 'edge', i: 35, name: 'Острая кромка', cost: 2, d: 'В следующем бою +12% урона.', use: (g, p) => { p.buff.out = (p.buff.out || 0) + 12; } },
  { id: 'stone', i: 33, name: 'Каменная кожа', cost: 2, d: 'В следующем бою щит на 12% здоровья.', use: (g, p) => { p.buff.shield = (p.buff.shield || 0) + 12; } },
  { id: 'tide', i: 39, name: 'Прилив', cost: 2, d: 'Следующий бой начинается с 45 энергии.', use: (g, p) => { p.buff.energy = (p.buff.energy || 0) + 45; } },
  { id: 'dicer', i: 44, name: 'Кости судьбы', cost: 2, d: 'Возвращает от 0 до 6 золота.', use: (g, p) => { const n = g.int(7); p.gold += n; return n ? `Выпало ${n} золота` : 'Пусто'; } },
  { id: 'lethe', i: 26, name: 'Песок забвения', cost: 1, d: 'Сбрасывает таланты: можно выбрать заново.', can: (g, p) => p.id === 0 && p.tal.some(c => c != null), use: (g, p) => { p.tal = [null, null, null]; } },
  { id: 'poke', i: 1, name: 'Кот в мешке', cost: 4, d: 'Даёт случайный легендарный приём. Нужна свободная ячейка.', can: (g, p) => own(p).length < g.slots(p), use: (g, p) => { const t = g.gift(p, 3, 1); return t && `Получен приём «${t.name}»`; } },
];
export const RUNE = Object.fromEntries(RUNES.map(x => [x.id, x]));

// Клятвы: n — [первая, вторая]; at — что проверять по состоянию (иначе счётчик)
export const OATHS = [
  { id: 'win', i: 45, name: 'Клятва победы', n: [3, 5], d: n => `Победите в ${n} боях.` },
  { id: 'row', i: 13, name: 'Клятва ярости', n: [2, 3], d: n => `Победите ${n} раза подряд.`, at: (g, p) => Math.max(0, p.streak) },
  { id: 'roll', i: 18, name: 'Клятва торга', n: [5, 9], d: n => `Обновите лавку ${n} раз за золото или даром.` },
  { id: 'rich', i: 40, name: 'Клятва скупца', n: [18, 30], d: n => `Начните бой с ${n} золота в кошеле.`, at: (g, p, end) => (end ? p.gold : 0) },
  { id: 'kin', i: 3, name: 'Клятва школы', n: [3, 4], d: n => `Изучите ${n} разных приёма одной школы.`, at: (g, p) => g.kin(p) },
  { id: 'peak', i: 2, name: 'Клятва мастера', n: [3, 4], d: n => `Поднимите любой приём до ${n}-го уровня.`, at: (g, p) => Math.max(0, ...Object.values(p.techs)) },
  { id: 'spend', i: 43, name: 'Клятва транжиры', n: [35, 60], d: n => `Потратьте ${n} золота.` },
  { id: 'fast', i: 4, name: 'Клятва молнии', n: [1, 2], d: n => (n < 2 ? 'Победите быстрее чем за 10 секунд.' : `Победите ${n} раза быстрее чем за 10 секунд.`) },
  { id: 'pain', i: 15, name: 'Клятва стойкости', n: [2, 3], d: n => `Переживите ${n} поражения.` },
  { id: 'rune', i: 24, name: 'Клятва рун', n: [1, 3], d: n => (n < 2 ? 'Купите руну.' : `Купите ${n} руны.`) },
];
export const OATH = Object.fromEntries(OATHS.map(x => [x.id, x]));
export const OATH_RES = 5; // исполненная клятва: столько процентов урона не проходит

// Осколки: stat(m, b) до боя, b — сборка (победы, серия, приёмы); on/every — в бою
export const SHARDS = [
  { id: 'ironheart', i: 34, name: 'Железное сердце', d: '+8% здоровья и ещё 1% за каждую победу в матче.', stat: (m, b) => { m.hpPct += 8 + Math.min(12, b.wins || 0); } },
  { id: 'zeal', i: 13, name: 'Боевой азарт', d: '+6% урона и ещё 3% за каждую победу подряд, до 18%.', stat: (m, b) => { m.outPct += Math.min(18, 6 + 3 * Math.max(0, b.streak || 0)); } },
  { id: 'peakm', i: 2, name: 'Мастер приёмов', d: '+4% урона за каждый приём 3-го и 4-го уровня.', stat: (m, b) => { m.outPct += 4 * Object.values(b.techs || {}).filter(l => l > 2).length; } },
  { id: 'magpie', i: 40, name: 'Барахольщик', d: '+4% атаки и здоровья за каждую реликвию.', stat: (m, b) => { const n = 4 * (b.relics || []).length; m.atkPct += n; m.hpPct += n; } },
  { id: 'rebirth', i: 29, name: 'Жетон возрождения', d: 'Раз за бой смертельный удар не убивает, а возвращает 12% здоровья.', on: { lethal: (S, m, f, v, t) => { if (t.used) return false; t.used = 1; m.hp = Math.max(1, m.max * .12); S.fx('laststand', m, m); return true; } } },
  { id: 'wheel', i: 31, name: 'Печать колеса', d: '+1 ячейка для приёма.' },
  { id: 'erudite', i: 26, name: 'Эрудиция', d: '+2% урона и здоровья за каждый изученный приём.', stat: (m, b) => { const n = 2 * Object.keys(b.techs || {}).length; m.outPct += n; m.hpPct += n; } },
  { id: 'cold', i: 6, name: 'Хладнокровие', d: '+25 энергии в начале боя, оглушения короче на 30%.', stat: m => { m.energy += 25; m.tenacity += 30; } },
  { id: 'vault', i: 45, name: 'Казна', d: '+3 золота каждый раунд.', gold: 3 },
  { id: 'voidling', i: 17, name: 'Дитя бездны', d: 'Каждую секунду боя вы копите 7 хаоса.', every: 1, on: { every: (S, m, f) => S.chaos(m, f, 7) } },
  { id: 'static', i: 16, name: 'Живая искра', d: 'Каждые 4 с бьёт врага молнией на 60% атаки.', every: 4, on: { every: (S, m, f) => S.bolt(m, f, m.atk * .6, 'static2') } },
  { id: 'crown', i: 44, name: 'Проклятый венец', d: 'Враг начинает бой с 5 кровотечения, 4 ожога и 3 яда.', on: { start: (S, m, f) => { S.bleed(m, f, 5); S.burn(m, f, 4); S.poison(m, f, 3); } } },
];
export const SHARD = Object.fromEntries(SHARDS.map(x => [x.id, x]));

// Диковины: влияют на золото и здоровье участника, а не на бой. t — память диковины.
export const CURIOS = [
  { id: 'grail', i: 45, name: 'Кубок дуэлянта', d: 'Копит 2 золота, каждая победа удваивает. На 16 отдаёт всё, поражение отдаёт половину.', init: { x: 2 }, show: t => t.x,
    round: (g, p, t, won) => { if (!won) { p.gold += t.x >> 1; t.x = 2; } else if ((t.x *= 2) >= 16) { p.gold += t.x; t.x = 2; } } },
  { id: 'loan', i: 38, name: 'Долговая расписка', d: 'Сразу 14 золота, затем 5 раундов доход меньше на 2.', init: { x: 5 }, show: t => t.x || '', take: (g, p) => { p.gold += 14; }, inc: t => (t.x ? -2 : 0), round: (g, p, t) => { if (t.x) t.x--; } },
  { id: 'urn', i: 11, name: 'Урна душ', d: 'Возвращает 4 здоровья за каждого выбывшего соперника.', out: (g, p) => { p.life = Math.min(g.life0, p.life + 4); } },
  { id: 'phoenix', i: 29, name: 'Пепел феникса', d: 'Пока здоровья меньше трети, возвращает 2 каждый раунд.', round: (g, p) => { if (p.life < g.life0 / 3) p.life += 2; } },
  { id: 'veil', i: 9, name: 'Покров беглеца', d: 'Поражение не отнимает здоровье. Срабатывает раз в 6 раундов.', init: { x: 0 }, show: t => t.x || '', dodge: t => { if (t.x > 0) return false; t.x = 6; return true; }, round: (g, p, t) => { if (t.x > 0) t.x--; } },
  { id: 'will', i: 47, name: 'Завещание', d: '5 золота за каждого выбывшего соперника.', out: (g, p) => { p.gold += 5; } },
  { id: 'badge', i: 2, name: 'Знак завсегдатая', d: 'Каждый раунд два обновления лавки бесплатно.', free: 2 },
  { id: 'chart', i: 36, name: 'Карта клада', d: 'Через 3 раунда приносит 14 золота.', init: { x: 3 }, show: t => t.x || '', round: (g, p, t) => { if (t.x && !--t.x) p.gold += 14; } },
  { id: 'mirror', i: 26, name: 'Зеркальный ларец', d: 'Раз в 4 раунда поднимает случайный приём на уровень.', init: { x: 4 }, show: t => t.x, round: (g, p, t) => { if (!--t.x) { t.x = 4; const c = Object.keys(p.techs).filter(id => p.techs[id] < 4); if (c.length) p.techs[c[g.int(c.length)]]++; } } },
  { id: 'egg', i: 24, name: 'Яйцо василиска', d: 'После 4 побед вылупляется и приносит реликвию второй ступени.', init: { x: 4 }, show: t => t.x || '', round: (g, p, t, won) => { if (won && t.x && !--t.x) g.giveRelic(p, 1); } },
  { id: 'grit', i: 42, name: 'Упрямство', d: 'Пока здоровья меньше 40%, доход больше на 3.', inc: (t, g, p) => (p.life < g.life0 * .4 ? 3 : 0) },
  { id: 'thrift', i: 43, name: 'Лёгкий кошель', d: 'Если начать бой с золотом меньше 3, раунд принесёт ещё 2.', inc: (t, g, p) => (p.low ? 2 : 0) },
];
export const CURIO = Object.fromEntries(CURIOS.map(x => [x.id, x]));
export const CURIO_ROUNDS = [4, 9], OATH_ROUNDS = [1, 8], LOOT_ROUNDS = [7, 13];
