// Интерфейс и ход игры
import { SCHOOLS, SCHOOL_RULE, RARITY, TECH, TECHS, FIGHTERS, FIGHTER, FOES, RELICS, RELIC, TRIALS, TALENT_RANKS, AWAKE_RANK, AWAKE_COST, heroText, heroK, techText as tt, relicText, TIERN, num } from './data.js';
import { RUNE, LAND } from './runes.js';
import { Match, XP, XP_COST, REROLL, MAX_RANK, CUBE_COST, drawSchools, lossCap } from './match.js?v=winhit';
import { availableHeroes, availableSpell, BAN_RULE } from './data.js';
import { handbook, schoolProgress, schoolNotes } from './handbook.js?v=overflow';
import { emblem, techIcon } from './emblems.js';
import { schoolTier, HEAT_AT, makeFighter } from './sim.js';
import { Stage, BASE } from './stage.js?v=duel2';
import { loadModel } from './rig.js';
import { fullTextures } from './materials.js';
import * as audio from './audio.js';
import { ORDERS, EVENTS, MODES, LEAGUES, STEP, PERKS, MASTER_MAX, ACH, ACH_XP, leagueOf, mastery, blank, today, finish } from './meta.js';
const $ = s => document.querySelector(s), ui = $('#ui'), modal = $('#modal');
// Первые 40 ячеек старого атласа отведены под прежний набор приёмов.
const KEYS = [...RELICS.map(t => t.id), ...FIGHTERS.flatMap(f => [f.id + 0, f.id + 1, f.id + 2])];
// второй лист иконок: рисованные способности
const IC2 = { guard_: 33, fury_: 43, focus_: 46, cassius0: 2, cassius1: 0, cassius2: 3, eira0: 5, eira1: 6, eira2: 7, morok0: 9, morok1: 10, morok2: 11, hagor0: 14, hagor1: 15, hagor2: 12, lucius0: 17, lucius1: 18, lucius2: 19, saira0: 21, saira1: 22, saira2: 23, valdemar0: 26, valdemar1: 25, valdemar2: 27, aurelia0: 30, aurelia1: 29, aurelia2: 31, moloch1: 28, moloch2: 32, torvin0: 39, ren2: 35, liel2: 47, gortak1: 34, selis1: 37, coin: 40, sandals: 42 };
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('iron-sand-' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('iron-sand-' + k, JSON.stringify(v)); } catch { } }, del(k) { try { localStorage.removeItem('iron-sand-' + k); } catch { } } };
const opt = Object.assign({ blood: true, sfx: .8, music: .5, speed: 1, mode: 'quick' }, store.get('opt', {}));
const lite = new URLSearchParams(location.search).get('lite') === '1';
const prof = Object.assign(blank(), store.get('prof', {})), keep = () => store.set('prof', prof);
const dayHero = () => {
  const pool = availableHeroes(drawSchools(today() * 13));
  return pool[today() * 7 % pool.length].id;
};
let draftSeed, roster;
function draft() {
  roster = availableHeroes(drawSchools(opt.mode === 'daily' ? today() * 13 : draftSeed));
  if (opt.mode === 'daily') sel = dayHero();
  else if (!roster.includes(FIGHTER[sel])) sel = roster[0].id;
}
Object.assign(audio.vol, { sfx: opt.sfx, music: opt.music });
let stage, g = null, screen = '', sel = store.get('sel', 'hagor'), fight = null; if (!FIGHTER[sel]) sel = 'hagor';
function ic(id, lv, cls = '', c = '') {
  if (TECH[id]) return techIcon(TECH[id], lv, cls, c);
  const j = typeof id === 'number' ? id : IC2[id], i = j ?? (40 + KEYS.indexOf(id));
  const [C, N] = j == null ? [10, 9] : [8, 6];
  return `<span class="ic ${j == null ? '' : 'i2'} ${cls}" style="background-position:${(i % C) / (C - 1) * 100}% ${Math.floor(i / C) / (N - 1) * 100}%"></span>`;
}
const pt = id => `<span class="pt" style="background-image:url(${BASE}ui/${id}.jpg)"></span>`;
const bar = (c, k, t = '') => `<span class="bar ${c}"><i style="width:${Math.max(0, Math.min(100, k * 100))}%"></i>${t ? `<em>${t}</em>` : ''}</span>`;
const nb = s => s.replace(/(\d%?) (с|м|атаки|здоровья|брони|яда|ожога|холода)(?![а-яё])/g, '$1\u00a0$2'), techText = (...a) => nb(tt(...a));
const abil = (f, i, tal) => i < 2 ? { name: f.ab[i][0], d: nb(heroText(f.ab[i][1], heroK(f, tal))) } : { name: f.ult, d: nb(heroText(f.ultD, heroK(f, tal))), ult: 1 };
const svg = { tree: '<svg viewBox="0 0 24 24"><path d="M12 21V4M12 17 6.5 13.5M12 17l5.5-3.5M12 12.5 6.5 9M12 12.5 17.5 9M12 8 8.5 5.4M12 8l3.5-2.6"/><circle cx="5.6" cy="13" r="1.1"/><circle cx="18.4" cy="13" r="1.1"/><circle cx="5.6" cy="8.4" r="1.1"/><circle cx="18.4" cy="8.4" r="1.1"/></svg>', roll: '<svg viewBox="0 0 24 24"><path d="M19.5 12a7.5 7.5 0 1 1-2.3-5.4M19.6 3.4v4.2h-4.2"/></svg>', gear: '<svg viewBox="0 0 24 24"><path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2.2"/><circle cx="8" cy="17" r="2.2"/></svg>', lock: '<svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="9" rx="1"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>', book: '<svg viewBox="0 0 24 24"><path d="M9.2 9a3 3 0 1 1 4 2.8c-.9.4-1.2 1-1.2 2.2M12 17.6v.1"/><circle cx="12" cy="12" r="9.2"/></svg>' };
svg.x = '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>'; const kb = k => `<kbd>${k}</kbd>`;
const stats = f => { const s = (n, v, a, b) => `<div><span>${n}</span>${bar('gd', .1 + .9 * (v - a) / (b - a))}</div>`; return `<div class="st" style="--h:${f.c}">${s('Здоровье', f.hp, 480, 830)}${s('Атака', f.atk, 24, 54)}${s('Темп', f.as, .6, 1.15)}${s('Броня', f.armor, 1, 8)}${s('Дальность', Math.min(8, f.reach), 1.5, 8)}${s('Бег', f.speed, 2.4, 4)}</div>`; };
const vsw = f => `<div class="vs"><p class="s"><b>Силён против:</b> ${f.strong}.</p><p class="w"><b>Плохо переносит:</b> ${f.weak}.</p></div>`;
const pl = (n, a, b, c) => { const m = n % 100, k = n % 10; return m > 10 && m < 15 ? c : k === 1 ? a : k > 1 && k < 5 ? b : c; };
const toast = t => { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 1300); };
const ban = (t, sub = '', c = '#ffe2a0', ms = 1900) => { const e = $('#ban'); e.innerHTML = `<b>${t}</b>${sub ? `<span>${sub}</span>` : ''}`; e.style.setProperty('--c', c); e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); clearTimeout(ban.t); ban.t = setTimeout(() => e.classList.remove('on'), ms); };
const esv = k => `<svg viewBox="0 0 24 24">${EVENTS[k].i}</svg>`;
// старые сохранения: дописываем поля, которых тогда не было
const restore = d => { const ro = d.offers?.find(o => o.t === 'relic'); if (ro) { d.relicOffer = ro.ids; d.relicK = ro.k; } d.relicK ??= 0; d.sch ??= Object.keys(SCHOOLS); d.landOffer ??= null; if (!LAND[d.land]) d.land = null; d.mode ??= 'full'; d.lg ??= 2; d.life0 ??= 100; d.env ??= null; d.rev ??= -1; for (const q of d.players) { q.aw ??= 0; delete q.tac; delete q.hab; q.lux ??= -1; q.ml ??= 0; q.free ??= 0; q.rt ??= {}; q.buff ??= {}; q.rc ??= 0; q.disc ??= 0; q.ran ??= 0; if (!RUNE[q.rune]) q.rune = null; if (!q.shop[q.lux]) q.lux = -1; } const m = new Match(d); m.me.fighter && FIGHTER[m.me.fighter].name; return m; };
const save = () => g && !g.over ? store.set('run', { ...g }) : store.del('run');
function pads() { // какая часть экрана свободна от панелей
  const W = innerWidth, H = innerHeight, p = { l: 0, r: 0, t: 0, b: 0 }, r = q => $(q)?.getBoundingClientRect(), side = W > 820 || H < 520;
  const hero = r('.me0');
  if (hero) ui.style.setProperty('--panel-bottom', `${H - hero.top + 8}px`);
  if (screen === 'prep') {
    const a = r('.shop'), rail = $('.schools');
    const wide = getComputedStyle($('.dock')).display === 'grid';
    if (wide) {
      rail.style.bottom = '';
      p.t = r('.clk').bottom;
      p.l = r('.top').right;
      p.r = W - r('.schools').left;
      p.b = H - a.top;
    } else {
      const event = r('.evn');
      rail.style.bottom = `${H - Math.min(hero.top, r('.dock').top, H < 520 && event ? event.top : H) + 6}px`;
      p.t = r('.top').bottom - 12;
      if (side) { p.r = W - a.left; p.l = Math.min(rail.offsetWidth, (W - p.r) * .24); }
      p.b = H - (side ? hero.top + 26 : r('.dock').top + 6);
    }
  }
  else if (screen === 'pick') { if (side) { p.l = r('.info').right; p.t = 20; if (H < 520) p.r = W - r('.grid').left; else p.b = H - r('.grid').top - 10; } else { p.b = H - r('.info').top + 16; p.t = r('.nm').bottom - 34; } }
  else if (screen === 'fight') {
    p.t = H < 520 ? 44 : 84;
    p.b = H < 520 ? 24 : 70;
    const rail = r('.combat-schools');
    if (rail?.width) {
      p.l = r('.spectators').right;
      p.r = W - rail.left;
    }
  }
  stage.pad = p;
}
// ---------- выбор бойца
function pick() {
  draftSeed = Math.floor(Math.random() * 2 ** 31);
  draft();
  screen = 'pick'; g = null; $('#ban').classList.remove('on'); $('#vig').classList.remove('on'); audio.music(1); const run = store.get('run'), ok = run?.v === 2 && FIGHTER[run.players?.[0]?.fighter]; if (run && !ok) store.del('run'); const draw = () => {
    const f = FIGHTER[sel], L = LEAGUES[leagueOf(prof.lp)], mm = mastery(prof.h[sel]), md = opt.mode, dh = FIGHTER[dayHero()];
    ui.innerHTML = `<section class="pick" style="--h:${f.c}"><header><h1>Арена чемпионов</h1><span class="seg"><button class="b lgb" data-a="prof" style="--c:${L.c}" aria-label="Профиль: лига ${L.name}, ${prof.lp} очков"><i></i><span>${L.name}<small>${prof.lp}</small></span></button><claude-share></claude-share>${bookButton}<button class="b sq" data-a="help" aria-label="Правила">${svg.book}</button><button class="b sq" data-a="opts" aria-label="Настройки">${svg.gear}</button></span></header>
    <div class="nm"><h2>${f.name}<button class="b" data-a="hero">О герое</button></h2><p>${f.title}</p><p class="role">${f.role}${prof.h[sel] ? ` · мастерство ${mm.l}` : ''}</p><button class="affinity" data-a="school:${f.love[0]}" title="${f.affinity}">${emblem(f.love[0])}Любимая школа: ${SCHOOLS[f.love[0]].name}</button></div>
    <div class="info p"><div class="abs">${[0, 1, 2].map(i => { const a = abil(f, i); return `<button data-a="abil:${i}" class="ab ${a.ult ? 'u' : ''}">${ic(f.id + i)}<span><b>${a.name}</b><p>${a.d}</p></span></button>`; }).join('')}</div>
    ${vsw(f)}${stats(f)}
    <button class="b tt" data-a="tree">${svg.tree}Таланты</button></div>
    <div class="grid">${FIGHTERS.map(x => {
      const banned = !roster.includes(x), reason = banned ? `Закрыта школа: ${SCHOOLS[x.love[0]].name}` : x.role;
      return `<button data-a="sel:${x.id}" ${banned || (md === 'daily' && x.id !== dh.id) ? 'disabled' : ''} class="${x.id === sel ? 'on' : ''}" style="--h:${x.c}" title="${reason}" aria-label="${x.name}, ${reason}">${pt(x.id)}${banned ? '<span class="ban-mark">×</span>' : prof.h[x.id] ? `<u>${mastery(prof.h[x.id]).l}</u>` : ''}<b>${x.name}</b></button>`;
    }).join('')}</div>
    <div class="gor"><div class="sg mds" role="group" aria-label="Режим">${Object.entries(MODES).map(([k, m]) => `<button class="b ${md === k ? 'on' : ''}" data-a="mode:${k}" aria-pressed="${md === k}">${k === 'daily' ? 'День' : k === 'quick' ? 'Быстрый' : 'Полный'}</button>`).join('')}</div><p class="mdt">${md === 'daily' ? `Герой дня: ${dh.name}. У всех одинаковые соперники. ${prof.day?.d === today() ? `Ваш итог: ${prof.day.place}-е место.` : 'Первая попытка даёт двойной опыт.'}` : MODES[md].d}</p>${ok ? `<button class="b go" data-a="resume">Продолжить, раунд ${run.round}</button><button class="b" data-a="start">Начать новый матч</button>` : `<button class="b go" data-a="start">${md === 'daily' ? 'Испытание дня' : 'Начать бой'}</button>`}</div></section>`; pads();
  }; pick.draw = draw; draw(); setHero(sel, 'pick');
}
let preview;
async function setHero(id, mode) {
  const f = FIGHTER[id], request = {};
  preview = request;
  const current = () => preview === request && screen === mode;
  const slow = setTimeout(() => {
    if (!current()) return;
    if (mode === 'pick') $('.nm')?.insertAdjacentHTML('beforeend', `<div class="hero-loading" role="status">${pt(id)}${f.name} выходит на арену…</div>`);
    else toast(`${f.name} выходит на арену…`);
  }, 250);
  try {
    await stage.unit(0, id, f.style);
    if (current()) stage.show(mode);
  } catch {
    if (current()) toast('Боец не загрузился. Проверьте сеть');
  } finally {
    clearTimeout(slow);
    if (preview === request) {
      $('.hero-loading')?.remove();
      preview = null;
    }
  }
}
// ---------- подготовка
const catalog = Object.fromEntries(Object.keys(SCHOOLS).map(s => [s, TECHS.filter(t => t.schools.includes(s))]));
const inMatch = t => !g || availableSpell(t, g.sch);
const schoolLabels = t => t.schools.map(s => emblem(s) + SCHOOLS[s].name).join(' / ');
const bookButton = `<button class="b book-btn" data-a="book" aria-label="Справочник" title="Справочник"><svg viewBox="0 0 24 24"><path d="M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14"/></svg><span>Справочник</span></button>`;
const bonusText = (S, tier) => S.bonus[tier - 1];
function schoolRail(combat = false) {
  const { techs, schoolPoints: points } = g.me;
  const schools = [...g.sch];
  const rows = schools.sort((a, b) => (points[b] || 0) - (points[a] || 0)).map(s => {
    const S = SCHOOLS[s], xp = points[s] || 0, tier = schoolTier(s, xp), progress = schoolProgress(S, xp);
    const hint = tier ? bonusText(S, tier) : 'Нет бонуса';
    const steps = S.at.map(at => `<i class="${xp >= at ? 'filled' : ''}"></i>`).join('');
    const spells = catalog[s].filter(t => techs[t.id] && inMatch(t)).map(t => {
      const level = techs[t.id], name = `${t.name} · ур. ${level}/${t.max} · ${t.schools.map(k => SCHOOLS[k].name).join(' / ')}`;
      const icon = ic(t.id, 0, '', RARITY[t.r].color) + `<em>${level}</em>`;
      return combat ? `<span class="learned-spell" title="${name}">${icon}</span>`
        : `<button class="learned-spell${t.id === fresh ? ' new' : ''}" data-a="tech:${t.id}" title="${name}" aria-label="${name}">${icon}</button>`;
    }).join('');
    return `<div class="school-row" style="--school:${S.color}"><button data-a="school:${s}" data-preview="${s}" class="${tier ? 'active' : ''}" aria-label="${S.name}: ${progress} очков, уровень ${tier}. ${hint}">
      <b>${emblem(s)}${S.name}${FIGHTER[g.me.fighter].love[0] === s ? '<span class="fav">★</span>' : ''}</b><strong>${progress}</strong><span class="steps" aria-hidden="true">${steps}</span>
      <small>Ур. ${tier}</small>
      ${tier ? `<span class="effect">${hint}</span>` : ''}</button>
      ${spells ? `<div class="school-spells">${spells}</div>` : ''}</div>`;
  });
  return `<aside class="schools${combat ? ' combat-schools' : ''}" aria-label="Ваши школы"><header>${combat ? 'Ваши школы' : bookButton}${combat ? '' : '<button class="b bans" data-a="bans">Баны · 5</button>'}</header><div>${rows.join('')}</div></aside>`;
}
function schoolSpells(s, techs = {}) {
  return [...catalog[s]].sort((a, b) => (techs[b.id] || 0) - (techs[a.id] || 0) || a.r - b.r);
}
function schoolPreview(button) {
  const s = button.dataset.preview, S = SCHOOLS[s], p = g.me;
  const points = p.schoolPoints[s] || 0, tier = schoolTier(s, points);
  const tip = document.createElement('aside');
  tip.id = 'school-preview';
  tip.setAttribute('role', 'tooltip');
  tip.innerHTML = `<header>${emblem(s)}${S.name} · ур. ${tier} <small>${schoolProgress(S, points)}</small></header>
    ${tier ? `<p>${bonusText(S, tier)}</p>` : ''}
    ${S.at[tier] ? `<p>Ещё ${S.at[tier] - points} до ур. ${tier + 1}: ${bonusText(S, tier + 1)}</p>` : '<p>Максимальный уровень</p>'}
    ${schoolSpells(s, p.techs).map(t => {
      const lv = p.techs[t.id] || 0;
      const rarity = RARITY[t.r];
      const status = !inMatch(t) ? 'Закрыт' : lv ? `Ур. ${lv}/${t.max}` : tier < rarity.unlock ? `С ур. ${rarity.unlock}` : `Ур. 0/${t.max}`;
      const other = t.schools.find(k => k !== s);
      return `<div class="${lv ? 'known' : ''}">${ic(t.id)}<span style="color:${rarity.color}">${t.name}${other ? emblem(other) : ''}<small>${rarity.name} · +${rarity.points}${other ? ` обеим · ${SCHOOLS[other].name}` : ''}</small></span><b>${status}</b></div>`;
    }).join('')}`;
  ui.append(tip);
  const r = button.getBoundingClientRect(), w = tip.offsetWidth;
  if (Math.max(r.left, innerWidth - r.right) < w + 8) return tip.remove(); // На узком экране список открывается нажатием.
  button.setAttribute('aria-describedby', tip.id);
  tip.style.left = `${r.left >= w + 8 ? r.left - w : r.right}px`;
  tip.style.top = `${Math.max(8, Math.min(r.top, innerHeight - tip.offsetHeight - 8))}px`;
}
function hidePreview() {
  $('#school-preview')?.remove();
  ui.querySelector('[aria-describedby="school-preview"]')?.removeAttribute('aria-describedby');
}
for (const event of ['pointerover', 'focusin', 'pointerout', 'focusout']) ui.addEventListener(event, e => {
  const button = e.target.closest('[data-preview], #school-preview');
  if (!button || button.contains(e.relatedTarget) || e.pointerType === 'touch') return;
  if (button.id === 'school-preview') {
    if (event === 'pointerout') hidePreview();
    return;
  }
  if (event === 'pointerout' && e.relatedTarget?.closest?.('#school-preview')) return;
  hidePreview();
  if ((event === 'pointerover' || event === 'focusin') && modal.hidden) schoolPreview(button);
});
ui.addEventListener('click', hidePreview);
ui.addEventListener('scroll', e => { if (e.target.id !== 'school-preview') hidePreview(); }, true);
addEventListener('resize', hidePreview);
addEventListener('keydown', e => {
  if (e.key === 'Escape') hidePreview();
  const tip = $('#school-preview');
  if (!tip || !e.target.matches?.('[aria-describedby="school-preview"]')) return;
  if (e.key === 'PageDown' || e.key === 'PageUp') {
    e.preventDefault();
    tip.scrollBy(0, (e.key === 'PageDown' ? 1 : -1) * (tip.clientHeight - 48));
  }
});
function offer(p, id, i) {
  if (!id) return '<div class="card sold">Куплено</div>';
  const t = TECH[id], r = RARITY[t.r], own = p.techs[id] || 0;
  const no = g.canBuy(p, i), gold = p.lux === i, levels = gold ? 2 : 1;
  const to = Math.min(t.max, own + levels), gain = levels * r.points;
  const benefits = [];
  const gains = t.schools.map(s => {
    const S = SCHOOLS[s], xp = p.schoolPoints[s] || 0, tier = schoolTier(s, xp + gain);
    const unlock = !no && tier > schoolTier(s, xp);
    if (unlock) benefits.push(`${S.name} · ур. ${tier}: ${bonusText(S, tier)}`);
    const label = `${S.name} +${gain}${unlock ? ` → ур. ${tier}` : ''}`;
    return `<span class="school-gain${unlock ? ' gain-tier' : ''}" style="--school:${S.color}" title="${label}">${emblem(s)}<span>${label}</span></span>`;
  }).join(' ');
  const change = own >= t.max ? 'макс.' : `ур. ${to}/${t.max}`;
  const stars = Array.from({ length: t.max }, (_, j) => `<i class="${j < to ? 'lit' : ''}">★</i>`).join('');
  return `<button class="card ${own ? 'up' : ''} ${gold ? 'lux' : ''} ${no ? 'no' : ''} ${benefits.length ? 'unlock' : ''}" data-a="buy:${i}" data-school="${t.schools.join(' ')}" style="--c:${r.color}" title="${[r.name, gold && 'Золотая карта', ...benefits, no].filter(Boolean).join(' · ')}">
    ${ic(id, 0, '', r.color)}
    <span class="tx"><small class="badges">${gains}</small>
      <span class="stars" aria-hidden="true">${stars}</span><span class="rarity">${r.name} · ${change}</span>
      <b>${t.name}${gold ? ' ★' : ''}</b><p>${techText(t, to)}</p></span>
    <span class="g ${p.gold < g.cost(p, id) ? 'poor' : ''}">${g.cost(p, id)}</span>${kb(i + 1)}</button>`;
}
function prep(first) {
  screen = 'prep'; audio.music(1); fight = null; $('#nums').textContent = '';
  drawPrep();
  setHero(g.me.fighter, 'prep');
  save();
  if (g.env) { const e = EVENTS[g.env]; ban(e.name, e.d, e.c, 2600); audio.play('gong'); }
  if (first) help(true);
  else if (!ask()) {
    const foe = g.myFoe();
    if (foe) loadModel(BASE, foe.fighter).catch(() => {});
  }
}
function cubeButton(p) {
  const reason = p.gold < CUBE_COST ? 'Не хватает золота' : !g.spellPool(p, { cube: true }).length ? 'Нет доступных приёмов вне лавки' : '';
  const hint = 'Кубик: равный шанс для каждого доступного приёма вне витрины. Обновляет лавку и снимает замок.';
  return `<button class="b cube" data-a="cube" title="${reason || hint}" aria-label="${hint} Цена: ${CUBE_COST} золота." ${reason ? 'disabled' : ''}>
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1 22 6.5v11L12 23 2 17.5v-11ZM2 6.5 12 12l10-5.5M12 12v11"/>
      <path d="M12 6.5h.1M5 11h.1M9 17h.1M15 17h.1M17 14h.1M19 11h.1" stroke-width="2.4"/></svg>
    <span>Кубик</span><span class="g">${CUBE_COST}</span></button>`;
}
function winHit(q) {
  if (q.life <= 0) return '–';
  const [min, max] = g.victoryDamage(q);
  return min === max ? `${max}` : `${min}–${max}`;
}
function standing(q, next, duel) {
  const live = duel != null, current = live && duel === watching, hero = FIGHTER[q.fighter].name;
  const damage = winHit(q);
  const title = `${q.name} · ${hero} · ранг ${q.rank} · ${q.life} здоровья · ${q.gold} золота${q.life ? ` · Урон при победе: ${damage}` : ''}`;
  const ring = q.life > g.life0 / 2 ? 'var(--good)' : q.life > g.life0 / 4 ? 'var(--gold)' : 'var(--bad)';
  const action = live ? `data-a="watch:${duel}" aria-pressed="${current}" ${duel < 0 ? 'disabled' : ''}` : `data-a="scout:${q.id}"`;
  return `<button ${action} class="${q.life <= 0 ? 'out' : ''} ${q.id === next ? 'next' : ''} ${q.id === 0 ? 'me' : ''}"
    title="${title}" aria-label="${title}${q.id === next ? ', следующий соперник' : ''}">
    ${pt(q.fighter)}${bar(q.id === 0 ? 'hp' : 'rd', q.life / g.life0)}
    <b>${q.life ? `<span class="win-hit" aria-hidden="true">${emblem('attack')}${damage}</span>` : ''}${q.id === 0 ? 'Вы' : live ? hero : q.name}</b>
    <small class="standing-meta"><span class="g">${q.gold}</span>Ранг ${q.rank}</small>
    <em style="--life:${q.life / g.life0 * 100}%;--ring:${ring}">${q.life}</em>
    ${live ? `<span class="duel-state">${duel < 0 ? 'Выбыл' : q.id ? q.name : hero}</span>` : ''}</button>`;
}
function heroPanel(combat = false) {
  const p = g.me, f = FIGHTER[p.fighter], s = f.love[0];
  const hot = g.fork(p) >= 0 || (g.canWake(p) && p.gold >= AWAKE_COST);
  const control = (action, name, html, cls = '') => combat
    ? `<span class="${cls}" title="${name}">${html}</span>`
    : `<button class="${cls}" data-a="${action}" aria-label="${name}" title="${name}">${html}</button>`;
  const abilities = [0, 1, 2].map(i => control(`abil:${i}`, abil(f, i, p.tal).name, ic(f.id + i, 0, i === 2 ? 'ult' + (p.aw ? ' aw' : '') : ''))).join('');
  const relics = p.relics.map(r => control(`rel:${r}`, `${RELIC[r].name} ${TIERN[p.rt[r] || 0]}`, ic(r, 0, 'rl t' + (p.rt[r] || 0)))).join('');
  return `<section class="me0 p ${combat ? 'combat-hero' : ''}" style="--h:${f.c}" aria-label="Ваш герой: ${f.name}">
    ${control('scout:0', `${f.name}, ранг ${p.rank}`, pt(f.id) + `<span class="rk">${p.rank}</span>`, 'face')}
    <div class="mid">
      <div class="identity"><b>${f.name}</b>${control(`school:${s}`, f.affinity, emblem(s) + SCHOOLS[s].name, 'school-link')}</div>
      ${combat ? '' : `<div class="nam">${bar('hp', p.life / g.life0, `${p.life} / ${g.life0}`)}${bar('xp', p.rank >= MAX_RANK ? 1 : p.xp / XP[p.rank], p.rank >= MAX_RANK ? 'Высший ранг' : `Опыт ${p.xp} / ${XP[p.rank]}`)}</div>`}
      <div class="skills">${abilities}${combat ? '' : control('tree', 'Дерево талантов', svg.tree + p.tal.map((c, i) => `<i class="${c != null ? 'f' : ''} ${c === 0 ? 'l' : 'r'}${i}"></i>`).join(''), `tree ${hot ? 'hot' : ''}`)}</div>
    </div>
    <div class="inv">${relics}</div>
    ${combat ? '' : `<button class="g big g2" data-a="inc" aria-label="Золото: ${p.gold}">${p.gold}</button>`}
  </section>`;
}
let fresh = null; function drawPrep() {
  const p = g.me, foe = g.trial ? FOES[g.trial] : FIGHTER[g.myFoe().fighter], fid = foe.id, order = [...g.players].sort((a, b) => b.life - a.life || a.place - b.place), next = g.trial ? -1 : g.myFoe().id, ev = EVENTS[g.env], rc = g.rollCost(p), revn = !g.trial && g.rev === next, rn = RUNE[p.rune], L = LAND[g.land];
  const scroll = $('.schools>div')?.scrollTop || 0;
  const pl8 = q => standing(q, next);
  ui.innerHTML = `<header class="top"><div class="pls">${order.slice(0, 4).map(pl8).join('')}</div><button class="clk" data-a="overview" aria-label="Обзор матча, раунд ${g.round}"><small>Раунд</small><b>${g.round}</b><span>Обзор</span></button><div class="pls">${order.slice(4).map(pl8).join('')}</div></header>
  <div class="tools">${g.feature ? `<button class="b ${g.bet ? 'on' : ''}" data-a="bet">${g.bet ? 'Ставка сделана' : 'Ставки'}</button>` : ''}${L ? `<button class="b sq lnd" data-a="land" aria-label="Земля: ${L.name}">${ic(L.i)}</button>` : ''}<button class="b sq" data-a="opts" aria-label="Настройки и правила">${svg.gear}</button></div>
  ${schoolRail()}${g.last?.combat || g.last?.damage ? '<aside class="damage-panel damage-prev"></aside>' : ''}
  <div class="dock">${ev ? `<button class="evn" data-a="event" style="--c:${ev.c}" aria-label="Событие: ${ev.name}">${esv(g.env)}<span><b>${ev.name}</b>${ev.d}</span></button>` : ''}
  ${heroPanel()}
  <section class="shop p"><header><h2>Лавка</h2><button class="g big" data-a="inc" aria-label="Золото: ${p.gold}">${p.gold}</button></header>
  <div class="cards">${p.shop.map((id, i) => offer(p, id, i)).join('')}</div>
  <div class="act r4"><button class="b" data-a="roll" aria-label="Обновить лавку за ${rc}" ${p.gold < rc ? 'disabled' : ''}>${svg.roll}<span class="roll-label">Обновить</span>${rc ? `<span class="g">${rc}</span>` : '<em>даром</em>'}${kb('D')}</button>
  ${cubeButton(p)}
  <button class="b" data-a="xp" ${p.gold < XP_COST || p.rank >= MAX_RANK ? 'disabled' : ''}>${p.rank >= MAX_RANK ? 'Ранг 6' : `Опыт <span class="g">${XP_COST}</span>${kb('F')}`}</button><button class="b sq ${p.locked ? 'on' : ''}" data-a="lock" aria-pressed="${p.locked}" aria-label="Оставить лавку до следующего раунда">${svg.lock}</button>
  ${rn ? `<button class="b sq rnb" data-a="runew" aria-label="Руна: ${rn.name}, ${rn.cost} золота" data-effect="${rn.d}">${ic(rn.i)}<em>${rn.cost}</em></button>`
    : `<button class="b sq rnb" disabled aria-label="Нет доступной руны">${ic(RUNE.gild.i)}</button>`}</div></section>
  <section class="go0 p"><button class="foe ${revn ? 'rv' : ''}" data-a="${g.trial ? 'trial' : 'scout:' + next}">${pt(fid)}<span><b>${g.trial ? foe.name : g.myFoe().name}</b><small class="hb">${g.trial ? 'испытание' : revn ? 'реванш: +2 золота' : foe.name}</small></span></button>
  <button class="b go" data-a="fight">В бой${kb('пробел')}</button></section></div>`;
  pads();
  const previous = $('.damage-prev');
  if (previous) {
    const fighters = g.last.combat?.map(s => ({ ...s, base: FIGHTER[s.id] || FOES[s.id] })) ||
      [{ base: FIGHTER[p.fighter], dealt: g.last.damage }];
    bindMeter(previous, fighters, false, true);
  }
  $('.schools>div').scrollTop = scroll;
  if (fresh) $('.school-spells .new')?.scrollIntoView({ block: 'nearest' });
  fresh = null;
}
// ---------- бой
let duels = [], watching = 0, requested = 0;
function prepareView(d) {
  return d.loading ??= Promise.resolve().then(() => stage.prepareDuel(d.fight)).then(view => {
    if (duels.includes(d)) d.view = view;
    else stage.releaseDuel(view);
  }).finally(() => { d.loading = null; });
}
function doFight() {
  if (screen !== 'prep') return;
  close();
  duels = g.duels();
  watch(duels.findIndex(d => d.a === 0));
}
function syncDuels() {
  for (const d of duels) {
    if (d.fight === fight) continue;
    while (!d.fight.over && d.fight.tick < fight.tick) {
      d.fight.step();
      d.fight.ev.length = 0;
    }
  }
}
function duelLabel(d) {
  const rival = d.b == null ? FOES[g.trial].name : g.players[d.b].name;
  return `${g.players[d.a].name} — ${rival}${d.ghost ? ' (копия)' : ''}${d.fight.over ? ' · завершён' : ''}`;
}
function fightRoster() {
  const players = [...g.players].sort((a, b) => b.life - a.life || a.place - b.place);
  return `<nav class="spectators" aria-label="Смотреть бой героя"><strong>Смотреть бой</strong><div class="pls">${players.map(q => {
    const index = duels.findIndex(d => d.a === q.id || (!d.ghost && d.b === q.id));
    return standing(q, -1, index);
  }).join('')}</div></nav>`;
}
async function watch(index) {
  if (!duels[index]) return;
  const switching = screen === 'fight';
  const request = ++requested;
  if (switching && watching === index) {
    const select = $('.watch select');
    if (select) select.value = watching;
    return;
  }
  const d = duels[index], F = d.fight, player = g.players[d.a], foe = g.players[d.b], fd = F.f[1].base;
  if (!F.over && !d.view) {
    const loading = prepareView(d).catch(error => {
      if (!duels.includes(d) || F.over) return;
      console.warn('Retrying duel preparation', error);
      return prepareView(d);
    }).catch(error => console.warn('Using fighter portraits', error));
    // Первый бой начинается сразу. При переключении оставляем предыдущую арену до загрузки.
    if (switching) {
      let timer;
      await Promise.race([loading, new Promise(resolve => { timer = setTimeout(resolve, 1000); })]);
      clearTimeout(timer);
    }
    if (!d.view) loading.then(() => {
      if (d.view && screen === 'fight' && fight === F && !F.over && stage.activeDuel !== d.view) {
        stage.begin(F, d.view);
        $('.duel-portraits')?.remove();
      }
    });
  }
  if (request !== requested) return;
  if (F.over) {
    $('.watch select').value = watching;
    if (d.a === 0) done();
    else toast('Этот бой уже завершён');
    return;
  }
  stage.begin(F, d.view);
  watching = index;
  fight = F;
  $('#nums').textContent = '';
  screen = 'fight'; $('#ban').classList.remove('on'); const side = (c, i, n, t) => { const b = F.f[i].base, id = b.id, ab = FIGHTER[id]; return `<div class="f ${c}" style="--h:${ab?.c || '#c9a45c'}">${pt(id)}<div class="r1"><b>${n}</b><small>${t}</small></div><div class="hpb"><i class="d"></i><i class="h"></i><i class="s"></i><u style="--n:${F.f[i].max / 100}"></u><em></em></div><div class="en"><i></i></div><div class="stt"></div></div>`; };
  if (!switching) {
    ui.innerHTML = `<div class="hud"></div><div class="fl"><i></i><u></u></div><div class="fl r"><i></i><u></u></div>${g.env ? `<div class="ev2" style="--c:${EVENTS[g.env].c}">${esv(g.env)}${EVENTS[g.env].name}</div>` : ''}<div class="ctl"><div class="sg" role="group" aria-label="Скорость боя">${[1, 2, 4].map(s => `<button class="b ${opt.speed === s ? 'on' : ''}" data-a="speed:${s}">${s}×</button>`).join('')}</div><button class="b" data-a="skip">Пропустить</button></div>`;
    $('.ctl').insertAdjacentHTML('beforeend', '<button class="b" data-a="overview">Обзор</button>');
    ui.insertAdjacentHTML('beforeend', fightRoster() + heroPanel(true) + schoolRail(true));
    if (duels.length > 1) {
      ui.insertAdjacentHTML('beforeend', `<label class="watch">Смотреть <select>${duels.map((pair, i) => `<option value="${i}" ${i === index ? 'selected' : ''}>${duelLabel(pair)}</option>`).join('')}</select></label>`);
      $('.watch select').onchange = e => watch(+e.target.value);
    }
  } else {
    $('.watch select').value = index;
    for (const button of ui.querySelectorAll('.spectators button')) {
      button.setAttribute('aria-pressed', button.dataset.a === `watch:${index}`);
    }
  }
  $('.hud').innerHTML = `${side('', 0, d.a ? player.name : F.f[0].base.name, d.a ? F.f[0].base.name : 'Ранг ' + player.rank)}<div class="tm"><span>0:00</span><small></small></div>${side('r', 1, foe ? foe.name : fd.name, foe ? fd.name : fd.title)}`;
  $('.duel-portraits')?.remove();
  if (!d.view) ui.insertAdjacentHTML('beforeend', `<div class="duel-portraits" aria-hidden="true">${pt(F.f[0].base.id)}<b>VS</b>${pt(fd.id)}</div>`);
  tense = 0;
  hudT = .05;
  stage.doneSent = false;
  const fl = ui.querySelectorAll('.fl'); hud = [...ui.querySelectorAll('.hud > .f')].map((e, i) => ({ d: e.querySelector('.d'), h: e.querySelector('.h'), s: e.querySelector('.s'), n: e.querySelector('em'), e: e.querySelector('.en i'), st: e.querySelector('.stt'), f: fl[i], fh: fl[i].firstChild, fe: fl[i].lastChild, v: '' }));
  stage.speed = opt.speed;
  if (!switching) ui.insertAdjacentHTML('beforeend', '<aside class="damage-panel damage-live"></aside>');
  hud[0].updateMeter = bindMeter($('.damage-live'), F.f, d.a !== 0);
  if (!switching) {
    for (const other of duels) {
      if (other !== d) prepareView(other).catch(() => {}); // Повторная загрузка при выборе боя.
    }
    audio.music(2);
    audio.play('horn');
    pads();
  }
}
let tense = 0;
function STAT(f) {
  const S = (v, c, t, n) => v ? [c, t, n] : 0;
  const injury = f.injury + f.permInjury, barrier = f.barrier + f.permBarrier;
  return [
    S(f.respite?.until, '#82efad', 'Час взаймы'),
    S(f.potentUntil > fight.time + 1e-8, '#8fc4ff', 'Несокрушимый рубеж'),
    S(f.sun, '#ffcb69', 'Второй рассвет'),
    S(f.onlyAttackUntil > fight.time + 1e-8, '#ffae93', 'Клятва за гранью'),
    S(f.guardT > 0, '#8fc4ff', 'щит'), S(f.furyT > 0, '#ff8a5c', 'ярость'),
    S(f.frozenT > 0, '#8fe0ff', 'заморожен'), S(f.stoneT > 0, '#c9c9bd', 'камень'),
    S(f.silT > 0, '#ff9a5a', 'немота'), S(f.stunT > 0 && !(f.frozenT > 0) && !(f.stoneT > 0), '#ffe066', 'оглушён'),
    S(f.spinT > 0, '#ffc060', 'вихрь'), S(f.bleed >= 1, '#ff6a5a', 'кровь', f.bleed),
    S(f.burnS >= 1, '#ff9440', 'ожог', f.burnS), S(f.poisonS >= 1, '#8fe04a', 'яд', f.poisonS),
    S(f.frost >= 1, '#8fe0ff', 'иней', f.frost), S(f.fury >= 1, '#ff985a', 'пыл', f.fury),
    S(injury >= 1, '#ff98ca', 'уязвимость', injury), S(barrier >= 1, '#ffd8a0', 'заслон', barrier),
    S(f.wards.length, '#ffafbf', 'стражи', f.wards.length), S(f.chaos >= 1, '#d6a4ff', 'разлад', f.chaos),
    S(f.chillS >= 1 && !(f.frozenT > 0), '#8fe0ff', 'холод', f.chillS), S(f.slowT > 0, '#8fb8c4', 'медленнее'),
    S(f.base.id === 'azkar' && f.stack >= 1, '#ff5a50', 'души', f.stack),
    S(f.base.id === 'gortak' && f.stack >= 1, '#b4d860', 'плоть', f.stack),
    S(f.base.id === 'cassius' && f.stack >= 1, '#ffb060', 'строй', f.stack), S(f.windT > 0, '#ffe08a', 'ветер'),
  ].filter(Boolean);
}
const abilitySlots = { ability0: 0, ability1: 1, hook: 0, helix: 0, spin: 0, freeze: 0, static: 0 };
const effectNames = { bleed: 'Кровотечение', burn: 'Ожог', poison: 'Яд', leech: 'Вампиризм', regen: 'Регенерация' };
function sourceInfo(base, key) {
  if (key === 'ward' || key === 'chaos') return [SCHOOLS[key].name, emblem(key)];
  const card = TECH[key] || RELIC[key];
  if (card) return [card.name, ic(key)];
  if (key === 'attack') return ['Удары', '<svg viewBox="0 0 24 24"><path d="M8 14 18 4l3-1-1 4L10 17M5 12l7 7M4 20l4-4"/></svg>'];
  if (key === 'sky') return ['Молния с неба', esv('storm')];
  if (key === 'heat' || key === 'moon') return [key === 'heat' ? 'Жара' : EVENTS.moon.name, esv(key)];
  if (key === 'ult' || key === 'awake' || key === 'storm') return [key === 'ult' ? base.ult : base.aw.name, ic(base.id + 2)];
  if (key === 'skin') key = 'tal00';
  if (key.startsWith('tal')) return [base.tal[key[3]][key[4]].name, svg.tree];
  const slot = abilitySlots[key];
  if (slot != null && base.ab) return [base.ab[slot][0], ic(base.id + slot)];
  return [effectNames[key] || key, pt(base.id)];
}
function combatStats(f, field) {
  const sources = Object.entries(f[field]).sort((a, b) => b[1] - a[1]);
  return { f, sources, total: sources.reduce((sum, [, v]) => sum + v, 0) };
}
function sourceRow(base, k, v, total) {
  const [name, icon] = sourceInfo(base, k);
  const share = total ? Math.round(100 * v / total) : 0;
  return `<div class="recap-source" title="${name}"><span class="source-label"><i aria-hidden="true">${icon}</i><span>${name}</span></span><b>${v < .5 ? '&lt;1' : Math.round(v)}</b><small>${share || !v ? share : '&lt;1'}%</small></div>`;
}
let meterMode = 0;
function bindMeterMenu(panel, labels, change) {
  const trigger = panel.querySelector('.meter-trigger'), menu = panel.querySelector('.meter-menu');
  const choices = [...menu.querySelectorAll('button')];
  function mark() {
    trigger.textContent = labels[meterMode];
    choices.forEach((option, i) => option.setAttribute('aria-pressed', i === meterMode));
  }
  mark();
  menu.ontoggle = () => {
    if (!menu.matches(':popover-open')) return;
    const box = trigger.getBoundingClientRect();
    menu.style.width = `${Math.max(box.width, 200)}px`;
    menu.style.left = `${Math.max(6, Math.min(box.left, innerWidth - menu.offsetWidth - 6))}px`;
    menu.style.top = `${box.top > menu.offsetHeight + 10 ? box.top - menu.offsetHeight - 5 : box.bottom + 5}px`;
    choices[meterMode].focus({ preventScroll: true });
  };
  trigger.onkeydown = e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!menu.matches(':popover-open')) menu.showPopover();
    }
  };
  menu.onkeydown = e => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (step) {
      e.preventDefault();
      choices[(choices.indexOf(e.target) + step + choices.length) % choices.length].focus();
    } else if (e.key === 'Escape') {
      menu.hidePopover();
      trigger.focus();
    }
    e.stopPropagation();
  };
  choices.forEach((option, i) => {
    option.onclick = () => {
      meterMode = i;
      mark();
      menu.hidePopover();
      trigger.focus({ preventScroll: true });
      change();
    };
  });
}
function bindMeter(panel, fighters, spectating, previous = false) {
  const labels = spectating ? fighters.flatMap(f => [`Урон · ${f.base.name}`, `Лечение · ${f.base.name}`]) :
    ['Ваш урон', 'Ваше лечение', 'Урон врага', 'Лечение врага'];
  const title = previous ? 'Прошлый бой' : 'Текущий бой';
  panel.innerHTML = `${previous && fighters.length > 1 ? `<small>${title} · ${fighters[1].base.name}</small>` : ''}<header>${fighters.length === 1 ? 'Урон · прошлый бой' :
    `<button class="meter-trigger" popovertarget="meter-menu" title="${title}: урон и лечение"></button>
     <div class="meter-menu" id="meter-menu" popover role="group" aria-label="${title}: урон и лечение">${labels.map((text, i) =>
       `<button><svg aria-hidden="true" viewBox="0 0 24 24">${i % 2 ? '<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/>' : '<path d="M8 14 18 4l3-1-1 4L10 17M5 12l7 7M4 20l4-4"/>'}</svg>${text}</button>`
     ).join('')}</div>`}
    <b></b></header><div class="meter-list" tabindex="0" aria-label="${title}: источники"></div>`;
  const list = panel.querySelector('.meter-list'), count = panel.querySelector('header b');
  let last;
  function update() {
    const mode = fighters.length === 1 ? 0 : meterMode, healing = mode % 2, f = fighters[mode >> 1];
    const value = healing ? f.healed : f.damageTotal;
    if (value != null && last === value) return;
    last = value;
    const { sources, total } = combatStats(f, healing ? 'healing' : 'dealt');
    count.textContent = Math.round(total);
    list.innerHTML = sources.map(([k, v]) =>
      `<div class="damage-line" style="--share:${100 * v / total}%">${sourceRow(f.base, k, v, total)}</div>`
    ).join('') || (healing ? 'Нет лечения' : 'Нет урона');
  }
  if (fighters.length > 1) bindMeterMenu(panel, labels, () => {
    last = undefined;
    list.scrollTop = 0;
    update();
  });
  update();
  return update;
}
const FP = { x: 0, y: 0 }; let hud = null, hudT = 0; function updHud(dt) {
  if (screen === 'fight' && fight) {
    syncDuels();
    const select = $('.watch select');
    if (select) duels.forEach((d, i) => {
      if (d.fight.over && !select.options[i].dataset.finished) {
        const o = select.options[i];
        o.dataset.finished = '1';
        o.textContent = duelLabel(d);
        o.disabled = !!d.a;
        ui.querySelectorAll(`[data-a="watch:${i}"]`).forEach(button => {
          button.disabled = !!d.a;
          button.querySelector('.duel-state').textContent = d.a ? 'Бой окончен' : 'К итогам';
        });
      }
    });
  }
  if (screen !== 'fight' || !fight || !hud) return; fight.f.forEach((f, i) => { const H = hud[i], on = !fight.over && stage.head2?.(i, FP); H.f.style.opacity = on ? 1 : 0; if (on) FP.y = Math.max(FP.y, innerHeight < 520 ? 74 : 122); if (on) H.f.style.transform = `translate(${FP.x}px,${FP.y}px)`; }); if ((hudT += dt) < .05) return; hudT = 0;
  fight.f.forEach((f, i) => { const H = hud[i], x = Math.max(0, f.hp / f.max); H.h.style.transform = H.d.style.transform = H.fh.style.transform = `scaleX(${x})`; H.s.style.transform = `scaleX(${Math.min(1, (f.shieldS + (f.wardS || 0)) / f.max)})`; H.e.style.transform = H.fe.style.transform = `scaleX(${Math.min(1, f.energy / 100)})`; H.n.textContent = `${Math.ceil(Math.max(0, f.hp))} / ${Math.round(f.max)}`; const v = STAT(f).map(a => `<span style="--c:${a[0]}">${a[1]}${a[2] ? ' ' + Math.round(a[2]) : ''}</span>`).join(''); if (v !== H.v) H.st.innerHTML = H.v = v; });
  const t = ui.querySelector('.tm'), q = Math.floor(fight.time); t.firstChild.textContent = `0:${String(q).padStart(2, '0')}`; if (q > 59) t.firstChild.textContent = `${Math.floor(q / 60)}:${String(q % 60).padStart(2, '0')}`; t.lastChild.textContent = fight.time > fight.heat ? 'жара' : '';
  const me = fight.f[0], low = !fight.over && me.hp / me.max < .28, hot = !fight.over && Math.min(...fight.f.map(f => f.hp / f.max)) < .35; $('#vig').classList.toggle('on', low); if (hot && !tense && !g.trial) { tense = 1; audio.music(3); }
  hud[0].updateMeter();
}
const pool = [], P = { x: 0, y: 0 }; const slot = []; function floatText(i, txt, c, big, dy = 0) { if (!stage.screen(i, P)) return; const e = pool.pop() || document.createElement('span'); e.textContent = txt; e.style.color = c; e.className = big ? 'bg' : ''; $('#nums').append(e); const wd = e.offsetWidth, k0 = big ? Math.min(1.4, (innerWidth - 16) / wd) : 1.1, hw = wd * (big ? k0 / 2 : .55) + 6, x = Math.max(hw, Math.min(innerWidth - hw, P.x + (Math.random() - .5) * 70)), y = P.y + dy; const a = e.animate([{ transform: `translate(${x}px,${y}px) translate(-50%,0) scale(${k0})`, opacity: 1 }, { transform: `translate(${x}px,${y - 26}px) translate(-50%,0) scale(1)`, opacity: 1, offset: .55 }, { transform: `translate(${x}px,${y - 48}px) translate(-50%,0)`, opacity: 0 }], { duration: 900 / Math.max(1, opt.speed * .7), easing: 'ease-out' }); a.onfinish = () => { e.remove(); pool.push(e); }; }
function done() {
  if (screen !== 'fight') return;
  syncDuels();
  const mine = duels.findIndex(d => d.a === 0), F = duels[mine].fight;
  if (!F.over) return watch(mine);
  $('.watch')?.remove();
  $('.spectators')?.remove();
  const w = F.winner === 0; screen = 'result'; $('#vig').classList.remove('on'); $('#ban').classList.remove('on'); audio.play(w ? 'win' : 'lose'); audio.music(1); const wasTrial = g.trial, r = g.settle(F, duels), me = r.res.find(x => x.id === 0), ev = r.env, left = F.f[0].hp / F.f[0].max; if (w) { prof.wins++; prof.streak = Math.max(prof.streak, g.me.streak); if (!wasTrial && F.time < 8) prof.fast++; if (left < .08) prof.edge++; } if (r.rev) prof.rev++; if (r.bet?.won) prof.bet++; if (g.over) g.fin = finish(prof, { place: g.place, wins: g.me.wins, hero: g.me.fighter, mode: g.mode, day: g.day });
  requested++;
  for (const d of duels) stage.releaseDuel(d.view);
  stage.finishDuels();
  duels = [];
  $('.damage-live')?.remove();
  g.last.combat = F.f.map(({ base, dealt, healing }) => ({ id: base.id, dealt, healing }));
  keep(); save();
  const i = r.inc, bet = r.bet, out = r.res.filter(x => g.players[x.id].life <= 0 && x.d > 0 && x.id).map(x => g.players[x.id].name);
  const sides = F.f.map(f => combatStats(f, 'dealt'));
  const heals = F.f.map(f => combatStats(f, 'healing'));
  const maxTotal = Math.max(...sides.map(s => s.total)) || 1;
  const meter = (v, max) => `<div class="recap-meter" aria-hidden="true"><i style="width:${100 * v / max}%"></i></div>`;
  const seconds = F.time.toLocaleString('ru-RU', { maximumFractionDigits: 1 });
  const summary = ({ f, total }, side) => `<div class="recap-side">
    <div class="recap-name">${pt(f.base.id)}<div><small>${side ? 'Соперник' : 'Вы'}</small><b>${f.base.name}</b></div></div>
    <div class="recap-total">Урон <strong>${Math.round(total)}</strong></div>${meter(total, maxTotal)}
  </div>`;
  const stat = (label, value) => `<div class="recap-stat"><b>${value(sides[0])}</b><span>${label}</span><b>${value(sides[1])}</b></div>`;
  const breakdown = (pair, empty) => {
    const max = Math.max(...pair.map(s => s.sources[0]?.[1] || 0)) || 1;
    return pair.map(({ f, sources, total }) => `<div class="recap-side" role="group" aria-label="${f.base.name}">${sources.map(([k, v]) =>
      sourceRow(f.base, k, v, total) + meter(v, max)
    ).join('') || empty}</div>`).join('');
  };
  const result = wasTrial
    ? (w ? 'Испытание пройдено.' : 'Испытание не пройдено. Здоровье не потеряно.')
    : (w ? 'Соперник повержен.' : `Вы теряете ${me.d} здоровья. Осталось ${g.me.life}.`);
  open(`<div class="recap">
    <div class="recap-heading"><h2 class="${w ? 'win' : 'los'}">${w ? 'Победа' : 'Поражение'}</h2><span>Бой · ${seconds} с</span></div>
    <p class="lead">${result}${r.rev ? ' Реванш взят!' : ''}${w && g.me.streak >= 3 ? ` Серия: ${g.me.streak} ${pl(g.me.streak, 'победа', 'победы', 'побед')} подряд.` : ''}${out.length ? ` Выбывают: ${out.join(', ')}.` : ''}</p>
    <div class="recap-pair">${sides.map(summary).join('')}</div>
    <div class="recap-stats">
      ${stat('Урон в секунду', ({ total }) => F.time ? Math.round(total / F.time) : 0)}
      ${stat('Лечение', ({ f }) => Math.round(f.healed))}
      ${stat('Здоровье', ({ f }) => `${Math.ceil(f.hp)} / ${Math.round(f.max)}`)}
    </div>
    <h3>Источники урона</h3>
    <div class="recap-pair">${breakdown(sides, 'Нет урона')}</div>
    <h3>Источники лечения</h3>
    <div class="recap-pair">${breakdown(heals, 'Нет лечения')}</div>
    <p class="recap-note">Проценты — доля в уроне или лечении бойца. Учтены урон по щитам и только восстановленное здоровье.</p>
    ${g.over ? '' : `<div class="sum"><span>Доход <b class="g">${i.base}</b></span>${w ? `<span>За победу <b class="g">${1 + (ev === 'gold' ? 4 : ev === 'feud' ? 3 : 0)}</b></span>` : ''}${r.rev ? '<span>Реванш <b class="g">2</b></span>' : ''}${me.pity ? `<span>Утешение <b class="g">${me.pity}</b></span>` : ''}${i.interest ? `<span>Процент <b class="g">${i.interest}</b></span>` : ''}${i.streak ? `<span>Серия <b class="g">${i.streak}</b></span>` : ''}${i.relic ? `<span>Монета <b class="g">${i.relic}</b></span>` : ''}${bet ? `<span>${bet.won ? `Ставка сыграла <b class="g">${bet.pay}</b>` : 'Ставка не сыграла'}</span>` : ''}</div>`}
    <div class="end"><button class="b go" data-a="${g.over ? 'final' : 'next'}">${g.over ? 'К итогам' : 'Дальше'}</button></div>
  </div>`, true);
}
function final() {
  const n = g.place, best = store.get('best', 9), r = g.fin, L = LEAGUES[r.lg], up = r.lg > r.lg0, dl = r.lp - r.lp0, top = r.lg === LEAGUES.length - 1, k = top ? 1 : (r.lp % STEP) / STEP, T = Object.entries(g.me.techs), f = FIGHTER[g.me.fighter]; if (n < best) store.set('best', n); store.del('run'); if (up || r.m.l > r.m0.l || r.ach.length) audio.play('level');
  open(`<h2 class="${n <= 4 ? 'win' : ''}">${n === 1 ? 'Вы чемпион арены' : `${n}-е место`}</h2><p class="lead">${up ? `Новая лига: <b style="color:${L.c}">${L.name}</b>. Соперники станут умнее. ` : n === 1 ? 'Семь соперников пали. ' : n <= 4 ? 'Достойный результат. ' : 'Попробуйте другие таланты или героя, который сильнее против этих соперников. '}Раундов: ${g.last?.round ?? g.round - 1}, побед: ${g.me.wins}. Лучшее место: ${Math.min(best, n)}.</p>
  <div class="pgr" style="--h:${L.c}"><span><b>${L.name}</b><em class="${dl < 0 ? 'mi' : ''}">${dl > 0 ? '+' : ''}${dl}</em></span>${bar('gd', k, top ? `${r.lp}` : `${r.lp % STEP} / ${STEP}`)}</div>
  <div class="pgr" style="--h:${f.c}"><span><b>${f.name}: мастерство ${r.m.l}</b><em>+${r.gain + r.ach.length * ACH_XP}</em></span>${bar('gd', r.m.need ? r.m.xp / r.m.need : 1, r.m.need ? `${r.m.xp} / ${r.m.need}` : 'предел')}</div>${r.m.l > r.m0.l ? Array.from({ length: r.m.l - r.m0.l }, (_, i) => PERKS[r.m0.l + 1 + i]).filter(Boolean).map(t => `<p class="perk">Открыто: ${t}.</p>`).join('') : ''}
  ${r.ach.length ? `<h3>Новые достижения</h3>${r.ach.map(x => `<div class="ach on"><b>${x.name}</b><span>${x.d}</span></div>`).join('')}` : ''}<div class="inv fin">${T.map(([id, l]) => ic(id, l, '', SCHOOLS[TECH[id].school].color)).join('')}</div><div class="end"><button class="b" data-a="menu">Сменить героя</button><button class="b go" data-a="again">Ещё матч</button></div>`, true);
}
function profw() {
  const lg = leagueOf(prof.lp), L = LEAGUES[lg], got = ACH.filter(x => prof.a[x.id]).length, hs = Object.entries(prof.h).filter(([k]) => FIGHTER[k]).sort((a, b) => b[1] - a[1]), last = lg === LEAGUES.length - 1;
  open(`<div class="lgs">${LEAGUES.map(x => `<span class="${x.i === lg ? 'on' : x.i < lg ? 'was' : ''}" style="--c:${x.c}"><i></i>${x.name}</span>`).join('')}</div><div class="pgr" style="--h:${L.c}"><span><b>${L.name}</b></span>${bar('gd', last ? 1 : (prof.lp % STEP) / STEP, last ? `${prof.lp}` : `${prof.lp % STEP} / ${STEP}`)}</div><p>Места с 1-го по 4-е поднимают в лиге, с 5-го по 8-е опускают. Из взятой лиги не выпадают, но соперники в ней сильнее.</p>
  <div class="nums"><span><b>${prof.games}</b>матчей</span><span><b>${prof.first}</b>первых мест</span><span><b>${prof.wins}</b>побед в боях</span><span><b>${prof.parry}</b>отражено</span></div>
  ${hs.length ? `<h3>Мастерство героев</h3>${hs.map(([k, x]) => { const m = mastery(x); return `<div class="li ms">${pt(k)}<div class="pgr" style="--h:${FIGHTER[k].c}"><span><b>${FIGHTER[k].name}, ${m.l}</b></span>${bar('gd', m.need ? m.xp / m.need : 1, m.need ? `${m.xp} / ${m.need}` : 'предел')}</div></div>`; }).join('')}` : ''}<h3>Что даёт мастерство</h3>${Object.entries(PERKS).map(([l, t]) => `<div class="li"><b class="tn">${l}</b><p>${t[0].toUpperCase() + t.slice(1)}</p><span></span></div>`).join('')}
  <h3>Достижения: ${got} из ${ACH.length}</h3><div class="achs">${ACH.map(x => `<div class="ach ${prof.a[x.id] ? 'on' : ''}"><b>${x.name}</b><span>${x.d}</span>${prof.a[x.id] || x.n < 2 ? '' : `<em>${Math.min(x.n, x.f(prof))} / ${x.n}</em>`}</div>`).join('')}</div>${endb}`);
}
// ---------- окна
function open(h, lock) { modal.classList.toggle('in', modal.hidden); modal.innerHTML = `<div class="box" role="dialog" aria-modal="true">${lock ? '' : `<i class="grab"></i><button class="x" data-a="close" aria-label="Закрыть">${svg.x}</button>`}${h}</div>`; modal.dataset.lock = lock ? 1 : ''; modal.hidden = false; (modal.querySelector('.end .go') || modal.querySelector('.end .b:last-child') || modal.querySelector('button'))?.focus({ preventScroll: true }); }
const close = () => { modal.hidden = true; }; const endb = '';
function herow() { const f = FIGHTER[sel]; open(`<div class="li hd">${pt(f.id)}<div><h2>${f.name}</h2><p>${f.title}. ${f.role}</p></div></div>${[0, 1, 2].map(i => { const a = abil(f, i); return `<div class="li">${ic(f.id + i, 0, i === 2 ? 'ult' : '')}<p><b>${a.name}.</b> ${a.d}</p></div>`; }).join('')}<h3>Сильное и слабое</h3>${vsw(f)}<h3>Показатели</h3>${stats(f)}`); }
function abilw(i) { const f = FIGHTER[g ? g.me.fighter : sel], a = abil(f, +i, g?.me.tal); open(`<div class="li hd">${ic(f.id + i, 0, i == 2 ? 'ult' : '')}<div><h2>${a.name}</h2><p>${i == 2 ? 'Коронный приём, 100 энергии' : 'Способность героя'}</p></div></div><p class="lead">${a.d}</p>${i == 2 ? `<div class="li">${ic(f.id + 2, 0, 'ult aw')}<p><b style="color:#ffe7a8">Пробуждение: ${f.aw.name}.</b> ${nb(f.aw.d)}${g?.me.aw ? ' Уже действует.' : ` Ранг ${AWAKE_RANK}, ${AWAKE_COST} золота, в дереве талантов.`}</p><span></span></div>` : ''}${endb}`); }
function tree() { const f = FIGHTER[g ? g.me.fighter : sel], t = g?.me.tal || [], fk = g ? g.fork(g.me) : -1, row = i => { const o = c => { const T = f.tal[i][c], st = t[i] === c ? 'on' : t[i] != null ? 'off' : fk === i ? 'can' : ''; return `<button class="${st}" ${fk === i ? `data-a="tal:${i}${c}"` : 'tabindex="-1"'}><b>${T.name}</b><p>${T.d}</p></button>`; }; return `<div class="tr">${o(0)}<span class="n ${g && g.me.rank >= TALENT_RANKS[i] ? 'on' : ''}">${TALENT_RANKS[i]}</span>${o(1)}</div>`; };
  open(`<div class="li hd">${pt(f.id)}<div><h2>${fk >= 0 ? 'Выберите талант' : 'Дерево талантов'}</h2><p>${f.name}. Развилки открываются на рангах ${TALENT_RANKS.join(', ')}</p></div></div><div class="treeb"><button class="aw ${g?.me.aw ? 'on' : g?.canWake(g.me) ? 'can' : ''}" ${g && g.canWake(g.me) ? 'data-a="wake"' : 'tabindex="-1"'}>${ic(f.id + 2, 0, 'ult aw')}<span><b>Пробуждение: ${f.aw.name}</b><p>${nb(f.aw.d)}</p></span>${g?.me.aw ? '' : `<em>${g && g.canWake(g.me) ? `<span class="g">${AWAKE_COST}</span>` : `ранг ${AWAKE_RANK}`}</em>`}</button><div class="cap"><span>Закрыть слабость</span><span>Усилить сильное</span></div>${[2, 1, 0].map(row).join('')}</div>${fk >= 0 ? '<div class="end"><button class="b" data-a="close">Решить позже</button></div>' : ''}`); }
