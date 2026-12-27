const at = [1, 4, 10, 20, 40];
// Сохраняем пять ступеней арены: между третьим бонусом и максимумом есть промежуточный.
function school(name, color, values, describe) {
  return { name, color, at, values, text: '{0}', bonus: values.map(v => describe(v).replaceAll('.', ',')) };
}
export const SCHOOLS = {
  attack: school('Натиск', '#e36b49', [16, 32, 48, 64, 80], v => `+${v}% скорости атак и +${v * .75}% атаки`),
  evasion: school('Манёвр', '#52b6b1', [2, 4, 6, 8, 10], v => `+${v}% уклонения, ещё −${4 * v}% урона при уклонении`),
  crit: school('Меткость', '#da835c', [2, 4, 6, 8, 10], v => `+${v}% шанса крита и +${6 * v}% к урону крита`),
  health: school('Живучесть', '#d0a84d', [[5, 0], [10, .1], [15, .1], [18, .15], [20, .2]], ([hp, dt]) => `+${hp}% здоровья${dt ? `, интервал приёмов школы короче на ${dt} с` : ''}`),
  healing: school('Обновление', '#83c75c', [5, 10, 15, 20, 25], v => `+${v} здоровья при каждом лечении`),
  ultimate: school('Чародейство', '#9d93ed', [2, 4, 6, 8, 10], v => `+${v * 5}% силы коронного приёма и +${v} энергии в секунду`),
  poison: school('Отрава', '#5db463', [[2, .1], [4, .2], [6, .3], [8, .35], [10, .4]], ([n, dt]) => `+${n} яда при наложении, интервал урона короче на ${dt} с`),
  frost: school('Стужа', '#68c6eb', [8, 16, 24, 32, 40], v => `+${v}% инея, с Пылом в раунде +${v * 1.5}%`),
  shield: school('Заслон', '#c29567', [2, 4, 6, 7, 8], v => `+${v} защиты при получении заслона`),
  injury: school('Разлом', '#d26aa6', [2, 4, 6, 7, 8], v => `+${v} уязвимости при наложении`),
  ward: school('Стражи', '#e38591', [1, 2, 3, 4, 5], v => `+${8 * v}% здоровья стражей, интервал короче на ${v / 10} с`),
  fury: school('Пыл', '#e6573b', [8, 16, 24, 32, 40], v => `+${v}% пыла, со Стужей в раунде +${v * 1.5}%`),
  chaos: school('Разлад', '#aa82da', [1, 2, 3, 4, 5], v => `+${15 * v} разлада в начале боя, +${20 * v} урона разладом`),
};

export function schoolStats(m, build, points) {
  const active = s => !build.sch || build.sch.includes(s);
  const bonus = s => SCHOOLS[s].values[m.tiers[s] - 1] ?? 0;
  const [hp, faster] = bonus('health') || [0, 0];
  const [poison, tick] = bonus('poison') || [0, 0];
  Object.assign(m, {
    schoolPoints: points, wins: build.wins || 0, culls: build.culls || 0, bonus,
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
