// Арена чемпионов — все игровые данные. Числа приёма: [основа, прирост за уровень].
import { DISCIPLINE } from './discipline.js';
import { WILD } from './wild.js';

const at = [1, 4, 10, 20, 40];
export const SCHOOL_RULE = 'За каждую покупку, включая повторные и кубик: обычный приём +1, мифический +2, легендарный +4 очка школы. Только обычные приёмы бывают двойными: +1 каждой из двух школ. Мифические открываются с ур. 3 (10 очков), легендарные — с ур. 4 (20 очков) своей школы. Золотая карта считается одной покупкой. Продажа не снимает очки.';
export const SCHOOLS = {
  butcher: { name: 'Мясники', color: '#a8322a', at, bonus: [8, 20, 45, 70, 90], text: 'кровотечение наносит +{0}% урона' },
  wall:    { name: 'Стена',   color: '#8d9aa3', at, bonus: [4, 10, 18, 25, 32], text: 'щит на {0}% здоровья в начале боя' },
  shadow:  { name: 'Тень',    color: '#7c6f91', at, bonus: [4, 10, 17, 24, 32], text: '+{0}% шанса критического удара' },
  evasion: { name: 'Уклонение', color: '#53b6b1', at, bonus: [3, 7, 12, 17, 22], text: '+{0}% уклонения' },
  healing: { name: 'Исцеление', color: '#88c76e', at, bonus: [8, 18, 30, 45, 60], text: '+{0}% к получаемому лечению' },
  brazier: { name: 'Жаровня', color: '#cf6a2c', at, bonus: [8, 20, 40, 60, 80], text: 'ожог наносит +{0}% урона' },
  snake:   { name: 'Змея',    color: '#7f9440', at, bonus: [8, 20, 40, 60, 80], text: 'яд наносит +{0}% урона' },
  storm:   { name: 'Гроза',   color: '#6d9fc4', at, bonus: [6, 15, 35, 52, 70], text: 'молнии наносят +{0}% урона' },
  pack:    { name: 'Стая',    color: '#a17a4c', at, bonus: [3, 8, 16, 23, 30], text: '+{0}% атаки и здоровья' },
  chain:   { name: 'Оковы',   color: '#5f8c86', at, bonus: [3, 8, 15, 20, 26], text: 'враг наносит на {0}% меньше урона' },
};

export const RARITY = {
  1: { name: 'Обычный', cost: 2, points: 1, unlock: 0, color: '#b9b2a4' },
  2: { name: 'Мифический', cost: 3, points: 2, unlock: 3, color: '#bb91ec' },
  3: { name: 'Легендарный', cost: 5, points: 4, unlock: 4, color: '#d2a04c' },
};
export function spellUnlocked(p, t) {
  const level = RARITY[t.r].unlock;
  return !level || (p.schoolPoints[t.school] || 0) >= SCHOOLS[t.school].at[level - 1];
}
export const MAX_TECH_LEVEL = 4;

