// Арена чемпионов — все игровые данные. Числа приёма: [основа, прирост за уровень].
export const SCHOOLS = {
  butcher: { name: 'Мясники', color: '#a8322a', at: [2, 3, 5], bonus: [20, 45, 90], text: 'кровотечение наносит +{0}% урона' },
  wall:    { name: 'Стена',   color: '#8d9aa3', at: [2, 3, 5], bonus: [10, 18, 32], text: 'щит на {0}% здоровья в начале боя' },
  shadow:  { name: 'Тень',    color: '#7c6f91', at: [2, 3, 5], bonus: [6, 11, 20],  text: '+{0}% уклонения и шанса крита' },
  brazier: { name: 'Жаровня', color: '#cf6a2c', at: [2, 3, 5], bonus: [20, 40, 80], text: 'ожог наносит +{0}% урона' },
  snake:   { name: 'Змея',    color: '#7f9440', at: [2, 3, 5], bonus: [20, 40, 80], text: 'яд наносит +{0}% урона' },
  storm:   { name: 'Гроза',   color: '#6d9fc4', at: [2, 3, 5], bonus: [15, 35, 70], text: 'молнии наносят +{0}% урона' },
  pack:    { name: 'Стая',    color: '#a17a4c', at: [2, 3, 5], bonus: [8, 16, 30],  text: '+{0}% атаки и здоровья' },
  chain:   { name: 'Оковы',   color: '#5f8c86', at: [2, 3, 5], bonus: [8, 15, 26],  text: 'враг наносит на {0}% меньше урона' },
  chaos:   { name: 'Хаос',    color: '#b45ad0', at: [2, 3, 5], bonus: [25, 50, 100], text: 'старт с {0} хаоса, взрыв хаоса сильнее на {0}%' },
};

export const RARITY = {
  1: { name: 'Обычный', cost: 2, color: '#b9b2a4' },
  2: { name: 'Редкий',  cost: 3, color: '#7fa6c4' },
  3: { name: 'Легендарный', cost: 5, color: '#d2a04c' },
};
export const MAX_TECH_LEVEL = 4;

