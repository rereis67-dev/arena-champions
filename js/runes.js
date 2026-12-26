// Руны: изредка появляются в лавке, одна покупка за раунд. use(g, p) — эффект, can — когда предлагать.
export const RUNES = [
  { id: 'sale', i: 40, name: 'Распродажа', cost: 2, d: 'До конца раунда приёмы дешевле на 1.', use: (g, p) => { p.disc = 1; } },
  { id: 'rare', i: 5, name: 'Редкий подвоз', cost: 2, d: 'Обновляет лавку: все приёмы редкие или легендарные.', use: (g, p) => g.roll(p, { min: 2 }) },
  { id: 'gild', i: 46, name: 'Позолота', cost: 2, d: 'Одна карта в лавке становится золотой и даёт на уровень больше.', can: (g, p) => p.lux < 0 && p.shop.some(id => id && (p.techs[id] || 0) < 3), use: (g, p) => { const c = p.shop.map((id, i) => i).filter(i => p.shop[i] && (p.techs[p.shop[i]] || 0) < 3); p.lux = c.sort((a, b) => (p.techs[p.shop[b]] || 0) - (p.techs[p.shop[a]] || 0))[0]; } },
  { id: 'call', i: 9, name: 'Зов школы', cost: 2, d: 'Обновляет лавку приёмами вашей главной школы.', can: (g, p) => Object.keys(p.techs).length > 1, use: (g, p) => g.roll(p, { school: g.main(p) }) },
  { id: 'primer', i: 38, name: 'Наставник', cost: 4, d: 'Даёт 7 опыта.', can: (g, p) => p.rank < 6, use: (g, p) => g.addXp(p, 7) },
  { id: 'water', i: 37, name: 'Живая вода', cost: 4, d: 'Возвращает вам 6 здоровья.', can: (g, p) => p.life < g.life0, use: (g, p) => { p.life = Math.min(g.life0, p.life + 6); } },
  { id: 'edge', i: 35, name: 'Острая кромка', cost: 2, d: 'В следующем бою +12% урона.', use: (g, p) => { p.buff.out = 12; } },
  { id: 'stone', i: 33, name: 'Каменная кожа', cost: 2, d: 'В следующем бою щит на 12% здоровья.', use: (g, p) => { p.buff.shield = 12; } },
];
export const RUNE = Object.fromEntries(RUNES.map(x => [x.id, x]));