function overviewRelic(p, id) {
  const tier = p.rt[id] || 0, relic = RELIC[id];
  const name = `${relic.name} ${TIERN[tier]}`.trim();
  return `<button class="stat-relic" aria-label="${name}" data-effect="${relicText(relic, tier)}">${ic(id)}</button>`;
}
function hideItemTip() {
  $('#item-tip')?.remove();
  $('[aria-describedby="item-tip"]')?.removeAttribute('aria-describedby');
}
function showItemTip(button) {
  hideItemTip();
  const tip = document.createElement('aside');
  tip.id = 'item-tip';
  tip.setAttribute('role', 'tooltip');
  const name = document.createElement('b');
  name.textContent = button.getAttribute('aria-label');
  tip.append(name, button.dataset.effect);
  (button.closest('#modal') || ui).append(tip);
  button.setAttribute('aria-describedby', tip.id);
  const r = button.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
  tip.style.left = `${Math.max(8, Math.min(r.left + (r.width - w) / 2, innerWidth - w - 8))}px`;
  tip.style.top = `${r.top >= h + 16 ? r.top - h - 8 : Math.min(r.bottom + 8, innerHeight - h - 8)}px`;
}
for (const event of ['pointerover', 'pointerout', 'focusin', 'focusout', 'click']) document.addEventListener(event, e => {
  const button = e.target.closest('.stat-relic, .rnb:enabled');
  if (!button || button.contains(e.relatedTarget) || (event.startsWith('pointer') && e.pointerType === 'touch')) return;
  if (event === 'click' && button.matches('.rnb')) return hideItemTip();
  if (event === 'pointerout' || event === 'focusout') {
    if (button.hasAttribute('aria-describedby')) hideItemTip();
  } else showItemTip(button);
});
modal.addEventListener('scroll', hideItemTip, true);
document.addEventListener('pointerdown', e => {
  if (!e.target.closest('.stat-relic, .rnb')) hideItemTip();
});
addEventListener('resize', hideItemTip);

