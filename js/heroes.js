// Герои и испытания. k — параметры черты: их меняют таланты. tick — самостоятельные способности с перезарядкой.
// tal: три развилки (ранги 2, 4, 6). [0] закрывает слабость, [1] усиливает сильную сторону.
import { tr } from './i18n.js';
import { effectivePoison } from './schools.js';

const T = (name, d, f) => ({ name, d, f });
const heroNumber = tenths => String(tenths / 10).replace('.', tr(',', '.'));
function spend(m) {
  const charge = m.charge;
  m.charge = 0;
  return charge;
}
function counterspin(S, m, f) {
  if (m.bond) m.charge = Math.min(3, m.charge + 1);
  S.fx('helix', m, f);
  return S.hurt(m, f, m.atk * m.k.mul + (m.max - m.hp) * .003 * m.bond, 'pure', 'helix');
}
function spin(S, m, f, duration) {
  m.charge = Math.min(2 * m.bond, m.charge + m.bond);
  m.spinT = duration;
  S.fx('storm', m, f, { d: duration });
}
function staticShock(S, m, f) {
  if (m.charge < m.bond) { m.charge++; m.boltPct += 5; }
  S.hurt(m, f, f.hp * m.k.st / 100, 'magic', 'static');
}
const venomHit = (S, m, f) => S.poison(m, f, m.max * m.k.venom / 1000, 'ability1');
function growFlesh(m, count) {
  const gained = Math.min(count, m.k.cap - m.stack);
  const hp = gained * (m.max0 * m.k.flesh / 100 + m.bond);
  m.stack += gained;
  m.max += hp;
  m.hp += hp;
}
export const TALENT_RANKS = [2, 4, 6];
export const AWAKE_RANK = 5, AWAKE_COST = 10;
export const FIGHTERS = [
  { id: 'gortak', name: tr('Гортак', 'Gortak'), title: tr('Мясник Гнилой Гавани', 'Butcher of Rot Harbor'), role: tr('Танк · Яд и здоровье', 'Tank · Poison and health'), weapon: tr('Крюк и тесак', 'Hook and cleaver'), c: '#9fbf5a', hp: 860, atk: 43, as: .7, armor: 4, reach: 2.4, speed: 3.0, style: 'butcher',
    affinity: tr('Здоровье усиливает яд ударов и укусов. Отрава ускоряет его действие.', 'More health strengthens the poison from hits and bites. The Poison school makes it deal damage faster.'),
    strong: tr('стрелков и лекарей: крюк сближает, а яд наносит периодический урон', 'marksmen and healers: his hook pulls them close and his poison deals damage over time'), weak: tr('урон от процента здоровья и очищение яда', 'health-based percentage damage and poison cleanses'),
    ab: [[tr('Мясной крюк', 'Meat Hook'), tr('Каждые {cd} с цепляет далёкого врага, подтаскивает к себе, наносит {hook%}% атаки и оглушает на {hs} с.', 'Every {cd}s, hooks a distant enemy, pulls them close, deals {hook%}% of attack and stuns them for {hs}s.')], [tr('Гора плоти', 'Mountain of Flesh'), tr('Получая удар, прибавляет {flesh}% начального здоровья к текущему и максимальному (до {cap} раз). Свои удары накладывают {venom} яда за 1000 максимального здоровья.', 'Each hit taken adds {flesh}% of starting health to current and max health, up to {cap} times. His hits apply {venom} poison per 1,000 max health.')]],
    ult: tr('Пожирание', 'Devour'), ultD: tr('Держит врага 1,3 с и четырежды кусает на 55% атаки. Каждый укус накладывает яд «Горы плоти» и лечит на {eat%}% урона.', 'Holds the enemy for 1.3s and bites four times for 55% of attack each. Each bite applies poison from Mountain of Flesh and heals for {eat%}% of damage dealt.'),
    k: { cd: 9, hook: 1.2, hs: .6, flesh: .8, cap: 40, venom: .3, eat: .7, en: 0 },
    bond: l => [
      tr(`Крюк накладывает ${2*l} яда.`, `Hook applies ${2*l} poison.`),
      tr(`Каждый слой плоти даёт ещё ${l} здоровья.`, `Each flesh stack adds ${l} more HP.`),
      tr(`Каждый укус наносит дополнительно ${4*l}% базового урона яда на враге.`, `Each bite adds ${4*l}% of the enemy’s base poison tick damage.`),
    ],
    on: { hit: venomHit, struck: (S, m) => growFlesh(m, 1) },
    tick: [{ cd: m => m.k.cd, first: .6, when: (m, f, d) => d > 3 && d < 10.5, do: (S, m, f) => {
      S.pull(m, f, 1.7);
      S.hurt(m, f, m.atk * m.k.hook, 'phys', 'hook');
      S.poison(m, f, 2 * m.bond, 'hook');
      S.stun(m, f, m.k.hs);
      m.energy += m.k.en;
    } }],
    multi: 4, cast: (S, m, f, i) => {
      if (!i) { S.stun(m, f, 1.3); S.fx('eat', m, f); }
      const d = S.hurt(m, f, m.atk * .55 + effectivePoison(f.poisonS) * .04 * m.bond, 'phys', 'ult');
      venomHit(S, m, f);
      S.heal(m, d * m.k.eat, 'ult');
      if (m.k.aw && i === 3) { m.tick[0].next = S.time; growFlesh(m, 8); }
    }, love: ['poison', 'health', 'healing'],
    aw: T(tr('Второе брюхо', 'Second Stomach'), tr('После Пожирания крюк сразу готов, а плоть растёт, как от 8 ударов.', 'Devour resets Meat Hook and grants as much flesh as taking 8 hits.'), m => { m.k.aw = 1; }),
    tal: [[T(tr('Запас плоти', 'Flesh Reserves'), tr('+10% здоровья.', '+10% health.'), m => { m.hpPct += 10; }), T(tr('Ядовитые клыки', 'Venomous Fangs'), tr('Удары и укусы накладывают вдвое больше собственного яда.', 'Hits and bites apply twice as much of his own poison.'), m => { m.k.venom *= 2; })],
      [T(tr('Лужёный желудок', 'Iron Stomach'), tr('Яд, ожог и кровотечение слабее на 35%.', 'Takes 35% less damage from poison, burn and bleed.'), m => { m.dotRes += 35; }), T(tr('Туша', 'Bulk'), tr('Гора плоти растёт вдвое быстрее.', 'Mountain of Flesh grows twice as fast.'), m => { m.k.flesh *= 2; })],
      [T(tr('Рывок', 'Yank'), tr('Крюк оглушает на 0,7 с дольше и даёт 35 энергии.', 'Meat Hook stuns for 0.7s longer and grants 35 energy.'), m => { m.k.hs += .7; m.k.en = 35; }), T(tr('Ненасытность', 'Insatiable'), tr('Пожирание лечит вдвое сильнее, энергия копится на 40% быстрее.', 'Devour heals twice as much. Gains energy 40% faster.'), m => { m.k.eat *= 2; m.energyPct += 40; })]] },
  { id: 'hagor', name: tr('Хагор', 'Hagor'), title: tr('Красный вождь', 'Red Warchief'), role: tr('Боец · Контратака', 'Fighter · Counterattack'), weapon: tr('Двусторонняя секира', 'Double-bladed axe'), c: '#e2502f', hp: 805, atk: 51, as: .78, armor: 7, reach: 2.5, speed: 3.3, style: 'axe',
    strong: tr('быстрых бойцов ближнего боя: чем чаще бьют, тем чаще он крутится', 'fast melee fighters: the more they hit him, the more often he spins'), weak: tr('стрелков и магов: до них вихрь не достаёт', 'marksmen and mages: his spin cannot reach them'),
    ab: [[tr('Контрвихрь', 'Counterspin'), tr('Когда его бьют вблизи, с шансом {spin}% раскручивает секиру: {mul%}% атаки чистым уроном.', 'When hit at close range, has a {spin}% chance to whirl his axe, dealing {mul%}% of attack as pure damage.')], [tr('Казнь', 'Execute'), tr('Если у врага меньше {exe}% здоровья, коронный приём убивает сразу.', 'His ultimate instantly kills enemies below {exe}% health.')]],
    ult: tr('Рубящая казнь', 'Culling Blow'), ultD: tr('Удар на 185% атаки. Ослабленного врага казнит.', 'Strikes for 185% of attack. Executes a weakened enemy.'),
    k: { spin: 27, mul: .95, exe: 22, far: 4, heal: 0 },
    bond: l => [
      tr(`Вихрь добавляет ${heroNumber(3*l)}% недостающего здоровья к урону.`, `Spins add ${heroNumber(3*l)}% of missing HP as damage.`),
      tr(`Каждый вихрь до следующего удара казни повышает её порог на ${heroNumber(4*l)} п. п. (до 3 раз).`, `Each spin raises the next execute threshold by ${heroNumber(4*l)} percentage points, up to 3 times.`),
      tr(`Если казнь не сработала, восстанавливаете ${l}% макс. здоровья.`, `A non-executing blow restores ${l}% max HP.`),
    ],
    on: { struck: (S, m, f) => {
      if (S.dist() < m.k.far && S.roll(m.k.spin)) {
        const d = counterspin(S, m, f);
        if (m.k.heal) S.heal(m, d * m.k.heal, 'tal11');
      }
    } },
    cast: (S, m, f) => {
      const threshold = m.k.exe + .4 * m.bond * m.charge;
      m.charge = 0;
      if (f.hp / f.max * 100 < threshold) {
        S.fx('execute', m, f);
        S.hurt(m, f, (f.hp + f.shieldS) * 3 + 50, 'pure', 'ult');
      } else {
        S.hurt(m, f, m.atk * 1.85, 'phys', 'ult');
        S.heal(m, m.max * m.bond / 100, 'ult');
      }
      for (let i = 0; i < 3 && m.k.aw && !f.dead; i++) counterspin(S, m, f);
    }, love: ['health', 'attack', 'shield'],
    affinity: tr('Запас здоровья позволяет пережить больше ударов и ответить контрвихрем.', 'More health lets him survive more hits and strike back with Counterspin.'),
    aw: T(tr('Палач орды', 'Executioner of the Horde'), tr('Рубящая казнь раскручивает ещё три контрвихря, на любом расстоянии.', 'Culling Blow triggers three extra Counterspins at any range.'), m => { m.k.aw = 1; }),
    tal: [[T(tr('Щитовые наручи', 'Shield Bracers'), tr('+14% шанса блока.', '+14% block chance.'), m => { m.block += 14; }), T(tr('Жажда боя', 'Battle Lust'), tr('+10% шанса контрвихря.', '+10% Counterspin chance.'), m => { m.k.spin += 10; })],
      [T(tr('Долгая тень секиры', 'Long Shadow of the Axe'), tr('Вихрь достаёт врага на любом расстоянии. Магия и периодический урон слабее на 20%.', 'Counterspin reaches enemies at any range. Takes 20% less magic damage and damage over time.'), m => { m.k.far = 20; m.magRes += 20; m.dotRes += 20; }), T(tr('Красная жатва', 'Red Harvest'), tr('Контрвихрь лечит на 65% урона. +8% здоровья.', 'Counterspin heals for 65% of damage dealt. +8% health.'), m => { m.k.heal = .65; m.hpPct += 8; })],
      [T(tr('Неостановимый', 'Unstoppable'), tr('Оглушения и замедления на нём вдвое короче.', 'Stuns and slows on him last half as long.'), m => { m.tenacity += 50; }), T(tr('Палач', 'Executioner'), tr('Порог казни выше на 16%, энергия копится на 45% быстрее.', 'Raises the execution threshold by 16%. Gains energy 45% faster.'), m => { m.k.exe += 16; m.energyPct += 45; })]] },
  { id: 'ren', name: tr('Рен', 'Ren'), title: tr('Безликий клинок', 'Faceless Blade'), role: tr('Дуэлянт · Криты', 'Duelist · Critical hits'), weapon: tr('Одати', 'Odachi'), c: '#f0a63c', hp: 670, atk: 42, as: 1.02, armor: 5, reach: 2.3, speed: 3.9, style: 'katana',
    affinity: tr('Каждый удар «Тысячи порезов» может стать критическим.', 'Every hit of Thousand Cuts can crit.'),
    strong: tr('магов и чародеев: в вихре на него не действует магия', 'mages and sorcerers: he is immune to magic while spinning'), weak: tr('тяжёлую броню и блоки', 'heavy armor and blocks'),
    ab: [[tr('Вихрь клинка', 'Blade Storm'), tr('Каждые {cd} с на {dur} с превращается в вихрь: {mul%}% атаки четыре раза в секунду. Магия, эффекты и оглушения на него не действуют.', 'Every {cd}s, spins for {dur}s, dealing {mul%}% of attack four times per second. Immune to magic, effects and stuns while spinning.')], [tr('Путь меча', 'Way of the Sword'), tr('+14% шанса критического удара.', '+14% critical hit chance.')]],
    ult: tr('Тысяча порезов', 'Thousand Cuts'), ultD: tr('Мгновенные удары ({n}) по 100% атаки со всеми эффектами. Пока режет — неуязвим.', 'Instantly strikes {n} times for 100% of attack each with all on-hit effects. Invulnerable during the strikes.'),
    k: { cd: 9, dur: 1.5, mul: .57, n: 3, heal: 0 }, stat: m => { m.crit += 14; },
    bond: l => [
      tr(`Начало вихря даёт ${l} заточки.`, `Starting a spin grants ${l} Edge.`),
      tr(`Крит даёт 1 заточку и ${l} энергии. Предел заточки: ${2*l}.`, `Crits grant 1 Edge and ${l} energy. Edge cap: ${2*l}.`),
      tr(`Последний удар тратит заточку: +12% атаки за единицу, до ${24*l}%.`, `The last cut spends all Edge for +12% attack per point, up to ${24*l}%.`),
    ],
    on: { crit: (S, m) => { m.charge = Math.min(2 * m.bond, m.charge + 1); m.energy += m.bond; } },
    tick: [{ cd: m => m.k.cd, first: 1.2, when: (m, f, d) => d < 3.4, do: (S, m, f) => {
      spin(S, m, f, m.k.dur);
      S.cleanseControl(m);
    } }],
    multi: m => m.k.n, cast: (S, m, f, i) => {
      m.invT = .22;
      const last = i === m.k.n - 1;
      S.strike(m, f, 1 + (last ? spend(m) * .12 : 0), 'ult');
      if (m.k.aw && last && !f.dead && !m.dead) spin(S, m, f, 1);
    }, love: ['crit', 'attack', 'evasion'],
    aw: T(tr('Без лица', 'Faceless'), tr('Тысяча порезов заканчивается вихрем на 1 с.', 'Thousand Cuts ends with a 1s Blade Storm.'), m => { m.k.aw = 1; }),
    tal: [[T(tr('Закалка странника', 'Wanderer’s Resolve'), tr('+8% здоровья.', '+8% health.'), m => { m.hpPct += 8; }), T(tr('Острая кромка', 'Keen Edge'), tr('+6% шанса крита, криты сильнее на 10%.', '+6% crit chance and +10% crit damage.'), m => { m.crit += 6; m.critMul += 10; })],
      [T(tr('Щель в доспехе', 'Chink in the Armor'), tr('Удары игнорируют 20% брони, блок врага режет только треть урона.', 'Hits ignore 20% of armor. Enemy blocks prevent only a third of the damage.'), m => { m.pen += 20; m.antiBlock = 1; }), T(tr('Долгий вихрь', 'Lingering Storm'), tr('Вихрь длится на 0,5 с дольше.', 'Blade Storm lasts 0.5s longer.'), m => { m.k.dur += .5; })],
      [T(tr('Дыхание', 'Breath'), tr('Вихрь лечит на 0,8% здоровья каждую четверть секунды.', 'Blade Storm restores 0.8% health every quarter second.'), m => { m.k.heal = .8; }), T(tr('Без счёта', 'Countless Cuts'), tr('Коронный приём наносит ещё один удар.', 'His ultimate strikes one more time.'), m => { m.k.n += 1; })]] },
  { id: 'eira', name: tr('Эйра', 'Eira'), title: tr('Дочь ледника', 'Daughter of the Glacier'), role: tr('Маг · Контроль', 'Mage · Control'), weapon: tr('Холод в ладонях', 'Frost in her palms'), c: '#7fd4ff', hp: 655, atk: 45, as: .88, armor: 3, reach: 6.4, speed: 2.8, style: 'caster', shot: 'ice',
    affinity: tr('Иней замедляет удары и набор энергии, пока Эйра готовит заморозку.', 'Frost slows attacks and energy gain while Eira prepares to freeze her enemy.'),
    strong: tr('медленных бойцов ближнего боя: они замерзают по дороге', 'slow melee fighters: they freeze before they reach her'), weak: tr('немоту, невосприимчивость к магии и быстрый урон', 'silence, magic immunity and burst damage'),
    ab: [[tr('Стужа', 'Frost'), tr('Удар накладывает холод: −{slow}% скорости за каждый. На {need} холода враг замерзает на {fr} с и получает {burst%}% атаки магией.', 'Hits apply Chill, reducing speed by {slow}% per stack. At {need} stacks, the enemy freezes for {fr}s and takes {burst%}% of attack as magic damage.')], [tr('Хрупкость', 'Brittle'), tr('Замороженный враг не уклоняется и не блокирует.', 'Frozen enemies cannot dodge or block.')]],
    ult: tr('Буран', 'Blizzard'), ultD: tr('Ледяные залпы ({n}) по 44% атаки магией, каждый накладывает холод.', 'Fires {n} icy volleys, each dealing 44% of attack as magic damage and applying Chill.'),
    k: { need: 6, fr: 1.3, slow: 4, burst: 1.65, n: 8, armor: 0, back: 0, brittle: 0 },
    bond: l => [
      tr(`Удары накладывают ${2*l} инея вдобавок к холоду.`, `Hits apply ${2*l} Frost alongside Chill.`),
      tr(`По замороженным целям +${l}% урона за каждые 10 инея, до ${5*l}%.`, `Frozen targets take +${l}% damage per 10 Frost, up to ${5*l}%.`),
      tr(`Каждый залп наносит ещё ${3*l}% от запаса инея врага (учитывается до 100).`, `Each volley adds ${3*l}% of enemy Frost as damage, counting up to 100 Frost.`),
    ],
    on: {
      hit: (S, m, f) => { S.apply(m, f, 'frost', 2 * m.bond, 'ability0'); S.chill(m, f, 1); },
      struck: (S, m, f) => { if (m.k.armor && S.dist() < 4) S.chill(m, f, 1); },
    },
    out: (m, f) => f.frozenT > 0 ? m.k.brittle + m.bond * Math.min(5, Math.floor(f.frost / 10)) : 0,
    multi: m => m.k.n, cast: (S, m, f, i) => {
      if (!i) { S.fx('blizzard', m, f, { d: m.k.n * .15 }); if (m.k.aw) S.chill(m, f, m.k.need); }
      S.hurt(m, f, m.atk * .44 + .03 * m.bond * Math.min(100, f.frost), 'magic', 'ult');
      S.chill(m, f, 1);
    }, love: ['frost', 'ultimate', 'injury'],
    aw: T(tr('Ледяная гробница', 'Ice Tomb'), tr('Буран сразу замораживает врага.', 'Blizzard instantly freezes the enemy.'), m => { m.k.aw = 1; }),
    tal: [[T(tr('Ледяной доспех', 'Ice Armor'), tr('+9 брони. Кто бьёт Эйру вблизи, получает холод.', '+9 armor. Melee attackers gain Chill when they hit Eira.'), m => { m.k.armor = 1; m.armor += 9; }), T(tr('Лютая стужа', 'Bitter Cold'), tr('Для заморозки хватает 4 единиц холода. Урон заморозки — 145% атаки вместо 165%.', 'Only 4 stacks of Chill are needed to freeze. Freezing deals 145% of attack instead of 165%.'), m => { m.k.need = 4; m.k.burst = 1.45; })],
      [T(tr('Скольжение', 'Glide'), tr('Заморозив врага вблизи, отъезжает на 4 метра. +10% здоровья.', 'Slides back 4 meters after freezing a nearby enemy. +10% health.'), m => { m.k.back = 1; m.hpPct += 10; }), T(tr('Ломкий лёд', 'Thin Ice'), tr('По замороженным +45% урона.', '+45% damage against frozen enemies.'), m => { m.k.brittle = 45; })],
      [T(tr('Сердце зимы', 'Heart of Winter'), tr('Восстанавливает 1,8% здоровья в секунду.', 'Restores 1.8% health per second.'), m => { m.regenPct += 1.8; }), T(tr('Вечный буран', 'Endless Blizzard'), tr('Коронный приём даёт ещё пять залпов.', 'Her ultimate fires five extra volleys.'), m => { m.k.n += 5; })]] },
  { id: 'liel', name: tr('Лиэль', 'Liel'), title: tr('Лунная стрела', 'Moon Arrow'), role: tr('Стрелок · Дистанция', 'Marksman · Range'), weapon: tr('Лунный лук', 'Moon bow'), c: '#7be0a8', hp: 595, atk: 42, as: 1.0, armor: 3, reach: 8, speed: 3.0, style: 'bow', shot: 'arrow',
    affinity: tr('Чем быстрее Лиэль стреляет, тем чаще срабатывают приёмы при попадании.', 'The faster Liel shoots, the more often her on-hit spells trigger.'),
    strong: tr('медленных врагов: держит дистанцию и расстреливает', 'slow enemies: she keeps her distance and shoots them down'), weak: tr('крюки, рывки и заморозку', 'hooks, dashes and freezing'),
    ab: [[tr('Верный глаз', 'True Aim'), tr('Стрелы наносят на {m}% больше урона за каждый метр до цели.', 'Arrows deal {m}% more damage per meter to the target.')], [tr('Отскок', 'Backstep'), tr('Если враг подошёл вплотную, раз в {cd} с отпрыгивает на 5 метров и замедляет его на 30%.', 'Once every {cd}s, if the enemy gets too close, leaps back 5 meters and slows them by 30%.')]],
    ult: tr('Звездопад', 'Starfall'), ultD: tr('Стрелы ({n}) по 75% атаки, каждая с эффектами удара.', 'Fires {n} arrows for 75% of attack each, all with on-hit effects.'),
    k: { m: 5.2, cd: 7, trap: 0, n: 4, dbl: 0 },
    bond: l => [
      tr(`Попадания с 4 м и дальше запасают стрелу, до ${l}.`, `Hits from 4 m or farther bank an arrow, up to ${l}.`),
      tr(`При отскоке выпускаете стрелу на ${10*l}% атаки и пополняете запас.`, `Fire a parting shot for ${10*l}% attack and refill your arrows.`),
      tr(`Первая стрела расходует запас: +10% атаки за стрелу, до ${10*l}%.`, `The opening shot spends stored arrows for +10% attack each, up to ${10*l}%.`),
    ],
    on: { attack: (S, m, f, v, t, c) => { c.mul += m.k.m * S.dist() / 100; },
      hit: (S, m, f, v, t, c) => {
        if (S.dist() >= 4) m.charge = Math.min(m.bond, m.charge + 1);
        if (!c.echo && m.k.dbl && S.roll(m.k.dbl)) S.strike(m, f, .6, 'tal11', true);
      } },
    tick: [{ cd: m => m.k.cd, first: 0, when: (m, f, d) => d < 3 && m.rootT <= 0, do: (S, m, f) => {
      S.leap(m, f, 5); S.slow(m, f, 30, 1.6);
      if (m.k.trap) S.stun(m, f, m.k.trap);
      S.fx('leap', m, f);
      m.charge = m.bond;
      S.hurt(m, f, m.atk * .1 * m.bond, 'phys', 'ability1');
    } }],
    multi: m => m.k.n, cast: (S, m, f, i) => {
      const c = m.crit;
      if (m.k.aw) m.crit = 100;
      S.strike(m, f, .75 + (i ? 0 : spend(m) * .1), 'ult');
      m.crit = c;
    }, love: ['attack', 'crit', 'poison'],
    aw: T(tr('Затмение', 'Eclipse'), tr('Каждая стрела Звездопада бьёт критом.', 'Every Starfall arrow is a critical hit.'), m => { m.k.aw = 1; }),
    tal: [[T(tr('Лёгкий шаг', 'Light Step'), tr('+12% уклонения.', '+12% dodge chance.'), m => { m.dodge += 12; }), T(tr('Дальний прицел', 'Long Sight'), tr('Ещё +4% урона стрел за метр.', 'Arrows deal an extra 4% damage per meter.'), m => { m.k.m += 4; })],
      [T(tr('Силок', 'Snare'), tr('Отскок оставляет капкан: враг оглушён на 0,6 с.', 'Backstep leaves a trap that stuns the enemy for 0.6s.'), m => { m.k.trap = .6; }), T(tr('Двойная тетива', 'Double Bowstring'), tr('16% шанс сразу пустить вторую стрелу на 60% урона.', '16% chance to immediately fire a second arrow for 60% damage.'), m => { m.k.dbl = 16; })],
      [T(tr('Ветер в спину', 'Tailwind'), tr('Отскок доступен на 2 с чаще.', 'Reduces Backstep’s cooldown by 2s.'), m => { m.k.cd -= 2; }), T(tr('Небо стрел', 'Sky of Arrows'), tr('Звездопад выпускает ещё три стрелы.', 'Starfall fires three extra arrows.'), m => { m.k.n += 3; })]] },
  { id: 'torvin', name: tr('Торвин', 'Torvin'), title: tr('Громовержец', 'Thunderlord'), role: tr('Маг · Убийца танков', 'Mage · Tank killer'), weapon: tr('Молнии', 'Lightning'), c: '#ffe066', hp: 665, atk: 40, as: .92, armor: 3, reach: 6, speed: 2.8, style: 'caster', shot: 'spark',
    affinity: tr('Восстановление энергии ускоряет «Гнев небес», а сила коронного приёма усиливает молнию.', 'Energy regeneration makes Heaven’s Wrath available sooner. Ultimate power strengthens its lightning.'),
    strong: tr('толстых врагов: бьёт в процентах от их здоровья', 'high-health enemies: he deals a percentage of their health as damage'), weak: tr('быстрый урон вплотную и вихрь Рена', 'close-range burst damage and Ren’s Blade Storm'),
    ab: [[tr('Статика', 'Static'), tr('Удар добавляет {st}% текущего здоровья врага магией. Любая молния тоже.', 'Hits and lightning bolts deal an extra {st}% of the enemy’s current health as magic damage.')], [tr('Проводник', 'Conductor'), tr('Молнии приёмов сильнее на 20%.', 'Lightning from spells deals 20% more damage.')]],
    ult: tr('Гнев небес', 'Heaven’s Wrath'), ultD: tr('Молния с неба на 300% атаки и оглушение на {stun} с.', 'A bolt from the sky deals 300% of attack and stuns the enemy for {stun}s.'),
    k: { st: 4.5, n: 1, stun: .7, skin: 0 }, stat: m => { m.boltPct += 20; },
    bond: l => [
      tr(`Статика даёт заряд, до ${l}.`, `Static stores a charge, up to ${l}.`),
      tr(`Каждый заряд добавляет 5% к силе молний, до ${5*l}%.`, `Each charge adds 5% lightning power, up to ${5*l}%.`),
      tr(`После молнии тратит заряды, возвращая по 3 энергии, до ${3*l}.`, `After the bolt, spend charges to recover 3 energy each, up to ${3*l}.`),
    ],
    on: { hit: staticShock, bolt: staticShock, struck: (S, m, f) => { if (m.k.skin && S.roll(m.k.skin)) { S.bolt(m, f, m.atk * .5, 'skin'); S.stun(m, f, .35); } } },
    multi: m => m.k.n, cast: (S, m, f) => {
      S.fx('sky', m, f);
      S.bolt(m, f, m.atk * 3, 'ult', true);
      m.boltPct -= m.charge * 5;
      m.energy += spend(m) * 3;
      S.stun(m, f, m.k.stun);
      if (m.k.aw) m.stormN = 5;
    }, tick: [{ cd: () => .8, first: 0, when: m => m.stormN > 0, do: (S, m, f) => { m.stormN--; S.bolt(m, f, m.atk * .55, 'storm', true); } }], love: ['ultimate', 'frost', 'chaos'],
    aw: T(tr('Гроза', 'Thunderstorm'), tr('После Гнева небес над врагом ещё 4 секунды бьют молнии.', 'Lightning keeps striking the enemy for 4s after Heaven’s Wrath.'), m => { m.k.aw = 1; }),
    tal: [[T(tr('Заряженная кожа', 'Charged Skin'), tr('Кто бьёт Торвина, с шансом 22% ловит молнию и оглушение на 0,35 с.', 'Anyone who hits Torvin has a 22% chance to be struck by lightning and stunned for 0.35s.'), m => { m.k.skin = 22; }), T(tr('Высокое напряжение', 'High Voltage'), tr('Статика +1,8%.', 'Static gains +1.8%.'), m => { m.k.st += 1.8; })],
      [T(tr('Грозовой щит', 'Storm Shield'), tr('Начинает бой со щитом на 17% здоровья.', 'Starts combat with a shield equal to 17% of health.'), m => { m.startShield += 17; }), T(tr('Раскат', 'Thunder Roll'), tr('Молнии сильнее ещё на 27%.', 'Lightning deals another 27% damage.'), m => { m.boltPct += 27; })],
      [T(tr('Гром среди ясного неба', 'Bolt from the Blue'), tr('Коронный приём оглушает на 1,2 с дольше, энергия копится на 25% быстрее.', 'His ultimate stuns for 1.2s longer. Gains energy 25% faster.'), m => { m.k.stun += 1.2; m.energyPct += 25; }), T(tr('Двойной гнев', 'Double Wrath'), tr('Молния с неба бьёт дважды.', 'Lightning from the sky strikes twice.'), m => { m.k.n = 2; })]] },
  { id: 'azkar', name: tr('Аз’кар', 'Az’kar'), title: tr('Пожиратель душ', 'Soul Eater'), role: tr('Стрелок · Рост в бою', 'Marksman · Combat scaling'), weapon: tr('Теневые когти', 'Shadow claws'), c: '#c0392b', hp: 700, atk: 42, as: .98, armor: 4, reach: 4.8, speed: 3.2, style: 'claws', shot: 'soul',
    strong: tr('затяжных боёв и защитных сборок: с каждым ударом больнее', 'long fights and defensive builds: each hit hurts more than the last'), weak: tr('быстрое начало: без душ он слаб', 'early aggression: he is weak without souls'),
    ab: [[tr('Жатва душ', 'Soul Harvest'), tr('Каждый удар забирает душу: +{s}% урона ударов, до {cap} душ.', 'Each hit claims a soul, increasing hit damage by {s}% per soul, up to {cap} souls.')], [tr('Мрак', 'Darkness'), tr('Броня врага ниже на {dark}.', 'Reduces enemy armor by {dark}.')]],
    ult: tr('Реквием', 'Requiem'), ultD: tr('Выпускает души: 110% атаки плюс {ult%}% за каждую, страх на 0,6 с. Половина душ остаётся.', 'Releases souls for 110% of attack plus {ult%}% per soul and inflicts fear for 0.6s. Retains half the souls.'),
    k: { s: 4, cap: 24, ult: .22, dark: 7, start: 0, heal: 0, two: 0 },
    bond: l => [
      tr(`Каждая новая душа даёт ${l} пыла.`, `Each new soul grants ${l} Fury.`),
      tr(`Снятая в начале боя броня даёт по ${l} пыла за единицу.`, `Gain ${l} Fury per point of armor stripped at battle start.`),
      tr(`Первые 100 пыла добавляют к урону по ${heroNumber(2*l)} за единицу.`, `Each of the first 100 Fury adds ${heroNumber(2*l)} damage.`),
    ],
    on: {
      start: (S, m, f) => {
        m.stack = m.k.start;
        f.armor -= m.k.dark;
        S.apply(m, f, 'fury', m.bond * m.k.dark, 'ability1');
      },
      attack: (S, m, f, v, t, c) => { c.mul += m.stack * m.k.s / 100; },
      hit: (S, m, f) => {
        const n = Math.min(m.k.cap - m.stack, m.k.two && S.roll(m.k.two) ? 2 : 1);
        m.stack += n;
        S.apply(m, f, 'fury', m.bond * n, 'ability0');
        S.emit('soul', { who: m.side });
        if (m.k.heal) S.heal(m, m.max * m.k.heal / 100, 'tal10');
      },
    },
    cast: (S, m, f) => {
      const n = m.stack;
      S.fx('requiem', m, f, { n });
      const d = S.hurt(m, f, m.atk * (1.1 + m.k.ult * n) + .2 * m.bond * Math.min(100, m.fury), 'magic', 'ult');
      S.stun(m, f, .6);
      if (m.k.aw) S.heal(m, d * .6, 'awake'); else m.stack = Math.floor(n / 2);
    }, love: ['fury', 'attack', 'crit'],
    affinity: tr('Пыл ускоряет удары и помогает собрать души для «Реквиема».', 'Fury speeds up attacks and helps gather souls for Requiem.'),
    aw: T(tr('Вечный голод', 'Endless Hunger'), tr('Реквием лечит на 60% урона и не тратит души.', 'Requiem heals for 60% of damage dealt and consumes no souls.'), m => { m.k.aw = 1; }),
    tal: [[T(tr('Ранняя жатва', 'Early Harvest'), tr('Начинает бой с 11 душами.', 'Starts combat with 11 souls.'), m => { m.k.start = 11; }), T(tr('Алчность', 'Greed'), tr('Вмещает на 14 душ больше, первые 5 уже с ним.', 'Can hold 14 more souls and starts with 5.'), m => { m.k.cap += 14; m.k.start = 5; })],
      [T(tr('Сытость', 'Sated'), tr('Каждая душа лечит на 1,5% здоровья.', 'Each soul restores 1.5% health.'), m => { m.k.heal = 1.5; }), T(tr('Двойная жатва', 'Double Harvest'), tr('С шансом 65% забирает сразу две души.', '65% chance to claim two souls at once.'), m => { m.k.two = 65; })],
      [T(tr('Глубокий мрак', 'Deep Darkness'), tr('Броня врага ниже ещё на 12.', 'Reduces enemy armor by another 12.'), m => { m.k.dark += 12; }), T(tr('Хор мёртвых', 'Choir of the Dead'), tr('Реквием получает вдвое больше урона от каждой души.', 'Each soul adds twice as much damage to Requiem.'), m => { m.k.ult *= 2; })]] },
  { id: 'valdemar', name: tr('Вальдемар', 'Valdemar'), title: tr('Король-мертвец', 'Undead King'), role: tr('Боец · Возрождение', 'Fighter · Resurrection'), weapon: tr('Двуручный меч', 'Greatsword'), c: '#6dffb0', hp: 695, atk: 49, as: .74, armor: 7, reach: 2.6, speed: 3.1, style: 'great',
    affinity: tr('Чем выше запас здоровья, тем больше здоровья вернёт «Второе рождение».', 'The more health he has, the more Rebirth restores.'),
    strong: tr('взрывного урона: убивать его приходится дважды', 'burst damage: enemies must kill him twice'), weak: tr('яд — он остаётся и после возрождения', 'poison: it persists after resurrection'),
    ab: [[tr('Второе рождение', 'Rebirth'), tr('После первой смерти встаёт через 1,6 с с {rev}% здоровья.', 'After his first death, rises again in 1.6s with {rev}% health.')], [tr('Голод могилы', 'Grave Hunger'), tr('Удары лечат на 8% урона.', 'Hits heal for 8% of damage dealt.')]],
    ult: tr('Могильный огонь', 'Gravefire'), ultD: tr('Сгусток мёртвого пламени: 160% атаки магией и оглушение на {stun} с.', 'A ball of spectral flame deals 160% of attack as magic damage and stuns for {stun}s.'),
    k: { rev: 28, rage: 0, stun: 1.1, slow: 0 }, stat: m => { m.leech += 8; },
    bond: l => [
      tr(`При возрождении возвращает ещё 25% восстановленного за бой здоровья, до ${2*l}% макс. здоровья.`, `Revive with an extra 25% of HP restored this fight, capped at ${2*l}% max HP.`),
      tr(`Удары дополнительно лечат на ${heroNumber(l)}% макс. здоровья.`, `Hits also restore ${heroNumber(l)}% max HP.`),
      tr(`К урону добавляется ${l}% макс. здоровья, после возрождения — ${2*l}%.`, `Add ${l}% max HP as damage, or ${2*l}% after rebirth.`),
    ],
    on: {
      hit: (S, m) => S.heal(m, m.max * .001 * m.bond, 'ability1'),
      lethal: (S, m, f, v, t) => {
        if (t.used) return false;
        t.used = 1;
        m.hp = Math.min(m.max, m.max * m.k.rev / 100 + Math.min(m.healed * .25, m.max * .02 * m.bond));
        m.downT = m.invT = 1.6; m.swing = null; m.stunT = 0;
        const p = m.poisonS;
        S.cleanse(m); m.poisonS = p; m.reborn = 1;
        if (m.k.aw) { m.energy = 100; S.shield(m, m.max * .10); }
        S.emit('revive', { who: m.side, d: 1.6 });
        if (m.k.slow) S.slow(m, f, m.k.slow, 5);
        return true;
      },
    },
    haste: m => (m.reborn ? m.k.rage : 0), out: m => (m.reborn ? m.k.rage : 0),
    cast: (S, m, f) => {
      S.fx('grave', m, f);
      S.hurt(m, f, m.atk * 1.6 + m.max * m.bond * (m.reborn ? .02 : .01), 'magic', 'ult');
      S.stun(m, f, m.k.stun);
    }, love: ['health', 'healing', 'shield'],
    aw: T(tr('Вечный король', 'Eternal King'), tr('Встаёт из мёртвых с полной энергией и щитом на 10% здоровья.', 'Rises with full energy and a shield equal to 10% of health.'), m => { m.k.aw = 1; }),
    tal: [[T(tr('Сухие кости', 'Dry Bones'), tr('Яд, ожог и кровотечение слабее на 35%.', 'Takes 35% less damage from poison, burn and bleed.'), m => { m.dotRes += 35; }), T(tr('Кровь врага', 'Enemy Blood'), tr('+9% вампиризма.', '+9% lifesteal.'), m => { m.leech += 9; })],
      [T(tr('Холод склепа', 'Crypt Chill'), tr('Возрождение замедляет врага на 45% на 5 с. +6 брони.', 'Resurrection slows the enemy by 45% for 5s. +6 armor.'), m => { m.k.slow = 45; m.armor += 6; }), T(tr('Смертный удар', 'Deathblow'), tr('+12% шанса крита, криты сильнее на 30%.', '+12% crit chance and +30% crit damage.'), m => { m.crit += 12; m.critMul += 30; })],
      [T(tr('Полная луна', 'Full Moon'), tr('Возрождается, сохранив ещё +24% здоровья.', 'Rises with an additional 24% health.'), m => { m.k.rev += 24; }), T(tr('Гнев мёртвых', 'Wrath of the Dead'), tr('После возрождения +45% урона и скорости атаки.', 'Gains +45% damage and attack speed after resurrection.'), m => { m.k.rage = 45; })]] },
  { id: 'selis', name: tr('Селис', 'Selis'), title: tr('Горгона Затонувшего храма', 'Gorgon of the Sunken Temple'), role: tr('Дуэлянт · Яд и камень', 'Duelist · Poison and stone'), weapon: tr('Парные клинки', 'Twin blades'), c: '#58d6b8', hp: 635, atk: 35, as: 1.12, armor: 4, reach: 2.2, speed: 3.6, style: 'dual',
    affinity: tr('Чем больше урона наносит яд, тем быстрее восстанавливается чешуя.', 'The more damage her poison deals, the faster her scales regenerate.'),
    strong: tr('одиночных тяжёлых ударов: чешуя принимает половину', 'single heavy hits: her scales absorb half the damage'), weak: tr('очищение, чистый урон и бойцов, которые быстро сбивают чешую', 'cleanses, pure damage and fighters who quickly break her scales'),
    ab: [[tr('Чешуя', 'Scales'), tr('Запас в {ward}% здоровья принимает на себя {abs}% урона. Яд на враге восстанавливает его.', 'A ward equal to {ward}% of health absorbs {abs}% of incoming damage. Poison on the enemy restores it.')], [tr('Змеиный укус', 'Snakebite'), tr('Каждый удар накладывает {p} яда за 30 атаки.', 'Each hit applies {p} poison per 30 attack.')]],
    ult: tr('Каменный взгляд', 'Stone Gaze'), ultD: tr('Обращает врага в камень на {st} с. По камню удары сильнее на {amp}%.', 'Turns the enemy to stone for {st}s. Hits deal {amp}% more damage to petrified enemies.'),
    k: { ward: 31, abs: 50, p: .8, st: 1.5, amp: 35, back: .25, skin: 0, shed: 0, crack: 0, haste: 0 },
    bond: l => [
      tr(`Яд восстанавливает чешую ещё на ${3*l}% нанесённого урона.`, `Poison restores an extra ${3*l}% of its damage as scales.`),
      tr(`При полной чешуе +${l} яда за удар. Бонус пропорционален остатку чешуи.`, `Hits add up to ${l} poison in proportion to remaining scales.`),
      tr(`Взгляд наносит магический урон в размере ${4*l}% оставшейся чешуи.`, `Gaze deals ${4*l}% of remaining scales as magic damage.`),
    ],
    on: {
      hit: (S, m, f) => S.poison(m, f, m.k.p * m.atk / 30 + m.bond * m.wardS / m.wardMax, 'ability1'),
      poisonTick: (S, m, f, v, t, c) => { m.wardS = Math.min(m.wardMax, m.wardS + c.dmg * (m.k.back + .03 * m.bond)); },
      struck: (S, m, f, v, t) => { if (m.k.skin && S.roll(m.k.skin)) S.stone(m, f, .6); if (m.k.shed && !t.shed && m.wardS <= 0) { t.shed = 1; m.wardS = m.wardMax * .8; S.fx('shed', m, m); } },
    },
    haste: (m, f) => (f.poisonS > 0 ? m.k.haste : 0), out: (m, f) => (f.stoneT > 0 ? m.k.amp : 0),
    cast: (S, m, f) => {
      S.fx('gaze', m, f); S.stone(m, f, m.k.st);
      S.hurt(m, f, m.wardS * .04 * m.bond, 'magic', 'ult');
      if (m.k.aw && f.poisonS > 0) { S.fx('asp', m, f); S.hurt(m, f, effectivePoison(f.poisonS) * 7, 'magic', 'ult'); }
      if (m.k.crack) S.hurt(m, f, m.atk * m.k.crack, 'phys', 'ult');
    }, love: ['poison', 'crit', 'shield'],
    aw: T(tr('Гнев Горгоны', 'Gorgon’s Wrath'), tr('Каменный взгляд взрывает яд на враге: 7-кратный базовый урон яда, до 1050 до усилений.', 'Stone Gaze detonates poison on the enemy for 7 times its base damage, capped at 1,050 before bonuses.'), m => { m.k.aw = 1; }),
    tal: [[T(tr('Сброс кожи', 'Shed Skin'), tr('Когда чешуя сбита, один раз за бой отрастает на 80%.', 'Once per fight, broken scales regrow to 80% strength.'), m => { m.k.shed = 1; }), T(tr('Гадючий яд', 'Viper Venom'), tr('Ещё 1 яда за каждые 30 атаки.', 'Applies 1 extra poison per 30 attack.'), m => { m.k.p += 1; })],
      [T(tr('Каменная кожа', 'Stone Skin'), tr('Кто бьёт Селис, с шансом 14% каменеет на 0,6 с.', 'Anyone who hits Selis has a 14% chance to turn to stone for 0.6s.'), m => { m.k.skin = 14; }), T(tr('Танец кобры', 'Cobra Dance'), tr('+35% скорости атаки по отравленному.', '+35% attack speed against poisoned enemies.'), m => { m.k.haste = 35; })],
      [T(tr('Панцирь', 'Carapace'), tr('Чешуя принимает на 25% больше урона, запас выше на 14%.', 'Scales absorb 25% more damage and gain 14% more capacity.'), m => { m.k.abs += 25; m.k.ward += 14; }), T(tr('Раскол', 'Shatter'), tr('Взгляд ещё и бьёт на 220% атаки, камень держится на 0,6 с дольше.', 'Stone Gaze also deals 220% of attack and petrifies for 0.6s longer.'), m => { m.k.crack = 2.2; m.k.st += .6; })]] },
  { id: 'moloch', name: tr('Молох', 'Moloch'), title: tr('Изгнанник бездны', 'Exile of the Abyss'), role: tr('Боец · Немота', 'Fighter · Silence'), weapon: tr('Пылающий меч', 'Flaming sword'), c: '#ff7a2f', hp: 795, atk: 51, as: .7, armor: 6, reach: 2.6, speed: 3.1, style: 'great',
    affinity: tr('Уязвимость повышает урон от ожогов и «Клейма».', 'Vulnerability increases damage from burns and Brand.'),
    strong: tr('сборок на приёмах: печать отключает их целиком', 'spell-based builds: his seal disables all their spells'), weak: tr('простой физический урон, которому нечего отключать', 'straight physical damage: there is nothing to disable'),
    ab: [[tr('Печать бездны', 'Abyssal Seal'), tr('Каждые {cd} с немота на {sil} с: приёмы и черта врага не срабатывают, энергия не растёт.', 'Every {cd}s, silences the enemy for {sil}s, disabling their spells, trait and energy gain.')], [tr('Жар', 'Heat'), tr('Враг ближе 4,5 м получает {aura} ожога в секунду.', 'Enemies within 4.5 meters gain {aura} burn per second.')]],
    ult: tr('Клеймо', 'Brand'), ultD: tr('Удар на 165% атаки, 8 ожога и ещё {per} урона за каждый ожог на враге.', 'Strikes for 165% of attack, applies 8 burn and deals {per} extra damage per burn on the enemy.'),
    k: { cd: 9, sil: 2, aura: 1.7, per: 2, slow: 0, heal: 0 },
    on: { burnTick: (S, m, f, v, t, c) => { if (m.k.heal) S.heal(m, c.dmg * m.k.heal, 'tal20'); } },
    bond: l => [
      tr(`Печать наносит ${2*l} уязвимости.`, `The seal inflicts ${2*l} Injury.`),
      tr(`При уязвимости врага аура добавляет ${heroNumber(2*l)} ожога в секунду.`, `An injured enemy takes ${heroNumber(2*l)} extra burn per second from the aura.`),
      tr(`Клеймо оставляет 1 уязвимость за каждые 2 ожога, до ${3*l}.`, `Brand leaves 1 Injury per 2 burn, up to ${3*l}.`),
    ],
    tick: [{ cd: m => m.k.cd, first: 2, when: (m, f, d) => d < 6, do: (S, m, f) => {
      S.silence(m, f, m.k.sil);
      S.apply(m, f, 'injury', 2 * m.bond, 'ability0');
      if (m.k.slow) S.slow(m, f, m.k.slow, m.k.sil);
    } }, { cd: () => .5, first: 0, when: (m, f, d) => d < 4.5, do: (S, m, f) =>
      S.burn(m, f, m.k.aura / 2 + (f.injury + f.permInjury > 0 ? .1 * m.bond : 0), 'ability1') }],
    cast: (S, m, f) => {
      S.fx('brand', m, f);
      S.hurt(m, f, m.atk * 1.65, 'phys', 'ult');
      S.burn(m, f, 8, 'ult');
      S.hurt(m, f, f.burnS * m.k.per * m.power, 'magic', 'ult');
      if (m.k.aw) { S.silence(m, f, 1); S.burn(m, f, 5, 'ult'); }
      S.apply(m, f, 'injury', Math.min(3 * m.bond, Math.floor(f.burnS / 2)), 'ult');
    }, love: ['injury', 'fury', 'ultimate'],
    aw: T(tr('Врата бездны', 'Gates of the Abyss'), tr('Клеймо накладывает немоту на 1 с и ещё 5 ожога.', 'Brand silences for 1s and applies 5 extra burn.'), m => { m.k.aw = 1; }),
    tal: [[T(tr('Адская шкура', 'Infernal Hide'), tr('Магия и ожог слабее на 25%. +5 брони.', 'Takes 25% less magic and burn damage. +5 armor.'), m => { m.magRes += 25; m.armor += 5; }), T(tr('Пекло', 'Inferno'), tr('Жар накладывает ещё 1,6 ожога в секунду.', 'Heat applies an extra 1.6 burn per second.'), m => { m.k.aura += 1.6; })],
      [T(tr('Кандалы', 'Shackles'), tr('Печать ещё и замедляет на 40%. +0,8 к скорости бега.', 'Abyssal Seal also slows by 40%. +0.8 movement speed.'), m => { m.k.slow = 40; m.speed += .8; }), T(tr('Долгая печать', 'Lingering Seal'), tr('Немота длится на 1,6 с дольше.', 'Silence lasts 1.6s longer.'), m => { m.k.sil += 1.6; })],
      [T(tr('Пламя жизни', 'Flame of Life'), tr('Лечит на 25% урона от ожога.', 'Heals for 25% of burn damage dealt.'), m => { m.k.heal = .25; }), T(tr('Детонация', 'Detonation'), tr('Клеймо наносит ещё 4 урона за каждый ожог.', 'Brand deals 4 more damage per burn.'), m => { m.k.per += 4; })]] },
  { id: 'cassius', name: tr('Кассий', 'Cassius'), title: tr('Щит павшего легиона', 'Shield of the Fallen Legion'), role: tr('Танк · Блок', 'Tank · Block'), weapon: tr('Меч и башенный щит', 'Sword and tower shield'), c: '#e0913a', hp: 820, atk: 47, as: .84, armor: 7, reach: 2.3, speed: 3.2, style: 'shield',
    affinity: tr('Заслон снижает урон, пока Кассий наращивает атаку блоками.', 'Barrier reduces incoming damage while Cassius builds up attack by blocking.'),
    strong: tr('частых слабых ударов: каждый блок делает его сильнее', 'frequent weak hits: each block makes him stronger'), weak: tr('магию, яд и ожог: щит от них не спасает', 'magic, poison and burn: his shield cannot stop them'),
    ab: [[tr('Железный строй', 'Iron Formation'), tr('+{bl}% шанса блока. Каждый блок даёт +{pr}% атаки до конца боя, до {cap} раз.', '+{bl}% block chance. Each block grants +{pr}% attack for the rest of combat, up to {cap} times.')], [tr('Раскол брони', 'Sunder Armor'), tr('Каждый удар снимает с врага {br} брони, всего до {bcap}.', 'Each hit strips {br} enemy armor, up to {bcap} in total.')]],
    ult: tr('Удар легиона', 'Legion Strike'), ultD: tr('Таран щитом: {ult%}% атаки, оглушение на {st} с и щит на {sh}% здоровья.', 'Bashes with his shield for {ult%}% of attack, stuns for {st}s and gains a shield equal to {sh}% of health.'),
    k: { bl: 18, pr: 3, cap: 10, br: 1, bcap: 12, ult: 1.9, st: .9, sh: 9, mag: 0, back: 0 }, stat: m => { m.block += m.k.bl; },
    bond: l => [
      tr(`Каждый блок даёт ${3*l} заслона.`, `Each block grants ${3*l} Barrier.`),
      tr(`Удары наносят ещё 40% текущего заслона физическим уроном, до ${12*l}.`, `Hits deal 40% of current Barrier as extra physical damage, up to ${12*l}.`),
      tr(`Четыре волны по ${2*l} заслона с интервалом 0,5 с.`, `Gain ${2*l} Barrier every 0.5s for 2s.`),
    ],
    on: {
      block: (S, m, f, v, t) => {
        if (m.stack < m.k.cap) { m.stack++; m.atk += m.atk0 * m.k.pr / 100; }
        S.apply(m, f, 'barrier', 3 * m.bond, 'ability0');
        if (m.k.back) S.hurt(m, f, m.atk * m.k.back, 'phys', 'tal11');
      },
      hit: (S, m, f, v, t) => {
        const x = Math.min(m.k.br, m.k.bcap - (t.b || 0));
        if (x > 0) { t.b = (t.b || 0) + x; f.armor -= x; }
        S.hurt(m, f, Math.min(12 * m.bond, .4 * (m.barrier + m.permBarrier)), 'phys', 'ability1');
      },
      tick: (S, m, f) => {
        if (!m.ramparts?.length) return;
        while (m.ramparts[0] <= S.time + 1e-8) {
          m.ramparts.shift();
          S.apply(m, f, 'barrier', 2 * m.bond, 'ult');
        }
      },
    },
    cast: (S, m, f) => {
      S.fx('legion', m, f);
      S.hurt(m, f, m.atk * m.k.ult, 'phys', 'ult');
      S.stun(m, f, m.k.st);
      S.shield(m, m.max * m.k.sh / 100);
      if (m.bond) {
        m.ramparts ??= [];
        for (let i = 1; i <= 4; i++) m.ramparts.push(S.time + i * .5);
        m.ramparts.sort((a, b) => a - b);
      }
      if (m.k.aw && !f.dead) for (let i = 0; i < 2; i++) S.strike(m, f, .7, 'ult');
    }, love: ['shield', 'health', 'ward'],
    aw: T(tr('Легион встаёт', 'The Legion Rises'), tr('После тарана наносит ещё два удара мечом по 70% атаки.', 'Follows the bash with two sword strikes for 70% of attack each.'), m => { m.k.aw = 1; }),
    tal: [[T(tr('Заговорённый щит', 'Enchanted Shield'), tr('Магия, яд и ожог слабее на 22%.', 'Takes 22% less magic, poison and burn damage.'), m => { m.magRes += 22; m.dotRes += 22; }), T(tr('Плечом к плечу', 'Shoulder to Shoulder'), tr('Блок даёт в полтора раза больше атаки.', 'Each block grants 50% more attack.'), m => { m.k.pr *= 1.5; })],
      [T(tr('Устав легиона', 'Legion Code'), tr('Оглушения и замедления короче на 30%. +5% здоровья.', 'Stuns and slows last 30% less time. +5% health.'), m => { m.tenacity += 30; m.hpPct += 5; }), T(tr('Ответный выпад', 'Riposte'), tr('После блока бьёт в ответ на 30% атаки.', 'After blocking, strikes back for 30% of attack.'), m => { m.k.back = .3; })],
      [T(tr('Стена щитов', 'Shield Wall'), tr('Удар легиона даёт щит на 12% здоровья больше.', 'Legion Strike grants an extra 12% of health as a shield.'), m => { m.k.sh += 12; }), T(tr('Пробой', 'Breakthrough'), tr('Снимает вдвое больше брони, коронный приём сильнее на 70% атаки.', 'Strips twice as much armor. His ultimate deals an extra 70% of attack.'), m => { m.k.br *= 2; m.k.bcap *= 2; m.k.ult += .7; })]] },
  { id: 'morok', name: tr('Морок', 'Morok'), title: tr('Шёпот из тумана', 'Whisper in the Mist'), role: tr('Убийца · Рывок', 'Assassin · Dash'), weapon: tr('Отравленные серпы', 'Poisoned sickles'), c: '#9be04a', hp: 635, atk: 38, as: 1.04, armor: 4, reach: 2.2, speed: 4.1, style: 'dual',
    affinity: tr('Больше критов — чаще срабатывает «Змеиный укус», накладывая яд и кровотечение.', 'More crits trigger Snakebite more often, applying poison and bleed.'),
    strong: tr('стрелков и магов: из тени он сразу рядом', 'marksmen and mages: he emerges from the shadows right beside them'), weak: tr('толстую броню, блоки и щиты', 'heavy armor, blocks and shields'),
    ab: [[tr('Дымка тени', 'Shadow Veil'), tr('Каждые {cd} с исчезает и бьёт из-за спины на {mul%}% атаки. Удар всегда критический.', 'Every {cd}s, vanishes and strikes from behind for {mul%}% of attack. Always crits.')], [tr('Змеиный укус', 'Snakebite'), tr('+{cr}% шанса крита. Крит накладывает {p} яда и {b} кровотечения.', '+{cr}% crit chance. Crits apply {p} poison and {b} bleed.')]],
    ult: tr('Тихая казнь', 'Silent Execution'), ultD: tr('Удар на {ult%}% атаки плюс {miss}% недостающего здоровья врага. Немота на {sil} с.', 'Strikes for {ult%}% of attack plus {miss}% of the enemy’s missing health. Silences for {sil}s.'),
    k: { cd: 8.5, mul: .95, cr: 10, p: 1.5, b: 2, ult: 1.25, miss: 14, sil: 1, inv: .5, heal: 0 }, stat: m => { m.crit += m.k.cr; },
    bond: l => [
      tr(`Каждый крит приближает следующий прыжок на ${heroNumber(2*l)} с.`, `Each crit brings the next blink ${heroNumber(2*l)}s closer.`),
      tr(`Криты накладывают ещё ${l} кровотечения.`, `Crits apply ${l} more bleed.`),
      tr(`Каждая единица кровотечения добавляет ${heroNumber(5*l)} урона.`, `Each bleed stack adds ${heroNumber(5*l)} damage.`),
    ],
    on: { crit: (S, m, f) => {
      m.tick[0].next -= .2 * m.bond;
      S.poison(m, f, m.k.p, 'ability1');
      S.bleed(m, f, m.k.b + m.bond, 'ability1');
      if (m.k.heal) S.heal(m, m.max * m.k.heal / 100, 'tal20');
    } },
    tick: [{ cd: m => m.k.cd, first: .8, when: (m, f, d) => d < 10, do: (S, m, f) => S.blink(m, f) }],
    cast: (S, m, f) => {
      S.fx('hush', m, f);
      S.hurt(m, f, m.atk * m.k.ult + (f.max - f.hp) * m.k.miss / 100 + .5 * m.bond * f.bleed, 'phys', 'ult');
      if (!f.dead) S.silence(m, f, m.k.sil);
      if (m.k.aw && !f.dead) S.blink(m, f);
    }, love: ['crit', 'poison', 'injury'],
    aw: T(tr('Две тени', 'Twin Shadows'), tr('Тихая казнь сразу повторяет удар из-за спины.', 'Silent Execution immediately repeats the strike from behind.'), m => { m.k.aw = 1; }),
    tal: [[T(tr('Плащ тумана', 'Mist Cloak'), tr('+12% уклонения.', '+12% dodge chance.'), m => { m.dodge += 12; }), T(tr('Чёрный яд', 'Black Venom'), tr('Крит накладывает ещё 2 яда.', 'Crits apply 2 extra poison.'), m => { m.k.p += 2; })],
      [T(tr('Щель в латах', 'Gap in the Plate'), tr('Удары игнорируют 45% брони, блок врага режет только треть урона.', 'Hits ignore 45% of armor. Enemy blocks prevent only a third of the damage.'), m => { m.pen += 45; m.antiBlock = 1; }), T(tr('Без передышки', 'No Respite'), tr('Дымка тени срабатывает на 2,5 с чаще.', 'Reduces Shadow Veil’s cooldown by 2.5s.'), m => { m.k.cd -= 2.5; })],
      [T(tr('Кровь за кровь', 'Blood for Blood'), tr('Каждый крит лечит на 2,2% здоровья.', 'Each crit restores 2.2% health.'), m => { m.k.heal = 2.2; }), T(tr('Приговор', 'Sentence'), tr('Казнь наносит ещё 14% недостающего здоровья. +12% шанса крита.', 'Silent Execution deals an extra 14% of the enemy’s missing health. +12% crit chance.'), m => { m.k.miss += 14; m.crit += 12; })]] },
  { id: 'lucius', name: tr('Луций', 'Lucius'), title: tr('Архонт грозы', 'Archon of the Storm'), role: tr('Маг · Похититель энергии', 'Mage · Energy thief'), weapon: tr('Живая молния', 'Living lightning'), c: '#b67cff', hp: 610, atk: 37, as: .98, armor: 4, reach: 6.2, speed: 2.9, style: 'caster', shot: 'spark',
    affinity: tr('Дополнительные удары позволяют чаще красть энергию и бить разрядом.', 'Extra hits let him steal energy and trigger discharges more often.'),
    strong: tr('сборок на коронном приёме: он выпивает чужую энергию', 'ultimate-based builds: he drains the enemy’s energy'), weak: tr('простые быстрые удары, которым энергия не нужна', 'fast basic attacks that need no energy'),
    ab: [[tr('Обратный ток', 'Reverse Current'), tr('Каждый удар крадёт у врага {dr} энергии.', 'Each hit steals {dr} energy from the enemy.')], [tr('Проводник', 'Conductor'), tr('Каждый {n}-й удар бьёт разрядом: {mul%}% атаки магией и {e%}% урона за каждую единицу своей энергии.', 'Every {n} hits, a discharge deals {mul%}% of attack as magic damage, plus {e%}% damage per point of his energy.')]],
    ult: tr('Раскат грома', 'Thunderclap'), ultD: tr('{ult%}% атаки магией. Сжигает всю энергию врага: по {per} урона за единицу.', 'Deals {ult%}% of attack as magic damage. Burns all enemy energy for {per} damage per point.'),
    k: { dr: 3, n: 3, mul: .95, e: .4, ult: 2.4, per: 1, stun: 0, slow: 0, sh: 0 },
    bond: l => [
      tr(`Украденная энергия копится как заряд, до ${6*l}.`, `Store stolen energy as charge, up to ${6*l}.`),
      tr(`Разряд добавляет половину заряда к урону, до ${3*l}, не тратя заряд.`, `Discharges add half your charge as damage, up to ${3*l}, without spending it.`),
      tr(`Расходует заряд и добавляет его к урону, до ${6*l}.`, `Spend all charge for up to ${6*l} extra damage.`),
    ],
    on: { hit: (S, m, f, v, t) => {
      const x = Math.min(m.k.dr, Math.max(0, f.energy));
      f.energy -= x; m.energy += x;
      m.charge = Math.min(6 * m.bond, m.charge + x);
      m.stack = (m.stack + 1) % m.k.n;
      if (!m.stack) {
        S.fx('conduct', m, f);
        S.hurt(m, f, m.atk * m.k.mul + Math.min(100, m.energy) * m.k.e + m.charge * .5, 'magic', 'ability1');
        if (m.k.slow) S.slow(m, f, m.k.slow, 1.5);
        if (m.k.sh) S.shield(m, m.max * m.k.sh / 100);
      }
    } },
    cast: (S, m, f) => {
      S.fx('thunder', m, f);
      const e = Math.max(0, f.energy);
      f.energy = 0;
      S.hurt(m, f, m.atk * m.k.ult + e * m.k.per * m.power + spend(m), 'magic', 'ult');
      if (m.k.stun) S.stun(m, f, m.k.stun);
      if (m.k.aw) { S.silence(m, f, 1.4); m.energy += e * .5; }
    }, love: ['attack', 'ultimate', 'frost'],
    aw: T(tr('Тишина после грома', 'Silence After Thunder'), tr('Раскат накладывает немоту на 1,4 с и возвращает половину сожжённой энергии.', 'Thunderclap silences for 1.4s and restores half the energy burned.'), m => { m.k.aw = 1; }),
    tal: [[T(tr('Грозовой кокон', 'Storm Cocoon'), tr('Каждый разряд даёт щит на 2,5% здоровья.', 'Each discharge grants a shield equal to 2.5% of health.'), m => { m.k.sh = 2.5; }), T(tr('Жажда тока', 'Thirst for Power'), tr('Крадёт ещё 3 энергии за удар.', 'Steals 3 more energy per hit.'), m => { m.k.dr += 3; })],
      [T(tr('Судорога', 'Spasm'), tr('Разряд замедляет врага на 35% на 1,5 с. +8% здоровья.', 'Discharges slow the enemy by 35% for 1.5s. +8% health.'), m => { m.k.slow = 35; m.hpPct += 8; }), T(tr('Короткое замыкание', 'Short Circuit'), tr('Разряд бьёт каждым вторым ударом.', 'Every second hit triggers a discharge.'), m => { m.k.n -= 1; })],
      [T(tr('Оглушительный гром', 'Deafening Thunder'), tr('Коронный приём оглушает на 1 с.', 'His ultimate stuns for 1s.'), m => { m.k.stun = 1; }), T(tr('Перегрузка', 'Overload'), tr('За каждую единицу сожжённой энергии ещё 2 урона. Энергия копится на 30% быстрее.', 'Deals 2 extra damage per point of energy burned. Gains energy 30% faster.'), m => { m.k.per += 2; m.energyPct += 30; })]] },
  { id: 'saira', name: tr('Сайра', 'Saira'), title: tr('Дочь орлиных скал', 'Daughter of the Eagle Cliffs'), role: tr('Стрелок · Сокол', 'Marksman · Falcon'), weapon: tr('Золотой лук', 'Golden bow'), c: '#f0b840', hp: 710, atk: 50, as: .96, armor: 4, reach: 7, speed: 3.5, style: 'bow', shot: 'arrow',
    strong: tr('тяжёлую броню: верная стрела её не замечает', 'heavy armor: True Arrow ignores it'), weak: tr('рывки, крюки и вампиризм', 'dashes, hooks and lifesteal'),
    ab: [[tr('Ловчий сокол', 'Hunting Falcon'), tr('Каждые {cd} с сокол пикирует на врага: {mul%}% атаки и {b} кровотечения.', 'Every {cd}s, the falcon dives at the enemy for {mul%}% of attack and applies {b} bleed.')], [tr('Шаг ветра', 'Wind Step'), tr('+{dg}% уклонения. После уклонения {hs} с стреляет на {hv}% быстрее.', '+{dg}% dodge chance. After dodging, shoots {hv}% faster for {hs}s.')]],
    ult: tr('Верная стрела', 'True Arrow'), ultD: tr('Одна стрела на {ult%}% атаки чистым уроном: броня, щит и блок от неё не спасают.', 'Fires a single arrow for {ult%}% of attack as pure damage, bypassing armor, shields and blocks.'),
    k: { cd: 4.5, mul: .7, b: 2, dg: 8, hs: 3, hv: 35, ult: 1.55, crip: 0, twin: 0, exe: 0 }, stat: m => { m.dodge += m.k.dg; },
    bond: l => [
      tr(`Каждое пикирование даёт перо, до ${l}. При «Шаге ветра» даёт два.`, `Each dive grants a feather, or two during Wind Step. Cap: ${l}.`),
      tr(`Уклонение приближает атаку сокола на ${heroNumber(4*l)} с.`, `Dodging brings the next dive ${heroNumber(4*l)}s closer.`),
      tr(`Тратит перья: +30% атаки за перо, до ${30*l}%.`, `Spend all feathers for +30% attack each, up to ${30*l}%.`),
    ],
    on: { dodge: (S, m) => { m.windT = m.k.hs; m.tick[0].next -= .4 * m.bond; } }, haste: m => (m.windT > 0 ? m.k.hv : 0),
    tick: [{ cd: m => m.k.cd, first: 1.4, when: (m, f, d) => d < 11, do: (S, m, f) => {
      for (let i = 0; i <= m.k.twin && !f.dead; i++) {
        S.fx('falcon', m, f);
        m.charge = Math.min(m.bond, m.charge + (m.windT > 0 ? 2 : 1));
        S.hurt(m, f, m.atk * m.k.mul, 'phys', 'ability0');
        S.bleed(m, f, m.k.b, 'ability0');
      }
      if (m.k.crip) S.slow(m, f, m.k.crip, 2);
    } }],
    cast: (S, m, f) => {
      S.fx('truearrow', m, f);
      const finisher = m.k.exe && f.hp < f.max * .5 ? m.k.exe : 0;
      S.hurt(m, f, m.atk * (m.k.ult + finisher + .3 * spend(m)), 'pure', 'ult');
      if (m.k.aw && !f.dead) { m.tick[0].next = S.time; m.windT = 4; }
    }, love: ['evasion', 'fury', 'attack'],
    affinity: tr('Уклонение чаще запускает «Шаг ветра», и Сайра стреляет быстрее.', 'Dodging triggers Wind Step more often, letting Saira shoot faster.'),
    aw: T(tr('Стая над ареной', 'Flock over the Arena'), tr('После верной стрелы сокол атакует сразу, а Сайра 4 с стреляет быстрее.', 'After True Arrow, the falcon attacks immediately and Saira shoots faster for 4s.'), m => { m.k.aw = 1; }),
    tal: [[T(tr('Когти в плечо', 'Gripping Talons'), tr('Сокол замедляет врага на 40% на 2 с.', 'The falcon slows the enemy by 40% for 2s.'), m => { m.k.crip = 40; }), T(tr('Острый глаз', 'Sharp Eye'), tr('+12% шанса крита, криты сильнее на 15%.', '+12% crit chance and +15% crit damage.'), m => { m.crit += 12; m.critMul += 15; })],
      [T(tr('Лёгкая поступь', 'Light Footing'), tr('+12% уклонения. +0,6 к скорости бега.', '+12% dodge chance. +0.6 movement speed.'), m => { m.dodge += 12; m.speed += .6; }), T(tr('Пара соколов', 'Twin Falcons'), tr('Атакуют сразу два сокола.', 'Two falcons attack at once.'), m => { m.k.twin = 1; })],
      [T(tr('Кровь скал', 'Blood of the Cliffs'), tr('+18% здоровья, лечение на 8% нанесённого урона.', '+18% health. Heals for 8% of damage dealt.'), m => { m.hpPct += 18; m.leech += 8; }), T(tr('В сердце', 'Through the Heart'), tr('Если у врага меньше половины здоровья, верная стрела сильнее ещё на 130% атаки.', 'Against enemies below half health, True Arrow deals an extra 130% of attack.'), m => { m.k.exe = 1.3; })]] },
  { id: 'aurelia', name: tr('Аврелия', 'Aurelia'), title: tr('Жрица рассвета', 'Priestess of Dawn'), role: tr('Маг · Огонь и лечение', 'Mage · Fire and healing'), weapon: tr('Пламя феникса', 'Phoenix flame'), c: '#ff9a3c', hp: 690, atk: 41, as: .9, armor: 4, reach: 6, speed: 2.9, style: 'caster', shot: 'fire',
    affinity: tr('Взрывы меток лечат Аврелию, а восстановленное здоровье заряжает «Солнечный удар».', 'Exploding marks heal Aurelia. Restored HP charges Solar Strike.'),
    strong: tr('долгие бои и толстых врагов: метки взрываются от их здоровья', 'long fights and high-health enemies: her marks explode for a percentage of enemy health'), weak: tr('немоту, срез лечения и быстрые убийства', 'silence, healing reduction and quick kills'),
    ab: [[tr('Пепельная метка', 'Ash Mark'), tr('Удар накладывает {b} ожога и метку. {need} меток взрываются: {ex%}% атаки магией и {pc}% здоровья врага.', 'Each hit applies {b} burn and a mark. At {need} marks, they explode for {ex%}% of attack as magic damage plus {pc}% of the enemy’s health.')], [tr('Крылья феникса', 'Phoenix Wings'), tr('Раз в {cd} с, если здоровья меньше {at}%, лечится на {heal}% и обжигает врага.', 'Once every {cd}s, if below {at}% health, restores {heal}% health and burns the enemy.')]],
    ult: tr('Солнечный удар', 'Solar Strike'), ultD: tr('Луч с неба бьёт {n} раз по {ult%}% атаки магией и накладывает по 1 ожогу.', 'A beam from the sky strikes {n} times, each hit dealing {ult%}% of attack as magic damage and applying 1 burn.'),
    k: { b: 1, need: 4, ex: .8, pc: 2.2, cd: 9, at: 65, heal: 10, n: 5, ult: .48, sh: 0, blind: 0 },
    bond: l => [
      tr(`Взрыв меток лечит на ${heroNumber(2*l)}% макс. здоровья.`, `Mark explosions heal for ${heroNumber(2*l)}% max HP.`),
      tr(`Крылья накладывают ещё ${l} ожога, если восстановили здоровье.`, `Wings apply ${l} extra burn if they restore HP.`),
      tr(`25% восстановленного здоровья копится как свет, до ${12*l}. Первый луч тратит весь свет на дополнительный урон.`, `Store 25% of HP restored as sunlight, up to ${12*l}. The first beam spends it all as extra damage.`),
    ],
    on: {
      restored: (S, m, f, v, t, hp) => { m.charge = Math.min(12 * m.bond, m.charge + hp * .25); },
      hit: (S, m, f) => {
        S.burn(m, f, m.k.b, 'ability0');
        if (++m.stack < m.k.need) return;
        m.stack = 0;
        S.fx('ashmark', m, f);
        S.hurt(m, f, m.atk * m.k.ex + f.max * m.k.pc / 100, 'magic', 'ability0');
        S.heal(m, m.max * .002 * m.bond, 'ability0');
      },
    },
    tick: [{ cd: m => m.k.cd, first: 2, when: m => m.hp < m.max * m.k.at / 100, do: (S, m, f) => {
      S.fx('phoenix', m, f);
      const healed = S.heal(m, m.max * m.k.heal / 100, 'ability1');
      S.burn(m, f, 3 + (healed ? m.bond : 0), 'ability1');
      if (m.k.sh) S.shield(m, m.max * m.k.sh / 100);
      if (m.k.blind) f.blind += m.k.blind;
    } }],
    multi: m => m.k.n, cast: (S, m, f, i) => {
      if (!i) S.fx('sunray', m, f, { d: m.k.n * .15 });
      S.hurt(m, f, m.atk * m.k.ult + (i ? 0 : spend(m)), 'magic', 'ult');
      S.burn(m, f, 1, 'ult');
      if (m.k.aw && i === m.k.n - 1) { m.tick[0].next = S.time; S.heal(m, m.max * .06, 'awake'); }
    }, love: ['healing', 'ultimate', 'injury'],
    aw: T(tr('Второй рассвет', 'Second Dawn'), tr('Солнечный удар лечит на 6% здоровья и сразу готовит крылья феникса.', 'Solar Strike restores 6% health and resets Phoenix Wings.'), m => { m.k.aw = 1; }),
    tal: [[T(tr('Оперение', 'Plumage'), tr('Крылья феникса дают ещё и щит на 8% здоровья.', 'Phoenix Wings also grants a shield equal to 8% of health.'), m => { m.k.sh = 8; }), T(tr('Жаркие угли', 'Hot Embers'), tr('Удар накладывает ещё 1 ожог.', 'Each hit applies 1 extra burn.'), m => { m.k.b += 1; })],
      [T(tr('Ослепление', 'Blind'), tr('Крылья ослепляют врага: четыре его удара уйдут мимо.', 'Phoenix Wings blinds the enemy, making their next four hits miss.'), m => { m.k.blind = 4; }), T(tr('Частые метки', 'Rapid Marks'), tr('Для взрыва хватает трёх меток. Урон взрыва выше на 40% атаки.', 'Only three marks are needed to explode. Explosions deal an extra 40% of attack.'), m => { m.k.need -= 1; m.k.ex += .4; })],
      [T(tr('Вечное пламя', 'Eternal Flame'), tr('Крылья лечат на 7% больше и срабатывают на 2 с чаще.', 'Phoenix Wings heals for 7% more and its cooldown is 2s shorter.'), m => { m.k.heal += 7; m.k.cd -= 2; }), T(tr('Полдень', 'High Noon'), tr('Солнечный удар бьёт ещё 4 раза.', 'Solar Strike hits 4 more times.'), m => { m.k.n += 4; })]] },
];
// текст со значениями черты: {ключ} или {ключ%}; k — параметры с учётом талантов
export const heroText = (s, k) => s.replace(/\{(\w+)(%?)\}/g, (_, n, p) => String(Math.round(k[n] * (p ? 100 : 1) * 10) / 10).replace('.', tr(',', '.')));
export const heroK = (f, tal) => { const m = new Proxy({ k: { ...f.k } }, { get: (o, n) => (n in o ? o[n] : 0) }); (tal || []).forEach((c, i) => { if (c != null) f.tal[i][c].f(m); }); return m.k; };
export const FIGHTER = Object.fromEntries(FIGHTERS.map(f => [f.id, f]));