// on: обработчики боя. S — бой, m — владелец, f — враг, v — числа уровня, t — память приёма, c — контекст удара.
export const TECHS = [
  // Мясники
  { id: 'jag', school: 'butcher', r: 1, name: 'Рваный край', v: [[1, 1]], d: 'Каждый удар накладывает {0} кровотечения.',
    on: { hit: (S, m, f, v) => S.bleed(m, f, v[0], 'jag') } },
  { id: 'cleaver', school: 'butcher', r: 1, name: 'Тесак', v: [[12, 9]], d: '+{0}% атаки.', stat: (m, v) => { m.atkPct += v[0]; } },
  { id: 'scent', school: 'butcher', r: 2, name: 'Запах крови', v: [[18, 11]], d: '+{0}% скорости атаки, пока враг истекает кровью.',
    haste: (m, f, v) => (f.bleed > 0 ? v[0] : 0) },
  { id: 'open', school: 'butcher', r: 2, name: 'Вскрыть рану', v: [[13, 9]], every: 6, d: 'Каждые 6 с рана врага взрывается: {0} урона за каждое кровотечение.',
    on: { every: (S, m, f, v) => { if (f.bleed > 0) { S.fx('open', m, f); S.hurt(m, f, f.bleed * v[0] * S.schoolMul(m, 'butcher'), 'dot', 'open'); } } } },
  { id: 'slaughter', school: 'butcher', r: 3, name: 'Бойня', v: [[35, 22]], d: 'Чем меньше здоровья у врага, тем больнее ваши удары: до +{0}% урона.',
    out: (m, f, v) => v[0] * (1 - f.hp / f.max) },
  // Стена
  { id: 'guard', school: 'wall', r: 1, name: 'Глухая защита', v: [[16, 6]], d: '{0}% шанс заблокировать удар и получить на 65% меньше урона.', stat: (m, v) => { m.block += v[0]; } },
  { id: 'hide', school: 'wall', r: 1, name: 'Дублёная кожа', v: [[8, 6], [60, 60]], d: '+{0} брони и +{1} здоровья.', stat: (m, v) => { m.armor += v[0]; m.max += v[1]; } },
  { id: 'bash', school: 'wall', r: 2, name: 'Удар кромкой', v: [[70, 40]], d: 'После блока бьёт на {0}% атаки и оглушает на 0,4 с. Не чаще раза в 2,5 с.',
    on: { block: (S, m, f, v, t) => { if (S.time > (t.cd || 0)) { t.cd = S.time + 2.5; S.fx('bash', m, f); S.hurt(m, f, m.atk * v[0] / 100, 'phys', 'bash'); S.stun(m, f, .4); } } } },
  { id: 'turtle', school: 'wall', r: 2, name: 'Черепаха', v: [[7, 4]], every: 7, d: 'Каждые 7 с даёт щит на {0}% здоровья.',
    on: { every: (S, m, f, v) => { S.fx('shield', m, m); S.shield(m, m.max * v[0] / 100); } } },
  { id: 'laststand', school: 'wall', r: 3, name: 'Последний рубеж', v: [[16, 10]], d: 'Первый смертельный удар не убивает: вы остаётесь стоять и получаете щит на {0}% здоровья.',
    on: { lethal: (S, m, f, v, t) => { if (t.used) return false; t.used = 1; m.hp = 1; S.shield(m, m.max * v[0] / 100); S.fx('laststand', m, m); return true; } } },
  // Тень
  { id: 'step', school: 'evasion', r: 1, name: 'Лёгкая стопа', v: [[9, 5]], d: '+{0}% уклонения.', stat: (m, v) => { m.dodge += v[0]; } },
  { id: 'prick', school: 'shadow', r: 1, name: 'Точный укол', v: [[18, 12]], d: '+{0}% шанса критического удара.', stat: (m, v) => { m.crit += v[0]; } },
  { id: 'sandeye', school: 'evasion', r: 2, name: 'Песок в глаза', v: [[1, 1]], every: 8, first: 1, d: 'Каждые 8 с ослепляет: следующие удары врага ({0}) — мимо.',
    on: { every: (S, m, f, v) => { f.blind += v[0]; S.fx('sand', m, f); } } },
  { id: 'fromshadow', school: 'evasion', r: 2, name: 'Удар из тени', v: [[115, 60]], d: 'После уклонения следующий удар наносит на {0}% больше урона.',
    on: { dodge: (S, m, f, v, t) => { t.ready = 1; }, attack: (S, m, f, v, t, c) => { if (t.ready) { t.ready = 0; c.mul += v[0] / 100; } } } },
  { id: 'blades', school: 'shadow', r: 3, name: 'Сто клинков', v: [[35, 20], [45, 18]], d: 'Криты сильнее на {0}% и сразу наносят ещё один удар на {1}% атаки.', stat: (m, v) => { m.critMul += v[0]; },
    on: { crit: (S, m, f, v) => { S.fx('blades', m, f); S.hurt(m, f, m.atk * v[1] / 100, 'phys', 'blades'); } } },
  // Жаровня
  { id: 'oil', school: 'brazier', r: 1, name: 'Горящее масло', v: [[2, 1.5]], d: 'Каждый удар накладывает {0} ожога.', on: { hit: (S, m, f, v) => S.burn(m, f, v[0], 'oil') } },
  { id: 'embers', school: 'brazier', r: 1, name: 'Угли под кожей', v: [[1.5, 1.2]], d: 'Каждый полученный удар накладывает на врага {0} ожога.', on: { struck: (S, m, f, v) => S.burn(m, f, v[0], 'embers') } },
  { id: 'ring', school: 'brazier', r: 2, name: 'Огненное кольцо', v: [[40, 28], [3, 2]], every: 5, d: 'Каждые 5 с волна огня: {0} урона и {1} ожога.',
    on: { every: (S, m, f, v) => { S.fx('ring', m, f); S.hurt(m, f, v[0] * m.power, 'magic', 'ring'); S.burn(m, f, v[1], 'ring'); } } },
  { id: 'temper', school: 'brazier', r: 2, name: 'Закалка', v: [[16, 11]], d: '+{0}% к силе эффектов: огонь, яд, молнии, кровотечение.', stat: (m, v) => { m.powerPct += v[0]; } },
  { id: 'pyre', school: 'brazier', r: 3, name: 'Погребальный костёр', v: [[10, 6]], every: 7, d: 'Каждые 7 с пламя на враге вспыхивает: {0} урона за каждый ожог.',
    on: { every: (S, m, f, v) => { if (f.burnS > 1) { S.fx('pyre', m, f); S.hurt(m, f, f.burnS * v[0] * S.schoolMul(m, 'brazier') * m.power, 'magic', 'pyre'); } } } },
  // Змея
  { id: 'venom', school: 'snake', r: 1, name: 'Отравленное лезвие', v: [[1, .7]], d: 'Каждый удар накладывает {0} яда. Яд не проходит до конца боя.', on: { hit: (S, m, f, v) => S.poison(m, f, v[0], 'venom') } },
  { id: 'bitter', school: 'snake', r: 1, name: 'Горькая кровь', v: [[0.7, 0.5]], d: 'Каждый полученный удар накладывает на врага {0} яда.', on: { struck: (S, m, f, v) => S.poison(m, f, v[0], 'bitter') } },
  { id: 'numb', school: 'snake', r: 2, name: 'Онемение', v: [[13, 8]], d: 'Отравленный враг атакует на {0}% медленнее.', foeHaste: (m, f, v) => (f.poisonS > 0 ? -v[0] : 0) },
  { id: 'milk', school: 'snake', r: 2, name: 'Сцеживание', v: [[40, 28]], d: 'Лечит вас на {0}% урона от яда.', on: { poisonTick: (S, m, f, v, t, c) => S.heal(m, c.dmg * v[0] / 100, 'milk') } },
  { id: 'asp', school: 'snake', r: 3, name: 'Укус аспида', v: [[30, 16]], every: 6, d: 'Каждые 6 с увеличивает яд на враге на {0}%.',
    on: { every: (S, m, f, v) => { if (f.poisonS > 0) { S.fx('asp', m, f); S.poison(m, f, 1 + f.poisonS * v[0] / 100, 'asp'); } } } },
  // Гроза
  { id: 'spark', school: 'storm', r: 1, name: 'Искра', v: [[60, 45]], d: 'Каждый четвёртый удар бьёт молнией на {0} урона.',
    on: { hit: (S, m, f, v, t) => { t.n = (t.n || 0) + 1; if (t.n % 4 === 0) S.bolt(m, f, v[0], 'spark'); } } },
  { id: 'quick', school: 'storm', r: 1, name: 'Быстрая рука', v: [[12, 9]], d: '+{0}% скорости атаки.', haste: (m, f, v) => v[0] },
  { id: 'arc', school: 'storm', r: 2, name: 'Второй разряд', v: [[35, 20]], d: 'Каждая молния с шансом {0}% бьёт ещё раз.', on: { bolt: (S, m, f, v, t, c) => { if (!c.echo && S.roll(v[0])) S.bolt(m, f, c.base * .8, 'arc', true); } } },
  { id: 'copper', school: 'storm', r: 2, name: 'Медный штырь', v: [[20, 15]], d: '+{0}% набора энергии. Коронный приём сопровождается молнией.', stat: (m, v) => { m.energyPct += v[0]; },
    on: { ult: (S, m, f, v) => S.bolt(m, f, 50 + v[0], 'copper') } },
  { id: 'wrath', school: 'storm', r: 3, name: 'Гнев неба', v: [[120, 90]], every: 6, d: 'Каждые 6 с молния с неба: {0} урона и оглушение на 0,5 с.', on: { every: (S, m, f, v) => { S.bolt(m, f, v[0], 'wrath'); S.stun(m, f, .5); } } },
  // Стая
  { id: 'fury', school: 'pack', r: 1, name: 'Волчья ярость', v: [[2.2, 1.4]], d: 'Каждый удар даёт +{0}% скорости атаки, до 12 раз.', on: { hit: (S, m, f, v, t) => { t.n = Math.min(12, (t.n || 0) + 1); } }, haste: (m, f, v, t) => (t.n || 0) * v[0] },
  { id: 'sinew', school: 'pack', secondary: 'healing', r: 1, name: 'Звериная жила', v: [[110, 100], [6, 5]], d: '+{0} здоровья, восстанавливает {1} в секунду.', stat: (m, v) => { m.max += v[0]; m.regen += v[1]; } },
  { id: 'alpha', school: 'pack', r: 2, name: 'Вожак', v: [[38, 22]], d: 'С вами на песок выходит волк. Он кусает на {0}% вашей атаки.', on: { start: (S, m, f, v) => S.wolf(m, v[0]) } },
  { id: 'feast', school: 'pack', r: 2, name: 'Кровавый пир', v: [[9, 6]], d: 'Удары лечат вас на {0}% урона.', stat: (m, v) => { m.leech += v[0]; } },
  { id: 'berserk', school: 'pack', r: 3, name: 'Берсерк', v: [[25, 15]], d: 'Когда здоровья меньше половины: +{0}% урона и скорости атаки.',
    haste: (m, f, v) => (m.hp < m.max / 2 ? v[0] : 0), out: (m, f, v) => (m.hp < m.max / 2 ? v[0] : 0) },
  // Оковы
  { id: 'net', school: 'chain', r: 1, name: 'Рыбацкая сеть', v: [[26, 13]], every: 8, first: .5, d: 'В начале боя и каждые 8 с бросает сеть: враг на 3 с замедлен на {0}%.', on: { every: (S, m, f, v) => { S.fx('net', m, f); S.slow(m, f, v[0], 3); } } },
  { id: 'trip', school: 'chain', r: 1, name: 'Подсечка', v: [[16, 7]], d: 'Удар с шансом {0}% оглушает на 0,6 с.', on: { hit: (S, m, f, v) => { if (S.roll(v[0])) S.stun(m, f, .6); } } },
  { id: 'weight', school: 'chain', r: 2, name: 'Тяжёлая цепь', v: [[20, 10]], d: 'Каждый третий удар замедляет врага на {0}% на 2 с.', on: { hit: (S, m, f, v, t) => { t.n = (t.n || 0) + 1; if (t.n % 3 === 0) S.slow(m, f, v[0], 2); } } },
  { id: 'break', school: 'chain', r: 2, name: 'Срыв замаха', v: [[15, 10], [50, 30]], every: 5, d: 'Каждые 5 с сбивает удар врага: {1} урона, отнимает {0} энергии.',
    on: { every: (S, m, f, v) => { S.fx('bash', m, f); f.energy = Math.max(0, f.energy - v[0]); S.interrupt(f); S.hurt(m, f, v[1], 'phys', 'break'); } } },
  { id: 'verdict', school: 'chain', r: 3, name: 'Приговор', v: [[35, 20], [20, 12]], d: '+{0}% урона по замедленным и оглушённым. Ваши оглушения дольше на {1}%.', stat: (m, v) => { m.stunPct += v[1]; },
    out: (m, f, v) => (f.stunT > 0 || f.slowT > 0 ? v[0] : 0) },
  ...DISCIPLINE, ...WILD,
  { id: 'precision', school: 'shadow', i: 18, r: 1, name: 'Тонкая грань', v: [[30, 18]], d: 'Криты сильнее на {0}%.', stat: (m, v) => { m.critMul += v[0]; } },
  { id: 'surge', school: 'shadow', i: 9, r: 2, name: 'Азарт', v: [[12, 6]], d: 'Крит даёт {0} энергии.', on: { crit: (S, m, f, v) => { m.energy += v[0]; } } },
  // Уклонение
  { id: 'feint', school: 'evasion', i: 22, r: 1, name: 'Ложный выпад', v: [[45, 28]], d: 'При уклонении наносит в ответ {0}% атаки.',
    on: { dodge: (S, m, f, v) => S.hurt(m, f, m.atk * v[0] / 100, 'phys', 'feint') } },
  { id: 'footwork', school: 'evasion', i: 7, r: 1, name: 'Ловкий манёвр', v: [[12, 7]], d: 'Уклонение даёт {0} энергии.', on: { dodge: (S, m, f, v) => { m.energy += v[0]; } } },
  { id: 'veil', school: 'evasion', i: 47, r: 1, name: 'Завеса', v: [[1, 1]], d: 'В начале боя враг промахивается: пропускает ударов — {0}.', on: { start: (S, m, f, v) => { f.blind += v[0]; } } },
  { id: 'drift', school: 'evasion', i: 5, r: 1, name: 'Танец ветра', v: [[14, 7]], d: 'Пока здоровья меньше половины, скорость атаки выше на {0}%.', haste: (m, f, v) => m.hp < m.max / 2 ? v[0] : 0 },
  { id: 'mistguard', school: 'evasion', i: 2, r: 2, name: 'Плащ тумана', v: [[4, 2]], d: 'Уклонение даёт щит на {0}% здоровья.', on: { dodge: (S, m, f, v) => S.shield(m, m.max * v[0] / 100) } },
  { id: 'phantom', school: 'evasion', i: 26, r: 3, name: 'Мираж', v: [[7, 3]], d: 'Каждое третье уклонение наносит магический урон на {0}% здоровья врага.',
    on: { dodge: (S, m, f, v, t) => { t.n = (t.n || 0) + 1; if (t.n % 3 === 0) S.hurt(m, f, f.max * v[0] / 100, 'magic', 'phantom'); } } },
  // Исцеление
  { id: 'balm', school: 'healing', i: 41, r: 1, name: 'Бальзам', v: [[.6, .3]], d: 'Восстанавливает {0}% здоровья в секунду.', stat: (m, v) => { m.regenPct += v[0]; } },
  { id: 'pulse', school: 'healing', i: 15, r: 1, name: 'Пульс', v: [[3, 2]], d: 'Коронный приём лечит на {0}% здоровья.', on: { ult: (S, m, f, v) => S.heal(m, m.max * v[0] / 100, 'pulse') } },
  { id: 'renew', school: 'healing', i: 37, r: 2, name: 'Обновление', v: [[6, 3]], every: 7, d: 'Каждые 7 с лечит на {0}% здоровья.', on: { every: (S, m, f, v) => S.heal(m, m.max * v[0] / 100, 'renew') } },
  { id: 'remedy', school: 'healing', i: 8, r: 2, name: 'Противоядие', v: [[30, 15]], every: 6, d: 'Каждые 6 с снимает {0}% яда, ожога и кровотечения.',
    on: { every: (S, m, f, v) => { const k = 1 - v[0] / 100; m.poisonS *= k; m.burnS *= k; m.bleed *= k; } } },
  { id: 'lifeline', school: 'healing', i: 12, r: 2, name: 'Нить жизни', v: [[10, 5]], d: 'Удары лечат на {0}% нанесённого урона.', stat: (m, v) => { m.leech += v[0]; } },
  { id: 'rebloom', school: 'healing', i: 28, r: 3, name: 'Второе цветение', v: [[22, 9]], d: 'Раз за бой при смертельном ударе выживает и лечится на {0}% здоровья.',
    on: { lethal: (S, m, f, v, t) => { if (t.used) return false; t.used = true; m.hp = 0; S.heal(m, m.max * v[0] / 100, 'rebloom'); return true; } } },
].map(t => ({ ...t, schools: t.r === 1 && t.secondary ? [t.school, t.secondary] : [t.school] }));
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

export const techVals = (t, l) => t.v.map(([a, b]) => Math.round((a + b * (l - 1)) * 10) / 10);
export const num = n => String(n).replace('.', ',');
export const techText = (t, l) => { const v = techVals(t, l); return t.d.replace(/\{(\d)\}/g, (_, i) => num(v[i])); };
