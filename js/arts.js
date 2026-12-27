// Период отсчитывается от начала боя, а не от первого доступного кадра.
function pulse(S, t, period) {
  t.next ??= period;
  if (S.time + 1e-8 < t.next) return false;
  t.next += period;
  return true;
}

function healthPeriod(m, seconds) {
  return seconds - m.healthInterval;
}

function opening(key) {
  return {
    start(S, m, f, v, t) { m[key] += v[1]; t.extra = v[1]; },
    tick(S, m, f, v, t) {
      if (t.extra && S.time + 1e-8 >= 5) { m[key] -= t.extra; t.extra = 0; }
    },
  };
}

function trance(S, m, f, v, t) {
  if (!t.until && m.hp < m.max * .5) {
    t.until = S.time + 3;
    m.leech += 40; m.asPct += 60; m.leechSources.art21 += 40;
  } else if (S.time >= t.until && !t.ended) {
    t.ended = true;
    m.leech -= 40; m.asPct -= 60; m.leechSources.art21 -= 40;
  }
}

function respite(S, m, f, v, t) {
  if (!t.until && m.hp > 0 && m.hp <= m.max * .18) {
    t.until = S.time + 1.5;
    t.balance = 0;
  } else if (S.time >= t.until && !t.ended) {
    t.ended = true;
    if (t.balance > 0) S.heal(m, t.balance, 'art99');
    if (t.balance < 0) S.hurt(f, m, -t.balance, 'pure', 'art99');
  }
}

function reversal(S, m, f, v, t) {
  if (t.used || m.hp <= 0 || m.hp >= m.max * .4) return;
  t.used = true;
  if (t.total) {
    S.heal(m, t.total * .3, 'art102');
    S.hurt(m, f, t.total * .4, 'lost', 'art102');
  }
}

function manaFlow(S, m, f, v, t) {
  const bonus = Math.floor(Math.max(0, m.ultPct) / 10) * v[0];
  m.manaRegen += bonus - (t.bonus || 0);
  t.bonus = bonus;
}

function stormCharge(S, m, f, v, t) {
  t.charges = (t.charges || 0) + 1;
  m.ultPct += 10;
}

function breakthrough(S, m, f, v, t) {
  if (!t.until && m.hp > 0 && m.hp < m.max * .7) {
    m.silenceImmuneUntil = t.until = S.time + 2.5;
    m.silT = 0;
    S.forceUlt(m, f);
  }
  if (S.time < t.until) m.silT = 0;
}

