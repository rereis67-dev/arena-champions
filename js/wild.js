export const WILD = [
  // Жаровня
  { id: 'firebrand', school: 'brazier', i: 28, r: 1, name: 'Головня', v: [[6, 4]], d: 'Первый удар накладывает {0} ожога.',
    on: { hit: (S, m, f, v, t) => { if (!t.used) { t.used = true; S.burn(m, f, v[0], 'firebrand'); } } } },
  { id: 'hotsteel', school: 'brazier', i: 0, r: 1, name: 'Раскалённая сталь', v: [[17, 11]], d: 'Удары по горящему врагу сильнее на {0}%.',
    on: { attack: (S, m, f, v, t, c) => { if (f.burnS > 0) c.mul += v[0] / 100; } } },
  { id: 'ashcoat', school: 'brazier', i: 2, r: 1, name: 'Панцирь из пепла', v: [[14, 8]], d: 'Получаете щит на {0}% периодического урона от ожога.',
    on: { burnTick: (S, m, f, v, t, c) => { if (c.dmg) S.shield(m, c.dmg * v[0] / 100); } } },
  { id: 'slag', school: 'brazier', i: 38, r: 2, name: 'Лавовая западня', v: [[7, 4], [25, 10]], d: 'Коронный приём накладывает {0} ожога и замедляет на {1}% на 3 с.',
    on: { ult: (S, m, f, v) => { S.burn(m, f, v[0], 'slag'); S.slow(m, f, v[1], 3); } } },
  { id: 'blacksun', school: 'brazier', i: 31, r: 3, name: 'Чёрное солнце', v: [[4, 3], [30, 14]], every: 4, d: 'Каждые 4 с добавляет {0} ожога и ещё {1}% от накопленного.',
    on: { every: (S, m, f, v) => { S.fx('pyre', m, f); S.burn(m, f, v[0] + f.burnS * v[1] / 100, 'blacksun'); } } },

  // Змея
  { id: 'adder', school: 'snake', secondary: 'shadow', i: 10, r: 1, name: 'Клык гадюки', v: [[3, 2]], d: 'Крит накладывает {0} яда.',
    on: { crit: (S, m, f, v) => S.poison(m, f, v[0], 'adder') } },
  { id: 'sepsis', school: 'snake', secondary: 'butcher', i: 8, r: 1, name: 'Гнилая рана', v: [[1.5, 1]], d: 'Удар по истекающему кровью врагу накладывает {0} яда.',
    on: { attack: (S, m, f, v) => { if (f.bleed > 0) S.poison(m, f, v[0], 'sepsis'); } } },
  { id: 'vial', school: 'snake', i: 37, r: 1, name: 'Треснувшая склянка', v: [[2, 1.5]], every: 4, d: 'Каждые 4 с накладывает {0} яда.',
    on: { every: (S, m, f, v) => S.poison(m, f, v[0], 'vial') } },
  { id: 'coils', school: 'snake', i: 9, r: 2, name: 'Кольца удава', v: [[5, 3]], d: 'Коронный приём накладывает {0} яда, вдвое больше при замедлении или оглушении врага.',
    on: { ult: (S, m, f, v) => S.poison(m, f, v[0] * (f.slowT > 0 || f.stunT > 0 ? 2 : 1), 'coils') } },
  { id: 'necrosis', school: 'snake', i: 11, r: 3, name: 'Омертвение', v: [[4, 2.5]], d: 'Каждый четвёртый тик яда наносит ещё {0} чистого урона за единицу яда.',
    on: { poisonTick: (S, m, f, v, t, c) => {
      if (!c.dmg || f.dead) return;
      t.n = (t.n || 0) + 1;
      if (t.n % 4 === 0) { S.fx('asp', m, f); S.hurt(m, f, f.poisonS * v[0], 'pure', 'necrosis'); }
    } } },

  // Гроза
  { id: 'backflash', school: 'storm', i: 16, r: 1, name: 'Обратный разряд', v: [[48, 32]], d: 'Каждый третий полученный удар вызывает ответную молнию на {0} урона.',
    on: { struck: (S, m, f, v, t) => { t.n = (t.n || 0) + 1; if (t.n % 3 === 0) S.bolt(m, f, v[0], 'backflash'); } } },
  { id: 'tailwind', school: 'storm', i: 7, r: 1, name: 'Попутный ветер', v: [[24, 15]], d: 'При 50 энергии и выше: +{0}% скорости атаки.',
    haste: (m, f, v) => (m.energy >= 50 ? v[0] : 0) },
  { id: 'conduit', school: 'storm', i: 39, r: 1, name: 'Проводник', v: [[6, 3]], d: 'Каждая ваша молния даёт {0} энергии.',
    on: { bolt: (S, m, f, v) => { m.energy += v[0]; } } },
  { id: 'fulgurite', school: 'storm', i: 17, r: 2, name: 'Громовой камень', v: [[18, 11], [18, 8]], d: 'Молнии сильнее на {0}% и замедляют врага на {1}% на 2 с.',
    stat: (m, v) => { m.boltPct += v[0]; }, on: { bolt: (S, m, f, v) => S.slow(m, f, v[1], 2) } },
  { id: 'tempest', school: 'storm', i: 19, r: 3, name: 'Грозовой фронт', v: [[55, 30]], d: 'Каждый третий удар вызывает молнию на {0}% атаки. По замедленному врагу — вдвое сильнее.',
    on: { hit: (S, m, f, v, t) => { t.n = (t.n || 0) + 1; if (t.n % 3 === 0) S.bolt(m, f, m.atk * v[0] / 100 * (f.slowT > 0 ? 2 : 1), 'tempest'); } } },

  // Стая
  { id: 'lick', school: 'pack', secondary: 'healing', i: 41, r: 1, name: 'Зализать раны', v: [[8, 5]], every: 5, d: 'Каждые 5 с восстанавливает {0}% недостающего здоровья.',
    on: { every: (S, m, f, v) => S.heal(m, (m.max - m.hp) * v[0] / 100, 'lick') } },
  { id: 'pursuit', school: 'pack', i: 21, r: 1, name: 'Погоня', v: [[24, 15]], d: 'Пока у врага меньше половины здоровья: +{0}% скорости атаки.',
    haste: (m, f, v) => (f.hp < f.max / 2 ? v[0] : 0) },
  { id: 'pounce', school: 'pack', i: 30, r: 1, name: 'Бросок зверя', v: [[35, 23]], d: 'Первые три удара сильнее на {0}%.',
    on: { attack: (S, m, f, v, t, c) => { t.n = (t.n || 0) + 1; if (t.n <= 3) c.mul += v[0] / 100; } } },
  { id: 'howl', school: 'pack', i: 13, r: 2, name: 'Боевой рык', v: [[7, 4]], d: 'Коронный приём даёт +{0}% базовой атаки до конца боя, до 4 раз.',
    on: { ult: (S, m, f, v, t) => { if ((t.n || 0) < 4) { t.n = (t.n || 0) + 1; m.atk += m.atk0 * v[0] / 100; } } } },
  { id: 'maul', school: 'pack', i: 14, r: 3, name: 'Медвежья хватка', v: [[6, 3]], d: 'Каждый пятый удар: доп. физический урон на {0}% вашего макс. здоровья и лечение на сумму урона.',
    on: { hit: (S, m, f, v, t) => { t.n = (t.n || 0) + 1; if (t.n % 5 === 0) S.heal(m, S.hurt(m, f, m.max * v[0] / 100, 'phys', 'maul'), 'maul'); } } },
];
