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
  { id: 'art138', school: 'poison', r: 2, name: 'Едкая чешуя', v: [[8, 16, 32]],
    d: 'Получая урон, с шансом 30% накладываете на врага {0} яда.',
    on: { damaged: onDamage(30, 'poison', 'art138') } },
  { id: 'art139', school: 'poison', r: 2, name: 'Кубок с цикутой', v: [[100, 200, 400]],
    d: 'В начале боя накладываете на врага {0} яда.',
    on: { start: (S, m, f, v) => { S.apply(m, f, 'poison', v[0], 'art139'); } } },
  { id: 'art140', school: 'poison', r: 2, name: 'Зуб гадюки', v: [[8, 16, 32]],
    d: 'Нанося урон, с шансом 30% накладываете {0} яда.',
    on: { dealt: onDamage(30, 'poison', 'art140') } },
  { id: 'art141', school: 'poison', r: 3, name: 'Чумной колокол', v: [],
    d: 'Когда здоровье впервые падает ниже 40%, накладываете 400 яда. Яд сразу наносит урон.',
    on: { damaged: below(.4, (S, m, f) => {
      S.apply(m, f, 'poison', 400, 'art141');
      S.poisonTick(m, f);
    }) } },
  { id: 'art142', school: 'poison', r: 3, name: 'Вечный паслён', v: [],
    d: 'Интервал между срабатываниями яда короче на 0,2 с. С шансом 30% яд не ослабевает после срабатывания.',
    stat: m => { m.poisonInterval -= .2; m.keepPoison += 30; } },
  { id: 'art143', school: 'poison', r: 3, name: 'Лихорадочная линька', v: [],
    d: 'Ваш яд наносит на 40 урона больше. Каждую секунду враг получает 20% базового урона яда на вас.',
    on: {
      dealing: (S, m, f, v, t, c) => { if (c.src === 'poison') c.n += 40; },
      tick: every(1, (S, m, f) => { if (m.poisonS > 0) S.hurt(m, f, effectivePoison(m.poisonS) * .2, 'dot', 'art143'); }),
    } },

  // Стужа
  { id: 'art160', school: 'frost', r: 2, name: 'Треск ледника', v: [[30, 60, 120]],
    d: 'Накладывая иней, с шансом 30% наносите {0} магического урона.',
    on: { frost: (S, m, f, v) => { if (S.roll(30)) S.hurt(m, f, v[0], 'magic', 'art160'); } } },
  { id: 'art161', school: 'frost', r: 2, name: 'Иней на латах', v: [[20, 28, 44]],
    d: 'Получая урон, с шансом 25% накладываете {0} инея.',
    on: { damaged: onDamage(25, 'frost', 'art161') } },
  { id: 'art162', school: 'frost', r: 2, name: 'Дыхание тундры', v: [[80, 160, 320], [30, 60, 120]],
    d: 'В начале боя накладываете {0} инея и ещё {1} постоянного инея.',
    on: { start: (S, m, f, v) => {
      f.permFrost += v[1]; f.frost += v[1];
      S.apply(m, f, 'frost', v[0], 'art162');
    } } },
  { id: 'art163', school: 'frost', r: 3, name: 'Полярное кольцо', v: [],
    d: 'Каждые 1,8 с наносите 180 магического урона и ещё 1 за каждую единицу инея на враге.',
    on: { tick: every(1.8, (S, m, f) => S.hurt(m, f, 180 + f.frost, 'magic', 'art163')) } },
  { id: 'art164', school: 'frost', r: 3, name: 'Ледяная темница', v: [],
    d: 'В начале боя оглушаете врага на 1,2 с. В это время каждые 0,3 с наносите 80 магического урона и накладываете 20 инея.',
    on: {
      start: (S, m, f) => { S.stun(m, f, 1.2, 'ice'); },
      tick: every(.3, (S, m, f) => {
        if (S.time > 1.2 + 1e-8) return;
        S.hurt(m, f, 80, 'magic', 'art164');
        S.apply(m, f, 'frost', 20, 'art164');
      }),
    } },
  { id: 'art165', school: 'frost', r: 3, name: 'Колыбель метели', v: [],
    d: 'Когда здоровье впервые падает ниже 25%, на 3 с снижаете входящий физический урон на 70%, а таяние инея — на 30%. Каждые 0,5 с лечитесь на 120 + 40% инея на враге и накладываете 48 инея.',
    on: {
      damaged: below(.25, (S, m, f, v, t) => {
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
  { id: 'art180', school: 'shield', r: 2, name: 'Кованая клятва', v: [[10, 20, 40]],
    d: 'Получаете {0} постоянного заслона.',
    stat: (m, v) => { m.permBarrier += v[0]; } },
  { id: 'art181', school: 'shield', r: 2, name: 'Удар умбоном', v: [[40, 80, 160]],
    d: 'Получая заслон, с шансом 25% наносите {0} физического урона.',
    on: { barrier: (S, m, f, v) => { if (S.roll(25)) S.hurt(m, f, v[0], 'phys', 'art181'); } } },
  { id: 'art182', school: 'shield', r: 2, name: 'Панцирь глубин', v: [[12, 20, 36]],
    d: 'Получив больше 80 урона за раз, получаете {0} заслона.',
    on: { damaged: (S, m, f, v, t, c) => { if (c.dmg > 80) S.apply(m, f, 'barrier', v[0], 'art182'); } } },
  { id: 'art183', school: 'shield', r: 3, name: 'Несокрушимый рубеж', v: [],
    d: 'Раз за бой переживаете смертельный удар с 1 ед. здоровья и получаете 1200 заслона. На 1,8 с заслон поглощает любой урон и слабеет лишь раз в 0,6 с.',
    on: {
      lethal: (S, m, f, v, t) => {
        if (t.used) return;
        t.used = true; m.hp = 1; m.potentUntil = S.time + 1.8; t.next = S.time + .6;
        S.apply(m, f, 'barrier', 1200, 'art183');
        return true;
      },
      taking: (S, m, f, v, t, c) => {
        if (S.time < m.potentUntil && (c.type === 'pure' || c.type === 'chaos')) c.n = Math.max(0, c.n - m.barrier - m.permBarrier);
      },
      tick: (S, m, f, v, t) => {
        if (!t.used || t.next > m.potentUntil + 1e-8 || S.time + 1e-8 < t.next) return;
        t.next += .6;
        const amount = m.barrier * .3;
        m.barrier -= amount;
        if (amount) S.call('barrierLost', m, f, { amount });
      },
    } },
  { id: 'art184', school: 'shield', r: 3, name: 'Зеркало бездны', v: [],
    d: 'Получаете на 20% меньше отрицательных эффектов. За каждые 200 потерянного заслона снимаете по 10 единиц ослаблений и наносите 200 чистого урона.',
    stat: m => { m.debuffRes += 20; },
    on: { barrierLost: perStacks(200, (S, m, f) => {
      m.frost = Math.max(m.permFrost, m.frost - 10);
      for (const key of ['injury', 'poisonS', 'burnS', 'bleed']) m[key] = Math.max(0, m[key] - 10);
      S.hurt(m, f, 200, 'pure', 'art184');
    }) } },
  { id: 'art185', school: 'shield', r: 3, name: 'Громовой отлив', v: [],
    d: 'Каждые 1,8 с наносите магический урон в размере 60% заслона, потерянного за это время, и возвращаете 20% потерь.',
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
  { id: 'art201', school: 'injury', r: 2, name: 'Изъян в доспехе', v: [[10, 20, 40]],
    d: 'Враг получает {0} постоянной уязвимости.',
    on: { start: (S, m, f, v) => { f.permInjury += v[0]; } } },
  { id: 'art202', school: 'injury', r: 2, name: 'Песочные язвы', v: [[2, 4, 8]],
    d: 'Каждую секунду накладываете {0} уязвимости за каждую прошедшую секунду боя.',
    on: { tick: every(1, (S, m, f, v) => S.apply(m, f, 'injury', Math.floor(S.time + 1e-8) * v[0], 'art202')) } },
  { id: 'art203', school: 'injury', r: 2, name: 'Жатва боли', v: [[30, 60, 120]],
    d: 'За каждые 120 наложенной уязвимости наносите {0} магического урона.',
    on: { injury: perStacks(120, (S, m, f, v) => S.hurt(m, f, v[0], 'magic', 'art203')) } },
  { id: 'art204', school: 'injury', r: 3, name: 'Клеймо сумерек', v: [],
    d: 'Каждые 1,2 с наносите 50 магического урона и накладываете 10 постоянной уязвимости.',
    on: { tick: every(1.2, (S, m, f) => {
      S.hurt(m, f, 50, 'magic', 'art204');
      f.permInjury += 10;
    }) } },
  { id: 'art205', school: 'injury', r: 3, name: 'Ловчая петля', v: [],
    d: 'В начале боя накладываете 400 уязвимости. С шансом 15% уязвимость не слабеет от урона.',
    stat: m => { m.keepInjury += 15; },
    on: { start: (S, m, f) => { S.apply(m, f, 'injury', 400, 'art205'); } } },
  { id: 'art206', school: 'injury', r: 3, name: 'Ответное проклятие', v: [],
    d: 'Получая урон, с шансом 21% накладываете 30 уязвимости.',
    on: { damaged: onDamage(21, 'injury', 'art206', 30) } },

  // Стражи
  { id: 'art221', school: 'ward', r: 2, name: 'Резервный дозор', v: [[300, 600, 1200]],
    d: 'Когда здоровье впервые падает ниже 50%, призываете стража с {0} здоровья.',
    on: { damaged: below(.5, (S, m, f, v) => S.summon(m, v[0] * (1 + .08 * m.bonus('ward')) * m.wardPower)) } },
  { id: 'art222', school: 'ward', r: 2, name: 'Стрелы дозора', v: [[60, 100, 180]],
    d: 'При срабатывании каждый страж дополнительно наносит {0} физического урона.',
    on: { wardTick: (S, m, f, v) => { S.hurt(m, f, v[0], 'phys', 'art222'); } } },
  { id: 'art223', school: 'ward', r: 2, name: 'Сердце хранителя', v: [[30, 45, 75]],
    d: 'Ваш запас здоровья увеличивается на {0}% начального здоровья первого стража.',
    on: { ready: (S, m, f, v) => {
      const bonus = m.firstWardHP * v[0] / 100;
      m.max += bonus; m.max0 += bonus; m.hp += bonus;
    } } },
  { id: 'art224', school: 'ward', r: 3, name: 'Последняя присяга', v: [],
    d: 'Вместо первой гибели забираете оставшееся здоровье самого крепкого стража. При гибели страж наносит магический урон: 500 + 85% его максимального здоровья.',
    on: {
      lethal: (S, m, f, v, t) => {
        if (t.used || !m.wards.length) return;
        const ward = m.wards.reduce((a, b) => a.hp >= b.hp ? a : b);
        if (ward.hp <= 0) return;
        t.used = true; m.hp = Math.min(m.max, ward.hp);
        m.wards.splice(m.wards.indexOf(ward), 1);
        return true;
      },
      wardDeath: (S, m, f, v, t, ward) => { S.hurt(m, f, 500 + ward.max * .85, 'magic', 'art224'); },
    } },
  { id: 'art225', school: 'ward', r: 3, name: 'Двойник часового', v: [],
    d: 'В начале боя призываете ещё одного стража с половиной здоровья первого.',
    on: { ready: (S, m) => { if (m.firstWardHP > 0) S.summon(m, m.firstWardHP / 2); } } },
  { id: 'art226', school: 'ward', r: 3, name: 'Нить единства', v: [],
    d: 'Нанося урон, с шансом 25% лечите стражей на 50. Лечение стражей наносит столько же чистого урона. Стражи срабатывают на 0,1 с чаще.',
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
  { id: 'art241', school: 'fury', r: 2, name: 'Призрак мести', v: [[20, 28, 44]],
    d: 'Получая урон, с шансом 25% накапливаете {0} пыла.',
    on: { damaged: onDamage(25, 'fury', 'art241') } },
  { id: 'art242', school: 'fury', r: 2, name: 'Огненный плевок', v: [[30, 60, 120]],
    d: 'Получая пыл, с шансом 30% наносите {0} магического урона.',
    on: { fury: (S, m, f, v) => { if (S.roll(30)) S.hurt(m, f, v[0], 'magic', 'art242'); } } },
  { id: 'art243', school: 'fury', r: 2, name: 'Жар под кожей', v: [[80, 160, 320], [30, 60, 120]],
    d: 'В начале боя получаете {0} пыла и ещё {1} постоянного пыла.',
    on: { start: (S, m, f, v) => {
      m.permFury += v[1]; m.fury += v[1];
      S.apply(m, f, 'fury', v[0], 'art243');
    } } },
  { id: 'art244', school: 'fury', r: 3, name: 'Неугасимый костёр', v: [],
    d: 'Каждую секунду получаете 40 пыла и на 3 с зажигаете костёр. Он превращает 25% угасающего пыла в постоянный и снижает магический урон на 1% за каждые 50 пыла, до 18%.',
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
  { id: 'art245', school: 'fury', r: 3, name: 'Гнев горнила', v: [],
    d: 'Каждые 1,8 с наносите 180 магического урона и ещё 1 за каждую единицу вашего пыла.',
    on: { tick: every(1.8, (S, m, f) => S.hurt(m, f, 180 + m.fury, 'magic', 'art245')) } },
  { id: 'art246', school: 'fury', r: 3, name: 'Второй рассвет', v: [],
    d: 'При первой гибели на 3 с становитесь солнцем с 2400 здоровья и защитой от 18% урона. Вместо атак и коронных приёмов каждую секунду наносите 60% пыла магическим уроном. Выжив, сохраняете здоровье и получаете 500 пыла.',
    on: {
      lethal: (S, m, f, v, t) => {
        if (t.used) return;
        t.used = true; t.until = S.time + 3; t.next = S.time + 1; t.max = m.max;
        m.hp = m.max = 2400;
        m.noAttackUntil = Math.max(m.noAttackUntil, t.until);
        m.noUltUntil = Math.max(m.noUltUntil, t.until);
        S.interrupt(m);
        return true;
      },
      taking: (S, m, f, v, t, c) => { if (S.time < t.until) c.n *= .82; },
      tick: (S, m, f, v, t) => {
        if (!t.until || S.time + 1e-8 < t.next) return;
        t.next += 1;
        S.hurt(m, f, m.fury * .6, 'magic', 'art246');
        if (S.time + 1e-8 >= t.until && !m.dead) {
          t.until = 0; m.max = Math.max(t.max, m.hp);
          S.apply(m, f, 'fury', 500, 'art246');
        }
      },
    } },

  // Разлад
  { id: 'art261', school: 'chaos', r: 2, name: 'Разлом стихий', v: [[10, 20, 40]],
    d: 'Нанося урон разладом, с шансом {0}% повышаете урон разлада на 20 до конца боя.',
    on: { chaosHit: (S, m, f, v) => { if (S.roll(v[0])) m.chaosDamage += 20; } } },
  { id: 'art262', school: 'chaos', r: 2, name: 'Голод битвы', v: [[10, 20, 40]],
    d: 'Нанося урон, с шансом 25% получаете {0} очков разлада.',
    on: { dealt: onDamage(25, 'chaos', 'art262') } },
  { id: 'art263', school: 'chaos', r: 2, name: 'Венец разорения', v: [[15, 25, 40], [10, 12, 16]],
    d: 'Урон разлада повышается на {0} и ещё на {1} за каждую победу.',
    stat: (m, v) => { m.chaosDamage += v[0] + m.wins * v[1]; } },
  { id: 'art265', school: 'chaos', r: 3, name: 'Серп забвения', v: [],
    d: 'Если после удара разлада у врага меньше 12% здоровья, наносите разладом урон в размере остатка здоровья. Перезарядка 2 с. Первое применение за бой навсегда повышает порог на 0,5 п. п.',
    on: { chaosHit: (S, m, f, v, t) => {
      if (S.time < t.cd || f.hp <= 0 || f.hp >= f.max * (.12 + (m.culls || 0) * .005)) return;
      t.cd = S.time + 2;
      if (!t.used) { t.used = true; m.culls = (m.culls || 0) + 1; }
      S.hurt(m, f, f.hp, 'chaos', 'art265');
    } } },
  { id: 'art266', school: 'chaos', r: 3, name: 'Печать рока', v: [],
    d: 'В начале боя получаете 20 постоянных очков разлада. С шансом 20% сопротивляетесь эффектам вражеских школ.',
    stat: m => { m.sectRes += 20; },
    on: { start: (S, m) => { m.permChaos += 20; m.chaos += 20; } } },
  { id: 'art267', school: 'chaos', r: 3, name: 'Пульс полуночи', v: [],
    d: 'Каждый раз получаете на 2 очка разлада больше. Удар разлада крадёт 40% текущих очков разлада врага.',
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
