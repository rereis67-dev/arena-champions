import { tr } from './i18n.js';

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
  return art(index, school, name, tr(`С шансом {0}% врагу не удаётся ${action}.`, `{0}% chance the enemy fails to ${action}.`), failure, {
    on: { start(S, m, f, [n]) { f[key] += n; } },
  });
}
const sourceNames = { attack: tr('Натиск', 'Assault'), evasion: tr('Манёвр', 'Evasion'), crit: tr('Меткость', 'Precision'), health: tr('Живучесть', 'Vitality') };
function vitality(index, school, name, secondary) {
  const ward = secondary === 'ward';
  const d = tr(`+{0} здоровья${ward ? ' первому стражу' : ''} и ещё +{1} за каждое очко школы «${sourceNames[school]}».`,
    `+{0} health${ward ? ' for your first ward' : ''}, plus {1} more per point in ${sourceNames[school]}.`);
  return art(index, school, name, d, [ranks(40), ranks(1)], {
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
  const d = tr(`+{0}${chaos ? ' урона разладом' : '% к урону крита'} за каждые 3% ${evade ? 'уклонения' : 'шанса крита'}.`,
    `+{0}${chaos ? ' chaos damage' : '% crit damage'} for every 3% ${evade ? 'evasion' : 'crit chance'}.`);
  return art(index, school, name, d, chaos ? .8 : 1, {
    secondary, on: { ready: update, tick: update },
  });
}

const event = { attack: 'hit', evasion: 'dodge', crit: 'crit', healing: 'heal', ultimate: 'ult', ward: 'wardTick', shield: 'barrier' };
const trigger = {
  hit: tr('При попадании', 'On hit'), dodge: tr('При уклонении', 'On dodge'), crit: tr('При крите', 'On crit'), heal: tr('При лечении, даже при полном здоровье', 'When you heal, even at full health'),
  ult: tr('При выполнении коронного приёма', 'When you use your ultimate'), wardTick: tr('Каждые 1,5 с за каждого стража', 'Every 1.5 s for each ward'),
  barrier: tr('При получении заслона', 'When you gain barrier'), injury: tr('При наложении уязвимости', 'When you apply Injury'), frost: tr('При наложении инея', 'When you apply frost'),
  fury: tr('При получении пыла', 'When you gain fury'), poison: tr('При отравлении врага', 'When you poison the enemy'), every: tr('Раз в секунду', 'Every second'),
};
const effect = {
  healing: tr('восстановите {0} здоровья', 'restore {0} health'), ultimate: tr('получите {0} энергии', 'gain {0} energy'), poison: tr('наложите на врага {0} яда', 'inflict {0} poison on the enemy'),
  frost: tr('наложите на врага {0} инея', 'inflict {0} frost on the enemy'), shield: tr('получите {0} заслона', 'gain {0} barrier'), injury: tr('наложите на врага {0} уязвимости', 'inflict {0} Injury on the enemy'),
  fury: tr('получите {0} пыла', 'gain {0} fury'), chaos: tr('получите {0} разлада', 'gain {0} chaos'),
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
  const d = tr(`${trigger[ev]}${chance < 100 ? ` с шансом ${chance}%` : ''} ${effect[to]}.`,
    `${trigger[ev]}, ${chance < 100 ? `you have a ${chance}% chance to ` : ''}${effect[to]}.`);
  return art(index, solo || reverse ? to : from, name, d, values, {
    ...(solo ? { every: 1 } : { secondary: reverse ? from : to }),
    on: { [ev](S, m, f, [n]) {
      if (chance === 100 || S.roll(chance)) grant(S, m, f, to, n, `art${index}`);
    } },
  });
}
function pulse(index, name, secondary, rate, min = 3) {
  const every = secondary === 'healing' ? 1.2 : 1.5;
  const action = effect[secondary].replace('{0}', tr('{0}% потерянного здоровья в виде', '{0}% of your missing health as'));
  const d = secondary === 'healing'
    ? tr('Каждые 1,2 с восстановите {0}% потерянного здоровья (минимум 1).', 'Every 1.2 s, restore {0}% of your missing health (minimum 1).')
    : tr(`Каждые 1,5 с ${action} (минимум ${min}).`, `Every 1.5 s, ${action} (minimum ${min}).`);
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
  bonus(0, 'attack', tr('Бритвенная заточка', 'Razor Edge'), tr('+{0} к базовой атаке.', '+{0} base attack.'), 5, 'atkBase'),
  art(1, 'attack', tr('Скользящий отвод', 'Glancing Parry'), tr('С шансом {0}% блокируйте удар, снижая его урон на {1}%.', '{0}% chance to block a hit, reducing its damage by {1}%.'), [[12, 16, 20, 24, 32], [8, 16, 24, 32, 40]], {
    on: { taking(S, m, f, [chance, reduction], mem, c) {
      if (c.type === 'phys' && S.roll(chance)) { c.n *= 1 - reduction / 100; c.block = true; }
    } },
  }),
  art(4, 'attack', tr('Лезвие в тени', 'Blade in the Shadows'), tr('В начале боя +{0}% атаки за каждые 3% базового уклонения.', 'At the start of combat, gain +{0}% attack for every 3% base evasion.'), 1, {
    secondary: 'evasion',
    on: { start(S, m, f, [n]) {
      const extra = m.atkBase * Math.floor(m.dodge / 3) * n / 100;
      m.atk += extra;
      m.atk0 += extra;
    } },
  }),
  art(5, 'attack', tr('Вспышка стали', 'Flash of Steel'), tr('Каждый крит даёт +6 атаки на 3 с. Суммарный бонус — до {0}.', 'Each crit grants +6 attack for 3 s, up to a total bonus of {0}.'), [6, 12, 18, 24, 40], {
    secondary: 'crit',
    on: { tick: burst, crit(S, m, f, v, mem) {
      (mem.expiries ??= []).push(S.time + 3);
      burst(S, m, f, v, mem);
    } },
  }),
  proc(6, tr('Живительный выпад', 'Revitalizing Lunge'), 'attack', 'healing', 10, 60),
  proc(7, tr('Змеиный укол', 'Viper Strike'), 'attack', 'poison', 4, 60),
  proc(8, tr('Руническая кромка', 'Runic Edge'), 'attack', 'ultimate', 1.5, 60),
  proc(9, tr('Ледяной надрез', 'Icy Cut'), 'attack', 'frost', 5, 60),
  proc(10, tr('Стальной веер', 'Steel Fan'), 'attack', 'shield', 4, 60),
  vitality(11, 'attack', tr('Закалка в бою', 'Battle Hardened'), 'health'),
  proc(12, tr('Зазубренный клинок', 'Serrated Blade'), 'attack', 'injury', 3, 60),
  vitality(13, 'attack', tr('Оруженосец', 'Squire'), 'ward'),
  proc(14, tr('Искры на лезвии', 'Sparks on the Blade'), 'attack', 'fury', 5, 60),
  proc(15, tr('Дребезг стали', 'Rattling Steel'), 'attack', 'chaos', 6, 60),

  bonus(22, 'evasion', tr('Лёгкая поступь', 'Light Step'), tr('+{0}% базового уклонения.', '+{0}% base evasion.'), 2, 'dodge'),
  bonus(23, 'evasion', tr('Петля ловца', 'Hunter’s Snare'), tr('С шансом {0}% игнорируйте уклонение врага.', '{0}% chance to ignore enemy evasion.'), failure, 'ignoreEvade'),
  proc(24, tr('Ответный порез', 'Riposte'), 'evasion', 'injury', 3),
  scaled(25, 'evasion', tr('Кривое зеркало', 'Distorting Mirror'), 'chaos'),
  proc(27, tr('Ядовитый след', 'Venom Trail'), 'evasion', 'poison', 4),
  proc(28, tr('Снежный вихрь', 'Snowstorm'), 'evasion', 'frost', 5),
  proc(29, tr('Танец рун', 'Rune Dance'), 'evasion', 'ultimate', 1.5),
  proc(30, tr('Передышка', 'Respite'), 'evasion', 'healing', 10),
  proc(31, tr('Плащ из дымки', 'Cloak of Mist'), 'evasion', 'shield', 4),
  vitality(32, 'evasion', tr('Дыхание бегуна', 'Runner’s Breath'), 'health'),
  scaled(33, 'evasion', tr('Слепая зона', 'Blind Spot'), 'crit'),
  vitality(34, 'evasion', tr('Ловкий дозорный', 'Nimble Scout'), 'ward'),
  proc(35, tr('Огненный пируэт', 'Fiery Pirouette'), 'evasion', 'fury', 5),

  bonus(42, 'crit', tr('Орлиный прицел', 'Eagle Eye'), tr('+{0}% базового шанса крита.', '+{0}% base crit chance.'), 2, 'crit'),
  bonus(43, 'crit', tr('Прикрытие бреши', 'Close the Gap'), tr('С шансом {0}% отмените крит врага, превратив его в обычный удар.', '{0}% chance to turn an enemy crit into a normal hit.'), failure, 'ignoreCrit'),
  scaled(45, 'crit', tr('Звон осколков', 'Chiming Shards'), 'chaos'),
  proc(47, tr('Второй пульс', 'Second Pulse'), 'crit', 'healing', 10),
  proc(48, tr('Ядовитый шип', 'Venomous Thorn'), 'crit', 'poison', 4),
  proc(49, tr('Осколок льда', 'Ice Shard'), 'crit', 'frost', 5),
  proc(50, tr('Точное плетение', 'Precise Weave'), 'crit', 'ultimate', 1.5),
  proc(51, tr('Кольчужный узел', 'Chainmail Knot'), 'crit', 'shield', 4),
  proc(52, tr('Удар в сочленение', 'Joint Strike'), 'crit', 'injury', 3),
  vitality(53, 'crit', tr('Твёрдая рука', 'Steady Hand'), 'health'),
  vitality(54, 'crit', tr('Зоркий часовой', 'Keen Sentry'), 'ward'),
  proc(55, tr('Сноп искр', 'Shower of Sparks'), 'crit', 'fury', 5),

  bonus(62, 'health', tr('Костяк великана', 'Giant’s Bones'), tr('+{0} базового здоровья.', '+{0} base health.'), 100, 'max'),
  art(63, 'health', tr('Истощение сил', 'Exhaustion'), tr('Приёмы Живучести врага слабее на {0}%.', 'Enemy Vitality spells are {0}% weaker.'), 8, {
    on: { start(S, m, f, [n]) { f.healthPower *= 1 - n / 100; } },
  }),
  pulse(67, tr('Сращение', 'Mending'), 'healing', 1, 1),
  pulse(68, tr('Яд в жилах', 'Venom in the Veins'), 'poison', .3),
  pulse(69, tr('Холодная кровь', 'Cold Blood'), 'frost', .35),
  pulse(70, tr('Кровный долг', 'Blood Debt'), 'injury', .3),
  bonus(71, 'health', tr('Багряные чары', 'Crimson Enchantment'), tr('Каждая единица потерянного здоровья даёт +{0}% силы коронного приёма.', 'Each point of missing health grants +{0}% ultimate power.'), .2, 'lostUltPct', 'ultimate'),
  pulse(72, tr('Панцирь из рубцов', 'Armor of Scars'), 'shield', .3),
  vitality(73, 'health', tr('Кровное братство', 'Blood Brotherhood'), 'ward'),
  pulse(74, tr('Кипение крови', 'Boiling Blood'), 'fury', .35),
  pulse(75, tr('Сбитый ритм', 'Broken Rhythm'), 'chaos', .25, 1),

  proc(82, tr('Целебный родник', 'Healing Spring'), 'every', 'healing', 10),
  disrupt(83, 'healing', tr('Суховей', 'Scorching Wind'), tr('восстановить здоровье', 'restore health'), 'failHeal'),
  proc(88, tr('Эликсир чародея', 'Sorcerer’s Elixir'), 'ultimate', 'healing', 50, 100, true),
  art(89, 'healing', tr('Починка стражей', 'Ward Repair'), tr('Каждые 1,5 с каждый страж восстанавливает себе {0} здоровья.', 'Every 1.5 s, each ward restores {0} health to itself.'), 8, {
    secondary: 'ward', on: { wardTick(S, m, f, [n], mem, ward) {
      const amount = Math.min(ward.max - ward.hp, n);
      ward.hp += amount;
      if (amount) S.call('wardHeal', m, f, { amount });
    } },
  }),
  proc(90, tr('Горькое лекарство', 'Bitter Medicine'), 'healing', 'poison', 4, 35),
  proc(91, tr('Холодный компресс', 'Cold Compress'), 'healing', 'frost', 5, 35),
  proc(92, tr('Плотная повязка', 'Tight Bandage'), 'healing', 'shield', 4, 35),
  proc(93, tr('Перенос ран', 'Wound Transfer'), 'healing', 'injury', 4, 35),
  proc(94, tr('Согревающий настой', 'Warming Brew'), 'healing', 'fury', 5, 30),
  proc(95, tr('Мутное зелье', 'Murky Potion'), 'healing', 'chaos', 4, 35),

  bonus(103, 'ultimate', tr('Прилив чар', 'Arcane Surge'), tr('+{0}% силы коронного приёма.', '+{0}% ultimate power.'), 10, 'ultPct'),
  art(104, 'ultimate', tr('Глухая печать', 'Silencing Seal'), tr('Враг восстанавливает на {0}% меньше базовой энергии в секунду. Его коронный приём слабее на {1}%.', 'The enemy regenerates {0}% less base energy per second. Their ultimate is {1}% weaker.'), [ranks(8), ranks(6)], {
    on: { start(S, m, f, [regen, power]) { f.manaRegen *= 1 - regen / 100; f.ultPct -= power; } },
  }),
  proc(109, tr('Хранитель рун', 'Rune Keeper'), 'ward', 'ultimate', 1.5, 100, true),
  proc(111, tr('Зачарованный доспех', 'Enchanted Armor'), 'ultimate', 'shield', 15),
  proc(112, tr('Чумная печать', 'Plague Seal'), 'ultimate', 'poison', 15),
  proc(113, tr('Морозная вязь', 'Frostweave'), 'ultimate', 'frost', 20),
  proc(114, tr('Клеймо изъяна', 'Brand of Weakness'), 'ultimate', 'injury', 14),
  proc(115, tr('Воспламенение', 'Ignition'), 'ultimate', 'fury', 20),
  proc(116, tr('Разрыв заклятия', 'Spellbreak'), 'ultimate', 'chaos', 14),

  proc(123, tr('Едкий туман', 'Caustic Mist'), 'every', 'poison', 4),
  bonus(124, 'poison', tr('Противоядие', 'Antidote'), tr('Вы получаете на {0}% меньше урона от яда.', 'Take {0}% less poison damage.'), [16, 24, 32, 40, 52], 'poisonRes'),
  proc(131, tr('Змеиная чешуя', 'Serpent Scales'), 'shield', 'poison', 4, 30, true),
  proc(132, tr('Заражение раны', 'Infected Wound'), 'injury', 'poison', 4, 30, true),
  proc(133, tr('Токсичный лёд', 'Toxic Ice'), 'frost', 'poison', 4, 30, true),
  proc(134, tr('Чумной караульный', 'Plague Sentinel'), 'ward', 'poison', 10, 100, true),
  proc(135, tr('Жгучий яд', 'Burning Venom'), 'fury', 'poison', 4, 30, true),
  proc(136, tr('Лихорадка', 'Fever'), 'poison', 'chaos', 4, 30),

  proc(144, tr('Вечная мерзлота', 'Permafrost'), 'every', 'frost', 6),
  disrupt(145, 'frost', tr('Оттепель', 'Thaw'), tr('наложить иней', 'apply frost'), 'failFrost'),
  proc(153, tr('Ледяная корка', 'Ice Crust'), 'shield', 'frost', 4, 30, true),
  proc(154, tr('Обморожение', 'Frostbite'), 'injury', 'frost', 4, 30, true),
  proc(155, tr('Северный дозор', 'Northern Watch'), 'ward', 'frost', 10, 100, true),
  proc(158, tr('Треск льда', 'Cracking Ice'), 'frost', 'chaos', 4, 30),
  art(159, 'frost', tr('Согласие стихий', 'Elemental Harmony'), tr('При срабатывании более слабой школы (по очкам, при равенстве — Пыл) с шансом 30% получите {0} пыла за иней или наложите {0} инея за пыл.', 'When the school with fewer points triggers (Fury on a tie), there is a 30% chance to gain {0} fury from frost or inflict {0} frost from fury.'), 4, {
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

  proc(166, tr('Каменная кладка', 'Stonework'), 'every', 'shield', 4),
  disrupt(167, 'shield', tr('Осадный молот', 'Siege Hammer'), tr('получить заслон', 'gain barrier'), 'failBarrier'),
  proc(174, tr('Щитоносец', 'Shield Bearer'), 'ward', 'shield', 9, 100, true),
  proc(177, tr('Раскалённый щит', 'Red-Hot Shield'), 'shield', 'fury', 4, 30),
  proc(178, tr('Гулкая броня', 'Resounding Armor'), 'shield', 'chaos', 4, 30),
  bonus(179, 'shield', tr('Встречные пластины', 'Opposing Plates'), tr('Заслон и уязвимость нейтрализуют друг друга на {0}% эффективнее.', 'Barrier and Injury cancel each other out {0}% more effectively.'), 8, 'offsetPct', 'injury'),

  proc(186, tr('Ползучая трещина', 'Creeping Crack'), 'every', 'injury', 4),
  disrupt(187, 'injury', tr('Бесшовная броня', 'Seamless Armor'), tr('наложить уязвимость', 'apply Injury'), 'failInjury'),
  proc(193, tr('Страж с клевцом', 'War Pick Ward'), 'ward', 'injury', 9, 100, true),
  proc(199, tr('Пылающий разлом', 'Blazing Rift'), 'injury', 'fury', 4, 30),
  proc(200, tr('Раскол строя', 'Broken Ranks'), 'injury', 'chaos', 4, 30),

  bonus(207, 'ward', tr('Несокрушимый авангард', 'Unbreakable Vanguard'), tr('+{0} здоровья первому стражу.', '+{0} health for your first ward.'), 100, 'firstWardHP'),
  art(208, 'ward', tr('Отлучение', 'Banishment'), tr('Приёмы школы Стражей врага слабее на {0}%.', 'Enemy Wards spells are {0}% weaker.'), 6, {
    on: { start(S, m, f, [n]) { f.wardPower *= 1 - n / 100; } },
  }),
  proc(219, tr('Страж очага', 'Hearth Ward'), 'ward', 'fury', 10),
  proc(220, tr('Вестник смуты', 'Herald of Strife'), 'ward', 'chaos', [12, 24, 36, 48, 60]),

  proc(227, tr('Тлеющие угли', 'Smoldering Embers'), 'every', 'fury', 6),
  disrupt(228, 'fury', tr('Остывание', 'Cooling'), tr('получить пыл', 'gain fury'), 'failFury'),
  proc(240, tr('Буйное пламя', 'Wildfire'), 'fury', 'chaos', 4, 30),

  proc(247, tr('Нарастающий гул', 'Rising Hum'), 'every', 'chaos', 8),
  bonus(248, 'chaos', tr('Тишина внутри', 'Inner Silence'), tr('Действие вражеских приёмов Разлада слабее на {0}%.', 'Enemy Chaos spells are {0}% weaker.'), 6, 'chaosRes'),
];
