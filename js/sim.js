// Боевая симуляция. Не знает ничего о графике: только состояние и поток событий.
import { TECH, FIGHTER, FOES, RELIC, RARITY, SCHOOLS, TIER, techVals } from './data.js';
import { ORDERS, WILL_MAX, WILL_RATE } from './meta.js';

export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function schoolCounts(techs) {
  const n = {};
  for (const id in techs) for (const s of TECH[id].schools) n[s] = (n[s] || 0) + 1;
  return n;
}
export function addSchoolPoints(points, t, purchases = 1) {
  for (const s of t.schools) points[s] = (points[s] || 0) + purchases * RARITY[t.r].points;
}
export function schoolTier(school, points) { return SCHOOLS[school].at.filter(at => points >= at).length; }
// В старых сохранениях известны только уровни оставшихся приёмов.
export function pointsFromLevels(techs) {
  const points = {};
  for (const [id, level] of Object.entries(techs)) {
    addSchoolPoints(points, TECH[id], level);
  }
  return points;
}

export const DT = 1 / 20;
export const HEAT_AT = 26; // с этой секунды песок «раскаляется» и бой быстро заканчивается

function credit(totals, source, amount, weights) {
  if (!(amount > 0)) return;
  if (weights) {
    let sum = 0;
    for (const key in weights) sum += weights[key];
    if (sum > 0) {
      for (const key in weights) credit(totals, key, amount * weights[key] / sum);
      return;
    }
  }
  totals[source] = (totals[source] || 0) + amount;
}

// Ослабление и очищение меняют общий запас. Перед добавлением приводим доли к нему.
function addStacks(f, field, cap, n, source) {
  if (f.spinT > 0) return;
  const before = f[field];
  f[field] = Math.min(cap, before + n);
  const parts = f.stacks[field] ??= {};
  let sum = 0;
  for (const key in parts) sum += parts[key];
  if (sum) for (const key in parts) parts[key] *= before / sum;
  credit(parts, source, f[field] - before);
}

