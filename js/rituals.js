import { tr } from './i18n.js';
import { effectivePoison } from './schools.js';

// Сроки отсчитываем от начала боя, чтобы погрешность шага не сдвигала каждый следующий импульс.
function every(seconds, effect) {
  return (S, m, f, v, t) => {
    t.next ??= seconds;
    if (S.time + 1e-8 < t.next) return;
    t.next += seconds;
    effect(S, m, f, v, t);
  };
}

function below(fraction, effect) {
  return (S, m, f, v, t) => {
    if (t.used || m.hp <= 0 || m.hp >= m.max * fraction) return;
    t.used = true;
    effect(S, m, f, v, t);
  };
}

function onDamage(chance, key, id, fixed) {
  return (S, m, f, v, t, c) => {
    if (c.dmg > 0 && c.src !== id && !t.busy && S.roll(chance)) {
      t.busy = true;
      S.apply(m, f, key, fixed ?? v[0], id);
      t.busy = false;
    }
  };
}

function perStacks(count, effect) {
  return (S, m, f, v, t, c) => {
    t.total = (t.total || 0) + c.amount;
    while (t.total >= count && !S.over) {
      t.total -= count;
      effect(S, m, f, v);
    }
  };
}

export const RITUALS = [
  // Яд
  { id: 'art138', school: 'poison', r: 2, name: tr('Едкая чешуя', 'Caustic Scales'), v: [[8, 16, 32]],
    d: tr('Получая урон, с шансом 30% накладываете на врага {0} яда.', 'When you take damage, you have a 30% chance to apply {0} Poison to the enemy.'),
    on: { damaged: onDamage(30, 'poison', 'art138') } },
  { id: 'art139', school: 'poison', r: 2, name: tr('Кубок с цикутой', 'Hemlock Chalice'), v: [[100, 200, 400]],
    d: tr('В начале боя накладываете на врага {0} яда.', 'Apply {0} Poison to the enemy at the start of combat.'),
    on: { start: (S, m, f, v) => { S.apply(m, f, 'poison', v[0], 'art139'); } } },
  { id: 'art140', school: 'poison', r: 2, name: tr('Зуб гадюки', 'Viper’s Fang'), v: [[8, 16, 32]],
    d: tr('Нанося урон, с шансом 30% накладываете {0} яда.', 'When you deal damage, you have a 30% chance to apply {0} Poison.'),
    on: { dealt: onDamage(30, 'poison', 'art140') } },
  { id: 'art141', school: 'poison', r: 3, name: tr('Чумной колокол', 'Plague Bell'), v: [],
    d: tr('Когда здоровье впервые падает ниже 40%, накладываете 400 яда. Яд сразу наносит урон.', 'The first time you drop below 40% health, apply 400 Poison. Poison deals damage immediately.'),
    on: { lowHealth: below(.4, (S, m, f) => {
      S.apply(m, f, 'poison', 400, 'art141');
      S.poisonTick(m, f);
    }) } },
  { id: 'art142', school: 'poison', r: 3, name: tr('Вечный паслён', 'Eternal Nightshade'), v: [],
    d: tr('Интервал между срабатываниями яда короче на 0,2 с. С шансом 30% яд не ослабевает после срабатывания.', 'Poison ticks 0.2 s faster and has a 30% chance not to decay after each tick.'),
    stat: m => { m.poisonInterval -= .2; m.keepPoison += 30; } },
  { id: 'art143', school: 'poison', r: 3, name: tr('Лихорадочная линька', 'Feverish Molt'), v: [],
    d: tr('Ваш яд наносит на 40 урона больше. Каждую секунду враг получает 20% базового урона яда на вас.', 'Your Poison deals 40 more damage. Every second, the enemy takes 20% of the base damage of the Poison on you.'),
    on: {
      dealing: (S, m, f, v, t, c) => { if (c.src === 'poison') c.n += 40; },
      tick: every(1, (S, m, f) => { if (m.poisonS > 0) S.hurt(m, f, effectivePoison(m.poisonS) * .2, 'dot', 'art143'); }),
    } },

  // Стужа
  { id: 'art160', school: 'frost', r: 2, name: tr('Треск ледника', 'Glacial Crack'), v: [[30, 60, 120]],
    d: tr('Накладывая иней, с шансом 30% наносите {0} магического урона.', 'When you apply Frost, you have a 30% chance to deal {0} magic damage.'),
    on: { frost: (S, m, f, v) => { if (S.roll(30)) S.hurt(m, f, v[0], 'magic', 'art160'); } } },
  { id: 'art161', school: 'frost', r: 2, name: tr('Иней на латах', 'Frostbound Armor'), v: [[20, 28, 44]],
    d: tr('Получая урон, с шансом 25% накладываете {0} инея.', 'When you take damage, you have a 25% chance to apply {0} Frost.'),
    on: { damaged: onDamage(25, 'frost', 'art161') } },
  { id: 'art162', school: 'frost', r: 2, name: tr('Дыхание тундры', 'Breath of the Tundra'), v: [[80, 160, 320], [30, 60, 120]],
    d: tr('В начале боя накладываете {0} инея и ещё {1} постоянного инея.', 'At the start of combat, apply {0} Frost and an additional {1} permanent Frost.'),
    on: { start: (S, m, f, v) => {
      f.permFrost += v[1]; f.frost += v[1];
      S.apply(m, f, 'frost', v[0], 'art162');
    } } },
  { id: 'art163', school: 'frost', r: 3, name: tr('Полярное кольцо', 'Polar Ring'), v: [],
    d: tr('Каждые 1,8 с наносите 180 магического урона и ещё 1 за каждую единицу инея на враге.', 'Every 1.8 s, deal 180 magic damage plus 1 per point of Frost on the enemy.'),
    on: { tick: every(1.8, (S, m, f) => S.hurt(m, f, 180 + f.frost, 'magic', 'art163')) } },
  { id: 'art164', school: 'frost', r: 3, name: tr('Ледяная темница', 'Ice Prison'), v: [],
    d: tr('В начале боя оглушаете врага на 1,2 с. В это время каждые 0,3 с наносите 80 магического урона и накладываете 20 инея.', 'Stun the enemy for 1.2 s at the start of combat. During this time, deal 80 magic damage and apply 20 Frost every 0.3 s.'),
    on: {
      start: (S, m, f) => { S.stun(m, f, 1.2, 'ice'); },
      tick: every(.3, (S, m, f) => {
        if (S.time > 1.2 + 1e-8) return;
        S.hurt(m, f, 80, 'magic', 'art164');
        S.apply(m, f, 'frost', 20, 'art164');
      }),
    } },
  { id: 'art165', school: 'frost', r: 3, name: tr('Колыбель метели', 'Cradle of the Blizzard'), v: [],
    d: tr('Когда здоровье впервые падает ниже 25%, на 3 с снижаете входящий физический урон на 70%, а таяние инея — на 30%. Каждые 0,5 с лечитесь на 120 + 40% инея на враге и накладываете 48 инея.', 'The first time you drop below 25% health, take 70% less physical damage and slow Frost decay by 30% for 3 s. During this time, every 0.5 s, heal for 120 plus 40% of the Frost on the enemy and apply 48 Frost.'),
    on: {
      lowHealth: below(.25, (S, m, f, v, t) => {
        t.until = S.time + 3; t.next = S.time + .5;
        f.frostSlowUntil = t.until;
      }),
      taking: (S, m, f, v, t, c) => { if (S.time < t.until && c.type === 'phys') c.n *= .3; },
      tick: (S, m, f, v, t) => {
        if (!t.used || t.next > t.until + 1e-8 || S.time + 1e-8 < t.next) return;
        t.next += .5;
        S.heal(m, 120 + f.frost * .4, 'art165');
        S.apply(m, f, 'frost', 48, 'art165');
      },
    } },

  // Заслон
  { id: 'art180', school: 'shield', r: 2, name: tr('Кованая клятва', 'Ironclad Oath'), v: [[10, 20, 40]],
    d: tr('Получаете {0} постоянного заслона.', 'Gain {0} permanent barrier.'),
    stat: (m, v) => { m.permBarrier += v[0]; } },
  { id: 'art181', school: 'shield', r: 2, name: tr('Удар умбоном', 'Shield Bash'), v: [[40, 80, 160]],
    d: tr('Получая заслон, с шансом 25% наносите {0} физического урона.', 'When you gain barrier, you have a 25% chance to deal {0} physical damage.'),
    on: { barrier: (S, m, f, v) => { if (S.roll(25)) S.hurt(m, f, v[0], 'phys', 'art181'); } } },
  { id: 'art182', school: 'shield', r: 2, name: tr('Панцирь глубин', 'Shell of the Deep'), v: [[12, 20, 36]],
    d: tr('Получив больше 80 урона за раз, получаете {0} заслона.', 'Gain {0} barrier when you take more than 80 damage in a single hit.'),
    on: { damaged: (S, m, f, v, t, c) => { if (c.dmg > 80) S.apply(m, f, 'barrier', v[0], 'art182'); } } },
  { id: 'art183', school: 'shield', r: 3, name: tr('Несокрушимый рубеж', 'Unbroken Line'), v: [],
    savePriority: 2,
    d: tr('Раз за бой переживаете смертельный удар с 1 ед. здоровья и получаете 1200 заслона. На 1,8 с заслон поглощает любой урон и слабеет лишь раз в 0,6 с.', 'Once per battle, survive a lethal hit with 1 health and gain 1200 barrier. For 1.8 s, your barrier absorbs all damage types and decays only once every 0.6 s.'),
    on: {
      lethal: (S, m, f, v, t) => {
        if (t.used) return;
        t.used = true; m.hp = 1; m.potentUntil = S.time + 1.8; t.next = S.time + .6;
        S.apply(m, f, 'barrier', 1200, 'art183');
        return true;
      },
      tick: (S, m, f, v, t) => {
        if (!t.used || t.next > m.potentUntil + 1e-8 || S.time + 1e-8 < t.next) return;
        t.next += .6;
        const amount = m.barrier * .3;
        m.barrier -= amount;
        if (amount) S.call('barrierLost', m, f, { amount });
      },
    } },
  { id: 'art184', school: 'shield', r: 3, name: tr('Зеркало бездны', 'Mirror of the Abyss'), v: [],
    d: tr('Получаете на 20% меньше отрицательных эффектов. За каждые 200 потерянного заслона снимаете по 10 единиц ослаблений и наносите 200 чистого урона.', 'Receive 20% fewer negative effects. For every 200 barrier lost, remove 10 stacks of each debuff and deal 200 true damage.'),
    stat: m => { m.debuffRes += 20; },
    on: { barrierLost: perStacks(200, (S, m, f) => {
      m.frost = Math.max(m.permFrost, m.frost - 10);
      for (const key of ['injury', 'poisonS', 'burnS', 'bleed']) m[key] = Math.max(0, m[key] - 10);
      S.hurt(m, f, 200, 'pure', 'art184');
    }) } },
  { id: 'art185', school: 'shield', r: 3, name: tr('Громовой отлив', 'Thunderous Ebb'), v: [],
    d: tr('Каждые 1,8 с наносите магический урон в размере 60% заслона, потерянного за это время, и возвращаете 20% потерь.', 'Every 1.8 s, deal magic damage equal to 60% of the barrier lost during that time and recover 20% of the lost barrier.'),
    on: {
      barrierLost: (S, m, f, v, t, c) => { t.lost = (t.lost || 0) + c.amount; },
      tick: every(1.8, (S, m, f, v, t) => {
        if (!t.lost) return;
        const lost = t.lost; t.lost = 0;
        S.hurt(m, f, lost * .6, 'magic', 'art185');
        S.apply(m, f, 'barrier', lost * .2, 'art185');
      }),
    } },

  // Уязвимость
  { id: 'art201', school: 'injury', r: 2, name: tr('Изъян в доспехе', 'Chink in the Armor'), v: [[10, 20, 40]],
    d: tr('Враг получает {0} постоянной уязвимости.', 'Inflict {0} permanent Injury on the enemy.'),
    on: { start: (S, m, f, v) => { f.permInjury += v[0]; } } },
  { id: 'art202', school: 'injury', r: 2, name: tr('Песочные язвы', 'Sand Sores'), v: [[2, 4, 8]],
    d: tr('Каждую секунду накладываете {0} уязвимости за каждую прошедшую секунду боя.', 'Every second, apply {0} Injury for each second elapsed in combat.'),
    on: { tick: every(1, (S, m, f, v) => S.apply(m, f, 'injury', Math.floor(S.time + 1e-8) * v[0], 'art202')) } },
  { id: 'art203', school: 'injury', r: 2, name: tr('Жатва боли', 'Harvest of Pain'), v: [[30, 60, 120]],
    d: tr('За каждые 120 наложенной уязвимости наносите {0} магического урона.', 'Deal {0} magic damage for every 120 Injury you apply.'),
    on: { injury: perStacks(120, (S, m, f, v) => S.hurt(m, f, v[0], 'magic', 'art203')) } },
  { id: 'art204', school: 'injury', r: 3, name: tr('Клеймо сумерек', 'Twilight Brand'), v: [],
    d: tr('Каждые 1,2 с наносите 50 магического урона и накладываете 10 постоянной уязвимости.', 'Every 1.2 s, deal 50 magic damage and apply 10 permanent Injury.'),
    on: { tick: every(1.2, (S, m, f) => {
      S.hurt(m, f, 50, 'magic', 'art204');
      f.permInjury += 10;
    }) } },
  { id: 'art205', school: 'injury', r: 3, name: tr('Ловчая петля', 'Hunter’s Snare'), v: [],
    d: tr('В начале боя накладываете 400 уязвимости. С шансом 15% уязвимость не слабеет от урона.', 'Apply 400 Injury at the start of combat. Injury has a 15% chance not to decay when the enemy takes damage.'),
    stat: m => { m.keepInjury += 15; },
    on: { start: (S, m, f) => { S.apply(m, f, 'injury', 400, 'art205'); } } },
  { id: 'art206', school: 'injury', r: 3, name: tr('Ответное проклятие', 'Retaliatory Curse'), v: [],
    d: tr('Получая урон, с шансом 21% накладываете 30 уязвимости.', 'When you take damage, you have a 21% chance to apply 30 Injury.'),
    on: { damaged: onDamage(21, 'injury', 'art206', 30) } },

  // Стражи
  { id: 'art221', school: 'ward', r: 2, name: tr('Резервный дозор', 'Reserve Watch'), v: [[300, 600, 1200]],
    d: tr('Когда здоровье впервые падает ниже 50%, призываете стража с {0} здоровья.', 'The first time you drop below 50% health, summon a ward with {0} health.'),
    on: { lowHealth: below(.5, (S, m, f, v) => S.summon(m, v[0] * (1 + .08 * m.bonus('ward')) * m.wardPower)) } },
  { id: 'art222', school: 'ward', r: 2, name: tr('Стрелы дозора', 'Arrows of the Watch'), v: [[60, 100, 180]],
    d: tr('При срабатывании каждый страж дополнительно наносит {0} физического урона.', 'Each ward deals an extra {0} physical damage whenever it activates.'),
    on: { wardTick: (S, m, f, v) => { S.hurt(m, f, v[0], 'phys', 'art222'); } } },
  { id: 'art223', school: 'ward', r: 2, name: tr('Сердце хранителя', 'Guardian’s Heart'), v: [[30, 45, 75]],
    d: tr('Ваш запас здоровья увеличивается на {0}% начального здоровья первого стража.', 'Increase your max health by {0}% of your first ward’s starting health.'),
    on: { ready: (S, m, f, v) => {
      const bonus = m.firstWardHP * v[0] / 100;
      m.max += bonus; m.max0 += bonus; m.hp += bonus;
    } } },
  { id: 'art224', school: 'ward', r: 3, name: tr('Последняя присяга', 'Last Oath'), v: [],
    savePriority: 1,
    d: tr('Вместо первой гибели забираете оставшееся здоровье самого крепкого стража. При гибели страж наносит магический урон: 500 + 85% его максимального здоровья.', 'The first time you would die, take the remaining health of your healthiest ward instead. When a ward dies, it deals magic damage equal to 500 plus 85% of its max health.'),
    on: {
      lethal: (S, m, f, v, t) => {
        if (t.used || !m.wards.length) return;
        const ward = m.wards.reduce((a, b) => a.hp >= b.hp ? a : b);
        if (ward.hp <= 0) return;
        t.used = true; m.hp = Math.min(m.max, ward.hp);
        m.wards.splice(m.wards.indexOf(ward), 1);
        S.call('wardDeath', m, f, ward);
        return true;
      },
      wardDeath: (S, m, f, v, t, ward) => { S.hurt(m, f, 500 + ward.max * .85, 'magic', 'art224'); },
    } },
  { id: 'art225', school: 'ward', r: 3, name: tr('Двойник часового', 'Sentry’s Double'), v: [],
    d: tr('В начале боя призываете ещё одного стража с половиной здоровья первого.', 'At the start of combat, summon an extra ward with half the health of your first ward.'),
    on: { ready: (S, m) => { if (m.firstWardHP > 0) S.summon(m, m.firstWardHP / 2); } } },
  { id: 'art226', school: 'ward', r: 3, name: tr('Нить единства', 'Thread of Unity'), v: [],
    d: tr('Нанося урон, с шансом 25% лечите стражей на 50. Лечение стражей наносит столько же чистого урона. Стражи срабатывают на 0,1 с чаще.', 'When you deal damage, you have a 25% chance to heal your wards for 50. Healing wards deals an equal amount of true damage. Wards activate 0.1 s faster.'),
    stat: m => { m.wardInterval -= .1; },
    on: {
      dealt: (S, m, f, v, t, c) => {
        if (c.src === 'art226' || c.dmg <= 0 || !m.wards.length || !S.roll(25)) return;
        for (const w of m.wards) {
          const heal = Math.min(50, w.max - w.hp);
          if (heal <= 0) continue;
          w.hp += heal;
          S.hurt(m, f, heal, 'pure', 'art226');
        }
      },
      wardHeal: (S, m, f, v, t, c) => { S.hurt(m, f, c.amount, 'pure', 'art226'); },
    } },

  // Пыл
  { id: 'art241', school: 'fury', r: 2, name: tr('Призрак мести', 'Vengeful Spirit'), v: [[20, 28, 44]],
    d: tr('Получая урон, с шансом 25% накапливаете {0} пыла.', 'When you take damage, you have a 25% chance to gain {0} Fury.'),
    on: { damaged: onDamage(25, 'fury', 'art241') } },
  { id: 'art242', school: 'fury', r: 2, name: tr('Огненный плевок', 'Fire Spit'), v: [[30, 60, 120]],
    d: tr('Получая пыл, с шансом 30% наносите {0} магического урона.', 'When you gain Fury, you have a 30% chance to deal {0} magic damage.'),
    on: { fury: (S, m, f, v) => { if (S.roll(30)) S.hurt(m, f, v[0], 'magic', 'art242'); } } },
  { id: 'art243', school: 'fury', r: 2, name: tr('Жар под кожей', 'Heat Beneath the Skin'), v: [[80, 160, 320], [30, 60, 120]],
    d: tr('В начале боя получаете {0} пыла и ещё {1} постоянного пыла.', 'At the start of combat, gain {0} Fury and an additional {1} permanent Fury.'),
    on: { start: (S, m, f, v) => {
      m.permFury += v[1]; m.fury += v[1];
      S.apply(m, f, 'fury', v[0], 'art243');
    } } },
  { id: 'art244', school: 'fury', r: 3, name: tr('Неугасимый костёр', 'Undying Flame'), v: [],
    d: tr('Каждую секунду получаете 40 пыла и на 3 с зажигаете костёр. Он превращает 25% угасающего пыла в постоянный и снижает магический урон на 1% за каждые 50 пыла, до 18%.', 'Every second, gain 40 Fury and light a bonfire for 3 s. It converts 25% of decaying Fury into permanent Fury and reduces incoming magic damage by 1% per 50 Fury, up to 18%.'),
    on: {
      tick: every(1, (S, m, f, v, t) => {
        t.until = S.time + 3;
        S.apply(m, f, 'fury', 40, 'art244');
      }),
      furyDecay: (S, m, f, v, t, c) => {
        if (S.time < t.until) { m.permFury += c.amount * .25; m.fury += c.amount * .25; }
      },
      taking: (S, m, f, v, t, c) => {
        if (S.time < t.until && c.type === 'magic') c.n *= 1 - Math.min(18, Math.floor(m.fury / 50)) / 100;
      },
    } },
  { id: 'art245', school: 'fury', r: 3, name: tr('Гнев горнила', 'Wrath of the Crucible'), v: [],
    d: tr('Каждые 1,8 с наносите 180 магического урона и ещё 1 за каждую единицу вашего пыла.', 'Every 1.8 s, deal 180 magic damage plus 1 per point of Fury you have.'),
    on: { tick: every(1.8, (S, m, f) => S.hurt(m, f, 180 + m.fury, 'magic', 'art245')) } },
  { id: 'art246', school: 'fury', r: 3, name: tr('Второй рассвет', 'Second Dawn'), v: [],
    savePriority: -1,
    d: tr('При первой гибели на 3 с становитесь солнцем с 2400 здоровья и защитой от 18% урона. Вместо атак и коронных приёмов каждую секунду наносите 60% пыла магическим уроном. Выжив, сохраняете здоровье и получаете 500 пыла.', 'On your first death, become the sun for 3 s with 2400 health and 18% damage reduction. Instead of attacking or casting your ultimate, deal magic damage equal to 60% of your Fury every second. If you survive, keep your remaining health and gain 500 Fury.'),
    on: {
      lethal: (S, m, f, v, t) => {
        if (t.used) return;
        t.used = true; t.until = S.time + 3; t.next = S.time + 1; t.max = m.max;
        m.sun = t;
        m.hp = m.max = 2400;
        m.spinT = 0;
        m.noAttackUntil = Math.max(m.noAttackUntil, t.until);
        m.noUltUntil = Math.max(m.noUltUntil, t.until);
        S.interrupt(m);
        return true;
      },
      tick: (S, m, f, v, t) => {
        if (!t.until || S.time + 1e-8 < t.next) return;
        t.next += 1;
        S.hurt(m, f, m.fury * .6, 'magic', 'art246');
        if (t.until && S.time + 1e-8 >= t.until && !m.dead) {
          m.sun = null;
          t.until = 0; m.max = Math.max(t.max, m.hp);
          S.apply(m, f, 'fury', 500, 'art246');
        }
      },
    } },

  // Разлад
  { id: 'art261', school: 'chaos', r: 2, name: tr('Разлом стихий', 'Elemental Rift'), v: [[10, 20, 40]],
    d: tr('Нанося урон разладом, с шансом {0}% повышаете урон разлада на 20 до конца боя.', 'When you deal Chaos damage, you have a {0}% chance to increase Chaos damage by 20 for the rest of the battle.'),
    on: { chaosHit: (S, m, f, v) => { if (S.roll(v[0])) m.chaosDamage += 20; } } },
  { id: 'art262', school: 'chaos', r: 2, name: tr('Голод битвы', 'Battle Hunger'), v: [[10, 20, 40]],
    d: tr('Нанося урон, с шансом 25% получаете {0} очков разлада.', 'When you deal damage, you have a 25% chance to gain {0} Chaos points.'),
    on: { dealt: onDamage(25, 'chaos', 'art262') } },
  { id: 'art263', school: 'chaos', r: 2, name: tr('Венец разорения', 'Crown of Ruin'), v: [[15, 25, 40], [10, 12, 16]],
    d: tr('Урон разлада повышается на {0} и ещё на {1} за каждую победу.', 'Increase Chaos damage by {0}, plus {1} for each victory.'),
    stat: (m, v) => { m.chaosDamage += v[0] + m.wins * v[1]; } },
  { id: 'art265', school: 'chaos', r: 3, name: tr('Серп забвения', 'Sickle of Oblivion'), v: [],
    d: tr('Если после удара разлада у врага меньше 12% здоровья, наносите разладом урон в размере остатка здоровья. Перезарядка 2 с. Первое применение за бой навсегда повышает порог на 0,5 п. п.', 'If a Chaos strike leaves the enemy below 12% health, deal Chaos damage equal to their remaining health. Cooldown: 2 s. The first activation each battle permanently raises the threshold by 0.5 percentage points.'),
    on: { chaosHit: (S, m, f, v, t) => {
      if (S.time < t.cd || f.hp <= 0 || f.hp >= f.max * (.12 + (m.culls || 0) * .005)) return;
      t.cd = S.time + 2;
      if (!t.used) { t.used = true; m.culls = (m.culls || 0) + 1; }
      S.hurt(m, f, f.hp, 'chaos', 'art265');
    } } },
  { id: 'art266', school: 'chaos', r: 3, name: tr('Печать рока', 'Seal of Doom'), v: [],
    d: tr('В начале боя получаете 20 постоянных очков разлада. С шансом 20% сопротивляетесь эффектам вражеских школ.', 'Start combat with 20 permanent Chaos points. You have a 20% chance to resist enemy school effects.'),
    stat: m => { m.sectRes += 20; },
    on: { start: (S, m) => { m.permChaos += 20; m.chaos += 20; } } },
  { id: 'art267', school: 'chaos', r: 3, name: tr('Пульс полуночи', 'Midnight Pulse'), v: [],
    d: tr('Каждый раз получаете на 2 очка разлада больше. Удар разлада крадёт 40% текущих очков разлада врага.', 'Gain 2 extra Chaos points each time you gain Chaos. Chaos strikes steal 40% of the enemy’s current Chaos points.'),
    stat: m => { m.chaosBonus += 2; },
    on: { chaosHit: (S, m, f, v, t) => {
      if (t.busy) return;
      const stolen = Math.min(f.chaos - f.permChaos, f.chaos * .4);
      if (stolen <= 0) return;
      t.busy = true;
      f.chaos -= stolen;
      S.apply(m, f, 'chaos', stolen, 'art267');
      t.busy = false;
    } } },
];
