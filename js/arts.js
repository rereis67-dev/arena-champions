import { tr } from './i18n.js';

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
  { id: 'art16', school: 'attack', r: 2, name: tr('Зарубки на стали', 'Notches in Steel'), v: [[4, 8, 16]], d: tr('Каждое попадание усиливает следующие атаки на {0}%. До 5 раз.', 'Each hit increases the damage of subsequent attacks by {0}%. Stacks up to 5 times.'),
    on: {
      attack(S, m, f, v, t, c) { c.mul += (t.n || 0) * v[0] / 100; },
      hit(S, m, f, v, t) { t.n = Math.min(5, (t.n || 0) + 1); },
    } },
  { id: 'art17', school: 'attack', r: 2, name: tr('Разгон маховика', 'Spinning Flywheel'), v: [[3, 6, 12]], d: tr('Каждое попадание даёт +10 скорости атаки. До {0} раз.', 'Each hit grants +10 attack speed. Stacks up to {0} times.'),
    on: { hit(S, m, f, v, t) {
      if ((t.n || 0) < v[0]) { t.n = (t.n || 0) + 1; m.asPct += 10; }
    } } },
  { id: 'art18', school: 'attack', r: 2, name: tr('Ответный выпад', 'Riposte'), v: [[1.8, 1.4, .6]], d: tr('Получив урон, немедленно атакуете в ответ. Не чаще раза в {0} с.', 'Immediately counterattack when you take damage. Can trigger once every {0} s.'),
    on: { damaged(S, m, f, v, t, c) {
      if (c.dmg <= 0 || S.time + 1e-8 < t.cd || m.hp <= 0) return;
      t.cd = S.time + v[0];
      S.strike(m, f, 1, 'art18');
    } } },
  { id: 'art19', school: 'attack', r: 3, name: tr('Второй клинок', 'Second Blade'), v: [], d: tr('После попадания с шансом 35% наносите ещё один удар.', 'Each hit has a 35% chance to trigger an extra strike.'),
    on: { hit(S, m, f, v, t, c) { if (!c.echo && S.roll(35)) S.strike(m, f, 1, 'art19', true); } } },
  { id: 'art20', school: 'attack', r: 3, name: tr('Клятва за гранью', 'Oath Beyond Death'), v: [], d: tr('+25% атаки. После смерти дух с 50% здоровья ещё 2,2 с сражается только обычными ударами.', '+25% attack. On death, your spirit fights on for 2.2 s with 50% health, using only basic attacks.'),
    savePriority: -2,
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
  { id: 'art21', school: 'attack', r: 3, name: tr('Алый ритм', 'Crimson Rhythm'), v: [], d: tr('Интервал атак короче на 0,1 с. +30% вампиризма. Впервые ниже 50% здоровья: ещё +40% вампиризма и +60 скорости атаки на 3 с.', 'Attack interval reduced by 0.1 s. +30% lifesteal. The first time you drop below 50% health, gain an extra +40% lifesteal and +60 attack speed for 3 s.'),
    stat(m) { m.attackInterval -= .1; m.leech += 30; }, on: { damaged: trance, tick: trance } },

  // Уклонение
  { id: 'art36', school: 'evasion', r: 2, name: tr('Между искр', 'Between the Sparks'), v: [[25, 40, 70]], d: tr('Можно уклоняться от магии и хаоса с шансом в {0}% от обычного шанса уклонения.', 'You can dodge magic and Chaos damage at {0}% of your normal dodge chance.'),
    stat(m, v) { m.magicEvade += v[0]; } },
  { id: 'art37', school: 'evasion', r: 2, name: tr('Долг тени', 'Shadow’s Debt'), v: [[12, 24, 48]], d: tr('При уклонении враг теряет здоровье в размере {0}% предотвращённого урона.', 'When you dodge, the enemy loses health equal to {0}% of the damage prevented.'),
    on: { dodge(S, m, f, v, t, c) { S.hurt(m, f, c.prevented * v[0] / 100, 'lost', 'art37'); } } },
  { id: 'art38', school: 'evasion', r: 2, name: tr('Шаг над росой', 'Dewstep'), v: [[5, 8, 14], [2, 4, 8]], d: tr('+{0} уклонения. В первые 5 с боя ещё +{1}.', '+{0} dodge. Gain another +{1} for the first 5 s of combat.'),
    stat(m, v) { m.dodge += v[0]; }, on: opening('dodge') },
  { id: 'art39', school: 'evasion', r: 3, name: tr('Осколок зеркала', 'Mirror Shard'), v: [], d: tr('При уклонении с шансом 50% отражаете входящий урон магией. Отражение нельзя отразить снова.', 'When you dodge, you have a 50% chance to reflect incoming damage as magic damage. Reflected damage cannot be reflected again.'),
    on: { dodge(S, m, f, v, t, c) {
      if (c.src !== 'art39' && S.roll(50)) S.hurt(m, f, c.dmg + c.prevented, 'magic', 'art39');
    } } },
  { id: 'art40', school: 'evasion', r: 3, name: tr('Облик дыма', 'Smoke Form'), v: [], d: tr('При получении урона с шансом 6% плюс пятая часть шанса уклонения становитесь неуязвимы на 0,2 с. Перезарядка 0,5 с.', 'When you take damage, you have a chance to become invulnerable for 0.2 s. Chance: 6% plus one fifth of your dodge chance. Cooldown: 0.5 s.'),
    on: { taking(S, m, f, v, t, c) {
      if (S.time + 1e-8 < t.cd || !S.roll(6 + m.dodge * .2)) return;
      t.cd = S.time + .5;
      m.invT = Math.max(m.invT, .2);
      c.n = 0;
    } } },
  { id: 'art41', school: 'evasion', r: 3, name: tr('Колючая вуаль', 'Thorn Veil'), v: [], d: tr('Уклонение гасит ещё 20% урона. При неудаче с шансом 70% враг теряет 40 здоровья плюс 75% полученного урона × шанс уклонения.', 'Dodging prevents an extra 20% damage. If you fail to dodge, there is a 70% chance the enemy loses 40 health plus 75% of the damage taken × your dodge chance.'),
    stat(m) { m.evadePower += 20; },
    on: { damaged(S, m, f, v, t, c) {
      const eligible = c.type === 'phys' || (m.magicEvade > 0 && (c.type === 'magic' || c.type === 'chaos'));
      if (eligible && !c.evaded && S.roll(70)) S.hurt(m, f, 40 + c.dmg * .75 * m.dodge / 100, 'lost', 'art41');
    } } },

  // Критический удар
  { id: 'art56', school: 'crit', r: 2, name: tr('Искра разлома', 'Rift Spark'), v: [[25, 40, 70]], d: tr('Магия может нанести критический урон с шансом в {0}% от обычного шанса крита.', 'Magic damage can critically strike at {0}% of your normal crit chance.'),
    stat(m, v) { m.magicCrit += v[0]; } },
  { id: 'art57', school: 'crit', r: 2, name: tr('Острый скол', 'Razor Shard'), v: [[25, 50, 100]], d: tr('Каждый крит отнимает у врага ещё {0} здоровья.', 'Each crit makes the enemy lose an extra {0} health.'),
    on: { crit(S, m, f, v) { S.hurt(m, f, v[0], 'lost', 'art57'); } } },
  { id: 'art58', school: 'crit', r: 2, name: tr('Глаз охотника', 'Hunter’s Eye'), v: [[5, 8, 14], [2, 4, 8]], d: tr('+{0} к шансу крита. В первые 5 с боя ещё +{1}.', '+{0} crit chance. Gain another +{1} for the first 5 s of combat.'),
    stat(m, v) { m.crit += v[0]; }, on: opening('crit') },
  { id: 'art59', school: 'crit', r: 3, name: tr('Глубокая трещина', 'Deep Fissure'), v: [], d: tr('При крите с шансом 60% враг теряет ещё 80% урона крита в виде здоровья.', 'Each crit has a 60% chance to make the enemy lose additional health equal to 80% of the crit damage.'),
    on: { crit(S, m, f, v, t, c) { if (S.roll(60)) S.hurt(m, f, c.dmg * .8, 'lost', 'art59'); } } },
  { id: 'art60', school: 'crit', r: 3, name: tr('Три метки', 'Three Marks'), v: [], d: tr('+80% критического урона. Шанс крита повышен до 100% до третьего крита.', '+80% crit damage. Your crit chance is 100% until you land your third crit.'),
    stat(m) { m.critMul += 80; },
    on: {
      start(S, m, f, v, t) { t.extra = Math.max(0, 100 - m.crit); m.crit += t.extra; t.left = 3; },
      tick(S, m, f, v, t) {
        if (t.left > 0 && m.crit < 100) { t.extra += 100 - m.crit; m.crit = 100; }
      },
      crit(S, m, f, v, t) { if (--t.left === 0) m.crit -= t.extra; },
    } },
  { id: 'art61', school: 'crit', r: 3, name: tr('Сбитый шаг', 'Broken Stride'), v: [], d: tr('Крит отнимает 5% текущего здоровья и оглушает на 0,6 с. В это время уклонение врага гасит на 40% меньше урона. Перезарядка 1,5 с.', 'Crits cost the enemy 5% of their current health and stun them for 0.6 s. While stunned, their dodges prevent 40% less damage. Cooldown: 1.5 s.'),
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
  { id: 'art76', school: 'health', r: 2, name: tr('Гул сердца', 'Resounding Heart'), v: [[1, 2, 4]], d: tr('Каждые 1,2 с наносите физический урон в размере {0}% своего макс. здоровья.', 'Every 1.2 s, deal physical damage equal to {0}% of your max health.'),
    on: { tick(S, m, f, v, t) {
      if (pulse(S, t, healthPeriod(m, 1.2))) S.hurt(m, f, m.max * v[0] / 100, 'phys', 'art76');
    } } },
  { id: 'art77', school: 'health', r: 2, name: tr('Закалка шрамами', 'Scar-Hardened'), v: [[1, 1.5, 2], [8, 12, 16]], d: tr('За каждые 800 недостающего здоровья получаете на {0}% меньше урона, вплоть до {1}%.', 'Take {0}% less damage for every 800 missing health, up to {1}% less damage.'),
    on: { taking(S, m, f, v, t, c) {
      const missing = S.time < m.maxHealthScalingUntil ? m.max : m.max - m.hp;
      c.n *= 1 - Math.min(v[1], Math.floor(missing / 800) * v[0]) / 100;
    } } },
  { id: 'art78', school: 'health', r: 2, name: tr('Сердце тура', 'Heart of the Aurochs'), v: [[15, 20, 30]], d: tr('+{0}% максимального здоровья.', '+{0}% max health.'),
    stat(m, v) { m.hpPct += v[0]; } },
  { id: 'art79', school: 'health', r: 3, name: tr('Утренняя звезда', 'Morning Star'), v: [], d: tr('Раз за бой после смерти возрождаетесь с 40% здоровья и снимаете все ослабления.', 'Once per battle, revive with 40% health on death and remove all debuffs.'),
    on: { lethal(S, m, f, v, t) {
      if (t.used) return false;
      t.used = true;
      S.cleanse(m);
      m.hp = m.max * .4;
      return true;
    } } },
  { id: 'art80', school: 'health', r: 3, name: tr('Поступь великана', 'Giant’s Stride'), v: [], d: tr('Каждые 2 с наносите магический урон в размере 6% своего макс. здоровья. Первые 5 раз добавляете по 200 к макс. здоровью.', 'Every 2 s, deal magic damage equal to 6% of your max health. The first 5 times, also gain 200 max health each time.'),
    on: { tick(S, m, f, v, t) {
      if (!pulse(S, t, healthPeriod(m, 2))) return;
      S.hurt(m, f, m.max * .06, 'magic', 'art80');
      if ((t.n || 0) < 5 && !m.dead) { t.n = (t.n || 0) + 1; m.max += 200; m.hp += 200; }
    } } },
  { id: 'art81', school: 'health', r: 3, name: tr('Полная чаша', 'Brimming Chalice'), v: [], d: tr('+800 здоровья. Первые 8 с приёмы школы здоровья зависят от максимального здоровья вместо недостающего.', '+800 health. For the first 8 s, Health school spells scale with max health instead of missing health.'),
    stat(m) { m.max += 800; m.maxHealthScalingUntil = 8; } },

  // Исцеление
  { id: 'art96', school: 'healing', r: 2, name: tr('Лунный отблеск', 'Moonlit Glimmer'), v: [[50, 100, 200]], d: tr('Каждое исцеление с шансом 25% наносит врагу {0} магического урона.', 'Each heal has a 25% chance to deal {0} magic damage to the enemy.'),
    on: { heal(S, m, f, v) { if (S.roll(25)) S.hurt(m, f, v[0], 'magic', 'art96'); } } },
  { id: 'art97', school: 'healing', r: 2, name: tr('Камень жизни', 'Life Stone'), v: [[50, 100, 200]], d: tr('За каждые 400 ед. исцеления наносите {0} физического урона.', 'Deal {0} physical damage for every 400 health restored.'),
    on: { heal(S, m, f, v, t, c) {
      t.pool = (t.pool || 0) + c.amount;
      if (t.busy) return;
      t.busy = true;
      const hits = Math.floor(t.pool / 400);
      t.pool -= hits * 400;
      for (let i = 0; i < hits && !S.over; i++) S.hurt(m, f, v[0], 'phys', 'art97');
      t.busy = false;
    } } },
  { id: 'art98', school: 'healing', r: 2, name: tr('Живой родник', 'Living Spring'), v: [[35, 80, 160], [4, 6, 10]], d: tr('Каждые 0,8 с восстанавливаете {0} здоровья. Каждое исцеление сильнее на {1}.', 'Restore {0} health every 0.8 s. All heals restore {1} more health.'),
    stat(m, v) { m.healFlat += v[1]; },
    on: { tick(S, m, f, v, t) { if (pulse(S, t, .8)) S.heal(m, v[0], 'art98'); } } },
  { id: 'art99', school: 'healing', r: 3, name: tr('Час взаймы', 'Borrowed Time'), v: [], d: tr('Один раз за бой при 18% здоровья на 1,5 с откладываете урон и исцеление, включая часть удара ниже порога. При расчёте исцеление удваивается.', 'Once per battle, at 18% health, defer damage and healing for 1.5 s, including the part of the hit that would take you below the threshold. Deferred healing is doubled when applied.'),
    stat(m) { m.respite = { threshold: .18, duration: 1.5, balance: 0 }; } },
  { id: 'art100', school: 'healing', r: 3, name: tr('Терновый венец', 'Crown of Thorns'), v: [], d: tr('Каждую секунду наносите магический урон в размере 40% исцеления за эту секунду. Шанс повторить исцеление — 20%.', 'Every second, deal magic damage equal to 40% of the healing received that second. Each heal has a 20% chance to repeat.'),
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
  { id: 'art102', school: 'healing', r: 3, name: tr('Весы судьбы', 'Scales of Fate'), v: [], d: tr('Раз в 2 с следующий удар вытягивает 40% накопленного исцеления. Ниже 40% здоровья эффект сменяется разовым лечением на 30% всего исцеления, а враг теряет 40% этой суммы.', 'Every 2 s, your next hit drains health equal to 40% of accumulated healing. Below 40% health, this is replaced by a one-time heal for 30% of all healing, and the enemy loses health equal to 40% of all healing.'),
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
  { id: 'art117', school: 'ultimate', r: 2, name: tr('Обратное течение', 'Ebb and Flow'), v: [[10, 20, 40]], d: tr('После коронного приёма возвращаете {0}% маны.', 'Recover {0}% mana after using your ultimate.'),
    on: { ult(S, m, f, v) { m.energy += v[0]; } } },
  { id: 'art118', school: 'ultimate', r: 2, name: tr('Синий разряд', 'Blue Bolt'), v: [[100, 200, 400]], d: tr('Коронный приём мгновенно наносит ещё {0} магического урона.', 'Your ultimate instantly deals an extra {0} magic damage.'),
    on: { ult(S, m, f, v) { S.hurt(m, f, v[0], 'magic', 'art118'); } } },
  { id: 'art119', school: 'ultimate', r: 2, name: tr('Спираль маны', 'Mana Spiral'), v: [[.4, .8, 1.6]], d: tr('Каждые 10% усиления коронного приёма добавляют {0} к базовому восстановлению маны в секунду.', 'Every 10% increase in ultimate power adds {0} to your base mana regeneration per second.'),
    on: { ready: manaFlow, tick: manaFlow } },
  { id: 'art120', school: 'ultimate', r: 3, name: tr('Первое слово', 'First Word'), v: [], d: tr('В самом начале боя сразу применяете коронный приём.', 'Cast your ultimate as soon as combat begins.'),
    on: { ready(S, m, f) { S.forceUlt(m, f); } } },
  { id: 'art121', school: 'ultimate', r: 3, name: tr('Грозовой свод', 'Thunderhead'), v: [], d: tr('В начале боя и при каждом коронном приёме получаете заряд. Каждый заряд усиливает коронный приём на 10% и наносит 20 магического урона в секунду.', 'Gain a charge at the start of combat and whenever you cast your ultimate. Each charge boosts ultimate power by 10% and deals 20 magic damage per second.'),
    on: {
      start: stormCharge, ult: stormCharge,
      tick(S, m, f, v, t) { if (pulse(S, t, 1)) S.hurt(m, f, 20 * t.charges, 'magic', 'art121'); },
    } },
  { id: 'art122', school: 'ultimate', r: 3, name: tr('Глас бури', 'Voice of the Storm'), v: [], d: tr('Впервые ниже 70% здоровья применяете коронный приём со всеми эффектами школы и получаете иммунитет к безмолвию на 2,5 с.', 'The first time you drop below 70% health, cast your ultimate with all school effects and gain immunity to silence for 2.5 s.'),
    on: { damaged: breakthrough, tick: breakthrough } },
];
