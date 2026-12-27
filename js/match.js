import { tr } from './i18n.js';
// Матч: 8 участников, лавка приёмов, золото, опыт, реликвии, ставки. Состояние — чистый JSON.
import { TECHS, TECH, FIGHTER, RARITY, RELICS, RELIC, TRIALS, TALENT_RANKS, AWAKE_RANK, AWAKE_COST, RELIC_ROUNDS, SCHOOLS, TIER, spellUnlocked, ACTIVE_SCHOOLS, availableHeroes, availableSpell } from './data.js';
import { EVENTS, MODES, mastery } from './meta.js';
import { RUNES, RUNE, LANDS } from './runes.js';
import { rng, Fight, odds, schoolCounts, pointsFromLevels, addSchoolPoints } from './sim.js';

export const XP = [0, 4, 8, 14, 22, 32];       // опыт до следующего ранга
export const SHOP = 5, REROLL = 1, XP_COST = 4, MAX_RANK = 6, LIFE = 100;
export const CUBE_COST = RARITY[1].cost;
export const lossCap = rank => 3 + Math.floor(1.5 * rank);
const FLAT = ['nail', 'medal']; // реликвии без ступеней
const legacySchools = { butcher: 'injury', wall: 'shield', shadow: 'crit', brazier: 'fury', snake: 'poison', storm: 'ultimate', pack: 'attack', chain: 'frost' };
const schoolKey = s => legacySchools[s] || s;
const playerFirst = pair => pair[1] === 0 && !pair[2] ? [0, pair[0]] : pair;
const botNames = [['Одрик', 'Odric'], ['Хальма', 'Halma'], ['Бес', 'Imp'], ['Рутгар', 'Rutgar'], ['Ясень', 'Ash'], ['Скорна', 'Skorna'], ['Тихий', 'Silent'], ['Велена', 'Velena'], ['Гнат', 'Gnat'], ['Ирма', 'Irma'], ['Корвус', 'Corvus'], ['Дол', 'Dol']];
const NAMES = botNames.map(([ru, en]) => tr(ru, en));

// Выбор героя и сам матч используют один набор школ.
export function drawSchools(seed) {
  const rand = rng(seed);
  const pool = Object.keys(SCHOOLS);
  for (;;) {
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const schools = pool.slice(0, ACTIVE_SCHOOLS);
    if (availableHeroes(schools).length >= 8) return schools;
  }
}

function switchHero(p, id) {
  if (id === p.fighter) return;
  p.talentsByHero ??= {};
  p.talentsByHero[p.fighter] = p.tal;
  p.fighter = id;
  p.tal = p.talentsByHero[id] || [null, null, null];
}

function earn(p, amount) {
  p.gold += amount;
  p.earned += amount;
}