function overview(tab = 'summary') {
  const schools = tab === 'schools';
  const order = [...g.players].sort((a, b) => b.life - a.life || a.place - b.place);
  const keys = [...g.sch, ...Object.keys(SCHOOLS).filter(s => !g.sch.includes(s))];
  const headings = schools
    ? keys.map(s => `<th title="${SCHOOLS[s].name}" class="${g.sch.includes(s) ? '' : 'inactive'}">${emblem(s)}<small>${SCHOOLS[s].name}</small></th>`).join('')
    : '<th>Урон при<br>победе</th><th>П / Пор.</th><th>Серия</th><th>Золото<br>сейчас / всего</th><th>Таланты</th><th>Ведущие школы</th><th>Приёмы</th><th>Реликвии</th><th>Пробуждение</th>';
  const rows = order.map(p => {
    const f = FIGHTER[p.fighter];
    const hero = `<th scope="row"><button data-a="scout:${p.id}" title="Подробнее: ${f.name}">
      <strong>${p.life}</strong>${pt(f.id)}<span>${p.name}<small>${f.name} · ур. ${p.rank}</small></span></button></th>`;
    const top = g.sch.filter(s => p.schoolPoints[s]).sort((a, b) => p.schoolPoints[b] - p.schoolPoints[a]).slice(0, 3);
    const talents = p.tal.map((c, i) => c == null ? '' : f.tal[i][c].name).filter(Boolean);
    const learned = Object.keys(p.techs);
    const cells = schools
      ? keys.map(s => `<td class="${g.sch.includes(s) ? '' : 'inactive'}">${p.schoolPoints[s] || '–'}</td>`).join('')
      : `<td>${winHit(p)}</td><td>${p.wins} / ${p.losses ?? '–'}</td><td class="${p.streak > 0 ? 'win' : 'los'}">${p.streak > 0 ? '+' : ''}${p.streak || '–'}</td>
        <td><span class="g">${p.gold}</span> / ${p.partialGold ? '≥' : ''}${p.earned}</td>
        <td><button class="stat-tree" data-a="scout:${p.id}" title="${talents.join(' · ') || 'Нет талантов'}">${svg.tree}${talents.length}</button></td>
        <td><div class="stat-strip">${top.map(s => `<span title="${SCHOOLS[s].name}">${emblem(s)}${p.schoolPoints[s]}</span>`).join('') || '–'}</div></td>
        <td title="Активные / изученные">${learned.filter(id => inMatch(TECH[id])).length} / ${learned.length}</td>
        <td><div class="stat-strip">${p.relics.map(id => overviewRelic(p, id)).join('') || '–'}</div></td>
        <td>${p.aw ? 'Да' : '–'}</td>`;
    return `<tr class="${!p.id ? 'self' : ''} ${p.life ? '' : 'out'}">${hero}${cells}</tr>`;
  }).join('');
  open(`<section class="overview"><h2>Статистика · раунд ${g.round}</h2>
    <div class="sg"><button class="b ${schools ? '' : 'on'}" data-a="overview:summary">Обзор</button><button class="b ${schools ? 'on' : ''}" data-a="overview:schools">Школы</button></div>
    <div class="stat-scroll" tabindex="0"><table aria-label="Статистика игроков"><thead><tr><th>Игрок / герой</th>${headings}</tr></thead><tbody>${rows}</tbody></table></div>
    <p>${schools ? 'Серым отмечены школы, закрытые на весь матч.' : 'Победы / поражения · Серия побед (+) или поражений (−) · Приёмы: активные / изученные. Золото включает стартовый запас, без перепродаж.'}
    ${g.players.some(p => p.partialGold) && !schools ? '≥ — в старом сохранении учтена только часть дохода.' : ''}</p></section>`);
}
function bans() {
  const schools = Object.keys(SCHOOLS).filter(s => !g.sch.includes(s));
  const paused = Object.keys(g.me.techs).filter(id => !inMatch(TECH[id]));
  open(`<h2>Баны на весь матч</h2><p class="lead">${BAN_RULE}</p>${schools.map(s => {
    const heroes = FIGHTERS.filter(f => f.love[0] === s).map(f => f.name);
    return `<div class="li">${emblem(s)}<b>${SCHOOLS[s].name}</b><span>${heroes.join(', ') || '—'}</span></div>`;
  }).join('')}${paused.length ? '<h3>Не действуют в этом матче</h3>' : ''}
  ${paused.map(id => `<button class="b" data-a="tech:${id}">${ic(id)}${TECH[id].name}</button>`).join('')}${endb}`);
}
function repick() {
  const prev = FIGHTER[g.repick];
  open(`<h2>Смена героя · раунд ${g.round}</h2><p class="lead">${prev.name} недоступен: школа «${SCHOOLS[prev.love[0]].name}» закрыта. Выберите свободного героя. Ранг, покупки и золото сохраняются.</p>
    <div class="replacements">${g.replacements().map(f => `<button class="b" data-a="replace:${f.id}">${pt(f.id)}<span>${f.name}<small>${SCHOOLS[f.love[0]].name}</small></span></button>`).join('')}</div>`, true);
}
function ask() { if (g.repick) repick(); else if (g.landOffer) land(); else if (g.relicOffer) relic(); else if (g.fork(g.me) >= 0) tree(); else return false; return true; }
function land() { open(`<h2>Голосование за землю</h2><p class="lead">Земля даёт бонус всем до конца матча. Ваш голос считается за два.</p><div class="rel">${g.landOffer.map(id => `<button data-a="vote:${id}">${ic(LAND[id].i)}<b>${LAND[id].name}</b><p>${nb(LAND[id].d)}</p></button>`).join('')}</div>`, true); }
function voted(o) { const L = LAND[g.land]; open(`<h2>${L.name}</h2><p class="lead">${g.votes[0] === g.land ? 'Победила ваша земля.' : 'Соперники набрали больше голосов.'} Бонус действует до конца матча.</p><div class="rel vt">${o.map(id => `<div class="${id === g.land ? 'on' : ''}">${ic(LAND[id].i)}<b>${LAND[id].name}</b><p>${nb(LAND[id].d)}</p><span class="who">${g.votes.map((v, i) => (v === id ? `<span class="${i ? '' : 'me'}">${pt(g.players[i].fighter)}${i ? '' : '<em>×2</em>'}</span>` : '')).join('')}</span></div>`).join('')}</div><div class="end"><button class="b go" data-a="on">Дальше</button></div>`, true); }
function relic() {
  const prompt = g.relicOffer.length === 1 ? 'После поражения доступна одна реликвия. Нажмите, чтобы забрать её.' : 'Выберите одну из трёх реликвий.';
  open(`<h2>Награда</h2><p class="lead">${prompt} Она останется до конца матча.</p><div class="rel">${g.relicOffer.map(r => `<button data-a="take:${r}">${ic(r)}<b>${RELIC[r].name} ${TIERN[g.relicK]}</b><p>${relicText(RELIC[r], g.relicK)}</p></button>`).join('')}</div>`, true);
}
function runew() { const r = RUNE[g.me.rune]; if (r) open(`<div class="li hd">${ic(r.i)}<div><h2>${r.name}</h2><p>Руна, одна покупка за раунд</p></div></div><p class="lead">${nb(r.d)}</p><div class="end"><button class="b go" data-a="rune" ${g.canRune(g.me) ? '' : 'disabled'}>Купить за ${r.cost}</button></div>`); }
function tech(id) {
  const p = g.me, t = TECH[id], l = p.techs[id];
  const links = t.schools.map(s => `<button class="school-link" data-a="school:${s}">${emblem(s)}${SCHOOLS[s].name} · ${schoolProgress(SCHOOLS[s], p.schoolPoints[s])}</button>`).join(' / ');
  open(`<div class="li">${ic(id, l, '', SCHOOLS[t.school].color)}<div><h2>${t.name}</h2>${links}, ${RARITY[t.r].name.toLowerCase()}</div></div>
    <h3>Уровни · ${l}/${t.max}</h3>${Array.from({ length: t.max }, (_, i) => i + 1).map(k => `<div class="li"><b style="color:${k === l ? 'var(--gold)' : 'var(--dim)'}">${k}</b><p style="${k === l ? 'color:#fff' : ''}">${techText(t, k)}</p><span></span></div>`).join('')}
    <p>При продаже очки и бонусы школ сохраняются.</p>
    <div class="end"><button class="b" data-a="sell:${id}">Продать за <span class="g">${g.sellPrice(p, id)}</span></button></div>`);
}
function scout(id) {
  const q = g.players[id], f = FIGHTER[q.fighter], rival = q !== g.me;
  const stats = p => makeFighter(g.build(p), 0);
  const mine = stats(g.me), m = rival ? stats(q) : mine;
  const rows = [['max', 'Здоровье'], ['atk', 'Атака'], ['armor', 'Броня'], ['crit', 'Крит', '%'], ['dodge', 'Уклонение', '%']];
  if (m.healFlat || mine.healFlat) rows.push(['healFlat', 'Бонус лечения']);
  if (m.shieldS || mine.shieldS) rows.push(['shieldS', 'Щит на старте']);
  if (m.barrier || mine.barrier) rows.push(['barrier', 'Заслон на старте']);
  if (m.chaos || mine.chaos) rows.push(['chaos', 'Разлад на старте']);
  const comparison = rows.map(([key, label, unit = '']) => {
    const a = Math.round(mine[key]), b = Math.round(m[key]), diff = a - b;
    return `<tr><th scope="row">${label}</th><td>${a}${unit}</td>${rival ? `<td>${b}${unit}</td>
      <td class="${diff > 0 ? 'ahead' : diff < 0 ? 'behind' : ''}">${diff ? `${diff > 0 ? '+' : ''}${diff}${unit ? ' п.п.' : ''}` : '＝'}</td>` : ''}</tr>`;
  }).join('');
  const schools = Object.entries(q.schoolPoints).filter(([s]) => g.sch.includes(s)).sort((a, b) => b[1] - a[1]).map(([s, count]) => {
    const S = SCHOOLS[s], tier = schoolTier(s, count), next = S.at[tier];
    return `<div class="scout-school" style="border-color:${S.color}">
      <p><b>${emblem(s)}${S.name} · ${schoolProgress(S, count)} · ур. ${tier}</b> — ${tier ? bonusText(S, tier) : 'бонус не активен'}</p>
      <p>${next ? `При ${next} очк.: ${bonusText(S, tier + 1)}` : 'Максимальный бонус'}</p></div>`;
  }).join('');
  open(`<div class="li">${pt(q.fighter)}<div><h2>${q.name}</h2><p>${f.name}. ${f.role}. Ранг ${q.rank}, побед ${q.wins}, серия ${q.streak > 0 ? '+' : ''}${q.streak}</p></div><b class="g">${q.gold}</b></div>
    ${q.life ? `<p>Урон сопернику при победе: <b>${winHit(q)}</b>. ${g.trial ? 'В испытании здоровье матча не теряется.' : 'Зависит от оставшегося здоровья победителя и ранга соперника.'}</p>` : ''}
    <table class="scout-stats"><thead><tr><th>До боя</th><th>Вы</th>${rival ? '<th>Враг</th><th>У вас ±</th>' : ''}</tr></thead><tbody>${comparison}</tbody></table>
    ${q.aw ? `<p style="margin:6px 0"><b style="color:#ffe7a8">Пробуждён: ${f.aw.name}.</b> ${nb(f.aw.d)}</p>` : ''}${vsw(f)}
    ${schools ? `<h3>Школы · ${q.name}</h3>${schools}` : ''}
    <h3>Способности</h3>${[0, 1, 2].map(i => { const a = abil(f, i, q.tal); return `<div class="li">${ic(f.id + i)}<p><b style="color:#fff">${a.name}.</b> ${a.d}</p><span></span></div>`; }).join('')}
    ${q.tal.some(c => c != null) ? `<h3>Таланты</h3>${q.tal.map((c, i) => c == null ? '' : `<div class="li"><b class="tn">${TALENT_RANKS[i]}</b><p><b style="color:#fff">${f.tal[i][c].name}.</b> ${f.tal[i][c].d}</p><span></span></div>`).join('')}` : ''}
    <h3>Активные приёмы</h3>${Object.entries(q.techs).filter(([id]) => inMatch(TECH[id])).map(([t, l]) => `<div class="li">${ic(t, l, '', SCHOOLS[TECH[t].school].color)}<p><b style="color:#fff">${TECH[t].name}.</b> ${techText(TECH[t], l)}<br>${schoolLabels(TECH[t])}</p><span></span></div>`).join('') || '<p>Нет активных приёмов.</p>'}
    ${q.relics.length ? `<h3>Реликвии</h3>${q.relics.map(r => `<div class="li">${ic(r)}<p><b style="color:#fff">${RELIC[r].name}.</b> ${RELIC[r].d}</p><span></span></div>`).join('')}` : ''}${endb}`);
}
function school(s) {
  const S = SCHOOLS[s], p = g?.me;
  const points = p?.schoolPoints[s] || 0, tier = schoolTier(s, points);
  const banned = g && !g.sch.includes(s);
  const bonuses = S.at.map((a, i) => `<div class="li ${!banned && i + 1 === tier ? 'current-tier' : ''}"><b>Ур. ${i + 1} · ${a} очк.</b><p>${bonusText(S, i + 1)}</p><strong>${banned ? '' : i + 1 === tier ? 'Активно' : i === tier ? `Ещё ${a - points}` : ''}</strong></div>`);
  const list = schoolSpells(s, p?.techs).map(t => {
    const lv = p?.techs[t.id], offered = p?.shop.includes(t.id);
    return `<div class="li">${ic(t.id, lv || 0, '', S.color)}<p><b style="color:${RARITY[t.r].color}">${t.name}.</b> ${techText(t, lv || 1)}
      <span class="learned ${lv ? 'known' : ''}">${[lv ? `Изучено · ур. ${lv}/${t.max}` : `Не изучен · ур. 0/${t.max}`, RARITY[t.r].name, t.schools.length > 1 && schoolLabels(t), !inMatch(t) ? 'Закрыт в этом матче' : tier < RARITY[t.r].unlock && `С ур. школы ${RARITY[t.r].unlock}`, offered && 'В лавке'].filter(Boolean).join(' · ')}</span></p>
      <b class="g">${p ? g.cost(p, t.id) : RARITY[t.r].cost}</b></div>`;
  });
  const hero = FIGHTER[p?.fighter || sel];
  open(`<h2>${emblem(s)}${S.name} · ${schoolProgress(S, points)} · ур. ${tier}</h2>${hero.love[0] === s ? `<p class="fav">★ ${hero.name} · рекомендуемая школа. ${hero.affinity}</p>` : ''}<p class="lead">${schoolNotes[s]}</p><p>${SCHOOL_RULE} Действует только старший бонус.${g && !g.sch.includes(s) ? ' Школа закрыта до конца матча.' : ''}</p>${bonuses.join('')}<h3>Приёмы школы · ${list.length}</h3>${list.join('')}`);
}
let bs = 0, bn = 1; function bet() { if (g.bet) { const q = g.players[g.feature[g.bet.side]]; open(`<h2>Ставка сделана</h2><p>${g.bet.sum} на бойца ${q.name}, коэффициент ${num(g.bet.k)}. Итог узнаете после своего боя.</p>${endb}`); return; } const o = g.odds(), mx = g.maxBet(); bn = Math.max(1, Math.min(bn, mx)); open(`<h2>Ставки</h2><p class="lead">Пока вы дерётесь, на соседней арене идёт этот бой. Можно поставить до ${g.maxBet()}.</p><div class="rel" style="grid-template-columns:1fr 1fr">${g.feature.map((id, i) => { const q = g.players[id]; return `<button data-a="side:${i}" class="${bs === i ? 'on' : ''}">${pt(q.fighter)}<b>${q.name}</b><p>${FIGHTER[q.fighter].name}, выплата ×${num(o[i])}</p></button>`; }).join('')}</div>${mx < 1 ? '<p style="margin-top:12px">Не хватает золота.</p>' : `<label class="row" style="margin-top:12px"><span>Сумма: <b class="g" id="bv">${bn}</b></span><input id="bn" type="range" min="1" max="${mx}" value="${bn}"></label>`}<div class="end"><button class="b go" data-a="putbet" ${mx < 1 ? 'disabled' : ''}>Поставить</button></div>`); }
const RULES = Object.fromEntries([['Герой', 'У каждого две способности, коронный приём, сильная сторона и слабость. Коронный приём срабатывает, когда копится энергия.'], ['Таланты', 'На рангах 2, 4 и 6 выбирайте: закрыть слабость или усилить сильное.'], ['Пробуждение', `С ранга ${AWAKE_RANK} за ${AWAKE_COST} золота усиливает коронный приём героя. Покупается в дереве талантов.`], ['Порывы', 'Герой применяет их в бою сам. Щит под коронный приём врага отражает его, Ярость ускоряет удары, Воля приближает свой коронный приём.'], ['События', 'С третьего раунда бой может пройти под кровавой луной, в грозу или тумане. Событие видно до боя.'], ['Лига', 'Место в матче двигает вас по лигам. Опыт героя открывает ему награды.'],
  ['Приёмы', `Повторная покупка повышает уровень приёма. Максимум: ${Object.values(RARITY).map(r => `${r.name.toLowerCase()} — ${r.max}`).join(', ')}. Золотая карта даёт сразу два уровня в пределах максимума. У двойного приёма один общий уровень.`],
  ['Школы', `${BAN_RULE} ${SCHOOL_RULE} Уровни школы открываются на 1, 4, 10, 20 и 40 очках. Звездой отмечена любимая школа героя. Дробь показывает очки и ближайший порог.`],
  ['Земля', 'Перед первым раундом все голосуют за бонус на весь матч. Ваш голос считается за два.'], ['Руны', 'Иногда появляются в лавке после обновления. Дают небольшую помощь, одна покупка за раунд.'], ['Ранг', 'Открывает таланты и пробуждение. Число изученных приёмов не ограничено. Растёт сам и за золото.'], ['Золото', 'За каждые 10 накопленных — плюс 1 в раунд, до 5. Серии побед и поражений тоже приносят золото.'],
  ['Поражение', `Чем меньше здоровья осталось у соперника, тем меньше вы теряете. Предел потери здоровья по рангам 1–${MAX_RANK}: ${Array.from({ length: MAX_RANK }, (_, i) => lossCap(i + 1)).join(', ')}. Он действует и при усилении урона. За поражение вы получаете до 4 золота. При нуле здоровья вы выбываете. Победа над тем, кто вас бил, — реванш и 2 золота.`],
  ['Испытания', 'В раундах 1, 2, 7 и 13 вы сражаетесь с чудовищами без потери здоровья матча. После раундов 2, 7 и 13 за победу можно выбрать одну из трёх реликвий, за поражение доступна только одна.'], ['Жара', `После ${HEAT_AT}-й секунды боя арена жжёт обоих всё сильнее, лечение слабеет.`]]), RG = [['Бой', ['Герой', 'Порывы', 'События', 'Жара']], ['Сборка', ['Приёмы', 'Школы', 'Таланты', 'Пробуждение', 'Ранг', 'Руны']], ['Матч', ['Золото', 'Поражение', 'Испытания', 'Земля', 'Лига']]];