// on: обработчики боя. S — бой, m — владелец, f — враг, v — числа уровня, t — память приёма, c — контекст удара.
export const TECHS = [
  // Мясники
  { id: 'jag', school: 'butcher', r: 1, name: 'Рваный край', v: [[1, 1]], d: 'Каждый удар накладывает {0} кровотечения.',
    on: { hit: (S, m, f, v) => S.bleed(m, f, v[0]) } },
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
  { id: 'step', school: 'shadow', r: 1, name: 'Лёгкая стопа', v: [[8, 5]], d: '+{0}% уклонения.', stat: (m, v) => { m.dodge += v[0]; } },
  { id: 'prick', school: 'shadow', r: 1, name: 'Точный укол', v: [[13, 9]], d: '+{0}% шанса критического удара.', stat: (m, v) => { m.crit += v[0]; } },
  { id: 'sandeye', school: 'shadow', r: 2, name: 'Песок в глаза', v: [[1, 1]], every: 8, first: 1, d: 'Каждые 8 с ослепляет: следующие удары врага ({0}) — мимо.',
    on: { every: (S, m, f, v) => { f.blind += v[0]; S.fx('sand', m, f); } } },
  { id: 'fromshadow', school: 'shadow', r: 2, name: 'Удар из тени', v: [[60, 45]], d: 'После уклонения следующий удар — критический, с +{0}% урона.',
    on: { dodge: (S, m, f, v, t) => { t.ready = 1; }, attack: (S, m, f, v, t, c) => { if (t.ready) { t.ready = 0; c.crit = true; c.mul += v[0] / 100; } } } },
  { id: 'blades', school: 'shadow', r: 3, name: 'Сто клинков', v: [[35, 20], [45, 18]], d: 'Криты сильнее на {0}% и сразу наносят ещё один удар на {1}% атаки.', stat: (m, v) => { m.critMul += v[0]; },
    on: { crit: (S, m, f, v) => { S.fx('blades', m, f); S.hurt(m, f, m.atk * v[1] / 100, 'phys', 'blades'); } } },
  // Жаровня
  { id: 'oil', school: 'brazier', r: 1, name: 'Горящее масло', v: [[2, 1.5]], d: 'Каждый удар накладывает {0} ожога.', on: { hit: (S, m, f, v) => S.burn(m, f, v[0]) } },
  { id: 'embers', school: 'brazier', r: 1, name: 'Угли под кожей', v: [[1.5, 1.2]], d: 'Каждый полученный удар накладывает на врага {0} ожога.', on: { struck: (S, m, f, v) => S.burn(m, f, v[0]) } },
  { id: 'ring', school: 'brazier', r: 2, name: 'Огненное кольцо', v: [[40, 28], [3, 2]], every: 5, d: 'Каждые 5 с волна огня: {0} урона и {1} ожога.',
    on: { every: (S, m, f, v) => { S.fx('ring', m, f); S.hurt(m, f, v[0] * m.power, 'magic', 'ring'); S.burn(m, f, v[1]); } } },
  { id: 'temper', school: 'brazier', r: 2, name: 'Закалка', v: [[16, 11]], d: '+{0}% к силе эффектов: огонь, яд, молнии, кровотечение.', stat: (m, v) => { m.powerPct += v[0]; } },
  { id: 'pyre', school: 'brazier', r: 3, name: 'Погребальный костёр', v: [[10, 6]], every: 7, d: 'Каждые 7 с пламя на враге вспыхивает: {0} урона за каждый ожог.',
    on: { every: (S, m, f, v) => { if (f.burnS > 1) { S.fx('pyre', m, f); S.hurt(m, f, f.burnS * v[0] * S.schoolMul(m, 'brazier') * m.power, 'magic', 'pyre'); } } } },
  // Змея
  { id: 'venom', school: 'snake', r: 1, name: 'Отравленное лезвие', v: [[1, .7]], d: 'Каждый удар накладывает {0} яда. Яд не проходит до конца боя.', on: { hit: (S, m, f, v) => S.poison(m, f, v[0]) } },
  { id: 'bitter', school: 'snake', r: 1, name: 'Горькая кровь', v: [[1, .7]], d: 'Каждый полученный удар накладывает на врага {0} яда.', on: { struck: (S, m, f, v) => S.poison(m, f, v[0]) } },
  { id: 'numb', school: 'snake', r: 2, name: 'Онемение', v: [[13, 8]], d: 'Отравленный враг атакует на {0}% медленнее.', foeHaste: (m, f, v) => (f.poisonS > 0 ? -v[0] : 0) },
  { id: 'milk', school: 'snake', r: 2, name: 'Сцеживание', v: [[40, 28]], d: 'Лечит вас на {0}% урона от яда.', on: { poisonTick: (S, m, f, v, t, c) => S.heal(m, c.dmg * v[0] / 100, 'milk') } },
  { id: 'asp', school: 'snake', r: 3, name: 'Укус аспида', v: [[30, 16]], every: 6, d: 'Каждые 6 с увеличивает яд на враге на {0}%.',
    on: { every: (S, m, f, v) => { if (f.poisonS > 0) { S.fx('asp', m, f); S.poison(m, f, 1 + f.poisonS * v[0] / 100); } } } },
  // Гроза
  { id: 'spark', school: 'storm', r: 1, name: 'Искра', v: [[45, 40]], d: 'Каждый четвёртый удар бьёт молнией на {0} урона.',
    on: { hit: (S, m, f, v, t) => { t.n = (t.n || 0) + 1; if (t.n % 4 === 0) S.bolt(m, f, v[0], 'spark'); } } },
  { id: 'quick', school: 'storm', r: 1, name: 'Быстрая рука', v: [[12, 9]], d: '+{0}% скорости атаки.', haste: (m, f, v) => v[0] },
  { id: 'arc', school: 'storm', r: 2, name: 'Второй разряд', v: [[35, 20]], d: 'Каждая молния с шансом {0}% бьёт ещё раз.', on: { bolt: (S, m, f, v, t, c) => { if (!c.echo && S.roll(v[0])) S.bolt(m, f, c.base * .8, 'arc', true); } } },
  { id: 'copper', school: 'storm', r: 2, name: 'Медный штырь', v: [[20, 15]], d: '+{0}% набора энергии. Коронный приём сопровождается молнией.', stat: (m, v) => { m.energyPct += v[0]; },
    on: { ult: (S, m, f, v) => S.bolt(m, f, 50 + v[0], 'copper') } },
  { id: 'wrath', school: 'storm', r: 3, name: 'Гнев неба', v: [[120, 90]], every: 6, d: 'Каждые 6 с молния с неба: {0} урона и оглушение на 0,5 с.', on: { every: (S, m, f, v) => { S.bolt(m, f, v[0], 'wrath'); S.stun(m, f, .5); } } },
  // Стая
  { id: 'fury', school: 'pack', r: 1, name: 'Волчья ярость', v: [[2.2, 1.4]], d: 'Каждый удар даёт +{0}% скорости атаки, до 12 раз.', on: { hit: (S, m, f, v, t) => { t.n = Math.min(12, (t.n || 0) + 1); } }, haste: (m, f, v, t) => (t.n || 0) * v[0] },
  { id: 'sinew', school: 'pack', r: 1, name: 'Звериная жила', v: [[110, 100], [6, 5]], d: '+{0} здоровья, восстанавливает {1} в секунду.', stat: (m, v) => { m.max += v[0]; m.regen += v[1]; } },
  { id: 'alpha', school: 'pack', r: 2, name: 'Вожак', v: [[38, 22]], d: 'С вами на песок выходит волк. Он кусает на {0}% вашей атаки.', on: { start: (S, m, f, v) => S.wolf(m, v[0]) } },
  { id: 'feast', school: 'pack', r: 2, name: 'Кровавый пир', v: [[9, 6]], d: 'Удары лечат вас на {0}% урона.', stat: (m, v) => { m.leech += v[0]; } },
  { id: 'berserk', school: 'pack', r: 3, name: 'Берсерк', v: [[25, 15]], d: 'Когда здоровья меньше половины: +{0}% урона и скорости атаки.',
    haste: (m, f, v) => (m.hp < m.max / 2 ? v[0] : 0), out: (m, f, v) => (m.hp < m.max / 2 ? v[0] : 0) },
  // Оковы
  { id: 'net', school: 'chain', r: 1, name: 'Рыбацкая сеть', v: [[26, 13]], every: 8, first: .5, d: 'В начале боя и каждые 8 с бросает сеть: враг на 3 с замедлен на {0}%.', on: { every: (S, m, f, v) => { S.fx('net', m, f); S.slow(m, f, v[0], 3); } } },
  { id: 'trip', school: 'chain', r: 1, name: 'Подсечка', v: [[9, 4]], d: 'Удар с шансом {0}% оглушает на 0,6 с.', on: { hit: (S, m, f, v) => { if (S.roll(v[0])) S.stun(m, f, .6); } } },
  { id: 'weight', school: 'chain', r: 2, name: 'Тяжёлая цепь', v: [[20, 10]], d: 'Каждый третий удар замедляет врага на {0}% на 2 с.', on: { hit: (S, m, f, v, t) => { t.n = (t.n || 0) + 1; if (t.n % 3 === 0) S.slow(m, f, v[0], 2); } } },
  { id: 'break', school: 'chain', r: 2, name: 'Срыв замаха', v: [[15, 10], [50, 30]], every: 5, d: 'Каждые 5 с сбивает удар врага: {1} урона, отнимает {0} энергии.',
    on: { every: (S, m, f, v) => { S.fx('bash', m, f); f.energy = Math.max(0, f.energy - v[0]); S.interrupt(f); S.hurt(m, f, v[1], 'phys', 'break'); } } },
  { id: 'verdict', school: 'chain', r: 3, name: 'Приговор', v: [[35, 20], [20, 12]], d: '+{0}% урона по замедленным и оглушённым. Ваши оглушения дольше на {1}%.', stat: (m, v) => { m.stunPct += v[1]; },
    out: (m, f, v) => (f.stunT > 0 || f.slowT > 0 ? v[0] : 0) },
  // Хаос: 100 очков — взрыв чистого урона
  { id: 'rift', school: 'chaos', r: 1, i: 16, name: 'Трещина', v: [[11, 6]], d: 'Каждый удар даёт {0} хаоса. На 100 хаос взрывается чистым уроном.', on: { hit: (S, m, f, v) => S.chaos(m, f, v[0]) } },
  { id: 'hex', school: 'chaos', r: 1, i: 39, name: 'Кожа бездны', v: [[10, 6]], d: 'Каждый полученный удар даёт {0} хаоса.', on: { struck: (S, m, f, v) => S.chaos(m, f, v[0]) } },
  { id: 'hunger', school: 'chaos', r: 2, i: 17, name: 'Голод бездны', v: [[7, 4], [22, 12]], every: 4, d: 'Каждые 4 с отнимает у врага {0} энергии и даёт {1} хаоса.', on: { every: (S, m, f, v) => { f.energy = Math.max(0, f.energy - v[0]); S.chaos(m, f, v[1]); } } },
  { id: 'wither', school: 'chaos', r: 2, i: 36, name: 'Увядание', v: [[6, 3]], d: 'Каждый взрыв хаоса снижает атаку врага на {0}%, до 5 раз.', on: { chaos: (S, m, f, v, t) => { if ((t.n = (t.n || 0) + 1) <= 5) f.atk -= f.atk0 * v[0] / 100; } } },
  { id: 'doom', school: 'chaos', r: 3, i: 31, name: 'Роковой час', v: [[9, 3], [30, 20]], d: 'Взрывы хаоса сильнее на {1}% и добивают врага, у которого меньше {0}% здоровья.', stat: (m, v) => { m.chaosPct += v[1]; }, on: { chaos: (S, m, f, v) => { if (!f.dead && f.hp < f.max * v[0] / 100) S.hurt(m, f, f.hp * 3 + f.shieldS * 3 + 50, 'pure', 'doom', { show: 1 }); } } },
];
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
  { id: 'medal', name: 'Медаль ветерана', d: '+1 ячейка для приёма.', slot: 1 },
  { id: 'collar', name: 'Ошейник смертника', d: '+28% урона, но здоровья на 10% меньше.', stat: m => { m.outPct += 28; m.hpPct -= 10; } },
  { id: 'cloak', name: 'Плащ беглеца', d: 'Первые 5 с боя вы получаете вдвое меньше урона.', stat: m => { m.cloak = 5; } },
  { id: 'nail', name: 'Ржавый гвоздь', d: 'Удары накладывают 1 кровотечения и 0,5 яда.', on: { hit: (S, m, f) => { S.bleed(m, f, 1); S.poison(m, f, .5); } } },
];
// ступени реликвий: I, II, III. Числа в описании растут вместе с эффектом
export const TIER = [1, 1.35, 1.7], TIERN = ['', 'II', 'III'];
export const relicText = (r, t = 0) => (!t || r.id === 'nail' || r.id === 'medal' ? r.d : r.d.replace(/\d+(,\d+)?/g, n => num(Math.round(parseFloat(n.replace(',', '.')) * TIER[t] * 10) / 10)));
export const RELIC = Object.fromEntries(RELICS.map(r => [r.id, r]));

export const techVals = (t, l) => t.v.map(([a, b]) => Math.round((a + b * (l - 1)) * 10) / 10);
export const num = n => String(n).replace('.', ',');
export const techText = (t, l) => { const v = techVals(t, l); return t.d.replace(/\{(\d)\}/g, (_, i) => num(v[i])); };