// build: { fighter | foe, techs: {id: level}, relics: [], round }
export function makeFighter(build, side) {
  const base = build.foe ? FOES[build.foe] : FIGHTER[build.fighter];
  const r = build.round || 1, grow = build.foe ? 1 : 1 + (r - 1) * .085;
  const m = {
    side, base, style: base.style, max: base.hp * grow * (build.foe ? 1 : 1.3), atkBase: base.atk * grow, asBase: base.as, armor: base.armor + (build.foe ? 0 : (r - 1) * .6),
    reach: base.reach, speed: base.speed, atkPct: 0, hpPct: 0, asPct: 0, crit: 5, critMul: 170, dodge: 0, block: 0, leech: 0, regen: 0, regenPct: 0, powerPct: 0,
    energy: 0, energyPct: 0, pen: 0, thorns: 0, dotRes: 0, magRes: 0, tenacity: 0, boltPct: 0, startShield: 0, antiBlock: 0, stunPct: 0, outPct: 0, cloak: 0,
    shieldS: 0, bleed: 0, bleedT: 0, burnS: 0, poisonS: 0, slowV: 0, slowT: 0, stunT: 0, blind: 0, chillS: 0, chillT: 0, frozenT: 0, stoneT: 0, silT: 0, spinT: 0, spinN: 0, invT: 0, downT: 0, rootT: 0, windT: 0, dash: null, wardS: 0, wardMax: 0, stack: 0, k: { ...base.k },
    awake: build.awake ? 1 : 0, stormN: 0, x: 0, y: side ? 5.2 : -5.2, cd: .3, swing: null, dead: false, techs: [], tiers: {}, wolf: null, dealt: {}, healed: 0, combo: 0,
    healing: {}, damageTotal: 0, stacks: {}, leechSources: {}, regenSources: {}, regenPctSources: {},
    will: 1 + (build.will || 0), willK: build.env === 'crowd' ? 2 : 1, guardT: 0, furyT: 0, ai: build.ai ?? .4, aura: build.aura || build.awake ? 1 : 0,
  };
  const techs = build.techs || base.techs || {};
  const n = build.schoolPoints ?? pointsFromLevels(techs);
  for (const s in n) m.tiers[s] = schoolTier(s, n[s]);
  const bonus = s => (m.tiers[s] ? SCHOOLS[s].bonus[m.tiers[s] - 1] : 0);
  function apply(source, stat, values, tier = 1) {
    if (!stat) return;
    const { leech, regen, regenPct } = m, before = tier > 1 && { ...m };
    stat(m, values);
    if (before) for (const q in before) if (typeof before[q] === 'number' && m[q] !== before[q]) m[q] = before[q] + (m[q] - before[q]) * tier;
    credit(m.leechSources, source, m.leech - leech);
    credit(m.regenSources, source, m.regen - regen);
    credit(m.regenPctSources, source, m.regenPct - regenPct);
  }
  for (const id in techs) { const t = TECH[id], v = techVals(t, techs[id]); m.techs.push({ t, v, mem: {}, next: t.every ? (t.first ?? t.every * .6) : 0 }); apply(id, t.stat, v); }
  apply('ability1', base.stat);
  m.techs.push({ t: base, v: [], mem: {} });
  for (const id of build.relics || []) {
    const t = RELIC[id];
    apply(id, t.stat, undefined, TIER[build.rt?.[id] || 0]);
    m.techs.push({ t, v: [], mem: {} });
  }
  if (build.buff) { m.outPct += build.buff.out || 0; m.startShield += build.buff.shield || 0; }
  (build.talents || []).forEach((c, i) => { if (c != null) apply(`tal${i}${c}`, base.tal?.[i]?.[c]?.f); });
  if (build.awake) apply('awake', base.aw?.f);
  if (build.env === 'mana') m.energy += 50;
  if (build.env === 'moon') { m.leech += 15; m.leechSources.moon = 15; }
  if (build.land === 'giants') m.hpPct += 30; if (build.land === 'spring') m.energyPct += 25;
  m.dodge = Math.min(60, m.dodge + bonus('evasion') + (build.env === 'mist' ? 14 : 0)); m.crit += bonus('shadow');
  m.block = Math.min(60, m.block);
  m.atkPct += bonus('pack'); m.hpPct += bonus('pack');
  m.weaken = bonus('chain');
  m.max = Math.round(m.max * (1 + m.hpPct / 100)); m.hp = m.max0 = m.max; m.atk = m.atk0 = m.atkBase * (1 + m.atkPct / 100);
  m.power = 1 + m.powerPct / 100;
  m.shieldS = m.max * (bonus('wall') + m.startShield) / 100; if (m.k.ward) m.wardS = m.wardMax = m.max * m.k.ward / 100;
  m.tick = (base.tick || []).map(t => ({ t, next: t.first }));
  m.bonus = bonus;
  return m;
}

export class Fight {
  constructor(a, b, seed = 1) {
    this.rand = rng(seed); this.time = 0; this.tick = 0; this.ev = []; this.over = false; this.winner = -1; this.env = a.env || ''; this.heat = this.env === 'heat' ? 12 : HEAT_AT;
    this.f = [makeFighter(a, 0), makeFighter(b, 1)];
    this.each((m, f) => this.call('start', m, f));
  }
  each(fn) { fn(this.f[0], this.f[1]); fn(this.f[1], this.f[0]); }
  emit(t, o) { this.ev.push({ t, ...o }); }
  fx(name, m, f, o) { this.emit('fx', { name, who: m.side, on: f.side, ...o }); }
  dist() { const [a, b] = this.f; return Math.hypot(a.x - b.x, a.y - b.y); }
  roll(p) { return this.rand() * 100 < p; }
  schoolMul(m, s) { return 1 + m.bonus(s) / 100; }
  call(ev, m, f, c) { let out = false; if (m.silT > 0 && ev !== 'start' && ev !== 'lethal') return out; for (const k of m.techs) { const h = k.t.on && k.t.on[ev]; if (h && h(this, m, f, k.v, k.mem, c)) { out = true; if (ev === 'lethal') return out; } } return out; }

