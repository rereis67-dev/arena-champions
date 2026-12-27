// Номер приёма — первое появление в каталоге, в том числе для общих приёмов.
const ranks = n => [1, 2, 3, 4, 6].map(k => Math.round(n * k * 100) / 100);
const failure = [18, 24, 30, 36, 48];
function art(index, school, name, d, values, effects) {
  const v = Array.isArray(values[0]) ? values : [Array.isArray(values) ? values : ranks(values)];
  return { id: `art${index}`, school, r: 1, name, d, v, ...effects };
}
function bonus(index, school, name, d, values, key, secondary) {
  return art(index, school, name, d, values, {
    ...(secondary && { secondary }), stat(m, [n]) { m[key] += n; },
  });
}
function disrupt(index, school, name, action, key) {
  return art(index, school, name, `С шансом {0}% врагу не удаётся ${action}.`, failure, {
    on: { start(S, m, f, [n]) { f[key] += n; } },
  });
}
const sourceNames = { attack: 'Натиск', evasion: 'Манёвр', crit: 'Меткость', health: 'Живучесть' };
function vitality(index, school, name, secondary) {
  const ward = secondary === 'ward';
  return art(index, school, name, `+{0} здоровья${ward ? ' первому стражу' : ''} и ещё +{1} за каждое очко школы «${sourceNames[school]}».`, [ranks(40), ranks(1)], {
    secondary,
    stat(m, [base, per]) { m[ward ? 'firstWardHP' : 'max'] += base + per * (m.schoolPoints[school] || 0); },
  });
}
function scaled(index, school, name, secondary) {
  const evade = school === 'evasion';
  const chaos = secondary === 'chaos';
  const key = chaos ? 'chaosDamage' : 'critMul';
  function update(S, m, f, [n], mem) {
    const amount = Math.floor((evade ? m.dodge : m.crit) / 3) * n;
    m[key] += amount - (mem.amount || 0);
    mem.amount = amount;
  }
  return art(index, school, name, `+{0}${chaos ? ' урона разладом' : '% к урону крита'} за каждые 3% ${evade ? 'уклонения' : 'шанса крита'}.`, chaos ? .8 : 1, {
    secondary, on: { ready: update, tick: update },
  });
}

const event = { attack: 'hit', evasion: 'dodge', crit: 'crit', healing: 'heal', ultimate: 'ult', ward: 'wardTick', shield: 'barrier' };
const trigger = {
  hit: 'При попадании', dodge: 'При уклонении', crit: 'При крите', heal: 'При лечении, даже при полном здоровье',
  ult: 'При выполнении коронного приёма', wardTick: 'Каждые 1,5 с за каждого стража',
  barrier: 'При получении заслона', injury: 'При наложении уязвимости', frost: 'При наложении инея',
  fury: 'При получении пыла', poison: 'При отравлении врага', every: 'Раз в секунду',
};
const effect = {
  healing: 'восстановите {0} здоровья', ultimate: 'получите {0} энергии', poison: 'наложите на врага {0} яда',
  frost: 'наложите на врага {0} инея', shield: 'получите {0} заслона', injury: 'наложите на врага {0} уязвимости',
  fury: 'получите {0} пыла', chaos: 'получите {0} разлада',
};
function grant(S, m, f, school, n, id) {
  if (school === 'healing') S.heal(m, n, id);
  else if (school === 'ultimate') m.energy += n;
  else S.apply(m, f, school === 'shield' ? 'barrier' : school, n, id);
}
// Порядок школ в каталоге не всегда совпадает с направлением срабатывания.
function proc(index, name, from, to, values, chance = 100, reverse = false) {
  const solo = from === 'every';
  const ev = event[from] || from;
  const d = `${trigger[ev]}${chance < 100 ? ` с шансом ${chance}%` : ''} ${effect[to]}.`;
  return art(index, solo || reverse ? to : from, name, d, values, {
    ...(solo ? { every: 1 } : { secondary: reverse ? from : to }),
    on: { [ev](S, m, f, [n]) {
      if (chance === 100 || S.roll(chance)) grant(S, m, f, to, n, `art${index}`);
    } },
  });
}
function pulse(index, name, secondary, rate, min = 3) {
  const every = secondary === 'healing' ? 1.2 : 1.5;
  const action = effect[secondary].replace('{0}', '{0}% потерянного здоровья в виде');
  const d = secondary === 'healing' ? 'Каждые 1,2 с восстановите {0}% потерянного здоровья (минимум 1).'
    : `Каждые 1,5 с ${action} (минимум ${min}).`;
  return art(index, 'health', name, d, rate, {
    secondary, every,
    on: { every(S, m, f, [pct]) {
      const hp = S.time < m.maxHealthScalingUntil ? m.max : m.max - m.hp;
      grant(S, m, f, secondary, Math.max(min, hp * pct / 100) * m.healthPower, `art${index}`);
    } },
  });
}