function help(first) { if (first) { open(`<h2>Три вещи перед боем</h2><p class="lead">Восемь героев, один победитель. Герои дерутся сами.</p><div class="li">${ic(g.me.shop.find(Boolean))}<p><b style="color:#fff">Собирайте приёмы.</b> Одинаковые поднимают уровень, приёмы одной школы дают бонус.</p><span></span></div><div class="li"><span class="ti">${svg.tree}</span><p><b style="color:#fff">Изучите соперника.</b> Нажмите на его портрет перед боем, чтобы сравнить характеристики и приёмы.</p><span></span></div><div class="li"><span class="ti">${svg.tree}</span><p><b style="color:#fff">Выбирайте таланты.</b> На рангах 2, 4 и 6 можно закрыть слабость героя или усилить сильное.</p><span></span></div><div class="end"><button class="b" data-a="help">Все правила</button><button class="b go" data-a="close">Понятно</button></div>`); return; } open(`<h2>Правила</h2><p class="lead">Восемь героев, один победитель. Герои дерутся сами. В бою можно переключаться между дуэлями в меню «Смотреть». Ваш бой продолжится.</p>${RG.map(([n, L], i) => `<details ${i ? '' : 'open'}><summary>${n}</summary>${L.map(a => `<div class="li"><b>${a}</b><p>${RULES[a]}</p></div>`).join('')}</details>`).join('')}<h3>Школы</h3><div class="seg">${Object.entries(SCHOOLS).map(([k, s]) => `<button class="b" data-a="school:${k}" style="color:color-mix(in srgb,${s.color} 65%,#fff)">${s.name}</button>`).join('')}</div>`); }
function opts() { open(`<h2>Настройки</h2><h3>Графика</h3><div class="sg">${[['low', 'Простая'], ['mid', 'Средняя'], ['high', 'Высокая']].map(([k, n]) => `<button class="b ${stage.quality === k ? 'on' : ''}" data-a="q:${k}">${n}</button>`).join('')}</div><h3>Кровь</h3><div class="sg"><button class="b ${opt.blood ? 'on' : ''}" data-a="blood:1">Показывать</button><button class="b ${opt.blood ? '' : 'on'}" data-a="blood:0">Скрыть</button></div><h3>Звук</h3><label class="row"><span>Эффекты</span><input id="vs" type="range" min="0" max="1" step=".05" value="${opt.sfx}"></label><label class="row"><span>Музыка</span><input id="vm" type="range" min="0" max="1" step=".05" value="${opt.music}"></label><div class="end">${g && screen === 'prep' ? '<button class="b" data-a="quit">Сдаться и выйти</button>' : ''}<button class="b" data-a="help">Правила</button></div>`); }
modal.addEventListener('input', e => { const v = +e.target.value; if (e.target.id === 'bn') { bn = v; $('#bv').textContent = v; } if (e.target.id === 'vs') { opt.sfx = audio.vol.sfx = v; } if (e.target.id === 'vm') { opt.music = audio.vol.music = v; } audio.apply(); store.set('opt', opt); });
// ---------- действия
function purchased(id, bonusCard = false, cube = false) {
  const t = TECH[id], level = g.me.techs[id];
  const gain = RARITY[t.r].points * (bonusCard ? 2 : 1);
  fresh = id;
  const messages = cube ? [`${RARITY[t.r].name} · ${t.name} · ур. ${level}/${t.max}`] : [];
  for (const s of t.schools) {
    const S = SCHOOLS[s], points = g.me.schoolPoints[s], tier = schoolTier(s, points);
    if (tier > schoolTier(s, points - gain)) messages.push(`${S.name} · ур. ${tier} · ${bonusText(S, tier)}`);
  }
  if (messages.length) toast(messages.join(' — '));
  audio.play(bonusCard ? 'lux' : level > 1 ? 'up' : 'buy');
  redraw();
}
const redraw = () => { drawPrep(); save(); }; const A = {
  watch: i => watch(+i),
  book: () => handbook({ open, ic, pt, g }),
  bans, overview,
  replace: id => { if (g.replaceHero(id)) { close(); prep(); } },
  sel: id => { if (!roster.includes(FIGHTER[id]) || opt.mode === 'daily') return; sel = id; store.set('sel', id); pick.draw(); audio.play('tap'); setHero(id, 'pick'); },
  start: () => {
    if (screen !== 'pick') { draftSeed = Math.floor(Math.random() * 2 ** 31); draft(); }
    const m = MODES[opt.mode] ? opt.mode : 'quick', d = today(), hero = m === 'daily' ? dayHero() : sel;
    g = Match.create(hero, m === 'daily' ? d * 13 : draftSeed, { mode: m, lg: leagueOf(prof.lp), xp: prof.h[hero] || 0, day: d });
    audio.play('horn'); stage.arena.age(); prep(!store.get('seen')); store.set('seen', 1);
  },
  resume: () => { const d = store.get('run'); try { if (d.v !== 2) throw 0; g = restore(d); prep(); } catch { store.del('run'); g = null; toast('Сохранение повреждено'); pick(); } },
  buy: i => {
    const p = g.me, no = g.canBuy(p, +i);
    if (no) { toast(no === 'школа закрыта' ? 'Недостаточный уровень школы' : no === 'предел' ? 'Уже высший уровень' : no === 'пусто' ? 'Уже куплено' : 'Не хватает золота'); audio.play('tap'); return; }
    const id = p.shop[i], lx = p.lux === +i;
    g.buy(p, +i);
    if (lx) { prof.lux++; keep(); }
    purchased(id, lx);
  },
  cube: () => {
    const id = g.buyCube(g.me);
    if (id) purchased(id, false, true);
  },
  roll: () => { if (g.reroll(g.me)) { audio.play('roll'); redraw(); } }, xp: () => { const r = g.me.rank; if (g.buyXp(g.me)) { audio.play(g.me.rank > r ? 'up' : 'coin'); redraw(); if (g.fork(g.me) >= 0) tree(); } }, lock: () => { g.me.locked = !g.me.locked; audio.play('tap'); redraw(); }, hero: herow, tech, tree, wake: () => { if (g.wake(g.me)) { prof.wake++; keep(); audio.play('revive'); redraw(); tree(); } else toast(`Нужно ${AWAKE_COST} золота`); }, abil: abilw, tal: v => { g.pickTalent(g.me, +v[0], +v[1]); audio.play('up'); redraw(); if (g.fork(g.me) >= 0) tree(); else close(); }, scout: i => scout(+i), school, trial: () => { const f = FOES[g.trial]; open(`<h2>${f.name}</h2><p>${f.title}. Здоровье ${f.hp}, атака ${f.atk}, броня ${f.armor}.</p><p class="lead">Все участники бьются с одним и тем же врагом.</p>${endb}`); }, rel: r => { const k = g.me.rt[r] || 0; open(`<div class="li">${ic(r)}<div><h2 >${RELIC[r].name} ${TIERN[k]}</h2><p>${relicText(RELIC[r], k)}</p></div></div>${endb}`); }, runew, vote: id => { const o = g.landOffer; if (!g.vote(id)) return; audio.play('gong'); redraw(); voted(o); }, on: () => { close(); ask(); }, land: () => { const L = LAND[g.land]; open(`<div class="li hd">${ic(L.i)}<div><h2>${L.name}</h2><p>Земля этого матча</p></div></div><p class="lead">${nb(L.d)}</p>${endb}`); }, rune: () => { const k = g.me.rank, r = g.buyRune(g.me); if (!r) { toast('Мало золота'); return; } audio.play('up'); close(); redraw(); toast(r.name); if (g.me.rank > k && g.fork(g.me) >= 0) tree(); }, inc: () => {
    const p = g.me, i = g.income(p), cap = g.land === 'mint' ? 8 : 5;
    const reserve = i.interest * 10, rank = p.rank, next = rank < MAX_RANK;
    const need = next ? XP[rank] - p.xp : 0, cost = Math.ceil(need / 4) * XP_COST, passive = g.land === 'academy' ? 4 : 2;
    const coin = n => `<span class="g">${n}</span>`;
    const shop = g.spellPool(p), cube = g.spellPool(p, { cube: true });
    const chance = (pool, rarity) => {
      const n = pool.filter(t => t.r === rarity).length;
      return pool.length ? `${n}/${pool.length} · ${+(100 * n / pool.length).toFixed(1)}%` : '—';
    };
    open(`<h2>Казна · ${coin(p.gold)}</h2>
      <div class="economy">
        <div class="sum"><span>Основа ${coin(i.base)}</span><span>Процент ${coin(i.interest)}</span><span>Серия ${coin(i.streak)}</span>${i.relic ? `<span>Монета ${coin(i.relic)}</span>` : ''}<span class="tot">Доход ${coin(i.base + i.interest + i.streak + i.relic)}</span></div>
        <p>Доход пересчитается после боя с учётом наград и новой серии.</p>
        <div class="eco-steps" aria-label="Пороги золота">${Array.from({ length: cap }, (_, j) => `<span class="${j < i.interest ? 'earned' : ''}">${(j + 1) * 10}</span>`).join('')}</div>
        <p>Можно потратить ${coin(p.gold - reserve)} без потери процентов. ${i.interest === cap ? 'Процент максимальный.' : `До следующего +1 не хватает ${coin(reserve + 10 - p.gold)}.`}</p>
        <h3>Ранг ${rank}${next ? ` → ${rank + 1}` : ' · высший'}</h3>
        ${next ? `${bar('xp', p.xp / XP[rank], `Опыт ${p.xp} / ${XP[rank]}`)}
          <p>До повышения нужно <b>${need}</b> опыта. Покупка: +4 за ${coin(XP_COST)}. За раунд: +${passive}.</p>
          <div class="eco-plan">Повысить ранг сейчас: ${coin(cost)} · ${p.gold < cost ? `не хватает ${coin(cost - p.gold)}` : `останется ${coin(p.gold - cost)}, процент +${g.income({ ...p, gold: p.gold - cost }).interest}`}</div>` : ''}
        <h3>Шанс на одну карту</h3>
        <p>Мифические приёмы открываются на 3-м уровне своей школы (10 очков), легендарные — на 4-м (20 очков). У каждого доступного приёма равный шанс. Общий приём учитывается один раз, даже если выбраны обе школы.</p>
        <table><thead><tr><th>Приём</th><th>Лавка</th><th>Кубик</th></tr></thead>
        <tbody>${Object.values(RARITY).map((r, j) => `<tr><th style="color:${r.color}">${r.name}</th><td>${chance(shop, j + 1)}</td><td>${chance(cube, j + 1)}</td></tr>`).join('')}</tbody></table>
      </div>${endb}`);
  },
  sell: id => { g.sell(g.me, id); audio.play('coin'); close(); redraw(); }, take: id => { g.takeRelic(id); audio.play('up'); close(); redraw(); ask(); }, bet, side: i => { bs = +i; bet(); }, putbet: () => { if (g.placeBet(bs, bn)) { audio.play('coin'); close(); redraw(); } }, fight: doFight,
  mode: m => {
    const previous = sel;
    opt.mode = m; store.set('opt', opt); audio.play('tap');
    draft(); pick.draw();
    if (sel !== previous) setHero(sel, 'pick');
  },
  speed: s => { opt.speed = stage.speed = +s; store.set('opt', opt); ui.querySelectorAll('.ctl .sg .b').forEach(b => b.classList.toggle('on', b.dataset.a === 'speed:' + s)); }, prof: profw, event: () => { const e = EVENTS[g.env]; open(`<h2 style="color:${e.c}">${e.name}</h2><p class="lead">${e.d}</p><p>Действует на обоих бойцов в этом раунде.</p>${endb}`); }, again: () => { close(); A.start(); }, skip: () => { if (fight.over) { done(); return; } while (!fight.over) { fight.step(); if (!fight.over) fight.ev.length = 0; } }, next: () => { close(); stage.arena.age(); prep(); }, final, menu: () => { close(); g = null; pick(); }, quit: () => { g.over = true; g.place = g.me.place = g.alive().length; g.fin = finish(prof, { place: g.place, wins: g.me.wins, hero: g.me.fighter, mode: g.mode, day: g.day }); keep(); final(); }, help: () => help(), opts, close: () => { close(); if (screen === 'prep' && (g?.landOffer || g?.relicOffer)) ask(); }, q: k => { opt.q = k; store.set('opt', opt); save(); location.reload(); }, blood: v => { opt.blood = stage.fx.blood = v === '1'; store.set('opt', opt); opts(); },
};
document.addEventListener('click', e => { audio.start(); const b = e.target.closest('[data-a]'); if (!b) { if (e.target === modal && !modal.dataset.lock) A.close(); else if (screen === 'fight' && fight?.over && modal.hidden) done(); return; } if (b.disabled) return; const [a, v] = b.dataset.a.split(':'); if (['help', 'opts', 'tech', 'scout', 'school', 'close', 'bet', 'side', 'trial', 'rel', 'inc', 'land', 'on', 'tree', 'abil', 'prof', 'event', 'hero'].includes(a)) audio.play('tap'); A[a]?.(v); });
addEventListener('keydown', e => { if (e.repeat || e.ctrlKey || e.metaKey) return; if (e.key === 'Escape' && !modal.hidden && !modal.dataset.lock) return A.close(); const k = e.code; if (modal.hidden && screen === 'fight') { if (fight?.over && k === 'Space' && e.target === document.body) { e.preventDefault(); done(); } return; } if (k === 'ArrowLeft' || k === 'ArrowRight') return step(k === 'ArrowRight' ? 1 : -1); if (!modal.hidden || screen !== 'prep') return; if (/^Digit[1-5]$/.test(k)) A.buy(+k[5] - 1); else if (k === 'KeyD') A.roll(); else if (k === 'KeyF') A.xp(); else if (k === 'Space' && e.target === document.body) { e.preventDefault(); doFight(); } });
// листание героев пальцем или стрелками, закрытие окна движением вниз
const step = d => { if (screen !== 'pick' || !modal.hidden) return; const n = roster.length, i = roster.findIndex(f => f.id === sel); A.sel(roster[(i + d + n) % n].id); };
{ let x = 0, y = 0, on = 0; const v = $('#view'); v.addEventListener('pointerdown', e => { x = e.clientX; y = e.clientY; on = 1; }); addEventListener('pointerup', e => { if (on && Math.abs(e.clientX - x) > 45 && Math.abs(e.clientX - x) > 1.5 * Math.abs(e.clientY - y)) step(e.clientX < x ? 1 : -1); on = 0; }); addEventListener('pointercancel', () => { on = 0; });
  let ty = null;
  modal.addEventListener('touchstart', e => {
    const b = e.target.closest('.box');
    ty = b && !modal.dataset.lock && b.scrollTop <= 0 && e.target.type !== 'range' && !e.target.closest('.stat-scroll')
      ? e.touches[0].clientY : null;
  }, { passive: true });
  modal.addEventListener('touchmove', e => { if (ty === null) return; const b = modal.querySelector('.box'), d = e.touches[0].clientY - ty; if (d < -4 || b.scrollTop > 0) { ty = null; b.style.transform = ''; } else b.style.transform = `translateY(${Math.max(0, d)}px)`; }, { passive: true }); modal.addEventListener('touchend', e => { if (ty === null) return; const b = modal.querySelector('.box'), d = e.changedTouches[0].clientY - ty; ty = null; b.style.transform = ''; if (d > 90) A.close(); }); }