export class Match {
  constructor(data) {
    Object.assign(this, data);
    if (this.pairs) this.pairs = this.pairs.map(playerFirst);
    if (this.players && this.sch?.length !== ACTIVE_SCHOOLS) this.migrateSchools();
    for (const p of this.players || []) {
      const bot = botNames.findIndex(names => names.includes(p.name));
      if (!p.id) p.name = tr('Вы', 'You');
      else if (bot >= 0) p.name = NAMES[bot];
      if (p.earned == null) { p.earned = p.gold; p.partialGold = true; }
      p.losses ??= p.life > 0 ? Math.max(0, this.round - (this.mode === 'full' ? 1 : 3) - p.wins) : null;
      for (const id in p.techs) if (!TECH[id]) {
        p.gold += 3 * p.techs[id];
        delete p.techs[id];
      }
      const points = {};
      for (const [key, n] of Object.entries(p.schoolPoints ?? pointsFromLevels(p.techs))) {
        const s = schoolKey(key);
        if (SCHOOLS[s]) points[s] = (points[s] || 0) + n;
      }
      p.schoolPoints = points;
      if (p.life <= 0) continue;
      this.refreshLocked(p);
      if (p.rune === 'rare' && !this.spellPool(p, { min: 2 }).length) p.rune = null;
    }
  }
  static create(fighter, seed = (Math.random() * 2 ** 31) | 0, o = {}) {
    const mode = o.mode || 'full', q = mode !== 'full', life = MODES[mode].life, lg = o.lg ?? 2, ml = mastery(o.xp || 0).l;
    const g = new Match({ v: 2, seed, n: 0, round: q ? 3 : 1, mode, lg, day: o.day || 0, life0: life, env: null, rev: -1, over: false, place: 0, bet: null, relicOffer: null, relicK: 0, land: null, landOffer: null, sch: null, last: null, log: [] });
    g.sch = drawSchools(seed);
    const eligible = availableHeroes(g.sch).map(f => f.id);
    if (!eligible.includes(fighter)) {
      g.repick = fighter;
      fighter = eligible[0];
    }
    const names = g.shuffle(NAMES), pool = g.shuffle(eligible.filter(i => i !== fighter));
    g.players = Array.from({ length: 8 }, (_, i) => ({ id: i, name: i ? names[i] : tr('Вы', 'You'), fighter: i ? pool[i - 1] : fighter, life, gold: (q ? 16 : 5) + (i === 0 && ml >= 2 ? 2 : 0), xp: 0, rank: q ? 3 : 1, lux: -1, ml: i ? 0 : ml, free: i === 0 && ml >= 4 ? 1 : 0, streak: 0,
      techs: {}, schoolPoints: {}, relics: [], tal: [null, null, null], aw: 0, shop: [], locked: false, lastFoe: -1, place: 0, skill: i ? Math.min(.98, .3 + lg * .09 + g.rand() * .4) : 1, wins: 0, rt: {}, buff: {}, rune: null, rc: 0, disc: 0, ran: 0 }));
    for (const p of g.players) {
      p.earned = p.gold; p.losses = 0;
      g.roll(p);
      if (q) { const r = g.shuffle(RELICS.map(x => x.id)).slice(0, 3); if (p.id) p.relics.push(r[0]); else g.relicOffer = r; }
    }
    g.landOffer = g.shuffle(LANDS.map(x => x.id)).slice(0, 3); g.plan();
    return g;
  }
  migrateSchools() {
    this.sch = drawSchools(this.seed);
    const living = this.alive();
    const pool = this.shuffle(availableHeroes(this.sch).map(f => f.id).filter(id => !living.some(p => p.fighter === id)));
    for (const p of living) {
      if (this.sch.includes(FIGHTER[p.fighter].love[0])) continue;
      if (!p.id) this.repick = p.fighter;
      switchHero(p, pool.pop());
    }
  }
  replacements() {
    const taken = new Set(this.alive().filter(p => p.id).map(p => p.fighter));
    return availableHeroes(this.sch).filter(f => !taken.has(f.id));
  }
  replaceHero(id) {
    if (!this.repick || !this.replacements().some(f => f.id === id)) return false;
    switchHero(this.me, id);
    this.repick = null;
    return true;
  }
  refreshLocked(p) {
    let pool;
    p.shop?.forEach((id, i) => {
      if (!id || (TECH[id] && availableSpell(TECH[id], this.sch) && spellUnlocked(p, TECH[id]))) return;
      pool ??= this.spellPool(p);
      p.shop[i] = pool.length ? pool[this.int(pool.length)].id : null;
      if (p.lux === i) p.lux = -1;
    });
  }
  // --- земля: голосуют все, голос игрока считается за два, при равенстве побеждает его выбор. Соперники закупаются после голосования
  vote(id) {
    const o = this.landOffer; if (!o?.includes(id)) return null;
    this.votes = this.players.map(p => (p.id ? o[this.int(3)] : id)); const n = x => this.votes.filter(v => v === x).length + (x === id ? 1.5 : 0);
    const L = this.land = [...o].sort((a, b) => n(b) - n(a))[0]; this.landOffer = null;
    for (const p of this.players) { if (L === 'hoard') earn(p, 8); if (L === 'row') p.free++; if (L === 'armory') for (const r of p.relics) if (!FLAT.includes(r)) p.rt[r] = this.tier(0); }
    if (L === 'armory' && this.relicOffer) { const c = this.shuffle(RELICS.map(r => r.id).filter(r => !FLAT.includes(r) && !this.relicOffer.includes(r))); this.relicOffer = this.relicOffer.map(r => (FLAT.includes(r) ? c.pop() : r)); this.relicK = this.tier(0); } if (L === 'tempest' && this.round >= 3 && !this.trial && !this.env) this.env = this.event();
    this.bots(); return L;
  }
  tier(k) { return Math.min(TIER.length - 1, k + (this.land === 'armory' ? 1 : 0)); }
  event(was) { const e = Object.keys(EVENTS).filter(x => x !== was); return e[this.int(e.length)]; }
  rand() { return rng(this.seed + 7919 * ++this.n)(); }
  int(n) { return Math.floor(this.rand() * n); }
  shuffle(a) { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = this.int(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  get me() { return this.players[0]; }
  alive() { return this.players.filter(p => p.life > 0); }
  build(p) { return { fighter: p.fighter, sch: this.sch, wins: p.wins, culls: p.culls, techs: p.techs, schoolPoints: p.schoolPoints, relics: p.relics, rt: p.rt, buff: p.buff, talents: p.tal, awake: p.aw, round: this.round, env: this.env, land: this.land, ai: p.id ? .12 + .12 * (this.lg ?? 2) : .4, will: p.ml >= 6 ? 1 : 0, aura: p.ml >= 3 }; }

  // --- руны: на каждом третьем обновлении лавки, с 10-го раунда — на каждом втором
  main(p) {
    const n = schoolCounts(p.techs);
    return Object.keys(n).filter(s => this.sch.includes(s)).sort((a, b) => n[b] - n[a])[0];
  }
  canRune(p) { const r = RUNE[p.rune]; return !!r && !p.ran && p.gold >= r.cost && (!r.can || r.can(this, p)); }
  buyRune(p) { if (!this.canRune(p)) return null; const r = RUNE[p.rune]; p.rune = null; p.ran = 1; p.gold -= r.cost; r.use(this, p); return r; }
  cost(p, id) { return Math.max(1, RARITY[TECH[id].r].cost - (p.disc || 0)); }

  spellPool(p, { school, min = 1, cube = false } = {}) {
    return TECHS.filter(t => availableSpell(t, this.sch) && (!school || t.schools.includes(school))
      && t.r >= min && spellUnlocked(p, t) && (p.techs[t.id] || 0) < t.max
      && (!cube || !p.shop.includes(t.id)));
  }
  buyCube(p) {
    if (p.gold < CUBE_COST) return null;
    const pool = this.spellPool(p, { cube: true });
    if (!pool.length) return null;
    const { id } = pool[this.int(pool.length)];
    p.gold -= CUBE_COST;
    this.learn(p, id);
    p.locked = false;
    this.roll(p);
    return id;
  }

  roll(p, f = {}) {
    const pool = this.spellPool(p, f);
    p.shop = Array.from({ length: SHOP }, () => pool.length ? pool[this.int(pool.length)].id : null);
    // золотая карта: даёт сразу два уровня за обычную цену
    if (!p.ran && !f.min && !f.school) { p.rune = null; if (++p.rc % (this.round < 10 ? 3 : 2) === 0) { const c = RUNES.filter(r => !r.can || r.can(this, p)); p.rune = c[this.int(c.length)].id; } }
    p.lux = -1; if (this.rand() < (p.ml >= 8 ? .2 : .1) * (this.land === 'smithy' ? 2 : 1)) { const i = this.int(SHOP), id = p.shop[i]; if (id && (p.techs[id] || 0) <= TECH[id].max - 2) p.lux = i; }
  }
  canBuy(p, i) {
    const id = p.shop[i]; if (!id) return tr('пусто', 'empty');
    if (!availableSpell(TECH[id], this.sch) || !spellUnlocked(p, TECH[id])) return tr('школа закрыта', 'school banned');
    if (p.gold < this.cost(p, id)) return tr('мало золота', 'not enough gold');
    if ((p.techs[id] || 0) >= TECH[id].max) return tr('предел', 'cap');
    return '';
  }
  learn(p, id, levels = 1) {
    p.techs[id] = Math.min(TECH[id].max, (p.techs[id] || 0) + levels);
    addSchoolPoints(p.schoolPoints, TECH[id], levels);
  }
  buy(p, i) { if (this.canBuy(p, i)) return false; const id = p.shop[i]; p.gold -= this.cost(p, id); this.learn(p, id, p.lux === i ? 2 : 1); if (p.lux === i) p.lux = -1; p.shop[i] = null; return true; }
  sellPrice(p, id) { return Math.max(1, RARITY[TECH[id].r].cost * p.techs[id] - 1); }
  sell(p, id) { if (!p.techs[id]) return false; p.gold += this.sellPrice(p, id); delete p.techs[id]; return true; }
  rollCost(p) { return p.free ? 0 : REROLL; }
  reroll(p) { const c = this.rollCost(p); if (p.gold < c) return false; p.gold -= c; if (!c) p.free--; this.roll(p); p.locked = false; return true; }
  addXp(p, n) { if (p.rank >= MAX_RANK) return; p.xp += n; while (p.rank < MAX_RANK && p.xp >= XP[p.rank]) { p.xp -= XP[p.rank]; p.rank++; } if (p.rank >= MAX_RANK) p.xp = 0; }
  // развилка таланта, которую игрок ещё не выбрал
  fork(p) { const i = TALENT_RANKS.findIndex((r, i) => p.rank >= r && p.tal[i] == null); return i; }
  pickTalent(p, i, c) { if (p.tal[i] == null && p.rank >= TALENT_RANKS[i]) p.tal[i] = c; }
  canWake(p) { return !p.aw && p.rank >= AWAKE_RANK; }
  wake(p) { if (!this.canWake(p) || p.gold < AWAKE_COST) return false; p.gold -= AWAKE_COST; p.aw = 1; return true; }
  buyXp(p) { if (p.gold < XP_COST || p.rank >= MAX_RANK) return false; p.gold -= XP_COST; this.addXp(p, 4); return true; }
  income(p) {
    const s = Math.abs(p.streak);
    return { base: 5 + Math.min(4, Math.floor(this.round / 3)), interest: Math.min(this.land === 'mint' ? 8 : 5, Math.floor(p.gold / 10)), streak: s >= 6 ? 3 : s >= 4 ? 2 : s >= 2 ? 1 : 0, relic: p.relics.reduce((a, r) => a + Math.round((RELIC[r].gold || 0) * TIER[p.rt[r] || 0]), 0) };
  }

  // Пары на раунд. В дни испытаний все бьются с одинаковым врагом.
  plan() {
    this.trial = TRIALS[this.round] || null; this.bet = null; const was = this.env; this.env = null; this.feature = null; this.pairs = [];
    if (this.trial) return;
    if (this.round >= 3 && this.rand() < (this.land === 'tempest' ? 1 : .7)) this.env = this.event(was);
    let best = null;
    for (let k = 0; k < 12; k++) {
      const a = this.shuffle(this.alive().map(p => p.id)), pairs = []; let bad = 0;
      while (a.length > 1) { const x = a.pop(), y = a.pop(); pairs.push([x, y]); if (this.players[x].lastFoe === y) bad++; }
      if (a.length) { const o = this.alive().filter(p => p.id !== a[0]); pairs.push([a[0], o[this.int(o.length)].id, true]); }
      if (!best || bad < best.bad) best = { pairs, bad };
    }
    this.pairs = best.pairs.map(playerFirst);
    const other = this.pairs.filter(p => !p.slice(0, 2).includes(0) && !p[2]);
    if (other.length) this.feature = other[this.int(other.length)];
  }
  myFoe() { const p = this.pairs.find(p => p[0] === 0) || this.pairs.find(p => p[1] === 0 && !p[2]); return p ? this.players[p[0] === 0 ? p[1] : p[0]] : null; }
  odds() { if (!this.feature) return null; const [a, b] = this.feature.map(i => this.build(this.players[i])); const w = Math.min(.92, Math.max(.08, odds(a, b, 24, this.seed + this.round))); return [w, 1 - w].map(x => Math.max(1.05, Math.round(.94 / x * 20) / 20)); }
  maxBet() { return Math.min(this.me.gold, 3 + Math.floor(this.round / 2)); }
  placeBet(side, sum) { if (!this.feature || this.bet || sum < 1 || sum > this.maxBet()) return false; this.me.gold -= sum; this.bet = { side, sum, k: this.odds()[side] }; return true; }

  fightSeed(i) { return (this.seed ^ (this.round * 7349)) + i * 101; }
  myFight() {
    const seed = this.fightSeed(0), foe = this.myFoe();
    return new Fight(this.build(this.me), this.trial ? { foe: this.trial, sch: this.sch } : this.build(foe), seed);
  }
  duels(mine = this.myFight()) {
    const pairs = this.trial ? this.alive().map(p => [p.id, null]) : this.pairs;
    return pairs.map(([a, b, ghost], i) => ({
      a, b, ghost,
      fight: a === 0 ? mine : new Fight(this.build(this.players[a]), this.trial ? { foe: this.trial, sch: this.sch } : this.build(this.players[b]), this.fightSeed(i + 1))
    }));
  }
  lossDamage(loser, winnerHealth) {
    if (this.trial) return 0;
    const cap = lossCap(loser.rank);
    const multiplier = (this.env === 'feud' ? 1.5 : 1) * (this.land === 'blood' ? 1.3 : 1);
    return Math.min(loser.life, cap, Math.round(cap * (.6 + .4 * winnerHealth) * multiplier));
  }
  victoryDamage(p) {
    const pair = this.pairs.find(([a, b, ghost]) => a === p.id || (!ghost && b === p.id));
    if (!pair || pair[2]) return [0, 0];
    const foe = this.players[pair[0] === p.id ? pair[1] : pair[0]];
    return [this.lossDamage(foe, 0), this.lossDamage(foe, 1)];
  }
  // Засчитать раунд. mine — завершённый бой игрока.
  settle(mine, duels = this.duels(mine)) {
    const feud = this.env === 'feud', blood = this.land === 'blood', res = []; let rev = false;
    const apply = (p, won, foe, hp) => {
      p.streak = won ? Math.max(1, p.streak + 1) : Math.min(-1, p.streak - 1);
      const d = won ? 0 : this.lossDamage(p, hp);
      p.life -= d;
      const pity = d && p.life > 0 ? Math.min(4, Math.ceil(d / 5)) : 0;
      if (won) {
        p.wins++;
        if (this.land === 'grove') p.life = Math.min(this.life0, p.life + 2);
        earn(p, 1 + (blood ? 2 : 0) + (this.env === 'gold' ? 4 : feud ? 3 : 0));
      } else { p.losses++; earn(p, pity); }
      if (p.id === 0 && foe >= 0) { if (!won) this.rev = foe; else if (this.rev === foe) { rev = true; this.rev = -1; earn(p, 2); } }
      res.push({ id: p.id, won, foe, d, pity });
    };
    if (this.trial) {
      this.alive().forEach((p, i) => { const f = duels[i].fight.run(); p.culls = f.f[0].culls; apply(p, f.winner === 0, -1, f.f[1].hp / f.f[1].max); });
    } else this.pairs.forEach(([a, b, ghost], i) => {
      const A = this.players[a], B = this.players[b], f = duels[i].fight.run();
      A.culls = f.f[0].culls;
      if (!ghost) B.culls = f.f[1].culls;
      const w = f.winner, hp = f.f[w].hp / f.f[w].max;
      if (this.bet && this.feature && this.feature[0] === a && this.feature[1] === b) {
        this.bet.won = this.bet.side === w;
        this.bet.pay = this.bet.won ? Math.max(this.bet.sum + 1, Math.round(this.bet.sum * this.bet.k)) : 0;
        if (this.bet.won) { this.me.gold += this.bet.sum; earn(this.me, this.bet.pay - this.bet.sum); }
      }
      A.lastFoe = b; apply(A, w === 0, b, hp); if (!ghost) { B.lastFoe = a; apply(B, w === 1, a, hp); }
    });
    const before = this.players.filter(p => p.place).length, dead = this.players.filter(p => p.life <= 0 && !p.place).sort((a, b) => a.wins - b.wins);
    dead.forEach((p, i) => { p.place = 8 - before - i; });
    if (this.alive().length === 0) { const top = dead[dead.length - 1]; top.place = 1; }
    const left = this.alive(); if (left.length === 1) left[0].place = 1;
    this.last = { round: this.round, res, bet: this.bet, inc: {}, rev, env: this.env };
    if (this.me.place) { this.over = true; this.place = this.me.place; return this.last; }
    for (const p of this.alive()) {
      const inc = this.income(p);
      if (p.id === 0) this.last.inc = inc;
      earn(p, inc.base + inc.interest + inc.streak + inc.relic + (p.id && this.lg >= 4 ? 1 : 0));
      p.free = (p.ml >= 4 ? 1 : 0) + (this.land === 'row' ? 1 : 0); p.ran = p.disc = 0; p.rune = null; p.buff = {};
      this.addXp(p, this.land === 'academy' ? 4 : 2);
      if (!p.locked) this.roll(p);
      p.locked = false;
    }
    if (RELIC_ROUNDS.includes(this.round)) {
      const k = this.tier(RELIC_ROUNDS.indexOf(this.round));
      for (const { id, won } of res) {
        const p = this.players[id];
        const pool = RELICS.filter(r => !p.relics.includes(r.id) && !(k && FLAT.includes(r.id)));
        const options = this.shuffle(pool.map(r => r.id)).slice(0, won ? 3 : 1);
        if (id === 0) { this.relicOffer = options; this.relicK = k; }
        else this.give(p, options[this.int(options.length)], k);
      }
    }
    this.round++; this.plan(); this.bots();
    return this.last;
  }
  give(p, id, k) { p.relics.push(id); if (k) p.rt[id] = k; }
  takeRelic(id) { if (!this.relicOffer?.includes(id)) return; this.give(this.me, id, this.relicK); this.relicOffer = null; this.relicK = 0; }

  // Соперники: собирают две-три школы, копят процент, поднимают ранг
  bots() { for (const p of this.alive()) if (p.id) this.bot(p); }
  score(p, id) {
    const t = TECH[id], n = schoolCounts(p.techs), own = p.techs[id] || 0, love = FIGHTER[p.fighter].love;
    const synergy = Math.max(...t.schools.map(s => (n[s] || 0) * 1.5 + (love[0] === s ? 2.2 : love[1] === s ? 1.6 : love[2] === s ? .9 : 0)));
    return (p.lux >= 0 && p.shop[p.lux] === id ? 2.5 : 0) + t.r * 1.1 + own * 1.7 + synergy + (1 - p.skill) * this.rand() * 5;
  }
  bot(p) {
    if (this.canWake(p) && p.gold >= AWAKE_COST) this.wake(p);
    for (let i; (i = this.fork(p)) >= 0;) this.pickTalent(p, i, this.rand() < .5 ? 0 : 1);
    if (p.rune && p.gold >= RUNE[p.rune].cost + 2 && this.rand() < .3 + p.skill * .3) this.buyRune(p);
    const keep = this.round < 4 ? 0 : p.life < 35 ? 0 : p.skill > .65 ? Math.min(20, this.round * 2) : 8;
    for (let guard = 0; guard < 25; guard++) {
      const best = p.shop.map((id, i) => ({ id, i, s: id ? this.score(p, id) : -1 })).filter(o => o.id).sort((a, b) => b.s - a.s);
      let bought = false;
      for (const o of best) {
        if (p.gold - this.cost(p, o.id) < keep && !p.techs[o.id] && this.round > 5) continue;
        if (this.buy(p, o.i)) { bought = true; break; }
      }
      if (bought) continue;
      if (p.rank < MAX_RANK && p.gold >= keep + XP_COST && this.round > p.rank * 2.5) { this.buyXp(p); continue; }
      if (p.gold > keep + 3) { this.reroll(p); continue; }
      break;
    }
  }
}