  bleed(m, f, n, src = 'bleed') { addStacks(f, 'bleed', 60, n, src); if (f.spinT <= 0) f.bleedT = 4; }
  burn(m, f, n, src = 'burn') { addStacks(f, 'burnS', 120, n, src); }
  poison(m, f, n, src = 'poison') { addStacks(f, 'poisonS', 150, n, src); }
  slow(m, f, v, t) { if (f.spinT > 0) return; t *= 1 - f.tenacity / 100; f.slowV = Math.max(f.slowT > 0 ? f.slowV : 0, v); f.slowT = Math.max(f.slowT, t); }
  stun(m, f, t, kind) {
    if (f.dead || f.spinT > 0 || f.invT > 0) return 0;
    // повторные оглушения слабеют, чтобы врага нельзя было держать бесконечно
    f.stunRes = f.stunRes || 0; const d = t * (1 + m.stunPct / 100) * (1 - f.tenacity / 100) / (1 + f.stunRes * .35); f.stunRes += 1;
    f.stunT = Math.max(f.stunT, d); this.interrupt(f); this.emit('stun', { who: f.side, d, kind }); return d;
  }
  chill(m, f, n) {
    if (f.spinT > 0 || f.frozenT > 0 || f.dead) return; f.chillS += n; f.chillT = 5; this.slow(m, f, Math.min(40, f.chillS * m.k.slow), 1.6);
    if (f.chillS >= m.k.need) { f.chillS = 0; f.frozenT = this.stun(m, f, m.k.fr, 'ice') || 0; this.fx('freeze', m, f, { d: f.frozenT }); this.hurt(m, f, m.atk * m.k.burst, 'magic', 'freeze'); if (m.k.back && this.dist() < 4) this.leap(m, f, 4); }
  }
  stone(m, f, t) { f.stoneT = this.stun(m, f, t, 'stone') || 0; }
  silence(m, f, t) { if (f.spinT > 0) return; f.silT = t; this.emit('silence', { who: f.side, d: t }); }
  cleanseControl(m) { m.slowT = m.chillS = m.silT = m.frozenT = m.stoneT = m.stunT = 0; }
  cleanse(m) { this.cleanseControl(m); m.bleed = m.burnS = m.poisonS = 0; }
  // порывы: тратят очки воли, которые копятся по ходу боя
  order(i, k) {
    const m = this.f[i], c = ORDERS[k].cost; if (this.over || m.dead || m.downT > 0 || m.will < c || (k === 'guard' && (m.stunT > 0 || m.guardT > 0))) return false; m.will -= c;
    if (k === 'guard') m.guardT = .9; else if (k === 'fury') { m.furyT = 3.5; m.slowT = 0; } else m.energy += 40;
    this.emit('order', { who: i, k }); return true;
  }
  parry(f, m) { f.guardT = 0; f.energy += 10; m.energy += 35; this.emit('parry', { who: f.side, on: m.side }); this.stun(f, m, .7, 'parry'); }
  think(m, f) { // когда боец сам ставит щит, впадает в ярость или копит силу
    if (!m.ai || m.will < 1) return; const s = f.swing; if (s?.ult && s.i === 0 && s.t >= .2) { if (!s.seen) { s.seen = 1; if (this.rand() < m.ai) this.order(m.side, 'guard'); } }
    else if (m.will >= WILL_MAX && this.tick % 10 === 0 && this.dist() <= m.reach + 1) this.order(m.side, m.energy < 60 && this.rand() < .5 ? 'focus' : 'fury');
  }
  // перемещения: крюк тянет врага к себе, отскок уводит от врага, не выходя за край площадки
  pull(m, f, to) { if (f.guardT > 0) { this.parry(f, m); return; } const dx = f.x - m.x, dy = f.y - m.y, d = Math.hypot(dx, dy) || 1; f.dash = { x0: f.x, y0: f.y, x: m.x + dx / d * to, y: m.y + dy / d * to, t: -.22, dur: .3 }; this.interrupt(f); this.emit('hook', { who: m.side, on: f.side }); }
  leap(m, f, far) {
    let best = null; for (let i = 0; i < 9; i++) { const a = Math.atan2(m.y - f.y, m.x - f.x) + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * .38, x = m.x + Math.cos(a) * far, y = m.y + Math.sin(a) * far, over = Math.max(0, Math.hypot(x, y) - 8.6) * 2 + Math.ceil(i / 2) * .25; if (!best || over < best.over) best = { x, y, over }; }
    const r = Math.hypot(best.x, best.y), c = r > 9 ? 9 / r : 1; m.swing = null; m.dash = { x0: m.x, y0: m.y, x: best.x * c, y: best.y * c, t: 0, dur: .38 }; this.emit('leap', { who: m.side, d: .38 });
  }
  blink(m, f) { // из тени за спину: удар всегда критический
    const d = this.dist() || 1, nx = (f.x - m.x) / d, ny = (f.y - m.y) / d; let x = f.x + nx * 1.7, y = f.y + ny * 1.7; if (Math.hypot(x, y) > 9) { x = f.x - nx * 1.7; y = f.y - ny * 1.7; }
    this.emit('blink', { who: m.side, x0: m.x, y0: m.y }); m.swing = null; m.dash = null; m.x = x; m.y = y; m.invT = Math.max(m.invT, m.k.inv); const c = m.crit; m.crit = 100; this.strike(m, f, m.k.mul, 'ability0'); m.crit = c; m.cd = Math.max(m.cd || 0, .25);
  }
  interrupt(f) { if (f.swing) { f.swing = null; f.cd = Math.max(f.cd, .25); this.emit('interrupt', { who: f.side }); } }
  shield(m, n) { m.shieldS = Math.min(m.max, m.shieldS + n); this.emit('shield', { who: m.side }); }
  heal(m, n, src) {
    if (m.dead) return; n *= this.schoolMul(m, 'healing') * Math.max(.4, 1 - m.poisonS * .012); if (this.time > this.heat) n *= .4;
    const h = Math.min(n, m.max - m.hp);
    if (h <= 0) return;
    m.hp += h; m.healed += h;
    if (src === 'regen') {
      const weights = { ...m.regenSources };
      for (const key in m.regenPctSources) credit(weights, key, m.max * m.regenPctSources[key] / 100);
      credit(m.healing, src, h, weights);
    } else credit(m.healing, src, h, src === 'leech' ? m.leechSources : null);
    if (h > m.max * .02) this.emit('heal', { who: m.side, n: h });
  }
  wolf(m, pct) { const s = m.side ? 1 : -1; m.wolf = { pct, cd: 1 + this.rand(), x: 1.8 * s, y: 6 * s, bite: 0 }; }
  bolt(m, f, base, src, echo) {
    this.emit('bolt', { who: m.side, on: f.side });
    this.hurt(m, f, base * m.power * (1 + m.boltPct / 100) * this.schoolMul(m, 'storm'), 'magic', src);
    this.call('bolt', m, f, { base, echo });
  }
  hurt(m, f, n, type, src, o = {}) {
    if (f.dead || n <= 0 || (f.invT > 0 && src !== 'heat') || (f.spinT > 0 && (type === 'magic' || (type === 'dot' && src !== 'heat' && src !== 'spikes')))) return 0;
    let out = m.outPct; for (const k of m.techs) if (k.t.out) out += k.t.out(m, f, k.v, k.mem);
    n *= 1 + out / 100;
    if (type === 'phys') { const a = f.armor * (1 - m.pen / 100); n *= 60 / (60 + Math.max(0, a)); }
    else if (type === 'magic') n *= 60 / (60 + Math.max(0, f.armor) * .4) * (1 - f.magRes / 100);
    else if (type === 'dot' && src !== 'heat') n *= (1 - f.dotRes / 100) * (src === 'burn' ? 1 - f.magRes / 100 : 1);
    n *= 1 - f.weaken / 100;
    if (f.cloak > this.time) n *= .5; if (f.guardT > 0 && (type === 'phys' || type === 'magic')) n *= .45;
    let left = n; if (f.wardS > 0 && type !== 'pure' && src !== 'heat') { const w = Math.min(f.wardS, left * f.k.abs / 100); f.wardS -= w; left -= w; }
    if (f.shieldS > 0) { const s = Math.min(f.shieldS, left); f.shieldS -= s; left -= s; }
    f.hp -= left;
    m.damageTotal += n;
    const stacks = src === 'poison' ? f.stacks.poisonS : src === 'burn' ? f.stacks.burnS : src === 'bleed' ? f.stacks.bleed : null;
    credit(m.dealt, src, n, stacks);
    if (type !== 'dot' || o.show) this.emit('dmg', { who: m.side, on: f.side, n, type, crit: o.crit, src, block: o.block });
    if (f.hp <= 0) this.die(f, m);
    return n;
  }
  die(f, m) {
    if (this.call('lethal', f, m)) return;
    f.hp = 0; f.dead = true; f.swing = null; this.over = true; this.winner = m.side; this.emit('death', { who: f.side });
  }
  // Полноценный удар оружием со всеми эффектами
  strike(m, f, mul = 1, src = 'attack', echo = false) {
    if (f.dead || m.dead) return;
    if (m.blind >= 1) { m.blind--; this.emit('miss', { who: m.side, on: f.side }); return; }
    if (f.stunT <= 0 && this.roll(f.dodge)) { this.emit('dodge', { who: m.side, on: f.side }); this.call('dodge', f, m); return; }
    const c = { mul: 1, crit: this.roll(m.crit), stun: 0, echo };
    this.call('attack', m, f, c);
    let n = m.atk * mul * c.mul * (.92 + this.rand() * .16); if (c.crit) n *= m.critMul / 100;
    const block = f.stunT <= 0 && this.roll(f.block); if (block) n *= m.antiBlock ? .67 : .35;
    const d = this.hurt(m, f, n, 'phys', src, { crit: c.crit, block });
    this.emit('hit', { who: m.side, on: f.side, crit: c.crit, block, src, echo, heavy: d > f.max * .09 });
    if (m.leech) this.heal(m, d * m.leech / 100, 'leech');
    if (f.thorns && !m.dead) this.hurt(f, m, d * f.thorns / 100, 'dot', 'spikes');
    if (m.silT <= 0) m.energy += 9 * (1 + m.energyPct / 100); if (f.silT <= 0) f.energy += 5 * (1 + f.energyPct / 100);
    if (f.dead) return;
    this.call('hit', m, f, c); if (c.crit) this.call('crit', m, f, c); if (c.stun) this.stun(m, f, c.stun);
    this.call('struck', f, m, c); if (block) this.call('block', f, m, c);
  }
  haste(m, f) {
    let h = m.asPct; for (const k of m.techs) if (k.t.haste) h += k.t.haste(m, f, k.v, k.mem);
    for (const k of f.techs) if (k.t.foeHaste) h += k.t.foeHaste(f, m, k.v, k.mem);
    if (m.slowT > 0) h -= m.slowV; if (m.furyT > 0) h += 45;
    return Math.max(.35, Math.min(3, 1 + h / 100));
  }
  step() {
    if (this.over) return;
    this.time += DT; this.tick++; this.each((m, f) => { m.will = Math.min(WILL_MAX, m.will + DT * WILL_RATE * m.willK); this.think(m, f); });
    if (this.env === 'storm' && this.tick % 60 === 40) { const t = this.f[this.rand() < .5 ? 0 : 1], o = this.f[1 - t.side]; if (t.downT <= 0) { this.emit('bolt', { who: o.side, on: t.side }); this.hurt(o, t, t.max * .055, 'dot', 'sky', { show: 1 }); if (this.over) return; } }
    const first = this.rand() < .5 ? 0 : 1;
    for (const i of [first, 1 - first]) { if (!this.over) this.act(this.f[i], this.f[1 - i]); }
    if (this.tick % 10 === 0 && !this.over) for (const i of [first, 1 - first]) if (!this.over) this.dots(this.f[i], this.f[1 - i]);
    if (this.time > this.heat && this.tick % 10 === 0 && !this.over) {
      const k = .006 * (1 + (this.time - this.heat) * .55);
      const [a, b] = this.f; const lose = a.hp / a.max <= b.hp / b.max ? a : b, win = lose === a ? b : a;
      for (const [m, f] of [[win, lose], [lose, win]]) if (!this.over) this.hurt(m, f, f.max * k, 'dot', 'heat');
    }
    if (this.time > 60 && !this.over) { const [a, b] = this.f; const l = a.hp / a.max < b.hp / b.max ? a : b; l.hp = 0; l.dead = true; this.over = true; this.winner = 1 - l.side; this.emit('death', { who: l.side }); }
  }
  dots(m, f) { // эффекты НА m, источник f; дважды в секунду
    if (m.bleed > 0) { this.hurt(f, m, m.bleed * 1.9 * f.power * this.schoolMul(f, 'butcher'), 'dot', 'bleed'); if ((m.bleedT -= .5) <= 0) m.bleed = Math.floor(m.bleed / 2); }
    if (m.burnS > 0 && !m.dead) { const d = this.hurt(f, m, m.burnS * 1.05 * f.power * this.schoolMul(f, 'brazier'), 'dot', 'burn'); this.call('burnTick', f, m, { dmg: d }); m.burnS = m.burnS < .6 ? 0 : m.burnS * .9; }
    if (m.poisonS > 0 && !m.dead) { const d = this.hurt(f, m, m.poisonS * 1.05 * f.power * this.schoolMul(f, 'snake'), 'dot', 'poison'); this.call('poisonTick', f, m, { dmg: d }); }
    if (!m.dead) { const r = (m.regen + m.max * m.regenPct / 100) / 2; if (r) this.heal(m, r, 'regen'); }
  }
  act(m, f) {
    for (const k of ['slowT', 'invT', 'frozenT', 'stoneT', 'rootT', 'guardT', 'furyT', 'windT']) if (m[k] > 0) m[k] -= DT;
    if (m.silT > 0) m.silT -= DT;
    if (m.chillT > 0 && (m.chillT -= DT) <= 0) m.chillS = 0;
    m.moving = 0;
    if (m.dash) { const s = m.dash; s.t += DT; const u = Math.max(0, Math.min(1, s.t / s.dur)); if (u > 0) { m.x = s.x0 + (s.x - s.x0) * u; m.y = s.y0 + (s.y - s.y0) * u; } if (u >= 1) m.dash = null; else if (m.stunT > 0) m.stunT -= DT; if (m.dash) return; }
    if (m.downT > 0) { m.downT -= DT; return; }
    if (m.stunT > 0) { m.stunT -= DT; return; }
    const dx = f.x - m.x, dy = f.y - m.y, dist = Math.hypot(dx, dy) || .01;
    if (m.silT <= 0) {
      m.energy += 2.2 * DT * (1 + m.energyPct / 100);
      for (const k of m.techs) if (k.t.every && this.time >= k.next && dist < 9) { k.next = this.time + k.t.every; k.t.on.every(this, m, f, k.v, k.mem); if (this.over) return; }
      if (!m.swing && f.downT <= 0) for (const k of m.tick) if (this.time >= k.next && k.t.when(m, f, dist)) { k.next = this.time + k.t.cd(m); k.t.do(this, m, f); if (this.over || m.dash) return; }
    }
    if (m.wolf) this.pet(m, f);
    if (this.over) return;
    if (m.spinT > 0) { // вихрь: идёт за врагом и режет всё вокруг
      m.spinT -= DT; m.moving = 1; if (dist > 1.5) { const k = m.speed * 1.1 * DT / dist; m.x += dx * k; m.y += dy * k; }
      if ((m.spinN += DT) >= .25) { m.spinN -= .25; if (dist < 3.2) { this.emit('hit', { who: m.side, on: f.side, src: 'spin' }); const d = this.hurt(m, f, m.atk * m.k.mul, 'phys', 'spin'); if (m.leech) this.heal(m, d * m.leech / 100, 'leech'); } if (m.k.heal) this.heal(m, m.max * m.k.heal / 100, 'tal20'); }
      return;
    }
    if (m.swing) {
      const s = m.swing; s.t += DT;
      while (s.i < s.hits.length && s.t >= s.hits[s.i]) { s.i++; if (s.ult && s.i === 1 && f.guardT > 0) { m.swing = null; m.cd = .3; m.energy += 30; this.parry(f, m); return; } if (s.ult) { if (s.i === 1) this.call('ult', m, f); if (!this.over) m.base.cast(this, m, f, s.i - 1); } else this.strike(m, f); if (this.over || !m.swing) return; }
      if (s.t >= s.dur) { m.swing = null; m.cd = s.rest; }
      return;
    }
    if (dist > m.reach) { // сближение по небольшой дуге
      const sp = m.speed * (m.slowT > 0 ? 1 - m.slowV / 100 : 1) * DT, k = Math.min(1, sp / dist), arc = dist > 3 ? .16 : 0;
      m.x += (dx - dy * arc) * k; m.y += (dy + dx * arc) * k; m.moving = 1; m.cd = Math.max(0, m.cd - DT); return;
    }
    if (dist < 1.35) { m.x -= dx / dist * 1.2 * DT; m.y -= dy / dist * 1.2 * DT; }
    else { const o = .28 * DT; m.x += -dy / dist * o; m.y += dx / dist * o; m.moving = .3; }
    if ((m.cd -= DT) > 0 || f.downT > 0) return;
    if (m.energy >= 100 && m.base.cast && m.silT <= 0) {
      m.energy = 0; const n = (typeof m.base.multi === 'function' ? m.base.multi(m) : m.base.multi) || 1, wind = .5, gap = .15, hits = Array.from({ length: n }, (_, i) => wind + i * gap);
      m.swing = { t: 0, i: 0, hits, dur: wind + (n - 1) * gap + .3, rest: .1, ult: true };
      this.emit('swing', { who: m.side, ult: true, hits, dur: m.swing.dur }); return;
    }
    const period = 1 / (m.asBase * this.haste(m, f)), wind = Math.min(.42, period * .45), dur = Math.min(period, wind + .45);
    m.swing = { t: 0, i: 0, hits: [wind], dur: dur * .98, rest: Math.max(0, period - dur) }; m.combo++;
    this.emit('swing', { who: m.side, combo: m.combo, hits: [wind], dur });
  }
  pet(m, f) {
    const w = m.wolf, dx = f.x - w.x, dy = f.y - w.y, d = Math.hypot(dx, dy) || .01;
    w.moving = 0;
    if (d > 1.5) { const k = Math.min(1, 5 * DT / d); w.x += (dx - dy * .3) * k; w.y += (dy + dx * .3) * k; w.moving = 1; }
    else if ((w.cd -= DT) <= 0) { w.cd = 1.3; this.emit('bite', { who: m.side, on: f.side }); this.hurt(m, f, m.atk * w.pct / 100, 'phys', 'alpha'); }
  }
  run() { while (!this.over) { this.step(); this.ev.length = 0; } return this; }
}

export const quick = (a, b, seed) => new Fight(a, b, seed).run();
export function odds(a, b, n = 24, seed = 7) { let w = 0; for (let i = 0; i < n; i++) if (quick(a, b, seed + i * 977).winner === 0) w++; return w / n; }