export const ARTS = [
  // Атака
  { id: 'art16', school: 'attack', r: 2, name: 'Зарубки на стали', v: [[4, 8, 16]], d: 'Каждое попадание усиливает следующие атаки на {0}%. До 5 раз.',
    on: {
      attack(S, m, f, v, t, c) { c.mul += (t.n || 0) * v[0] / 100; },
      hit(S, m, f, v, t) { t.n = Math.min(5, (t.n || 0) + 1); },
    } },
  { id: 'art17', school: 'attack', r: 2, name: 'Разгон маховика', v: [[3, 6, 12]], d: 'Каждое попадание даёт +10 скорости атаки. До {0} раз.',
    on: { hit(S, m, f, v, t) {
      if ((t.n || 0) < v[0]) { t.n = (t.n || 0) + 1; m.asPct += 10; }
    } } },
  { id: 'art18', school: 'attack', r: 2, name: 'Ответный выпад', v: [[1.8, 1.4, .6]], d: 'Получив урон, немедленно атакуете в ответ. Не чаще раза в {0} с.',
    on: { damaged(S, m, f, v, t, c) {
      if (c.dmg <= 0 || S.time + 1e-8 < t.cd || m.hp <= 0) return;
      t.cd = S.time + v[0];
      S.strike(m, f, 1, 'art18');
    } } },
  { id: 'art19', school: 'attack', r: 3, name: 'Второй клинок', v: [], d: 'После попадания с шансом 35% наносите ещё один удар.',
    on: { hit(S, m, f, v, t, c) { if (!c.echo && S.roll(35)) S.strike(m, f, 1, 'art19', true); } } },
  { id: 'art20', school: 'attack', r: 3, name: 'Клятва за гранью', v: [], d: '+25% атаки. После смерти дух с 50% здоровья ещё 2,2 с сражается только обычными ударами.',
    stat(m) { m.atkPct += 25; },
    on: {
      lethal(S, m, f, v, t) {
        if (t.until) return false;
        m.hp = m.max * .5;
        m.swing = null; m.spinT = 0;
        m.onlyAttackUntil = t.until = S.time + 2.2;
        return true;
      },
      tick(S, m, f, v, t) {
        if (S.time + 1e-8 >= t.until) { t.until = Infinity; m.hp = 0; S.die(m, f); }
      },
    } },
  { id: 'art21', school: 'attack', r: 3, name: 'Алый ритм', v: [], d: 'Интервал атак короче на 0,1 с. +30% вампиризма. Впервые ниже 50% здоровья: ещё +40% вампиризма и +60 скорости атаки на 3 с.',
    stat(m) { m.attackInterval -= .1; m.leech += 30; }, on: { damaged: trance, tick: trance } },

  // Уклонение
  { id: 'art36', school: 'evasion', r: 2, name: 'Между искр', v: [[25, 40, 70]], d: 'Можно уклоняться от магии и хаоса с шансом в {0}% от обычного шанса уклонения.',
    stat(m, v) { m.magicEvade += v[0]; } },
  { id: 'art37', school: 'evasion', r: 2, name: 'Долг тени', v: [[12, 24, 48]], d: 'При уклонении враг теряет здоровье в размере {0}% предотвращённого урона.',
    on: { dodge(S, m, f, v, t, c) { S.hurt(m, f, c.prevented * v[0] / 100, 'lost', 'art37'); } } },
  { id: 'art38', school: 'evasion', r: 2, name: 'Шаг над росой', v: [[5, 8, 14], [2, 4, 8]], d: '+{0} уклонения. В первые 5 с боя ещё +{1}.',
    stat(m, v) { m.dodge += v[0]; }, on: opening('dodge') },
  { id: 'art39', school: 'evasion', r: 3, name: 'Осколок зеркала', v: [], d: 'При уклонении с шансом 50% отражаете входящий урон магией. Отражение нельзя отразить снова.',
    on: { dodge(S, m, f, v, t, c) {
      if (c.src !== 'art39' && S.roll(50)) S.hurt(m, f, c.dmg + c.prevented, 'magic', 'art39');
    } } },
  { id: 'art40', school: 'evasion', r: 3, name: 'Облик дыма', v: [], d: 'При получении урона с шансом 6% плюс пятая часть шанса уклонения становитесь неуязвимы на 0,2 с. Перезарядка 0,5 с.',
    on: { taking(S, m, f, v, t, c) {
      if (S.time + 1e-8 < t.cd || !S.roll(6 + m.dodge * .2)) return;
      t.cd = S.time + .5;
      m.invT = Math.max(m.invT, .2);
      c.n = 0;
    } } },
  { id: 'art41', school: 'evasion', r: 3, name: 'Колючая вуаль', v: [], d: 'Уклонение гасит ещё 20% урона. При неудаче с шансом 70% враг теряет 40 здоровья плюс 75% полученного урона × шанс уклонения.',
    stat(m) { m.evadePower += 20; },
    on: { damaged(S, m, f, v, t, c) {
      const eligible = c.type === 'phys' || (m.magicEvade > 0 && (c.type === 'magic' || c.type === 'chaos'));
      if (eligible && !c.evaded && S.roll(70)) S.hurt(m, f, 40 + c.dmg * .75 * m.dodge / 100, 'lost', 'art41');
    } } },

  // Критический удар
  { id: 'art56', school: 'crit', r: 2, name: 'Искра разлома', v: [[25, 40, 70]], d: 'Магия может нанести критический урон с шансом в {0}% от обычного шанса крита.',
    stat(m, v) { m.magicCrit += v[0]; } },
  { id: 'art57', school: 'crit', r: 2, name: 'Острый скол', v: [[25, 50, 100]], d: 'Каждый крит отнимает у врага ещё {0} здоровья.',
    on: { crit(S, m, f, v) { S.hurt(m, f, v[0], 'lost', 'art57'); } } },
  { id: 'art58', school: 'crit', r: 2, name: 'Глаз охотника', v: [[5, 8, 14], [2, 4, 8]], d: '+{0} к шансу крита. В первые 5 с боя ещё +{1}.',
    stat(m, v) { m.crit += v[0]; }, on: opening('crit') },
  { id: 'art59', school: 'crit', r: 3, name: 'Глубокая трещина', v: [], d: 'При крите с шансом 60% враг теряет ещё 80% урона крита в виде здоровья.',
    on: { crit(S, m, f, v, t, c) { if (S.roll(60)) S.hurt(m, f, c.dmg * .8, 'lost', 'art59'); } } },
  { id: 'art60', school: 'crit', r: 3, name: 'Три метки', v: [], d: '+80% критического урона. Шанс крита повышен до 100% до третьего крита.',
    stat(m) { m.critMul += 80; },
    on: {
      start(S, m, f, v, t) { t.extra = Math.max(0, 100 - m.crit); m.crit += t.extra; t.left = 3; },
      tick(S, m, f, v, t) {
        if (t.left > 0 && m.crit < 100) { t.extra += 100 - m.crit; m.crit = 100; }
      },
      crit(S, m, f, v, t) { if (--t.left === 0) m.crit -= t.extra; },
    } },
  { id: 'art61', school: 'crit', r: 3, name: 'Сбитый шаг', v: [], d: 'Крит отнимает 5% текущего здоровья и оглушает на 0,6 с. В это время уклонение врага гасит на 40% меньше урона. Перезарядка 1,5 с.',
    on: {
      crit(S, m, f, v, t) {
        if (S.time + 1e-8 < t.cd) return;
        t.cd = S.time + 1.5;
        const duration = S.stun(m, f, .6);
        if (duration > 0) { t.until = S.time + duration; f.evadePower -= 40; }
        S.hurt(m, f, f.hp * .05, 'lost', 'art61');
      },
      tick(S, m, f, v, t) {
        if (t.until && (S.time + 1e-8 >= t.until || f.stunT <= 0)) { f.evadePower += 40; t.until = 0; }
      },
    } },

  // Здоровье
  { id: 'art76', school: 'health', r: 2, name: 'Гул сердца', v: [[1, 2, 4]], d: 'Каждые 1,2 с наносите физический урон в размере {0}% своего макс. здоровья.',
    on: { tick(S, m, f, v, t) {
      if (pulse(S, t, healthPeriod(m, 1.2))) S.hurt(m, f, m.max * v[0] / 100, 'phys', 'art76');
    } } },
  { id: 'art77', school: 'health', r: 2, name: 'Закалка шрамами', v: [[1, 1.5, 2], [8, 12, 16]], d: 'За каждые 800 недостающего здоровья получаете на {0}% меньше урона, вплоть до {1}%.',
    on: { taking(S, m, f, v, t, c) {
      const missing = S.time < m.maxHealthScalingUntil ? m.max : m.max - m.hp;
      c.n *= 1 - Math.min(v[1], Math.floor(missing / 800) * v[0]) / 100;
    } } },
  { id: 'art78', school: 'health', r: 2, name: 'Сердце тура', v: [[15, 20, 30]], d: '+{0}% максимального здоровья.',
    stat(m, v) { m.hpPct += v[0]; } },
  { id: 'art79', school: 'health', r: 3, name: 'Утренняя звезда', v: [], d: 'Раз за бой после смерти возрождаетесь с 40% здоровья и снимаете все ослабления.',
    on: { lethal(S, m, f, v, t) {
      if (t.used) return false;
      t.used = true;
      S.cleanse(m);
      m.hp = m.max * .4;
      return true;
    } } },
  { id: 'art80', school: 'health', r: 3, name: 'Поступь великана', v: [], d: 'Каждые 2 с наносите магический урон в размере 6% своего макс. здоровья. Первые 5 раз добавляете по 200 к макс. здоровью.',
    on: { tick(S, m, f, v, t) {
      if (!pulse(S, t, healthPeriod(m, 2))) return;
      S.hurt(m, f, m.max * .06, 'magic', 'art80');
      if ((t.n || 0) < 5 && !m.dead) { t.n = (t.n || 0) + 1; m.max += 200; m.hp += 200; }
    } } },
  { id: 'art81', school: 'health', r: 3, name: 'Полная чаша', v: [], d: '+800 здоровья. Первые 8 с приёмы школы здоровья зависят от максимального здоровья вместо недостающего.',
    stat(m) { m.max += 800; m.maxHealthScalingUntil = 8; } },

  // Исцеление
  { id: 'art96', school: 'healing', r: 2, name: 'Лунный отблеск', v: [[50, 100, 200]], d: 'Каждое исцеление с шансом 25% наносит врагу {0} магического урона.',
    on: { heal(S, m, f, v) { if (S.roll(25)) S.hurt(m, f, v[0], 'magic', 'art96'); } } },
  { id: 'art97', school: 'healing', r: 2, name: 'Камень жизни', v: [[50, 100, 200]], d: 'За каждые 400 ед. исцеления наносите {0} физического урона.',
    on: { heal(S, m, f, v, t, c) {
      t.pool = (t.pool || 0) + c.amount;
      if (t.busy) return;
      t.busy = true;
      const hits = Math.floor(t.pool / 400);
      t.pool -= hits * 400;
      for (let i = 0; i < hits && !S.over; i++) S.hurt(m, f, v[0], 'phys', 'art97');
      t.busy = false;
    } } },
  { id: 'art98', school: 'healing', r: 2, name: 'Живой родник', v: [[35, 80, 160], [4, 6, 10]], d: 'Каждые 0,8 с восстанавливаете {0} здоровья. Каждое исцеление сильнее на {1}.',
    stat(m, v) { m.healFlat += v[1]; },
    on: { tick(S, m, f, v, t) { if (pulse(S, t, .8)) S.heal(m, v[0], 'art98'); } } },
  { id: 'art99', school: 'healing', r: 3, name: 'Час взаймы', v: [], d: 'Впервые при 18% здоровья или ниже на 1,5 с откладываете урон и исцеление. При расчёте исцеление удваивается.',
    on: {
      damaged: respite, tick: respite,
      taking(S, m, f, v, t, c) { if (S.time < t.until) { t.balance -= c.n; c.n = 0; } },
      beforeHeal(S, m, f, v, t, c) { if (S.time < t.until) { t.balance += c.amount * 2; c.amount = 0; } },
    } },
  { id: 'art100', school: 'healing', r: 3, name: 'Терновый венец', v: [], d: 'Каждую секунду наносите магический урон в размере 40% исцеления за эту секунду. Шанс повторить исцеление — 20%.',
    on: {
      heal(S, m, f, v, t, c) {
        t.pool = (t.pool || 0) + c.amount;
        if (c.src !== 'art100' && S.roll(20)) S.heal(m, c.amount, 'art100');
      },
      tick(S, m, f, v, t) {
        if (!pulse(S, t, 1) || !t.pool) return;
        const damage = t.pool * .4;
        t.pool = 0;
        S.hurt(m, f, damage, 'magic', 'art100');
      },
    } },
  { id: 'art102', school: 'healing', r: 3, name: 'Весы судьбы', v: [], d: 'Раз в 2 с следующий удар вытягивает 40% накопленного исцеления. Ниже 40% здоровья эффект сменяется разовым лечением на 30% всего исцеления, а враг теряет 40% этой суммы.',
    on: {
      heal(S, m, f, v, t, c) { if (!t.used) t.total = (t.total || 0) + c.amount; },
      damaged: reversal,
      tick(S, m, f, v, t) {
        reversal(S, m, f, v, t);
        if (!t.used && pulse(S, t, 2)) t.ready = true;
      },
      hit(S, m, f, v, t) {
        if (t.used || !t.ready) return;
        t.ready = false;
        if (t.total) S.hurt(m, f, t.total * .4, 'pure', 'art102');
      },
    } },

  // Коронный приём
  { id: 'art117', school: 'ultimate', r: 2, name: 'Обратное течение', v: [[10, 20, 40]], d: 'После коронного приёма возвращаете {0}% маны.',
    on: { ult(S, m, f, v) { m.energy += v[0]; } } },
  { id: 'art118', school: 'ultimate', r: 2, name: 'Синий разряд', v: [[100, 200, 400]], d: 'Коронный приём мгновенно наносит ещё {0} магического урона.',
    on: { ult(S, m, f, v) { S.hurt(m, f, v[0], 'magic', 'art118'); } } },
  { id: 'art119', school: 'ultimate', r: 2, name: 'Спираль маны', v: [[.4, .8, 1.6]], d: 'Каждые 10% усиления коронного приёма добавляют {0} к базовому восстановлению маны в секунду.',
    on: { ready: manaFlow, tick: manaFlow } },
  { id: 'art120', school: 'ultimate', r: 3, name: 'Первое слово', v: [], d: 'В самом начале боя сразу применяете коронный приём.',
    on: { ready(S, m, f) { S.forceUlt(m, f); } } },
  { id: 'art121', school: 'ultimate', r: 3, name: 'Грозовой свод', v: [], d: 'В начале боя и при каждом коронном приёме получаете заряд. Каждый заряд усиливает коронный приём на 10% и наносит 20 магического урона в секунду.',
    on: {
      start: stormCharge, ult: stormCharge,
      tick(S, m, f, v, t) { if (pulse(S, t, 1)) S.hurt(m, f, 20 * t.charges, 'magic', 'art121'); },
    } },
  { id: 'art122', school: 'ultimate', r: 3, name: 'Глас бури', v: [], d: 'Впервые ниже 70% здоровья применяете коронный приём со всеми эффектами школы и получаете иммунитет к безмолвию на 2,5 с.',
    on: { damaged: breakthrough, tick: breakthrough } },
];