// Испытания: одинаковые для всех участников.
export const FOES = {
  goblin: { id: 'goblin', name: tr('Болотный гоблин', 'Marsh Goblin'), title: tr('Первая кровь', 'First Blood'), hp: 380, atk: 22, as: .85, armor: 0, reach: 1.9, speed: 3.2, style: 'convict' },
  wolf: { id: 'wolf', name: tr('Призрачный волк', 'Ghost Wolf'), title: tr('Лесной лагерь', 'Forest Camp'), hp: 620, atk: 34, as: 1.1, armor: 2, reach: 1.9, speed: 4.6, style: 'beast', beast: 'wolf' },
  golem: { id: 'golem', name: tr('Рунный голем', 'Rune Golem'), title: tr('Страж реки', 'River Guardian'), hp: 2300, atk: 118, as: .8, armor: 14, reach: 2.8, speed: 3.0, style: 'fists', techs: { art0: 2 } },
  rakhan: { id: 'rakhan', name: tr('Раккан Древний', 'Rakhan the Ancient'), title: tr('Хозяин логова', 'Lord of the Lair'), hp: 4500, atk: 235, as: .74, armor: 26, reach: 3.2, speed: 3.2, style: 'fists', techs: { art0: 2, art62: 3 } },
};
export const TRIALS = { 1: 'goblin', 2: 'wolf', 7: 'golem', 13: 'rakhan' };
