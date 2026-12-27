const at = [1, 4, 10, 20, 40];
// Сохраняем пять ступеней арены: между третьим бонусом и максимумом есть промежуточный.
function school(name, color, values, describe) {
  return { name, color, at, values, text: '{0}', bonus: values.map(v => describe(v).replaceAll('.', ',')) };
}
export const SCHOOLS = {
  attack: school('Натиск', '#fff1d2', [16, 32, 48, 64, 80], v => `+${v}% скорости атак и +${v * .75}% атаки`),
  evasion: school('Манёвр', '#37ebcc', [2, 4, 6, 8, 10], v => `+${v}% уклонения, ещё −${4 * v}% урона при уклонении`),
  crit: school('Меткость', '#ffe23b', [2, 4, 6, 8, 10], v => `+${v}% шанса крита и +${6 * v}% к урону крита`),
  health: school('Живучесть', '#ff5969', [[5, 0], [10, .1], [15, .1], [18, .15], [20, .2]], ([hp, dt]) => `+${hp}% здоровья${dt ? `, интервал приёмов школы короче на ${dt} с` : ''}`),
  healing: school('Обновление', '#52f48b', [5, 10, 15, 20, 25], v => `+${v} здоровья при каждом лечении`),
  ultimate: school('Чародейство', '#bc93ff', [2, 4, 6, 8, 10], v => `+${v * 5}% силы коронного приёма и +${v} энергии в секунду`),
  poison: school('Отрава', '#c5f432', [[2, .1], [4, .2], [6, .3], [8, .35], [10, .4]], ([n, dt]) => `+${n} яда при наложении, интервал урона короче на ${dt} с`),
  frost: school('Стужа', '#65e4ff', [8, 16, 24, 32, 40], v => `+${v}% инея, с Пылом в матче +${v * 1.5}%`),
  shield: school('Заслон', '#6da6ff', [2, 4, 6, 7, 8], v => `+${v} защиты при получении заслона`),
  injury: school('Разлом', '#ff65aa', [2, 4, 6, 7, 8], v => `+${v} уязвимости при наложении`),
  ward: school('Стражи', '#ffbc60', [1, 2, 3, 4, 5], v => `+${8 * v}% здоровья стражей, интервал короче на ${v / 10} с`),
  fury: school('Пыл', '#ff823e', [8, 16, 24, 32, 40], v => `+${v}% пыла, со Стужей в матче +${v * 1.5}%`),
  chaos: school('Разлад', '#f27aff', [1, 2, 3, 4, 5], v => `+${15 * v} разлада в начале боя, +${20 * v} урона разладом`),
};

// Ослабление и доли источников считаются по полному запасу, урон — по эффективным дозам.
export function effectivePoison(stacks) {
  return stacks <= 60 ? stacks : Math.min(150, 60 + (stacks - 60) / 4);
}

export function schoolStats(m, build, points) {
  // В матче хранится полная сумма, но в бою учитываются только очки до последнего порога.
  const combatPoints = {};
  for (const s in points) combatPoints[s] = Math.min(points[s], SCHOOLS[s].at.at(-1));
  const active = s => !build.sch || build.sch.includes(s);
  const bonus = s => SCHOOLS[s].values[m.tiers[s] - 1] ?? 0;
  const [hp, faster] = bonus('health') || [0, 0];
  const [poison, tick] = bonus('poison') || [0, 0];
  Object.assign(m, {
    schoolPoints: combatPoints, wins: build.wins || 0, culls: build.culls || 0, bonus,
    attackInterval: 0, evadePower: 60 + 4 * bonus('evasion'), magicEvade: 0, magicCrit: 0,
    ignoreCrit: 0, ignoreEvade: 0, failHeal: 0, failBarrier: 0, failFrost: 0, failInjury: 0, failFury: 0,
    healFlat: bonus('healing'), healFactor: active('healing') ? 1 : .7,
    healthPower: 1, maxHealthScalingUntil: 0, healthInterval: faster,
    manaRegen: 2.2 + bonus('ultimate'), ultPct: 5 * bonus('ultimate'), lostUltPct: 0,
    poisonBonus: poison, poisonRes: 0, keepPoison: 0, poisonInterval: 1 - tick, nextPoison: 0,
    frost: 0, permFrost: 0, frostPct: bonus('frost') * (active('fury') && build.sch ? 1.5 : 1),
    fury: 0, permFury: 0, furyPct: bonus('fury') * (active('frost') && build.sch ? 1.5 : 1),
    barrier: 0, permBarrier: 0, potentUntil: 0, offsetPct: 0, injury: 0, permInjury: 0, keepInjury: 0,
    wards: [], firstWardHP: 100, wardInterval: 1.5 - bonus('ward') / 10, wardPower: 1,
    chaos: 15 * bonus('chaos'), chaosDamage: 60 + 20 * bonus('chaos'), permChaos: 0, chaosBonus: 0, chaosRes: 0,
    sectRes: 0, debuffRes: 0, noAttackUntil: 0, noUltUntil: 0, onlyAttackUntil: 0,
  });
  m.asPct += bonus('attack');
  m.atkPct += bonus('attack') * .75;
  m.dodge += bonus('evasion');
  m.crit += bonus('crit');
  m.critMul += bonus('crit') * 6;
  m.hpPct += hp;
}
