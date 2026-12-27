import { COMMONS } from './commons.js';
import { ARTS } from './arts.js';
import { RITUALS } from './rituals.js';
import { SCHOOLS } from './schools.js';
import { FIGHTERS } from './heroes.js';
export { SCHOOLS };
export const ACTIVE_SCHOOLS = 8;
export const BAN_RULE = 'Перед выбором героя случайно закрываются 5 из 13 школ. Остальные 8 доступны до конца матча. Герои с закрытой любимой школой недоступны. Для двойного приёма нужны обе школы.';
export const availableSpell = (t, schools) => t.schools.every(s => schools.includes(s));
export const availableHeroes = schools => FIGHTERS.filter(f => schools.includes(f.love[0]));

export const SCHOOL_RULE = 'За каждую покупку, включая повторные и кубик: обычный приём +1, мифический +2, легендарный +4 очка школы. Только обычные приёмы бывают двойными: +1 каждой из двух школ. Мифические открываются с ур. 3 (10 очков), легендарные — с ур. 4 (20 очков) своей школы. Золотая карта даёт вдвое больше очков каждой школе. Продажа не снимает очки. Очки сверх 40 отображаются, но не усиливают школу или приёмы.';
export const RARITY = {
  1: { name: 'Обычный', cost: 2, max: 5, points: 1, unlock: 0, color: '#b9b2a4' },
  2: { name: 'Мифический', cost: 3, max: 3, points: 2, unlock: 3, color: '#bb91ec' },
  3: { name: 'Легендарный', cost: 5, max: 1, points: 4, unlock: 4, color: '#d2a04c' },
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
  { id: 'greaves', name: 'Бронзовые поножи', d: '+14 брони.', stat: m => { m.armor += 14; } },
  { id: 'heart', name: 'Сердце быка', d: '+18% здоровья.', stat: m => { m.hpPct += 18; } },
  { id: 'whet', name: 'Точильный камень', d: '+18% атаки.', stat: m => { m.atkPct += 18; } },
  { id: 'ringcrit', name: 'Перстень палача', d: '+12% шанса крита, криты сильнее на 25%.', stat: m => { m.crit += 12; m.critMul += 25; } },
  { id: 'sandals', name: 'Сандалии гонца', d: '+15% скорости атаки, +7% уклонения.', stat: m => { m.asPct += 15; m.dodge += 7; } },
  { id: 'bowl', name: 'Чаша лекаря', d: 'Восстанавливает 1,3% здоровья в секунду.', stat: m => { m.regenPct += 1.3; } },
  { id: 'ash', name: 'Мешок золы', d: '+30% силы эффектов.', stat: m => { m.powerPct += 30; } },
  { id: 'horn', name: 'Боевой рог', d: 'Бой начинается с 70 энергии.', stat: m => { m.energy += 70; } },
  { id: 'spikes', name: 'Шипастый наплечник', d: 'Возвращает врагу 16% урона от ударов.', stat: m => { m.thorns += 16; } },
  { id: 'coin', name: 'Счастливая монета', d: '+2 золота каждый раунд.', gold: 2 },
  { id: 'medal', name: 'Медаль ветерана', d: '+1 порыв в начале боя.', stat: m => { m.will += 1; } },
  { id: 'collar', name: 'Ошейник смертника', d: '+28% урона, но здоровья на 10% меньше.', stat: m => { m.outPct += 28; m.hpPct -= 10; } },
  { id: 'cloak', name: 'Плащ беглеца', d: 'Первые 5 с боя вы получаете вдвое меньше урона.', stat: m => { m.cloak = 5; } },
  { id: 'nail', name: 'Ржавый гвоздь', d: 'Удары накладывают 1 кровотечения и 0,5 яда.', on: { hit: (S, m, f) => { S.bleed(m, f, 1, 'nail'); S.poison(m, f, .5, 'nail'); } } },
];
// ступени реликвий: I, II, III. Числа в описании растут вместе с эффектом
export const TIER = [1, 1.35, 1.7], TIERN = ['', 'II', 'III'];
export const relicText = (r, t = 0) => (!t || r.id === 'nail' || r.id === 'medal' ? r.d : r.d.replace(/\d+(,\d+)?/g, n => num(Math.round(parseFloat(n.replace(',', '.')) * TIER[t] * 10) / 10)));
export const RELIC = Object.fromEntries(RELICS.map(r => [r.id, r]));

export const techVals = (t, l) => t.v.map(values => values[Math.min(l, t.max) - 1]);
export const num = n => String(n).replace('.', ',');
export const techText = (t, l) => { const v = techVals(t, l); return t.d.replace(/\{(\d+)\}/g, (_, i) => num(v[i])); };
