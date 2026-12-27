import { tr } from './i18n.js';
import { COMMONS } from './commons.js';
import { ARTS } from './arts.js';
import { RITUALS } from './rituals.js';
import { SCHOOLS } from './schools.js';
import { FIGHTERS } from './heroes.js';
export { SCHOOLS };
export const ACTIVE_SCHOOLS = 8;
export const BAN_RULE = tr('Перед выбором героя случайно закрываются 5 из 13 школ. Остальные 8 доступны до конца матча. Герои с закрытой любимой школой недоступны. Для двойного приёма нужны обе школы.', 'Before hero selection, 5 of the 13 schools are banned at random. The other 8 remain available throughout the match. Heroes whose favorite school is banned are unavailable. Dual-school spells require both schools.');
export const availableSpell = (t, schools) => t.schools.every(s => schools.includes(s));
export const availableHeroes = schools => FIGHTERS.filter(f => schools.includes(f.love[0]));

export const SCHOOL_RULE = tr('За каждую покупку, включая повторные и кубик: обычный приём +1, мифический +2, легендарный +4 очка школы. Только обычные приёмы бывают двойными: +1 каждой из двух школ. Мифические открываются с ур. 3 (10 очков), легендарные — с ур. 4 (20 очков) своей школы. Золотая карта даёт вдвое больше очков каждой школе. Продажа не снимает очки. Очки сверх 40 отображаются, но не усиливают школу или приёмы.', 'Every purchase, including duplicates and die rolls, grants school points: +1 for common spells, +2 for mythic and +4 for legendary. Only common spells can belong to two schools, granting +1 to each. Mythic spells unlock at school level 3 (10 points) and legendary spells at level 4 (20 points). Golden cards grant double points to each school. Selling spells does not cost points. Points above 40 are shown but do not strengthen the school or its spells.');
export const RARITY = {
  1: { name: tr('Обычный', 'Common'), cost: 2, max: 5, points: 1, unlock: 0, color: '#b9b2a4' },
  2: { name: tr('Мифический', 'Mythic'), cost: 3, max: 3, points: 2, unlock: 3, color: '#bb91ec' },
  3: { name: tr('Легендарный', 'Legendary'), cost: 5, max: 1, points: 4, unlock: 4, color: '#d2a04c' },
};
export function spellUnlocked(p, t) {
  const level = RARITY[t.r].unlock;
  return !level || (p.schoolPoints[t.school] || 0) >= SCHOOLS[t.school].at[level - 1];
}
export const MAX_TECH_LEVEL = 5;
export const TECHS = [...COMMONS, ...ARTS, ...RITUALS].map(t => ({
  ...t, max: RARITY[t.r].max, schools: t.secondary ? [t.school, t.secondary] : [t.school],
}));
export const TECH = Object.fromEntries(TECHS.map(t => [t.id, t]));

export * from './heroes.js';
export const RELIC_ROUNDS = [2, 7, 13];

export const RELICS = [
  { id: 'greaves', name: tr('Бронзовые поножи', 'Bronze Greaves'), d: tr('+14 брони.', '+14 armor.'), stat: m => { m.armor += 14; } },
  { id: 'heart', name: tr('Сердце быка', 'Bull’s Heart'), d: tr('+18% здоровья.', '+18% health.'), stat: m => { m.hpPct += 18; } },
  { id: 'whet', name: tr('Точильный камень', 'Whetstone'), d: tr('+18% атаки.', '+18% attack.'), stat: m => { m.atkPct += 18; } },
  { id: 'ringcrit', name: tr('Перстень палача', 'Executioner’s Ring'), d: tr('+12% шанса крита, криты сильнее на 25%.', '+12% crit chance, +25% crit damage.'), stat: m => { m.crit += 12; m.critMul += 25; } },
  { id: 'sandals', name: tr('Сандалии гонца', 'Courier’s Sandals'), d: tr('+15% скорости атаки, +7% уклонения.', '+15% attack speed, +7% dodge chance.'), stat: m => { m.asPct += 15; m.dodge += 7; } },
  { id: 'bowl', name: tr('Чаша лекаря', 'Healer’s Chalice'), d: tr('Восстанавливает 1,3% здоровья в секунду.', 'Restores 1.3% health per second.'), stat: m => { m.regenPct += 1.3; } },
  { id: 'ash', name: tr('Мешок золы', 'Bag of Ash'), d: tr('+30% силы эффектов.', '+30% effect power.'), stat: m => { m.powerPct += 30; } },
  { id: 'horn', name: tr('Боевой рог', 'War Horn'), d: tr('Бой начинается с 70 энергии.', 'Start combat with 70 energy.'), stat: m => { m.energy += 70; } },
  { id: 'spikes', name: tr('Шипастый наплечник', 'Spiked Pauldron'), d: tr('Возвращает врагу 16% урона от ударов.', 'Reflects 16% of hit damage back to the enemy.'), stat: m => { m.thorns += 16; } },
  { id: 'coin', name: tr('Счастливая монета', 'Lucky Coin'), d: tr('+2 золота каждый раунд.', '+2 gold each round.'), gold: 2 },
  { id: 'medal', name: tr('Медаль ветерана', 'Veteran’s Medal'), d: tr('+1 порыв в начале боя.', '+1 will point at the start of combat.'), stat: m => { m.will += 1; } },
  { id: 'collar', name: tr('Ошейник смертника', 'Doomed Collar'), d: tr('+28% урона, но здоровья на 10% меньше.', '+28% damage, but −10% health.'), stat: m => { m.outPct += 28; m.hpPct -= 10; } },
  { id: 'cloak', name: tr('Плащ беглеца', 'Runaway’s Cloak'), d: tr('Первые 5 с боя вы получаете вдвое меньше урона.', 'Take half damage for the first 5 seconds of combat.'), stat: m => { m.cloak = 5; } },
  { id: 'nail', name: tr('Ржавый гвоздь', 'Rusty Nail'), d: tr('Удары накладывают 1 кровотечения и 0,5 яда.', 'Hits apply 1 Bleed and 0.5 Poison.'), on: { hit: (S, m, f) => { S.bleed(m, f, 1, 'nail'); S.poison(m, f, .5, 'nail'); } } },
];
// ступени реликвий: I, II, III. Числа в описании растут вместе с эффектом
export const TIER = [1, 1.35, 1.7], TIERN = ['', 'II', 'III'];
export const relicText = (r, t = 0) => (!t || r.id === 'nail' || r.id === 'medal' ? r.d : r.d.replace(/\d+([.,]\d+)?/g, n => num(Math.round(parseFloat(n.replace(',', '.')) * TIER[t] * 10) / 10)));
export const RELIC = Object.fromEntries(RELICS.map(r => [r.id, r]));

export const techVals = (t, l) => t.v.map(values => values[Math.min(l, t.max) - 1]);
export const num = n => String(n).replace('.', tr(',', '.'));
export const techText = (t, l) => { const v = techVals(t, l); return t.d.replace(/\{(\d+)\}/g, (_, i) => num(v[i])); };