// ---------- запуск
async function preloadHeroes() {
  const queue = [...FIGHTERS.map(f => f.id), 'wolf', 'goblin', 'golem', 'rakhan'];
  await Promise.all(Array.from({ length: 2 }, async () => {
    while (queue.length) await loadModel(BASE, queue.shift(), true).catch(() => {});
  }));
  if (stage.quality !== 'low') await fullTextures(BASE, () => stage.mode !== 'fight');
}
async function boot() {
  let n = 0; const st = () => { $('#loadb').style.width = Math.min(95, ++n * 4) + '%'; };
  stage = window.__stage = new Stage($('#view'), lite ? 'low' : opt.q);
  let frame, warmup;
  addEventListener('pagehide', e => {
    if (e.persisted) return;
    cancelAnimationFrame(frame);
    clearTimeout(warmup);
    stage.r.dispose();
    stage.r.forceContextLoss();
  });
  stage.reduce = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const hz = stage.hz();
  loadModel(BASE, sel).then(st, () => {});
  await stage.init(st);
  await hz; st(); stage.fx.blood = opt.blood; stage.on = { sound: (s, a) => audio.play(s, a), done, word: (i, t) => floatText(i, t, '#d5dde2', false, -26), number: e => { if (e.type === 'dot' && e.n < 25) return; const m = fight && fight.f[e.on].max * .012; if (e.n < m) return; floatText(e.on, Math.round(e.n), e.crit ? '#ffb347' : e.type === 'magic' ? '#9cc8ff' : e.type === 'pure' ? '#ffe9a0' : e.on === 0 ? '#ff7a66' : '#fff', e.crit || e.src === 'ult'); }, ult: i => { const f = fight.f[i].base; if (f.ult) floatText(i, f.ult, '#ffe0a8', true); }, order: e => { floatText(e.who, ORDERS[e.k].name, ORDERS[e.k].c, true, -20); }, parry: e => { if (e.who === 0) { prof.parry++; keep(); } ban(e.who ? 'Ваш приём отражён' : 'Отражено!', '', e.who ? '#ff9a80' : '#bfe0ff', 1100); } };
  addEventListener('resize', () => { $('.meter-menu:popover-open')?.hidePopover(); stage.resize(); if (screen) pads(); });
  let last;
  const loop = t => {
    frame = requestAnimationFrame(loop);
    const dt = Math.max(0, (t - (last ?? t)) / 1000);
    last = t;
    stage.frame(dt); updHud(dt); audio.tick(); audio.crowd(stage.arena.excite);
  };
  window.__game = { A, get g() { return g; }, get screen() { return screen; } };
  const hot = window.claude?.hot;
  hot?.snapshot?.(() => ({ run: g && !g.over ? { ...g } : null }));
  const go = async d => {
    if (d?.run?.v === 2 && FIGHTER[d.run.players[0].fighter]) { g = restore(d.run); prep(); }
    else pick();
    $('#loadb').style.width = '100%';
    $('#load').classList.add('off');
    // Сначала показать меню, затем запускать дорогой первый кадр WebGL.
    frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(loop);
      preloadHeroes().catch(console.error);
      if (stage.quality !== 'low') warmup = setTimeout(() => {
        if (screen === 'pick' && !preview && stage.ft < 35) stage.warm().catch(console.error);
      }, 1500);
    });
  };
  if (hot?.ready) hot.ready(d => go(d).catch(loadError));
  else await go(hot?.data ?? {});
}
function loadError(e) {
  console.error(e);
  $('#lite').hidden = false;
  $('#loadt').textContent = /WebGL|context/i.test(e.message) ? 'Браузер не дал запустить WebGL 2. Обновите браузер или включите аппаратное ускорение.' : 'Не удалось загрузить игру. Проверьте соединение и обновите страницу.';
}
boot().catch(loadError);
