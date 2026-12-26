// Матч: 8 участников, лавка приёмов, золото, опыт, реликвии, ставки. Состояние — чистый JSON.
import { TECHS, TECH, FIGHTERS, FIGHTER, RARITY, RELICS, RELIC, TRIALS, TALENT_RANKS, AWAKE_RANK, AWAKE_COST, RELIC_ROUNDS, MAX_TECH_LEVEL, SCHOOLS, TIER } from './data.js';
import { EVENTS, MODES, mastery } from './meta.js';
import { LANDS, RUNES, RUNE, OATHS, OATH, SHARDS, SHARD, CURIOS, CURIO, CURIO_ROUNDS, OATH_ROUNDS, LOOT_ROUNDS } from './world.js';
import { rng, Fight, quick, odds, schoolCounts } from './sim.js';

export const XP = [0, 4, 8, 14, 22, 32];       // опыт до следующего ранга
export const SLOTS = [3, 4, 5, 6, 7, 8];
export const ODDS = [[88, 12, 0], [74, 25, 1], [60, 34, 6], [48, 39, 13], [36, 43, 21], [26, 43, 31]];
export const SHOP = 5, REROLL = 1, XP_COST = 4, MAX_RANK = 6, LIFE = 100;
export const HABIT = .55; // как часто соперник выбирает любимую тактику
const NAMES = ['Одрик', 'Хальма', 'Бес', 'Рутгар', 'Ясень', 'Скорна', 'Тихий', 'Велена', 'Гнат', 'Ирма', 'Корвус', 'Дол'];

