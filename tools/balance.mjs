// node tools/balance.mjs [samples] [seed] [--shared | --preferred] [--focused] [--matrix]
import { FIGHTERS, RARITY, RELICS, TECHS, spellUnlocked, availableSpell } from '../js/data.js';
import { drawSchools } from '../js/match.js';
import { addSchoolPoints, quick, rng } from '../js/sim.js';

const samples = Number(process.argv[2] ?? 32), seed = Number(process.argv[3] ?? 7123);
if (!Number.isSafeInteger(samples) || samples < 1 || !Number.isSafeInteger(seed)) throw Error('Expected a positive sample count and integer seed');
const focused = process.argv.includes('--focused');
const stages = focused ? [
  { round: 3, cards: 5, talents: 1, relics: 1 },
  { round: 8, cards: 14, talents: 2, relics: 2 },
  { round: 14, cards: 26, talents: 3, relics: 3 },
] : [
  { round: 3, cards: 9, talents: 1, relics: 1 },
  { round: 8, cards: 26, talents: 1, relics: 2 },
  { round: 14, cards: 53, talents: 2, relics: 3 },
];
const ids = FIGHTERS.map(h => h.id);
const wins = ids.map(() => stages.map(() => 0));
const matrix = ids.map(() => ids.map(() => 0));
const pick = (list, rand) => list[Math.floor(rand() * list.length)];

// Rounds 1, 2, 7 and 13 are PvE. Alternate shared and preferred-school PvP builds.
function build(hero, stage, sample, roll, active) {
  const rand = rng(roll), techs = {}, schoolPoints = {}, relics = [];
  const preferred = process.argv.includes('--preferred') || (!process.argv.includes('--shared') && sample % 2);
  const primary = preferred ? hero.love[0] : active[0];
  const secondary = active.find(s => s !== primary);
  const catalog = TECHS.filter(t => availableSpell(t, active));
  let gold = stage.cards * RARITY[1].cost;
  for (let i = 0; gold >= RARITY[1].cost; i++) {
    const school = focused ? (i % 5 === 4 ? secondary : primary) : (i % 4 === 0 ? primary : null);
    const pool = catalog.filter(t => RARITY[t.r].cost <= gold && (techs[t.id] || 0) < t.max && spellUnlocked({ schoolPoints }, t));
    const options = school && pool.filter(t => t.schools.includes(school));
    const t = pick(options?.length ? options : pool, rand);
    techs[t.id] = (techs[t.id] || 0) + 1;
    addSchoolPoints(schoolPoints, t);
    gold -= RARITY[t.r].cost;
  }
  const gear = rng(roll ^ 0x4a725);
  while (relics.length < stage.relics) {
    const id = pick(RELICS, gear).id;
    if (!relics.includes(id)) relics.push(id);
  }
  const talents = Array.from({ length: stage.talents }, () => gear() < .5 ? 0 : 1);
  return { fighter: hero.id, sch: active, round: stage.round, techs, schoolPoints, relics, talents, awake: stage.round >= 14 && (focused || sample % 4 < 2), ai: .4 };
}

const random = rng(seed);
let duels = 0, mirrors = 0, left = 0;
for (const [k, stage] of stages.entries()) {
  for (let n = 0; n < samples; n++) {
    const roll = random() * 2 ** 32 >>> 0;
    const draws = [];
    for (let i = 0; i < ids.length; i++) for (let j = i; j < ids.length; j++) {
      let draft = draws.find(d => d.active.includes(FIGHTERS[i].love[0]) && d.active.includes(FIGHTERS[j].love[0]));
      while (!draft) {
        const active = drawSchools(roll + draws.length);
        const entry = { active, builds: [] };
        draws.push(entry);
        if (active.includes(FIGHTERS[i].love[0]) && active.includes(FIGHTERS[j].love[0])) draft = entry;
      }
      const { builds, active } = draft;
      for (const h of [i, j]) builds[h] ??= build(FIGHTERS[h], stage, n, roll, active);
      const fightSeed = i === j ? roll ^ i : random() * 2 ** 32 >>> 0;
      for (const [a, b] of i === j ? [[i, i]] : [[i, j], [j, i]]) {
        const fight = quick(builds[a], builds[b], fightSeed);
        if (!fight.over || ![0, 1].includes(fight.winner) || fight.f.some(f => !Number.isFinite(f.hp))) {
          throw Error(`Invalid duel ${ids[a]} vs ${ids[b]}, round ${stage.round}, sample ${n}, seed ${fightSeed}`);
        }
        if (a === b) { mirrors++; left += fight.winner === 0; continue; }
        const [winner, loser] = fight.winner ? [b, a] : [a, b];
        wins[winner][k]++;
        matrix[winner][loser]++;
        duels++;
      }
    }
  }
}
const pairGames = samples * 2 * stages.length, stageGames = samples * 2 * (ids.length - 1);
const pct = n => n.toFixed(1).padStart(6);
console.log(`${duels} duels, ${pairGames} per pair, seed ${seed}. Win rates (%)`);
console.log(`${mirrors} self-matches excluded; left side won ${(100 * left / mirrors).toFixed(1)}%`);
console.log('Hero      ', stages.map(s => `R${s.round}`.padStart(6)).join(''), '   All');
for (const [i, id] of ids.entries()) {
  const rates = wins[i].map(n => 100 * n / stageGames);
  console.log(id.padEnd(10), rates.map(pct).join(''), pct(rates.reduce((a, b) => a + b) / stages.length));
}
const pairs = matrix.flatMap((row, i) => row.map((n, j) => ({ i, j, rate: 100 * n / pairGames }))).sort((a, b) => b.rate - a.rate);
console.log('Most one-sided:', pairs.slice(0, 5).map(({ i, j, rate }) => `${ids[i]} > ${ids[j]} ${rate.toFixed(1)}%`).join(', '));
if (process.argv.includes('--matrix')) {
  console.log(['hero', ...ids].join(','));
  matrix.forEach((row, i) => console.log([ids[i], ...row.map((n, j) => i === j ? '-' : (100 * n / pairGames).toFixed(1))].join(',')));
}