function burst(S, m, f, [cap], mem) {
  const expiries = mem.expiries ??= [];
  while (expiries[0] <= S.time + 1e-8) expiries.shift();
  const amount = Math.min(cap, expiries.length * 6);
  m.atk += amount - (mem.amount || 0);
  mem.amount = amount;
}

export const COMMONS = [
  bonus(0, 'attack', 'Бритвенная заточка', '+{0} к базовой атаке.', 5, 'atkBase'),
  art(1, 'attack', 'Скользящий отвод', 'С шансом {0}% блокируйте удар, снижая его урон на {1}%.', [[12, 16, 20, 24, 32], [8, 16, 24, 32, 40]], {
    on: { taking(S, m, f, [chance, reduction], mem, c) {
      if (c.type === 'phys' && S.roll(chance)) { c.n *= 1 - reduction / 100; c.block = true; }
    } },
  }),
  art(4, 'attack', 'Лезвие в тени', 'В начале боя +{0}% атаки за каждые 3% базового уклонения.', 1, {
    secondary: 'evasion',
    on: { start(S, m, f, [n]) {
      const extra = m.atkBase * Math.floor(m.dodge / 3) * n / 100;
      m.atk += extra;
      m.atk0 += extra;
    } },
  }),
  art(5, 'attack', 'Вспышка стали', 'Каждый крит даёт +6 атаки на 3 с. Суммарный бонус — до {0}.', [6, 12, 18, 24, 40], {
    secondary: 'crit',
    on: { tick: burst, crit(S, m, f, v, mem) {
      (mem.expiries ??= []).push(S.time + 3);
      burst(S, m, f, v, mem);
    } },
  }),
  proc(6, 'Живительный выпад', 'attack', 'healing', 10, 60),
  proc(7, 'Змеиный укол', 'attack', 'poison', 4, 60),
  proc(8, 'Руническая кромка', 'attack', 'ultimate', 1.5, 60),
  proc(9, 'Ледяной надрез', 'attack', 'frost', 5, 60),
  proc(10, 'Стальной веер', 'attack', 'shield', 4, 60),
  vitality(11, 'attack', 'Закалка в бою', 'health'),
  proc(12, 'Зазубренный клинок', 'attack', 'injury', 3, 60),
  vitality(13, 'attack', 'Оруженосец', 'ward'),
  proc(14, 'Искры на лезвии', 'attack', 'fury', 5, 60),
  proc(15, 'Дребезг стали', 'attack', 'chaos', 6, 60),

  bonus(22, 'evasion', 'Лёгкая поступь', '+{0}% базового уклонения.', 2, 'dodge'),
  bonus(23, 'evasion', 'Петля ловца', 'С шансом {0}% игнорируйте уклонение врага.', failure, 'ignoreEvade'),
  proc(24, 'Ответный порез', 'evasion', 'injury', 3),
  scaled(25, 'evasion', 'Кривое зеркало', 'chaos'),
  proc(27, 'Ядовитый след', 'evasion', 'poison', 4),
  proc(28, 'Снежный вихрь', 'evasion', 'frost', 5),
  proc(29, 'Танец рун', 'evasion', 'ultimate', 1.5),
  proc(30, 'Передышка', 'evasion', 'healing', 10),
  proc(31, 'Плащ из дымки', 'evasion', 'shield', 4),
  vitality(32, 'evasion', 'Дыхание бегуна', 'health'),
  scaled(33, 'evasion', 'Слепая зона', 'crit'),
  vitality(34, 'evasion', 'Ловкий дозорный', 'ward'),
  proc(35, 'Огненный пируэт', 'evasion', 'fury', 5),

  bonus(42, 'crit', 'Орлиный прицел', '+{0}% базового шанса крита.', 2, 'crit'),
  bonus(43, 'crit', 'Прикрытие бреши', 'С шансом {0}% отмените крит врага, превратив его в обычный удар.', failure, 'ignoreCrit'),
  scaled(45, 'crit', 'Звон осколков', 'chaos'),
  proc(47, 'Второй пульс', 'crit', 'healing', 10),
  proc(48, 'Ядовитый шип', 'crit', 'poison', 4),
  proc(49, 'Осколок льда', 'crit', 'frost', 5),
  proc(50, 'Точное плетение', 'crit', 'ultimate', 1.5),
  proc(51, 'Кольчужный узел', 'crit', 'shield', 4),
  proc(52, 'Удар в сочленение', 'crit', 'injury', 3),
  vitality(53, 'crit', 'Твёрдая рука', 'health'),
  vitality(54, 'crit', 'Зоркий часовой', 'ward'),
  proc(55, 'Сноп искр', 'crit', 'fury', 5),

  bonus(62, 'health', 'Костяк великана', '+{0} базового здоровья.', 100, 'max'),
  art(63, 'health', 'Истощение сил', 'Приёмы Живучести врага слабее на {0}%.', 8, {
    on: { start(S, m, f, [n]) { f.healthPower *= 1 - n / 100; } },
  }),
  pulse(67, 'Сращение', 'healing', 1, 1),
  pulse(68, 'Яд в жилах', 'poison', .3),
  pulse(69, 'Холодная кровь', 'frost', .35),
  pulse(70, 'Кровный долг', 'injury', .3),
  bonus(71, 'health', 'Багряные чары', 'Каждая единица потерянного здоровья даёт +{0}% силы коронного приёма.', .2, 'lostUltPct', 'ultimate'),
  pulse(72, 'Панцирь из рубцов', 'shield', .3),
  vitality(73, 'health', 'Кровное братство', 'ward'),
  pulse(74, 'Кипение крови', 'fury', .35),
  pulse(75, 'Сбитый ритм', 'chaos', .25, 1),

  proc(82, 'Целебный родник', 'every', 'healing', 10),
  disrupt(83, 'healing', 'Суховей', 'восстановить здоровье', 'failHeal'),
  proc(88, 'Эликсир чародея', 'ultimate', 'healing', 50, 100, true),
  art(89, 'healing', 'Починка стражей', 'Каждые 1,5 с каждый страж восстанавливает себе {0} здоровья.', 8, {
    secondary: 'ward', on: { wardTick(S, m, f, [n], mem, ward) {
      const amount = Math.min(ward.max - ward.hp, n);
      ward.hp += amount;
      if (amount) S.call('wardHeal', m, f, { amount });
    } },
  }),
  proc(90, 'Горькое лекарство', 'healing', 'poison', 4, 35),
  proc(91, 'Холодный компресс', 'healing', 'frost', 5, 35),
  proc(92, 'Плотная повязка', 'healing', 'shield', 4, 35),
  proc(93, 'Перенос ран', 'healing', 'injury', 4, 35),
  proc(94, 'Согревающий настой', 'healing', 'fury', 5, 30),
  proc(95, 'Мутное зелье', 'healing', 'chaos', 4, 35),

  bonus(103, 'ultimate', 'Прилив чар', '+{0}% силы коронного приёма.', 10, 'ultPct'),
  art(104, 'ultimate', 'Глухая печать', 'Враг восстанавливает на {0}% меньше базовой энергии в секунду. Его коронный приём слабее на {1}%.', [ranks(8), ranks(6)], {
    on: { start(S, m, f, [regen, power]) { f.manaRegen *= 1 - regen / 100; f.ultPct -= power; } },
  }),
  proc(109, 'Хранитель рун', 'ward', 'ultimate', 1.5, 100, true),
  proc(111, 'Зачарованный доспех', 'ultimate', 'shield', 15),
  proc(112, 'Чумная печать', 'ultimate', 'poison', 15),
  proc(113, 'Морозная вязь', 'ultimate', 'frost', 20),
  proc(114, 'Клеймо изъяна', 'ultimate', 'injury', 14),
  proc(115, 'Воспламенение', 'ultimate', 'fury', 20),
  proc(116, 'Разрыв заклятия', 'ultimate', 'chaos', 14),

  proc(123, 'Едкий туман', 'every', 'poison', 4),
  bonus(124, 'poison', 'Противоядие', 'Вы получаете на {0}% меньше урона от яда.', [16, 24, 32, 40, 52], 'poisonRes'),
  proc(131, 'Змеиная чешуя', 'shield', 'poison', 4, 30, true),
  proc(132, 'Заражение раны', 'injury', 'poison', 4, 30, true),
  proc(133, 'Токсичный лёд', 'frost', 'poison', 4, 30, true),
  proc(134, 'Чумной караульный', 'ward', 'poison', 10, 100, true),
  proc(135, 'Жгучий яд', 'fury', 'poison', 4, 30, true),
  proc(136, 'Лихорадка', 'poison', 'chaos', 4, 30),

  proc(144, 'Вечная мерзлота', 'every', 'frost', 6),
  disrupt(145, 'frost', 'Оттепель', 'наложить иней', 'failFrost'),
  proc(153, 'Ледяная корка', 'shield', 'frost', 4, 30, true),
  proc(154, 'Обморожение', 'injury', 'frost', 4, 30, true),
  proc(155, 'Северный дозор', 'ward', 'frost', 10, 100, true),
  proc(158, 'Треск льда', 'frost', 'chaos', 4, 30),
  art(159, 'frost', 'Согласие стихий', 'При срабатывании более слабой школы (по очкам, при равенстве — Пыл) с шансом 30% получите {0} пыла за иней или наложите {0} инея за пыл.', 4, {
    secondary: 'fury',
    on: {
      frost(S, m, f, [n]) {
        if ((m.schoolPoints.frost || 0) < (m.schoolPoints.fury || 0) && S.roll(30)) S.apply(m, f, 'fury', n, 'art159');
      },
      fury(S, m, f, [n]) {
        if ((m.schoolPoints.fury || 0) <= (m.schoolPoints.frost || 0) && S.roll(30)) S.apply(m, f, 'frost', n, 'art159');
      },
    },
  }),

  proc(166, 'Каменная кладка', 'every', 'shield', 4),
  disrupt(167, 'shield', 'Осадный молот', 'получить заслон', 'failBarrier'),
  proc(174, 'Щитоносец', 'ward', 'shield', 9, 100, true),
  proc(177, 'Раскалённый щит', 'shield', 'fury', 4, 30),
  proc(178, 'Гулкая броня', 'shield', 'chaos', 4, 30),
  bonus(179, 'shield', 'Встречные пластины', 'Заслон и уязвимость нейтрализуют друг друга на {0}% эффективнее.', 8, 'offsetPct', 'injury'),

  proc(186, 'Ползучая трещина', 'every', 'injury', 4),
  disrupt(187, 'injury', 'Бесшовная броня', 'наложить уязвимость', 'failInjury'),
  proc(193, 'Страж с клевцом', 'ward', 'injury', 9, 100, true),
  proc(199, 'Пылающий разлом', 'injury', 'fury', 4, 30),
  proc(200, 'Раскол строя', 'injury', 'chaos', 4, 30),

  bonus(207, 'ward', 'Несокрушимый авангард', '+{0} здоровья первому стражу.', 100, 'firstWardHP'),
  art(208, 'ward', 'Отлучение', 'Приёмы школы Стражей врага слабее на {0}%.', 6, {
    on: { start(S, m, f, [n]) { f.wardPower *= 1 - n / 100; } },
  }),
  proc(219, 'Страж очага', 'ward', 'fury', 10),
  proc(220, 'Вестник смуты', 'ward', 'chaos', [12, 24, 36, 48, 60]),

  proc(227, 'Тлеющие угли', 'every', 'fury', 6),
  disrupt(228, 'fury', 'Остывание', 'получить пыл', 'failFury'),
  proc(240, 'Буйное пламя', 'fury', 'chaos', 4, 30),

  proc(247, 'Нарастающий гул', 'every', 'chaos', 8),
  bonus(248, 'chaos', 'Тишина внутри', 'Действие вражеских приёмов Разлада слабее на {0}%.', 6, 'chaosRes'),
];