export class Match {
  constructor(data) { Object.assign(this, data); }
  static create(fighter, seed = (Math.random() * 2 ** 31) | 0, o = {}) {
    const mode = o.mode || 'full', q = mode !== 'full', life = MODES[mode].life, lg = o.lg ?? 2, ml = mastery(o.xp || 0).l;
    const g = new Match({ v: 2, seed, n: 0, round: q ? 3 : 1, mode, lg, day: o.day || 0, life0: life, env: null, rev: -1, over: false, place: 0, bet: null, offers: [], last: null, log: [], land: null, sch: null, loot: null, fallen: 0 });
    const names = g.shuffle(NAMES), pool = g.shuffle(FIGHTERS.map(f => f.id).filter(i => i !== fighter));
    g.players = Array.from({ length: 8 }, (_, i) => ({ id: i, name: i ? names[i] : 'Вы', fighter: i ? pool[i - 1] : fighter, life, gold: (q ? 16 : 5) + (i === 0 && ml >= 2 ? 2 : 0), xp: 0, rank: q ? 3 : 1, lux: -1, ml: i ? 0 : ml, free: i === 0 && ml >= 4 ? 1 : 0, streak: 0,
      techs: {}, relics: [], tal: [null, null, null], aw: 0, tac: 1, shop: [], locked: false, lastFoe: -1, place: 0, skill: i ? Math.min(.98, .3 + lg * .09 + g.rand() * .4) : 1, wins: 0, rt: {}, shards: [], curios: {}, oaths: [], buff: {}, rune: null, rc: 0, disc: 0, dbl: 0, ran: 0 }));
    // в каждом матче участвуют семь школ из девяти; любимая школа героя всегда среди них
    const love = FIGHTER[fighter].love[0]; g.sch = [love, ...g.shuffle(Object.keys(SCHOOLS).filter(s => s !== love)).slice(0, 6)];
    for (const p of g.players) { g.roll(p); if (q) { const r = g.shuffle(RELICS.map(x => x.id)).slice(0, 3); if (p.id) p.relics.push(r[0]); else g.offers.push({ t: 'relic', ids: r, k: 0 }); } }
    g.offers.unshift({ t: 'land', ids: g.shuffle(LANDS.map(x => x.id)).slice(0, 3) }); g.plan();
    return g;
  }
  rand() { return rng(this.seed + 7919 * ++this.n)(); }
  int(n) { return Math.floor(this.rand() * n); }
  shuffle(a) { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = this.int(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  get me() { return this.players[0]; }
  alive() { return this.players.filter(p => p.life > 0); }
  slots(p) { return SLOTS[p.rank - 1] + (p.relics.includes('medal') ? 1 : 0) + (p.shards.includes('wheel') ? 1 : 0); }
  // --- выбор земли: каждый голосует, жребий берёт один голос
  vote(id) {
    const o = this.offers.shift(), v = this.players.map(p => (p.id ? o.ids[this.int(o.ids.length)] : id)); this.votes = v; this.land = v[this.int(v.length)];
    for (const p of this.players) p.free += this.freeRolls(p) - (p.id === 0 && p.ml >= 4 ? 1 : 0); this.oathsNow(0); this.bots(); return this.land;
  }
  freeRolls(p) { return (p.ml >= 4 ? 1 : 0) + (this.land === 'row' ? 1 : 0) + (p.curios.badge ? 2 : 0); }
  // --- клятвы и осколки
  oathsNow(k) {
    for (const p of this.alive()) {
      if (this.land === 'temple') { this.shard(p); continue; }
      const ids = this.shuffle(OATHS.filter(o => !p.oaths.some(x => x.id === o.id) && (o.id !== 'peak' || Math.max(0, ...Object.values(p.techs)) < o.n[k]) && (o.id !== 'kin' || this.kin(p) < o.n[k])).map(o => o.id)).slice(0, 4);
      if (p.id) this.swear(p, ids.sort((a, b) => this.ease(p, b) - this.ease(p, a))[0], k); else this.offers.push({ t: 'oath', ids, k });
    }
  }
  ease(p, id) { return ({ kin: 3, spend: 2.5, rune: 2, peak: 2, win: 1.5, pain: 1.5, roll: 1.5 }[id] || 1) + this.rand() * 2; }
  swear(p, id, k) { p.oaths.push({ id, n: OATH[id].n[k], x: 0, done: 0 }); this.check(p); }
  track(p, id, n = 1) { for (const o of p.oaths) if (o.id === id && !o.done) o.x += n; this.check(p); }
  check(p, end) { for (const o of p.oaths) if (!o.done) { const at = OATH[o.id].at; if (at) o.x = at(this, p, end); if (o.x >= o.n) { o.x = o.n; o.done = 1; if (p.id === 0) this.fresh = o.id; this.shard(p); } } }
  shard(p) { const ids = this.shuffle(SHARDS.filter(s => !p.shards.includes(s.id)).map(s => s.id)).slice(0, 3); if (p.id) p.shards.push(ids[0]); else this.offers.push({ t: 'shard', ids }); }
  kin(p) { return Math.max(0, ...Object.values(schoolCounts(p.techs))); }
  main(p) { const n = schoolCounts(p.techs); return Object.keys(n).sort((a, b) => n[b] - n[a])[0]; }
  pay(p, n) { p.gold -= n; this.track(p, 'spend', n); }
  // --- руны: появляются в лавке на каждом третьем обновлении, с 10-го раунда — на каждом втором
  runeCost(p) { const c = RUNE[p.rune].cost; return this.land === 'dice' ? Math.ceil(c / 2) : c; }
  newRune(p) { const c = RUNES.filter(r => r.id !== p.rune && (!r.can || r.can(this, p))); p.rune = c[this.int(c.length)].id; }
  buyRune(p) { if (!p.rune || p.ran || p.gold < this.runeCost(p)) return false; const r = RUNE[p.rune]; if (r.can && !r.can(this, p)) return false; const c = this.runeCost(p); p.rune = null; p.ran = 1; this.pay(p, c); const m = r.use(this, p); this.track(p, 'rune'); return { id: r.id, m }; }
  // --- подарки
  gift(p, r, l = 1) { const full = Object.keys(p.techs).length >= this.slots(p), c = TECHS.filter(t => t.r === r && this.sch.includes(t.school) && (p.techs[t.id] ? p.techs[t.id] < MAX_TECH_LEVEL : !full)); if (!c.length) return null; const t = c[this.int(c.length)]; p.techs[t.id] = Math.min(MAX_TECH_LEVEL, (p.techs[t.id] || 0) + l); this.check(p); return t; }
  tier(k) { return Math.min(TIER.length - 1, k + (this.land === 'armory' ? 1 : 0)); }
  relicPool(p, k) { return this.shuffle(RELICS.filter(r => !p.relics.includes(r.id) && !(k && (r.id === 'nail' || r.id === 'medal'))).map(r => r.id)); }
  giveRelic(p, k, id) { k = this.tier(k); id ??= this.relicPool(p, k)[0]; if (!id) return; p.relics.push(id); if (k) p.rt[id] = k; }
  takeCurio(p, id) { const c = CURIO[id]; p.curios[id] = { x: 0, ...c.init }; c.take?.(this, p); if (c.free) p.free += c.free; }
  // --- добыча с древнего: победители выбирают первыми, от меньшего здоровья к большему
  loots(res) {
    const list = this.alive(), order = [...list].sort((a, b) => (res.find(x => x.id === b.id).won - res.find(x => x.id === a.id).won) || a.life - b.life).map(p => p.id), big = this.round > 7;
    const T = r => { const c = TECHS.filter(t => t.r === r && this.sch.includes(t.school)); return c[this.int(c.length)].id; };
    const all = [{ k: 'tech', id: T(3), l: 2 }, { k: 'gold', n: big ? 16 : 10 }, { k: 'tech', id: T(2), l: 2 }, { k: 'xp', n: big ? 12 : 8 }, { k: 'tech', id: T(3), l: 1 }, { k: 'gold', n: big ? 12 : 7 }, { k: 'life', n: 8 }, { k: 'tech', id: T(2), l: 1 }, { k: 'gold', n: big ? 9 : 5 }, { k: 'tech', id: T(1), l: 2 }];
    this.loot = { order, all: all.slice(0, order.length + 2), got: {} }; this.lootStep(); if (this.loot && order.includes(0)) this.offers.push({ t: 'loot', ids: [] });
  }
  lootStep() { const L = this.loot; while (L.order.length && L.order[0] !== 0) { const p = this.players[L.order.shift()], free = L.all.map((x, i) => i).filter(i => L.got[i] == null), i = free.sort((a, b) => this.worth(p, L.all[b]) - this.worth(p, L.all[a]))[0]; L.got[i] = p.id; this.lootTake(p, L.all[i]); } }
  worth(p, x) { return x.k === 'gold' ? x.n * .5 : x.k === 'xp' ? (p.rank < MAX_RANK ? x.n * .5 : 0) : x.k === 'life' ? (p.life < this.life0 * .4 ? 7 : 2) : this.lootFits(p, x) ? this.score(p, x.id) * .6 * x.l : 0; }
  lootFits(p, x) { return x.k !== 'tech' || ((p.techs[x.id] || 0) < MAX_TECH_LEVEL && (p.techs[x.id] || Object.keys(p.techs).length < this.slots(p))); }
  lootTake(p, x) { if (x.k === 'gold') p.gold += x.n; else if (x.k === 'xp') this.addXp(p, x.n); else if (x.k === 'life') p.life = Math.min(this.life0, p.life + x.n); else if (!this.lootFits(p, x)) p.gold += 3; else p.techs[x.id] = Math.min(MAX_TECH_LEVEL, (p.techs[x.id] || 0) + x.l); this.check(p); }
  // ответ игрока на предложение; возвращает его вид
  choose(id) {
    const o = this.offers[0]; if (!o) return null; if (o.t === 'loot') { const L = this.loot; if (L.got[id] != null || !L.all[id]) return null; this.offers.shift(); L.order.shift(); L.got[id] = 0; this.lootTake(this.me, L.all[id]); this.lootStep(); return 'loot'; }
    if (!o.ids.includes(id)) return null; if (o.t === 'land') { this.vote(id); return 'land'; }
    this.offers.shift(); if (o.t === 'relic') { this.me.relics.push(id); if (o.k) this.me.rt[id] = o.k; } else if (o.t === 'oath') this.swear(this.me, id, o.k); else if (o.t === 'shard') this.me.shards.push(id); else if (o.t === 'curio') this.takeCurio(this.me, id); return o.t;
  }
  build(p) { return { oaths: p.oaths.filter(o => o.done).length, shards: p.shards, rt: p.rt, buff: p.buff, wins: p.wins, streak: p.streak, land: this.land, fighter: p.fighter, techs: p.techs, relics: p.relics, talents: p.tal, awake: p.aw, tac: p.tac, round: this.round, env: this.env, ai: p.id ? .12 + .12 * (this.lg ?? 2) : .4, will: p.ml >= 6 ? 1 : 0, aura: p.ml >= 3 }; }

  roll(p, f = {}) {
    const o = ODDS[p.rank - 1];
    p.shop = Array.from({ length: SHOP }, () => {
      let x = this.rand() * 100, r = x < o[0] ? 1 : x < o[0] + o[1] ? 2 : 3; if (f.min && r < f.min) r = f.min;
      const maxed = id => (p.techs[id] || 0) >= MAX_TECH_LEVEL;
      let c = TECHS.filter(t => t.r === r && !maxed(t.id) && (f.school ? t.school === f.school : this.sch.includes(t.school))); if (!c.length && f.school) c = TECHS.filter(t => t.school === f.school && !maxed(t.id));
      // чуть чаще приходят приёмы, которые уже изучены
      if (this.rand() < .16) { const own = c.filter(t => p.techs[t.id]); if (own.length) c = own; }
      return c.length ? c[this.int(c.length)].id : null;
    });
    // золотая карта: даёт сразу два уровня за обычную цену
    if (!p.ran && !f.min && !f.school && ++p.rc % (this.round < 10 ? 3 : 2) === 0) this.newRune(p);
    p.lux = -1; if (this.rand() < (p.ml >= 8 ? .2 : .1) * (this.land === 'smithy' ? 2 : 1)) { const i = this.int(SHOP), id = p.shop[i]; if (id && (p.techs[id] || 0) <= MAX_TECH_LEVEL - 2) p.lux = i; }
  }
  canBuy(p, i) {
    const id = p.shop[i]; if (!id) return 'пусто';
    if (p.gold < this.cost(p, id)) return 'мало золота';
    if ((p.techs[id] || 0) >= MAX_TECH_LEVEL) return 'предел';
    if (!p.techs[id] && Object.keys(p.techs).length >= this.slots(p)) return 'нет места';
    return '';
  }
  cost(p, id) { return Math.max(1, RARITY[TECH[id].r].cost - (p.disc || 0)); }
  buy(p, i) { if (this.canBuy(p, i)) return false; const id = p.shop[i], c = this.cost(p, id); p.techs[id] = Math.min(MAX_TECH_LEVEL, (p.techs[id] || 0) + (p.lux === i ? 2 : 1) + (p.dbl ? 1 : 0)); p.dbl = 0; if (p.lux === i) p.lux = -1; p.shop[i] = null; this.pay(p, c); return true; }
  sellPrice(p, id) { return Math.max(1, RARITY[TECH[id].r].cost * p.techs[id] - 1); }
  sell(p, id) { if (!p.techs[id]) return false; p.gold += this.sellPrice(p, id); delete p.techs[id]; return true; }
  rollCost(p) { return p.free ? 0 : REROLL; }
  reroll(p) { const c = this.rollCost(p); if (p.gold < c) return false; if (!c) p.free--; this.roll(p); p.locked = false; this.track(p, 'roll'); if (c) this.pay(p, c); return true; }
  addXp(p, n) { if (p.rank >= MAX_RANK) return; p.xp += n; while (p.rank < MAX_RANK && p.xp >= XP[p.rank]) { p.xp -= XP[p.rank]; p.rank++; } if (p.rank >= MAX_RANK) p.xp = 0; }
  // развилка таланта, которую игрок ещё не выбрал
  fork(p) { const i = TALENT_RANKS.findIndex((r, i) => p.rank >= r && p.tal[i] == null); return i; }
  pickTalent(p, i, c) { if (p.tal[i] == null && p.rank >= TALENT_RANKS[i]) p.tal[i] = c; }
  canWake(p) { return !p.aw && p.rank >= AWAKE_RANK; }
  wake(p) { if (!this.canWake(p) || p.gold < AWAKE_COST) return false; p.aw = 1; this.pay(p, AWAKE_COST); return true; }
  chance(n = 30) { const b = this.trial ? { foe: this.trial } : this.build(this.myFoe()); const me = this.build(this.me), h = this.trial ? 0 : this.myFoe().hab || 1, r = rng(this.seed + this.round * 31); let w = 0;
    for (let i = 0; i < n; i++) { if (h) b.tac = r() < HABIT ? h : 1 + Math.floor(r() * 3); w += quick(me, b, this.seed + this.round * 57 + i * 977).winner === 0; } return w / n; }
  buyXp(p) { if (p.gold < XP_COST || p.rank >= MAX_RANK) return false; this.addXp(p, 4); this.pay(p, XP_COST); return true; }
  income(p) {
    const s = Math.abs(p.streak);
    return { base: 5 + Math.min(4, Math.floor(this.round / 3)), interest: Math.min(this.land === 'mint' ? 8 : 5, Math.floor(p.gold / 10)), streak: s >= 6 ? 3 : s >= 4 ? 2 : s >= 2 ? 1 : 0, relic: p.relics.reduce((a, r) => a + Math.round((RELIC[r].gold || 0) * TIER[p.rt[r] || 0]), 0) + p.shards.reduce((a, s) => a + (SHARD[s].gold || 0), 0) + Object.entries(p.curios).reduce((a, [k, t]) => a + (CURIO[k].inc?.(t, this, p) || 0), 0) };
  }

  // Пары на раунд. В дни испытаний все бьются с одинаковым врагом.
  plan() {
    this.trial = TRIALS[this.round] || null; this.bet = null; const was = this.env; this.env = null; this.feature = null; this.pairs = [];
    if (this.trial) return;
    if (this.round >= 3 && this.rand() < (this.land === 'tempest' ? 1 : .7)) { const e = Object.keys(EVENTS).filter(x => x !== was); this.env = e[this.int(e.length)]; }
    let best = null;
    for (let k = 0; k < 12; k++) {
      const a = this.shuffle(this.alive().map(p => p.id)), pairs = []; let bad = 0;
      while (a.length > 1) { const x = a.pop(), y = a.pop(); pairs.push([x, y]); if (this.players[x].lastFoe === y) bad++; }
      if (a.length) { const o = this.alive().filter(p => p.id !== a[0]); pairs.push([a[0], o[this.int(o.length)].id, true]); }
      if (!best || bad < best.bad) best = { pairs, bad };
    }
    this.pairs = best.pairs.map(p => (p[1] === 0 && !p[2] ? [0, p[0]] : p));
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
    return new Fight(this.build(this.me), this.trial ? { foe: this.trial } : this.build(foe), seed);
  }
  // Засчитать раунд. mine — завершённый бой игрока.
  settle(mine) {
    for (const p of this.alive()) { this.check(p, true); p.low = p.gold < 3 ? 1 : 0; } const blood = this.land === 'blood', feud = this.env === 'feud', loss = (win, hpLeft) => Math.round((3 + this.round * .75 + 9 * hpLeft) * (feud ? 1.5 : 1) * (blood ? 1.3 : 1)), res = []; let rev = false;
    const apply = (p, won, foe, hp) => {
      p.streak = won ? Math.max(1, p.streak + 1) : Math.min(-1, p.streak - 1);
      let d = won ? 0 : loss(won, hp); const v = p.curios.veil; if (d && v && CURIO.veil.dodge(v)) d = 0; p.life = Math.max(0, p.life - d); const pity = d && p.life > 0 ? Math.min(4, Math.ceil(d / 5)) : 0; p.gold += pity;
      if (!won) this.track(p, 'pain'); else this.track(p, 'win');
      if (won) { p.wins++; if (this.land === 'grove') p.life = Math.min(this.life0, p.life + 2); p.gold += 1 + (blood ? 2 : 0) + (this.env === 'gold' ? 4 : feud ? 3 : 0); }
      if (p.id === 0 && foe >= 0) { if (!won) this.rev = foe; else if (this.rev === foe) { rev = true; this.rev = -1; p.gold += 2; } }
      if (p.life > 0) for (const k in p.curios) CURIO[k].round?.(this, p, p.curios[k], won);
      res.push({ id: p.id, won, foe, d, pity });
    };
    if (this.trial) {
      this.alive().forEach((p, i) => { const f = p.id === 0 ? mine : quick(this.build(p), { foe: this.trial }, this.fightSeed(i + 1)); apply(p, f.winner === 0, -1, f.f[1].hp / f.f[1].max); if (f.winner === 0 && f.time < 10) this.track(p, 'fast'); });
    } else this.pairs.forEach(([a, b, ghost], i) => {
      const A = this.players[a], B = this.players[b], isMine = a === 0, f = isMine ? mine : quick(this.build(A), this.build(B), this.fightSeed(i + 1));
      const w = f.winner, hp = f.f[w].hp / f.f[w].max;
      if (this.bet && this.feature && this.feature[0] === a && this.feature[1] === b) { this.bet.won = this.bet.side === w; this.bet.pay = this.bet.won ? Math.max(this.bet.sum + 1, Math.round(this.bet.sum * this.bet.k)) : 0; this.me.gold += this.bet.pay; }
      if (f.time < 10 && !(ghost && w)) this.track(w ? B : A, 'fast'); A.lastFoe = b; apply(A, w === 0, b, hp); if (!ghost) { B.lastFoe = a; apply(B, w === 1, a, hp); }
    });
    const before = this.players.filter(p => p.place).length, dead = this.players.filter(p => p.life <= 0 && !p.place).sort((a, b) => a.wins - b.wins);
    dead.forEach((p, i) => { p.place = 8 - before - i; }); for (let i = 0; i < dead.length; i++) for (const p of this.alive()) for (const k in p.curios) CURIO[k].out?.(this, p);
    if (this.alive().length === 0) { const top = dead[dead.length - 1]; top.place = 1; }
    const left = this.alive(); if (left.length === 1) left[0].place = 1;
    this.last = { round: this.round, res, bet: this.bet, inc: {}, rev, env: this.env };
    if (this.me.place) { this.over = true; this.place = this.me.place; return this.last; }
    for (const p of this.alive()) { const inc = this.income(p); if (p.id === 0) this.last.inc = inc; p.gold += inc.base + inc.interest + inc.streak + inc.relic + (p.id && this.lg >= 4 ? 1 : 0); p.free = this.freeRolls(p); p.ran = p.disc = p.dbl = 0; p.rune = null; p.buff = {}; this.addXp(p, this.land === 'academy' ? 4 : 2); if (!p.locked) this.roll(p); p.locked = false; }
    if (LOOT_ROUNDS.includes(this.round)) this.loots(res); else this.loot = null;
    if (RELIC_ROUNDS.includes(this.round)) for (const p of this.alive()) { const k = RELIC_ROUNDS.indexOf(this.round), o = this.relicPool(p, this.tier(k)).slice(0, 3); if (p.id === 0) this.offers.push({ t: 'relic', ids: o, k: this.tier(k) }); else this.giveRelic(p, k, o[this.int(o.length)]); }
    if (CURIO_ROUNDS.includes(this.round)) for (const p of this.alive()) { const o = this.shuffle(CURIOS.filter(c => !p.curios[c.id]).map(c => c.id)).slice(0, 3); if (p.id === 0) this.offers.push({ t: 'curio', ids: o }); else this.takeCurio(p, o[this.int(3)]); }
    if (this.round === OATH_ROUNDS[1]) this.oathsNow(1);
    this.round++; this.plan(); this.bots();
    return this.last;
  }

  // Соперники: собирают две-три школы, копят процент, поднимают ранг
  bots() { for (const p of this.alive()) if (p.id) this.bot(p); }
  score(p, id) {
    const t = TECH[id], n = schoolCounts(p.techs), own = p.techs[id] || 0, love = FIGHTER[p.fighter].love;
    return (p.lux >= 0 && p.shop[p.lux] === id ? 2.5 : 0) + t.r * 1.1 + own * 1.7 + (n[t.school] || 0) * 1.5 + (love[0] === t.school ? 2.2 : love[1] === t.school ? 1.6 : love[2] === t.school ? .9 : 0) + (1 - p.skill) * this.rand() * 5;
  }
  bot(p) {
    p.hab ??= 1 + this.int(3); p.tac = this.rand() < HABIT ? p.hab : 1 + this.int(3); if (this.canWake(p) && p.gold >= AWAKE_COST) this.wake(p);
    for (let i; (i = this.fork(p)) >= 0;) this.pickTalent(p, i, this.rand() < .5 ? 0 : 1);
    if (p.rune && !p.ran && p.gold >= this.runeCost(p) + 2 && this.rand() < .3 + p.skill * .3) this.buyRune(p);
    const keep = this.round < 4 ? 0 : p.life < 35 ? 0 : p.skill > .65 ? Math.min(20, this.round * 2) : 8;
    for (let guard = 0; guard < 25; guard++) {
      const best = p.shop.map((id, i) => ({ id, i, s: id ? this.score(p, id) : -1 })).filter(o => o.id).sort((a, b) => b.s - a.s);
      let bought = false;
      for (const o of best) {
        const full = !p.techs[o.id] && Object.keys(p.techs).length >= this.slots(p);
        if (full) { const w = Object.keys(p.techs).map(id => ({ id, s: this.score(p, id) })).sort((a, b) => a.s - b.s)[0]; if (o.s > w.s + 2.4 && p.gold + this.sellPrice(p, w.id) >= this.cost(p, o.id)) this.sell(p, w.id); else continue; }
        if (p.gold - this.cost(p, o.id) < keep && p.techs[o.id] === undefined && !full && this.round > 5) continue;
        if (this.buy(p, o.i)) { bought = true; break; }
      }
      if (bought) continue;
      const full = Object.keys(p.techs).length >= this.slots(p);
      if (p.rank < MAX_RANK && p.gold >= keep + XP_COST && (full || this.round > p.rank * 2.5)) { this.buyXp(p); continue; }
      if (p.free > 0 || p.gold > keep + 3) { this.reroll(p); continue; }
      break;
    }
  }
}
