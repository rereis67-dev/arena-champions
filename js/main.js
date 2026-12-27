import { language, tr } from './i18n.js';
// Интерфейс и ход игры
import { SCHOOLS, SCHOOL_RULE, RARITY, TECH, TECHS, FIGHTERS, FIGHTER, FOES, RELICS, RELIC, TRIALS, TALENT_RANKS, AWAKE_RANK, AWAKE_COST, heroText, heroK, techText as tt, relicText, TIERN, num } from './data.js';
import { RUNE, LAND } from './runes.js';
import { Match, XP, XP_COST, REROLL, MAX_RANK, CUBE_COST, drawSchools, baseLoss } from './match.js?v=fixed';
import { availableHeroes, availableSpell, BAN_RULE } from './data.js';
import { abilityBond, handbook, schoolProgress, schoolNotes } from './handbook.js?v=bonds';
import { emblem, techIcon } from './emblems.js';
import { attackPeriod, schoolTier, HEAT_AT, makeFighter } from './sim.js';
import { Stage, BASE } from './stage.js?v=mobile';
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
let draftSeed, roster, returning;
try {
  returning = JSON.parse(sessionStorage.getItem('iron-sand-language-return'));
  sessionStorage.removeItem('iron-sand-language-return');
} catch {}
function changeLanguage(next) {
  if (next === language) return;
  try {
    localStorage.setItem('iron-sand-language', next);
    if (screen === 'prep') save();
    sessionStorage.setItem('iron-sand-language-return', JSON.stringify({ resume: screen === 'prep', draftSeed, sel }));
    location.reload();
  } catch {
    toast(tr('Включите сохранение данных сайта для смены языка.', 'Enable site storage to switch languages.'));
  }
}
const languageButton = `<button class="b sq" data-a="language:${tr('en', 'ru')}" title="${tr('English', 'Русский')}" aria-label="${tr('English', 'Русский')}">${tr('EN', 'RU')}</button>`;
const languageOptions = `<h3>Язык / Language</h3><div class="sg">${['ru', 'en'].map(code =>
  `<button class="b ${language === code ? 'on' : ''}" lang="${code}" aria-pressed="${language === code}" data-a="language:${code}">${code === 'ru' ? 'Русский' : 'English'}</button>`).join('')}</div>`;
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
const stats = f => { const s = (n, v, a, b) => `<div><span>${n}</span>${bar('gd', .1 + .9 * (v - a) / (b - a))}</div>`; return `<div class="st" style="--h:${f.c}">${s(tr('Здоровье', 'Health'), f.hp, 480, 830)}${s(tr('Атака', 'Attack'), f.atk, 24, 54)}${s(tr('Темп', 'Speed'), f.as, .6, 1.15)}${s(tr('Броня', 'Armor'), f.armor, 1, 8)}${s(tr('Дальность', 'Range'), Math.min(8, f.reach), 1.5, 8)}${s(tr('Бег', 'Movement'), f.speed, 2.4, 4)}</div>`; };
const vsw = f => `<div class="vs"><p class="s"><b>${tr('Силён против', 'Strong against')}:</b> ${f.strong}.</p><p class="w"><b>${tr('Плохо переносит', 'Weak against')}:</b> ${f.weak}.</p></div>`;
const pl = (n, a, b, c) => {
  if (language === 'en') return n === 1 ? a : b;
  const m = n % 100, k = n % 10;
  return m > 10 && m < 15 ? c : k === 1 ? a : k > 1 && k < 5 ? b : c;
};
const toast = t => { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 1300); };
const ban = (t, sub = '', c = '#ffe2a0', ms = 1900) => { const e = $('#ban'); e.innerHTML = `<b>${t}</b>${sub ? `<span>${sub}</span>` : ''}`; e.style.setProperty('--c', c); e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); clearTimeout(ban.t); ban.t = setTimeout(() => e.classList.remove('on'), ms); };
const esv = k => `<svg viewBox="0 0 24 24">${EVENTS[k].i}</svg>`;
// старые сохранения: дописываем поля, которых тогда не было
const restore = d => { const ro = d.offers?.find(o => o.t === 'relic'); if (ro) { d.relicOffer = ro.ids; d.relicK = ro.k; } d.relicK ??= 0; d.sch ??= Object.keys(SCHOOLS); d.landOffer ??= null; if (!LAND[d.land]) d.land = null; d.mode ??= 'full'; d.lg ??= 2; d.life0 ??= 100; d.env ??= null; d.rev ??= -1; for (const q of d.players) { q.aw ??= 0; delete q.tac; delete q.hab; q.lux ??= -1; q.ml ??= 0; q.free ??= 0; q.rt ??= {}; q.buff ??= {}; q.rc ??= 0; q.disc ??= 0; q.ran ??= 0; if (!RUNE[q.rune]) q.rune = null; if (!q.shop[q.lux]) q.lux = -1; } const m = new Match(d); m.me.fighter && FIGHTER[m.me.fighter].name; return m; };
const save = () => g && !g.over ? store.set('run', { ...g }) : store.del('run');
const phone = matchMedia('(max-width:820px) and (min-height:520px)');
const shortScreen = matchMedia('(max-height:519px)');
function pads() { // какая часть экрана свободна от панелей
  const W = innerWidth, H = innerHeight, p = { l: 0, r: 0, t: 0, b: 0 }, r = q => $(q)?.getBoundingClientRect(), side = W > 820 || H < 520;
  const hero = r('.me0');
  if (hero) ui.style.setProperty('--panel-bottom', `${H - hero.top + 8}px`);
  if (screen === 'prep') {
    const a = r('.shop'), rail = $('.schools');
    const wide = getComputedStyle($('.dock')).display === 'grid';
    if (phone.matches || shortScreen.matches) {
      rail.style.bottom = `${H - r('.dock').top + 4}px`;
      p.t = r('.top').bottom;
      p.b = H - r('.schools').top;
      if (shortScreen.matches) p.r = W - a.left;
    } else if (wide) {
      rail.style.bottom = '';
      p.t = r('.clk').bottom;
      p.l = r('.top').right;
      p.r = W - r('.schools').left;
      p.b = H - a.top;
    } else {
      rail.style.bottom = `${H - Math.min(hero.top, r('.dock').top) + 6}px`;
      p.t = r('.top').bottom - 12;
      p.r = W - a.left;
      p.l = Math.min(rail.offsetWidth, (W - p.r) * .24);
      p.b = H - hero.top - 26;
    }
  }
  else if (screen === 'pick') { if (side) { p.l = r('.info').right; p.t = 20; if (H < 520) p.r = W - r('.grid').left; else p.b = H - r('.grid').top - 10; } else { p.b = H - r('.info').top + 16; p.t = r('.nm').bottom - 34; } }
  else if (screen === 'fight') {
    p.t = H < 520 ? 44 : 84;
    p.b = H < 520 ? 24 : 70;
    const rail = r('.combat-schools');
    if (phone.matches) {
      p.t = r('.tm').bottom;
      p.b = H - r('.spectators').top;
    } else if (shortScreen.matches) {
      p.l = r('.spectators').right;
      p.b = H - r('.ctl').top;
      ui.style.setProperty('--controls-end', `${r('.ctl').right + 6}px`);
    } else if (rail?.width) {
      p.l = r('.spectators').right;
      p.r = W - rail.left;
    }
  }
  stage.pad = p;
}
// ---------- выбор бойца
function pick() {
  stopShopClock();
  draftSeed = returning?.draftSeed ?? Math.floor(Math.random() * 2 ** 31);
  if (returning?.sel) sel = returning.sel;
  returning = null;
  draft();
  screen = 'pick'; g = null; $('#ban').classList.remove('on'); $('#vig').classList.remove('on'); audio.music(1); const run = store.get('run'), ok = run?.v === 2 && FIGHTER[run.players?.[0]?.fighter]; if (run && !ok) store.del('run'); const draw = () => {
    const f = FIGHTER[sel], L = LEAGUES[leagueOf(prof.lp)], mm = mastery(prof.h[sel]), md = opt.mode, dh = FIGHTER[dayHero()];
    ui.innerHTML = `<section class="pick" style="--h:${f.c}"><header><h1>${tr('Арена чемпионов', 'Arena Champions')}</h1><span class="seg"><button class="b lgb" data-a="prof" style="--c:${L.c}" aria-label="${tr('Профиль: лига', 'Profile: league')} ${L.name}, ${prof.lp} ${tr('очков', 'points')}"><i></i><span>${L.name}<small>${prof.lp}</small></span></button><claude-share></claude-share>${languageButton}${bookButton}<button class="b sq" data-a="help" aria-label="${tr('Правила', 'Rules')}">${svg.book}</button><button class="b sq" data-a="opts" aria-label="${tr('Настройки', 'Settings')}">${svg.gear}</button></span></header>
    <div class="nm"><h2>${f.name}<button class="b" data-a="hero">${tr('О герое', 'Hero details')}</button></h2><p>${f.title}</p><p class="role">${f.role}${prof.h[sel] ? ` · ${tr('мастерство', 'mastery')} ${mm.l}` : ''}</p><button class="affinity" data-a="school:${f.love[0]}" title="${f.affinity}">${emblem(f.love[0])}${tr('Любимая школа', 'Favorite school')}: ${SCHOOLS[f.love[0]].name}</button></div>
    <div class="info p"><div class="abs">${[0, 1, 2].map(i => {
      const a = abil(f, i), hint = `${tr('Показать связь со школой', 'Show school link')}: ${SCHOOLS[f.love[0]].name}`;
      return `<button data-a="abil:${i}" class="ab ${a.ult ? 'u' : ''}" title="${hint}" aria-label="${a.name} · ${hint}"><span class="bond-icon">${ic(f.id + i)}${emblem(f.love[0])}</span><span><b>${a.name}</b><p>${a.d}</p></span></button>`;
    }).join('')}</div>
    ${vsw(f)}${stats(f)}
    <button class="b tt" data-a="tree">${svg.tree}${tr('Таланты', 'Talents')}</button></div>
    <div class="grid">${FIGHTERS.map(x => {
      const banned = !roster.includes(x), reason = banned ? `${tr('Закрыта школа', 'Banned school')}: ${SCHOOLS[x.love[0]].name}` : x.role;
      return `<button data-a="sel:${x.id}" ${banned || (md === 'daily' && x.id !== dh.id) ? 'disabled' : ''} class="${x.id === sel ? 'on' : ''}" style="--h:${x.c}" title="${reason}" aria-label="${x.name}, ${reason}">${pt(x.id)}${banned ? '<span class="ban-mark">×</span>' : prof.h[x.id] ? `<u>${mastery(prof.h[x.id]).l}</u>` : ''}<b>${x.name}</b></button>`;
    }).join('')}</div>
    <div class="gor"><div class="sg mds" role="group" aria-label="${tr('Режим', 'Mode')}">${Object.entries(MODES).map(([k, m]) => `<button class="b ${md === k ? 'on' : ''}" data-a="mode:${k}" aria-pressed="${md === k}">${k === 'daily' ? tr('День', 'Daily') : k === 'quick' ? tr('Быстрый', 'Quick') : tr('Полный', 'Full')}</button>`).join('')}</div><p class="mdt">${md === 'daily' ? `${tr('Герой дня', 'Daily hero')}: ${dh.name}. ${tr('У всех одинаковые соперники', 'Everyone faces the same opponents')}. ${prof.day?.d === today() ? `${tr('Ваш итог', 'Your result')}: ${tr(`${prof.day.place}-е место`, `#${prof.day.place}`)}.` : `${tr('Первая попытка даёт двойной опыт', 'Your first attempt grants double XP')}.`}` : MODES[md].d}</p>${ok ? `<button class="b go" data-a="resume">${tr('Продолжить, раунд', 'Resume round')} ${run.round}</button><button class="b" data-a="start">${tr('Начать новый матч', 'New match')}</button>` : `<button class="b go" data-a="start">${md === 'daily' ? tr('Испытание дня', 'Daily challenge') : tr('Начать бой', 'Start battle')}</button>`}</div></section>`; pads();
  }; pick.draw = draw; draw(); setHero(sel, 'pick');
}
let preview;
async function setHero(id, mode) {
  const f = FIGHTER[id], request = {};
  preview = request;
  const current = () => preview === request && screen === mode;
  const slow = setTimeout(() => {
    if (!current()) return;
    if (mode === 'pick') $('.nm')?.insertAdjacentHTML('beforeend', `<div class="hero-loading" role="status">${pt(id)}${f.name} ${tr('выходит на арену', 'enters the arena')}…</div>`);
    else toast(`${f.name} ${tr('выходит на арену', 'enters the arena')}…`);
  }, 250);
  try {
    await stage.unit(0, id, f.style);
    if (current()) stage.show(mode);
  } catch {
    if (current()) toast(tr('Боец не загрузился. Проверьте сеть', 'Could not load the fighter. Check your connection'));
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
const bookButton = `<button class="b book-btn" data-a="book" aria-label="${tr('Справочник', 'Handbook')}" title="${tr('Справочник', 'Handbook')}"><svg viewBox="0 0 24 24"><path d="M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14"/></svg><span>${tr('Справочник', 'Handbook')}</span></button>`;
const bonusText = (S, tier) => S.bonus[tier - 1];
function schoolRail(combat = false) {
  const { techs, schoolPoints: points } = g.me;
  const schools = [...g.sch];
  const rows = schools.sort((a, b) => (points[b] || 0) - (points[a] || 0)).map(s => {
    const S = SCHOOLS[s], xp = points[s] || 0, tier = schoolTier(s, xp), progress = schoolProgress(S, xp);
    const hint = tier ? bonusText(S, tier) : tr('Нет бонуса', 'No bonus');
    const steps = S.at.map(at => `<i class="${xp >= at ? 'filled' : ''}"></i>`).join('');
    const spells = catalog[s].filter(t => techs[t.id] && inMatch(t)).map(t => {
      const level = techs[t.id], name = `${t.name} · ${tr('ур', 'lv')}. ${level}/${t.max} · ${t.schools.map(k => SCHOOLS[k].name).join(' / ')}`;
      const icon = ic(t.id, 0, '', RARITY[t.r].color) + `<em>${level}</em>`;
      return combat ? `<span class="learned-spell" title="${name}">${icon}</span>`
        : `<button class="learned-spell${t.id === fresh ? ' new' : ''}" data-a="tech:${t.id}" title="${name}" aria-label="${name}">${icon}</button>`;
    }).join('');
    return `<div class="school-row" style="--school:${S.color}"><button data-a="school:${s}" data-preview="${s}" class="${tier ? 'active' : ''}" aria-label="${S.name}: ${progress} ${tr('очков, уровень', 'points, level')} ${tier}. ${hint}">
      <b>${emblem(s)}${S.name}${FIGHTER[g.me.fighter].love[0] === s ? '<span class="fav">★</span>' : ''}</b><strong>${progress}</strong><span class="steps" aria-hidden="true">${steps}</span>
      <small>${tr('Ур', 'Lv')}. ${tier}</small>
      ${tier ? `<span class="effect">${hint}</span>` : ''}</button>
      ${spells ? `<div class="school-spells">${spells}</div>` : ''}</div>`;
  });
  return `<aside class="schools${combat ? ' combat-schools' : ''}" aria-label="${tr('Ваши школы', 'Your schools')}"><header>${combat ? tr('Ваши школы', 'Your schools') : bookButton}${combat ? '' : `<button class="b bans" data-a="bans">${tr('Баны', 'Bans')} · 5</button>`}</header><div>${rows.join('')}</div></aside>`;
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
  tip.innerHTML = `<header>${emblem(s)}${S.name} · ${tr('ур', 'lv')}. ${tier} <small>${schoolProgress(S, points)}</small></header>
    ${tier ? `<p>${bonusText(S, tier)}</p>` : ''}
    ${S.at[tier] ? `<p>${tr('Ещё', 'Need')} ${S.at[tier] - points} ${tr('до ур', 'to reach lv')}. ${tier + 1}: ${bonusText(S, tier + 1)}</p>` : `<p>${tr('Максимальный уровень', 'Max level')}</p>`}
    ${schoolSpells(s, p.techs).map(t => {
      const lv = p.techs[t.id] || 0;
      const rarity = RARITY[t.r];
      const status = !inMatch(t) ? tr('Закрыт', 'Locked') : lv ? `${tr('Ур', 'Lv')}. ${lv}/${t.max}` : tier < rarity.unlock ? `${tr('С ур', 'From lv')}. ${rarity.unlock}` : `${tr('Ур', 'Lv')}. 0/${t.max}`;
      const other = t.schools.find(k => k !== s);
      return `<div class="${lv ? 'known' : ''}">${ic(t.id)}<span style="color:${rarity.color}">${t.name}${other ? emblem(other) : ''}<small>${rarity.name} · +${rarity.points}${other ? ` ${tr('обеим', 'both')} · ${SCHOOLS[other].name}` : ''}</small></span><b>${status}</b></div>`;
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
function offer(p, id, i, preview = false) {
  if (!id) return `<div class="card sold">${tr('Куплено', 'Purchased')}</div>`;
  const t = TECH[id], r = RARITY[t.r], own = p.techs[id] || 0;
  const no = g.canBuy(p, i), gold = p.lux === i, levels = gold ? 2 : 1;
  const to = Math.min(t.max, own + levels), gain = levels * r.points;
  const benefits = [];
  const gains = t.schools.map(s => {
    const S = SCHOOLS[s], xp = p.schoolPoints[s] || 0, tier = schoolTier(s, xp + gain);
    const unlock = !no && tier > schoolTier(s, xp);
    if (unlock) benefits.push(`${S.name} · ${tr('ур', 'lv')}. ${tier}: ${bonusText(S, tier)}`);
    const label = `${S.name} +${gain}${unlock ? ` → ${tr('ур', 'lv')}. ${tier}` : ''}`;
    return `<span class="school-gain${unlock ? ' gain-tier' : ''}" style="--school:${S.color}" title="${label}">${emblem(s)}<span>${label}</span></span>`;
  }).join(' ');
  const change = own >= t.max ? `${tr('макс', 'max')}.` : `${tr('ур', 'lv')}. ${to}/${t.max}`;
  if (preview) {
    open(`<div class="li hd">${ic(id, 0, '', r.color)}<div><h2>${t.name}${gold ? ' ★' : ''}</h2>${r.name} · ${change}</div></div>
      <p class="lead">${techText(t, to)}</p><div class="offer-gains">${gains}</div>
      ${benefits.map(text => `<p>${text}</p>`).join('')}
      <div class="end"><button class="b go" data-a="confirmBuy:${i}" ${no ? 'disabled' : ''}>${no || tr('Купить', 'Buy')} <span class="g">${g.cost(p, id)}</span></button></div>`);
    return;
  }
  const stars = Array.from({ length: t.max }, (_, j) => `<i class="${j < to ? 'lit' : ''}">★</i>`).join('');
  return `<button class="card ${own ? 'up' : ''} ${gold ? 'lux' : ''} ${no ? 'no' : ''} ${benefits.length ? 'unlock' : ''}" data-a="offer:${i}" data-school="${t.schools.join(' ')}" style="--c:${r.color}" title="${[r.name, gold && tr('Золотая карта', 'Golden card'), ...benefits, no].filter(Boolean).join(' · ')}">
    ${ic(id, 0, '', r.color)}
    <span class="tx"><small class="badges">${gains}</small>
      <span class="stars" aria-hidden="true">${stars}</span><span class="rarity">${r.name} · ${change}</span>
      <b>${t.name}${gold ? ' ★' : ''}</b><p>${techText(t, to)}</p></span>
    <span class="g ${p.gold < g.cost(p, id) ? 'poor' : ''}">${g.cost(p, id)}</span>${kb(i + 1)}</button>`;
}
const SHOP_SECONDS = 20;
let shopTimer;
function stopShopClock() {
  clearTimeout(shopTimer);
  delete modal.dataset.countdown;
}
function updateShopClock() {
  if (screen !== 'prep' || g.over) return;
  clearTimeout(shopTimer);
  const now = Date.now();
  if (!g.shopEndsAt) {
    // Start only once the opening choices have given way to the shop.
    if ((!modal.hidden && modal.dataset.lock) || g.repick || g.landOffer || g.relicOffer) return;
    g.shopEndsAt = now + SHOP_SECONDS * 1000;
    save();
  }
  const remaining = g.shopEndsAt - now, seconds = Math.ceil(remaining / 1000);
  if (seconds <= 0) {
    doFight();
    return;
  }
  const shopClock = $('.shop-clock');
  shopClock.textContent = `${seconds}${tr('с', 's')}`;
  shopClock.classList.toggle('urgent', seconds <= 5);
  modal.dataset.countdown = `${tr('До боя', 'Fight in')} · ${shopClock.textContent}`;
  shopTimer = setTimeout(updateShopClock, remaining - (seconds - 1) * 1000);
}
function prep(first) {
  stopShopClock();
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
  const reason = p.gold < CUBE_COST ? tr('Не хватает золота', 'Not enough gold') : !g.spellPool(p, { cube: true }).length ? tr('Нет доступных приёмов вне лавки', 'No eligible spells outside the shop') : '';
  const hint = `${tr('Кубик: равный шанс для каждого доступного приёма вне витрины. Обновляет лавку и снимает замок', 'Dice: equal chance for each available spell not on display. Refreshes and unlocks the shop')}.`;
  return `<button class="b cube" data-a="cube" title="${reason || hint}" aria-label="${hint} ${tr('Цена', 'Cost')}: ${CUBE_COST} ${tr('золота', 'gold')}." ${reason ? 'disabled' : ''}>
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1 22 6.5v11L12 23 2 17.5v-11ZM2 6.5 12 12l10-5.5M12 12v11"/>
      <path d="M12 6.5h.1M5 11h.1M9 17h.1M15 17h.1M17 14h.1M19 11h.1" stroke-width="2.4"/></svg>
    <span>${tr('Кубик', 'Dice')}</span><span class="g">${CUBE_COST}</span></button>`;
}
function winHit(q) {
  if (q.life <= 0) return '–';
  return String(g.victoryDamage(q));
}
function standing(q, next, duel) {
  const live = duel != null, current = live && duel === watching, hero = FIGHTER[q.fighter].name;
  const damage = winHit(q);
  const title = `${q.name} · ${hero} · ${tr('ранг', 'rank')} ${q.rank} · ${q.life} ${tr('здоровья', 'HP')} · ${q.gold} ${tr('золота', 'gold')}${q.life ? ` · ${tr('Урон при победе', 'Win damage')}: ${damage}` : ''}`;
  const ring = q.life > g.life0 / 2 ? 'var(--good)' : q.life > g.life0 / 4 ? 'var(--gold)' : 'var(--bad)';
  const action = live ? `data-a="watch:${duel}" aria-pressed="${current}" ${duel < 0 ? 'disabled' : ''}` : `data-a="scout:${q.id}"`;
  return `<button ${action} class="${q.life <= 0 ? 'out' : ''} ${q.id === next ? 'next' : ''} ${q.id === 0 ? 'me' : ''}"
    title="${title}" aria-label="${title}${q.id === next ? `, ${tr('следующий соперник', 'next opponent')}` : ''}">
    ${pt(q.fighter)}${bar(q.id === 0 ? 'hp' : 'rd', q.life / g.life0)}
    <b>${q.life ? `<span class="win-hit" aria-hidden="true">${emblem('attack')}${damage}</span>` : ''}${q.id === 0 ? tr('Вы', 'You') : live ? hero : q.name}</b>
    <small class="standing-meta"><span class="g">${q.gold}</span>${tr('Ранг', 'Rank')} ${q.rank}</small>
    <em style="--life:${q.life / g.life0 * 100}%;--ring:${ring}">${q.life}</em>
    ${live ? `<span class="duel-state">${duel < 0 ? tr('Выбыл', 'Out') : q.id ? q.name : hero}</span>` : ''}</button>`;
}
const heroStats = [
  ['atk', tr('Атака', 'Attack'), '#ffb079', 'M4 20l5-5m-4-4 8 8M8 14 17 3l4-1-1 5-10 9'],
  ['aps', tr('Атак в секунду', 'Attacks per second'), '#ffda72', 'M4 6l6 6-6 6m9-12 6 6-6 6'],
  ['armor', tr('Броня', 'Armor'), '#91c5ff', 'M12 2 4 5v6q0 6 8 11 8-5 8-11V5zM12 3v17'],
  ['dodge', tr('Уклонение', 'Evasion'), '#60e4c1', 'M2 12Q12-3 22 12 12 27 2 12ZM4 21 20 3', '%'],
  ['crit', tr('Крит', 'Crit'), '#e1a3ff', 'M14 2 4 14h7l-2 8 11-13h-8z', '%'],
];
function statValue(key, m, foe) {
  return key === 'aps' ? +(1 / attackPeriod(m, foe)).toFixed(2) : Math.round(m[key]);
}
function statStrip(m, foe) {
  return heroStats.map(([key, label, color, path, unit = '']) => {
    const value = num(statValue(key, m, foe)) + unit;
    return `<span title="${label}: ${value}" style="color:${color}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg><b>${value}</b></span>`;
  }).join('');
}
function heroPanel(combat = false) {
  const p = g.me, f = FIGHTER[p.fighter], s = f.love[0];
  const hot = g.fork(p) >= 0 || (g.canWake(p) && p.gold >= AWAKE_COST);
  const control = (action, name, html, cls = '') => combat
    ? `<span class="${cls}" title="${name}">${html}</span>`
    : `<button class="${cls}" data-a="${action}" aria-label="${name}" title="${name}">${html}</button>`;
  const abilities = [0, 1, 2].map(i => control(`abil:${i}`, abil(f, i, p.tal).name, ic(f.id + i, 0, i === 2 ? 'ult' + (p.aw ? ' aw' : '') : ''))).join('');
  const relics = p.relics.map(r => control(`rel:${r}`, `${RELIC[r].name} ${TIERN[p.rt[r] || 0]}`, ic(r, 0, 'rl t' + (p.rt[r] || 0)))).join('');
  return `<section class="me0 p ${combat ? 'combat-hero' : ''}" style="--h:${f.c}" aria-label="${tr('Ваш герой', 'Your hero')}: ${f.name}">
    ${control('scout:0', `${f.name}, ${tr('ранг', 'rank')} ${p.rank}`, pt(f.id) + `<span class="rk">${p.rank}</span>`, 'face')}
    <div class="mid">
      <div class="identity"><b>${f.name}</b>${control(`school:${s}`, f.affinity, emblem(s) + SCHOOLS[s].name, 'school-link')}</div>
      ${combat ? '' : `<div class="nam">${bar('hp', p.life / g.life0, `${p.life} / ${g.life0}`)}${bar('xp', p.rank >= MAX_RANK ? 1 : p.xp / XP[p.rank], p.rank >= MAX_RANK ? tr('Высший ранг', 'Max rank') : `${tr('Опыт', 'XP')} ${p.xp} / ${XP[p.rank]}`)}</div>`}
      <div class="skills">${abilities}${combat ? '' : control('tree', tr('Дерево талантов', 'Talent tree'), svg.tree + p.tal.map((c, i) => `<i class="${c != null ? 'f' : ''} ${c === 0 ? 'l' : 'r'}${i}"></i>`).join(''), `tree ${hot ? 'hot' : ''}`)}</div>
    </div>
    ${control('scout:0', tr('Показатели героя', 'Hero stats'), statStrip(makeFighter(g.build(p), 0)), 'hero-stats')}
    <div class="inv">${relics}</div>
    ${combat ? '' : `<button class="g big g2" data-a="inc" aria-label="${tr('Золото', 'Gold')}: ${p.gold}">${p.gold}</button>`}
  </section>`;
}
let fresh = null; function drawPrep() {
  const p = g.me, foe = g.trial ? FOES[g.trial] : FIGHTER[g.myFoe().fighter], fid = foe.id, order = [...g.players].sort((a, b) => b.life - a.life || a.place - b.place), next = g.trial ? -1 : g.myFoe().id, ev = EVENTS[g.env], rc = g.rollCost(p), revn = !g.trial && g.rev === next, rn = RUNE[p.rune], L = LAND[g.land];
  const scroll = $('.schools>div')?.scrollTop || 0;
  const shopScroll = fresh ? $('.shop .cards')?.scrollLeft || 0 : 0;
  const pl8 = q => standing(q, next);
  ui.innerHTML = `<header class="top"><div class="pls">${order.slice(0, 4).map(pl8).join('')}</div><button class="clk" data-a="overview" aria-label="${tr('Обзор матча, раунд', 'Match overview, round')} ${g.round}"><small>${tr('Раунд', 'Round')}</small><b>${g.round}</b><span>${tr('Обзор', 'Overview')}</span></button><div class="pls">${order.slice(4).map(pl8).join('')}</div></header>
  <div class="tools">${g.feature ? `<button class="b ${g.bet ? 'on' : ''}" data-a="bet">${g.bet ? tr('Ставка сделана', 'Bet placed') : tr('Ставки', 'Bets')}</button>` : ''}${L ? `<button class="b sq lnd" data-a="land" aria-label="${tr('Земля', 'Land')}: ${L.name}">${ic(L.i)}</button>` : ''}<button class="b sq" data-a="opts" aria-label="${tr('Настройки и правила', 'Settings and rules')}">${svg.gear}</button></div>
  ${schoolRail()}${g.last?.combat || g.last?.damage ? '<aside class="damage-panel damage-prev"></aside>' : ''}
  <div class="dock">${ev ? `<button class="evn" data-a="event" style="--c:${ev.c}" aria-label="${tr('Событие', 'Event')}: ${ev.name}">${esv(g.env)}<span><b>${ev.name}</b>${ev.d}</span></button>` : ''}
  <button class="mobile-panel" data-a="panel" aria-expanded="false" aria-label="${tr('Герой и таланты', 'Hero and talents')}">${pt(p.fighter)}<b>${p.rank}</b>
    <span class="mobile-hit">${emblem('attack')}${g.trial ? 0 : winHit(p)}</span></button>
  ${heroPanel()}
  <section class="shop p"><header><h2>${tr('Лавка', 'Shop')}</h2><button class="g big" data-a="inc" aria-label="${tr('Золото', 'Gold')}: ${p.gold}">${p.gold}</button></header>
  <div class="cards">${p.shop.map((id, i) => offer(p, id, i)).join('')}</div>
  <div class="act r4"><button class="b" data-a="roll" aria-label="${tr('Обновить лавку за', 'Refresh shop for')} ${rc}" ${p.gold < rc ? 'disabled' : ''}>${svg.roll}<span class="roll-label">${tr('Обновить', 'Reroll')}</span>${rc ? `<span class="g">${rc}</span>` : `<em>${tr('даром', 'free')}</em>`}${kb('D')}</button>
  ${cubeButton(p)}
  <button class="b" data-a="xp" ${p.gold < XP_COST || p.rank >= MAX_RANK ? 'disabled' : ''}>${p.rank >= MAX_RANK ? `${tr('Ранг', 'Rank')} 6` : `${tr('Опыт', 'XP')} <span class="g">${XP_COST}</span>${kb('F')}`}</button><button class="b sq ${p.locked ? 'on' : ''}" data-a="lock" aria-pressed="${p.locked}" aria-label="${tr('Оставить лавку до следующего раунда', 'Keep these offers next round')}">${svg.lock}</button>
  ${rn ? `<button class="b sq rnb" data-a="runew" aria-label="${tr('Руна', 'Rune')}: ${rn.name}, ${rn.cost} ${tr('золота', 'gold')}" data-effect="${rn.d}">${ic(rn.i)}<em>${rn.cost}</em></button>`
    : `<button class="b sq rnb" disabled aria-label="${tr('Нет доступной руны', 'No rune available')}">${ic(RUNE.gild.i)}</button>`}</div></section>
  <section class="go0 p"><button class="foe ${revn ? 'rv' : ''}" data-a="${g.trial ? 'trial' : 'scout:' + next}">${pt(fid)}<span><b>${g.trial ? foe.name : g.myFoe().name}</b><small class="hb">${g.trial ? tr('испытание', 'trial') : revn ? tr('реванш: +2 золота', 'revenge: +2 gold') : foe.name}</small></span></button>
  <button class="b go" data-a="fight">${tr('Готов', 'Ready')}<span class="shop-clock" role="timer"></span>${kb(tr('пробел', 'space'))}</button></section></div>`;
  queueMicrotask(updateShopClock);
  pads();
  const previous = $('.damage-prev');
  if (previous) {
    const fighters = g.last.combat?.map(s => ({ ...s, base: FIGHTER[s.id] || FOES[s.id] })) ||
      [{ base: FIGHTER[p.fighter], dealt: g.last.damage }];
    bindMeter(previous, fighters, false, true);
  }
  $('.schools>div').scrollTop = scroll;
  if (phone.matches) $('.shop .cards').scrollLeft = shopScroll;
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
  // Bots complete their purchases synchronously in Match.vote / Match.settle.
  if (screen !== 'prep' || g.over || g.repick || g.landOffer || g.relicOffer) return;
  delete g.shopEndsAt;
  stopShopClock();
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
  return `${g.players[d.a].name} — ${rival}${d.ghost ? ` (${tr('копия', 'copy')})` : ''}${d.fight.over ? ` · ${tr('завершён', 'finished')}` : ''}`;
}
function fightRoster() {
  const players = [...g.players].sort((a, b) => b.life - a.life || a.place - b.place);
  return `<nav class="spectators" aria-label="${tr('Смотреть бой героя', 'Watch hero fight')}"><strong>${tr('Смотреть бой', 'Watch fight')}</strong><div class="pls">${players.map(q => {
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
    else toast(tr('Этот бой уже завершён', 'This fight has ended'));
    return;
  }
  stage.begin(F, d.view);
  watching = index;
  fight = F;
  $('#nums').textContent = '';
  screen = 'fight'; $('#ban').classList.remove('on'); const side = (c, i, n, t) => { const b = F.f[i].base, id = b.id, ab = FIGHTER[id]; return `<div class="f ${c}" style="--h:${ab?.c || '#c9a45c'}">${pt(id)}<div class="r1"><b>${n}</b><small>${t}</small></div><div class="hpb"><i class="d"></i><i class="h"></i><i class="s"></i><u style="--n:${F.f[i].max / 100}"></u><em></em></div><div class="en"><i></i></div><div class="stt"></div></div>`; };
  if (!switching) {
    ui.innerHTML = `<div class="hud"></div><div class="fl"><i></i><u></u></div><div class="fl r"><i></i><u></u></div>${g.env ? `<div class="ev2" style="--c:${EVENTS[g.env].c}">${esv(g.env)}${EVENTS[g.env].name}</div>` : ''}<div class="ctl"><div class="sg" role="group" aria-label="${tr('Скорость боя', 'Battle speed')}">${[1, 2, 4].map(s => `<button class="b ${opt.speed === s ? 'on' : ''}" data-a="speed:${s}">${s}×</button>`).join('')}</div><button class="b" data-a="skip">${tr('Пропустить', 'Skip')}</button></div>`;
    $('.ctl').insertAdjacentHTML('beforeend', `<button class="b" data-a="overview">${tr('Обзор', 'Overview')}</button>`);
    const details = tr('Детали', 'Details');
    $('.ctl').insertAdjacentHTML('beforeend', `<button class="b mobile-panel" data-a="panel" aria-expanded="false" aria-label="${details}">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20V10m8 10V4m8 16v-7" stroke="currentColor" stroke-width="4"/></svg><span>${details}</span></button>`);
    ui.insertAdjacentHTML('beforeend', fightRoster() + heroPanel(true) + schoolRail(true));
    if (duels.length > 1) {
      ui.insertAdjacentHTML('beforeend', `<label class="watch">${tr('Смотреть', 'Watch')} <select>${duels.map((pair, i) => `<option value="${i}" ${i === index ? 'selected' : ''}>${duelLabel(pair)}</option>`).join('')}</select></label>`);
      $('.watch select').onchange = e => watch(+e.target.value);
    }
  } else {
    $('.watch select').value = index;
    for (const button of ui.querySelectorAll('.spectators button')) {
      button.setAttribute('aria-pressed', button.dataset.a === `watch:${index}`);
    }
  }
  $('.hud').innerHTML = `${side('', 0, d.a ? player.name : F.f[0].base.name, d.a ? F.f[0].base.name : `${tr('Ранг', 'Rank')} ` + player.rank)}<div class="tm"><span>0:00</span><small></small></div>${side('r', 1, foe ? foe.name : fd.name, foe ? fd.name : fd.title)}`;
  $('.duel-portraits')?.remove();
  if (!d.view) ui.insertAdjacentHTML('beforeend', `<div class="duel-portraits" aria-hidden="true">${pt(F.f[0].base.id)}<b>VS</b>${pt(fd.id)}</div>`);
  tense = 0;
  hudT = .05;
  stage.doneSent = false;
  const fl = ui.querySelectorAll('.fl'); hud = [...ui.querySelectorAll('.hud > .f')].map((e, i) => ({ d: e.querySelector('.d'), h: e.querySelector('.h'), s: e.querySelector('.s'), n: e.querySelector('em'), e: e.querySelector('.en i'), st: e.querySelector('.stt'), f: fl[i], fh: fl[i].firstChild, fe: fl[i].lastChild, v: '' }));
  stage.speed = opt.speed;
  if (!switching) ui.insertAdjacentHTML('beforeend', '<aside class="damage-panel damage-live"></aside><aside class="fight-totals"></aside>');
  const totals = $('.fight-totals');
  totals.innerHTML = `<span>${d.a ? F.f[0].base.name : tr('Вы', 'You')}</span>
    <span>${tr('Урон', 'Damage')} <b></b></span><span>${tr('Лечение', 'Healing')} <b></b></span>`;
  hud[0].totals = totals.querySelectorAll('b');
  hud[0].updateMeter = bindMeter($('.damage-live'), F.f, d.a !== 0);
  hud[0].stats = $('.combat-hero .hero-stats');
  hud[0].ownFight = duels.find(pair => pair.a === 0).fight;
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
const chargeLabels = {
  ren: tr('Заточка', 'Edge'), liel: tr('Стрелы', 'Arrows'), torvin: tr('Заряды', 'Charges'),
  lucius: tr('Заряд', 'Charge'), saira: tr('Перья', 'Feathers'), aurelia: tr('Солнечный свет', 'Sunlight'), hagor: tr('Обороты', 'Spins'),
};
function STAT(f) {
  const S = (v, c, t, n) => v ? [c, t, n] : 0;
  const injury = f.injury + f.permInjury, barrier = f.barrier + f.permBarrier;
  return [
    S(f.charge > 0 && chargeLabels[f.base.id], '#ffe08a', chargeLabels[f.base.id], f.charge),
    S(f.respite?.until, '#82efad', TECH.art99.name),
    S(f.potentUntil > fight.time + 1e-8, '#8fc4ff', TECH.art183.name),
    S(f.sun, '#ffcb69', TECH.art246.name),
    S(f.onlyAttackUntil > fight.time + 1e-8, '#ffae93', TECH.art20.name),
    S(f.guardT > 0, '#8fc4ff', tr('щит', 'shield')), S(f.furyT > 0, '#ff8a5c', tr('ярость', 'rage')),
    S(f.frozenT > 0, '#8fe0ff', tr('заморожен', 'frozen')), S(f.stoneT > 0, '#c9c9bd', tr('камень', 'petrified')),
    S(f.silT > 0, '#ff9a5a', tr('немота', 'silenced')), S(f.stunT > 0 && !(f.frozenT > 0) && !(f.stoneT > 0), '#ffe066', tr('оглушён', 'stunned')),
    S(f.spinT > 0, '#ffc060', tr('вихрь', 'whirlwind')), S(f.bleed >= 1, '#ff6a5a', tr('кровь', 'bleeding'), f.bleed),
    S(f.burnS >= 1, '#ff9440', tr('ожог', 'burn'), f.burnS), S(f.poisonS >= 1, '#8fe04a', tr('яд', 'poison'), f.poisonS),
    S(f.frost >= 1, '#8fe0ff', tr('иней', 'frost'), f.frost), S(f.fury >= 1, '#ff985a', tr('пыл', 'fury'), f.fury),
    S(injury >= 1, '#ff98ca', tr('уязвимость', 'injury'), injury), S(barrier >= 1, '#ffd8a0', tr('заслон', 'barrier'), barrier),
    S(f.wards.length, '#ffafbf', tr('стражи', 'wards'), f.wards.length), S(f.chaos >= 1, '#d6a4ff', tr('разлад', 'chaos'), f.chaos),
    S(f.chillS >= 1 && !(f.frozenT > 0), '#8fe0ff', tr('холод', 'chill'), f.chillS), S(f.slowT > 0, '#8fb8c4', tr('медленнее', 'slowed')),
    S(f.base.id === 'azkar' && f.stack >= 1, '#ff5a50', tr('души', 'souls'), f.stack),
    S(f.base.id === 'gortak' && f.stack >= 1, '#b4d860', tr('плоть', 'flesh'), f.stack),
    S(f.base.id === 'cassius' && f.stack >= 1, '#ffb060', tr('строй', 'formation'), f.stack), S(f.windT > 0, '#ffe08a', tr('ветер', 'wind')),
  ].filter(Boolean);
}
const abilitySlots = { ability0: 0, ability1: 1, hook: 0, helix: 0, spin: 0, freeze: 0, static: 0 };
const effectNames = { bleed: tr('Кровотечение', 'Bleeding'), burn: tr('Ожог', 'Burn'), poison: tr('Яд', 'Poison'), leech: tr('Вампиризм', 'Lifesteal'), regen: tr('Регенерация', 'Regeneration') };
function sourceInfo(base, key) {
  if (key === 'ward' || key === 'chaos') return [SCHOOLS[key].name, emblem(key)];
  const card = TECH[key] || RELIC[key];
  if (card) return [card.name, ic(key)];
  if (key === 'attack') return [tr('Удары', 'Attacks'), '<svg viewBox="0 0 24 24"><path d="M8 14 18 4l3-1-1 4L10 17M5 12l7 7M4 20l4-4"/></svg>'];
  if (key === 'sky') return [tr('Молния с неба', 'Sky lightning'), esv('storm')];
  if (key === 'heat' || key === 'moon') return [key === 'heat' ? tr('Жара', 'Heat') : EVENTS.moon.name, esv(key)];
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
  const labels = spectating ? fighters.flatMap(f => [`${tr('Урон', 'Damage')} · ${f.base.name}`, `${tr('Лечение', 'Healing')} · ${f.base.name}`]) :
    [tr('Ваш урон', 'Your damage'), tr('Ваше лечение', 'Your healing'), tr('Урон врага', 'Enemy damage'), tr('Лечение врага', 'Enemy healing')];
  const title = previous ? tr('Прошлый бой', 'Last fight') : tr('Текущий бой', 'Current fight');
  panel.innerHTML = `${previous && fighters.length > 1 ? `<small>${title} · ${fighters[1].base.name}</small>` : ''}<header>${fighters.length === 1 ? tr('Урон · прошлый бой', 'Damage · last fight') :
    `<button class="meter-trigger" popovertarget="meter-menu" title="${title}: ${tr('урон и лечение', 'damage and healing')}"></button>
     <div class="meter-menu" id="meter-menu" popover role="group" aria-label="${title}: ${tr('урон и лечение', 'damage and healing')}">${labels.map((text, i) =>
       `<button><svg aria-hidden="true" viewBox="0 0 24 24">${i % 2 ? '<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/>' : '<path d="M8 14 18 4l3-1-1 4L10 17M5 12l7 7M4 20l4-4"/>'}</svg>${text}</button>`
     ).join('')}</div>`}
    <b></b></header><div class="meter-list" tabindex="0" aria-label="${title}: ${tr('источники', 'sources')}"></div>`;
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
    ).join('') || (healing ? tr('Нет лечения', 'No healing') : tr('Нет урона', 'No damage'));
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
          button.querySelector('.duel-state').textContent = d.a ? tr('Бой окончен', 'Fight over') : tr('К итогам', 'Results');
        });
      }
    });
  }
  if (screen !== 'fight' || !fight || !hud) return; fight.f.forEach((f, i) => { const H = hud[i], on = !fight.over && stage.head2?.(i, FP); H.f.style.opacity = on ? 1 : 0; if (on) FP.y = Math.max(FP.y, innerHeight < 520 ? 74 : 122); if (on) H.f.style.transform = `translate(${FP.x}px,${FP.y}px)`; }); if ((hudT += dt) < .05) return; hudT = 0;
  fight.f.forEach((f, i) => { const H = hud[i], x = Math.max(0, f.hp / f.max); H.h.style.transform = H.d.style.transform = H.fh.style.transform = `scaleX(${x})`; H.s.style.transform = `scaleX(${Math.min(1, (f.shieldS + (f.wardS || 0)) / f.max)})`; H.e.style.transform = H.fe.style.transform = `scaleX(${Math.min(1, f.energy / 100)})`; H.n.textContent = `${Math.ceil(Math.max(0, f.hp))} / ${Math.round(f.max)}`; const v = STAT(f).map(a => `<span style="--c:${a[0]}">${a[1]}${a[2] ? ' ' + Math.round(a[2]) : ''}</span>`).join(''); if (v !== H.v) H.st.innerHTML = H.v = v; });
  const t = ui.querySelector('.tm'), q = Math.floor(fight.time); t.firstChild.textContent = `0:${String(q).padStart(2, '0')}`; if (q > 59) t.firstChild.textContent = `${Math.floor(q / 60)}:${String(q % 60).padStart(2, '0')}`; t.lastChild.textContent = fight.time > fight.heat ? tr('жара', 'heat') : '';
  const me = fight.f[0], low = !fight.over && me.hp / me.max < .28, hot = !fight.over && Math.min(...fight.f.map(f => f.hp / f.max)) < .35; $('#vig').classList.toggle('on', low); if (hot && !tense && !g.trial) { tense = 1; audio.music(3); }
  const { stats, ownFight } = hud[0];
  const strip = statStrip(...ownFight.f);
  if (hud[0].lastStats !== strip) {
    stats.innerHTML = strip;
    hud[0].lastStats = strip;
  }
  hud[0].updateMeter();
  if (phone.matches || shortScreen.matches) {
    const [damage, healing] = hud[0].totals;
    const dealt = String(Math.round(me.damageTotal)), healed = String(Math.round(me.healed));
    if (damage.textContent !== dealt) damage.textContent = dealt;
    if (healing.textContent !== healed) healing.textContent = healed;
  }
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
  $('.fight-totals')?.remove();
  g.last.combat = F.f.map(({ base, dealt, healing }) => ({ id: base.id, dealt, healing }));
  keep(); save();
  const i = r.inc, bet = r.bet, out = r.res.filter(x => g.players[x.id].life <= 0 && x.d > 0 && x.id).map(x => g.players[x.id].name);
  const sides = F.f.map(f => combatStats(f, 'dealt'));
  const heals = F.f.map(f => combatStats(f, 'healing'));
  const maxTotal = Math.max(...sides.map(s => s.total)) || 1;
  const meter = (v, max) => `<div class="recap-meter" aria-hidden="true"><i style="width:${100 * v / max}%"></i></div>`;
  const seconds = F.time.toLocaleString(language, { maximumFractionDigits: 1 });
  const summary = ({ f, total }, side) => `<div class="recap-side">
    <div class="recap-name">${pt(f.base.id)}<div><small>${side ? tr('Соперник', 'Opponent') : tr('Вы', 'You')}</small><b>${f.base.name}</b></div></div>
    <div class="recap-total">${tr('Урон', 'Damage')} <strong>${Math.round(total)}</strong></div>${meter(total, maxTotal)}
  </div>`;
  const stat = (label, value) => `<div class="recap-stat"><b>${value(sides[0])}</b><span>${label}</span><b>${value(sides[1])}</b></div>`;
  const breakdown = (pair, empty) => {
    const max = Math.max(...pair.map(s => s.sources[0]?.[1] || 0)) || 1;
    return pair.map(({ f, sources, total }) => `<div class="recap-side" role="group" aria-label="${f.base.name}">${sources.map(([k, v]) =>
      sourceRow(f.base, k, v, total) + meter(v, max)
    ).join('') || empty}</div>`).join('');
  };
  const result = wasTrial
    ? (w ? `${tr('Испытание пройдено', 'Trial won')}.` : `${tr('Испытание не пройдено. Здоровье не потеряно', 'Trial lost. No HP lost')}.`)
    : (w ? `${tr('Соперник повержен', 'Opponent defeated')}.` : `${tr('Вы теряете', 'You lose')} ${me.d} ${tr('здоровья. Осталось', 'HP. Remaining')} ${g.me.life}.`);
  open(`<div class="recap">
    <div class="recap-heading"><h2 class="${w ? 'win' : 'los'}">${w ? tr('Победа', 'Victory') : tr('Поражение', 'Defeat')}</h2><span>${tr('Бой', 'Battle')} · ${seconds} ${tr('с', 's')}</span></div>
    <p class="lead">${result}${r.rev ? ` ${tr('Реванш взят', 'Revenge')}!` : ''}${w && g.me.streak >= 3 ? ` ${tr('Серия', 'Streak')}: ${g.me.streak} ${pl(g.me.streak, tr('победа', 'win'), tr('победы', 'wins'), tr('побед', 'wins'))} ${tr('подряд', 'in a row')}.` : ''}${out.length ? ` ${tr('Выбывают', 'Eliminated')}: ${out.join(', ')}.` : ''}</p>
    <div class="recap-pair">${sides.map(summary).join('')}</div>
    <div class="recap-stats">
      ${stat(tr('Урон в секунду', 'Damage per second'), ({ total }) => F.time ? Math.round(total / F.time) : 0)}
      ${stat(tr('Лечение', 'Healing'), ({ f }) => Math.round(f.healed))}
      ${stat(tr('Здоровье', 'Health'), ({ f }) => `${Math.ceil(f.hp)} / ${Math.round(f.max)}`)}
    </div>
    <h3>${tr('Источники урона', 'Damage sources')}</h3>
    <div class="recap-pair">${breakdown(sides, tr('Нет урона', 'No damage'))}</div>
    <h3>${tr('Источники лечения', 'Healing sources')}</h3>
    <div class="recap-pair">${breakdown(heals, tr('Нет лечения', 'No healing'))}</div>
    <p class="recap-note">${tr('Проценты — доля в уроне или лечении бойца. Учтены урон по щитам и только восстановленное здоровье', 'Percentages show each source’s share of damage or healing. Damage includes shields. Healing counts only HP restored')}.</p>
    ${g.over ? '' : `<div class="sum"><span>${tr('Доход', 'Income')} <b class="g">${i.base}</b></span>${w ? `<span>${tr('За победу', 'Victory')} <b class="g">${1 + (ev === 'gold' ? 4 : ev === 'feud' ? 3 : 0)}</b></span>` : ''}${r.rev ? `<span>${tr('Реванш', 'Revenge')} <b class="g">2</b></span>` : ''}${me.pity ? `<span>${tr('Утешение', 'Consolation')} <b class="g">${me.pity}</b></span>` : ''}${i.interest ? `<span>${tr('Процент', 'Interest')} <b class="g">${i.interest}</b></span>` : ''}${i.streak ? `<span>${tr('Серия', 'Streak')} <b class="g">${i.streak}</b></span>` : ''}${i.relic ? `<span>${tr('Монета', 'Coin')} <b class="g">${i.relic}</b></span>` : ''}${bet ? `<span>${bet.won ? `${tr('Ставка сыграла', 'Bet won')} <b class="g">${bet.pay}</b>` : tr('Ставка не сыграла', 'Bet lost')}</span>` : ''}</div>`}
    <div class="end"><button class="b go" data-a="${g.over ? 'final' : 'next'}">${g.over ? tr('К итогам', 'Results') : tr('Дальше', 'Continue')}</button></div>
  </div>`, true);
}
function final() {
  stopShopClock();
  const n = g.place, best = store.get('best', 9), r = g.fin, L = LEAGUES[r.lg], up = r.lg > r.lg0, dl = r.lp - r.lp0, top = r.lg === LEAGUES.length - 1, k = top ? 1 : (r.lp % STEP) / STEP, T = Object.entries(g.me.techs), f = FIGHTER[g.me.fighter]; if (n < best) store.set('best', n); store.del('run'); if (up || r.m.l > r.m0.l || r.ach.length) audio.play('level');
  open(`<h2 class="${n <= 4 ? 'win' : ''}">${n === 1 ? tr('Вы чемпион арены', 'Arena champion') : `${tr(`${n}-е место`, `Place: ${n}`)}`}</h2><p class="lead">${up ? `${tr('Новая лига', 'New league')}: <b style="color:${L.c}">${L.name}</b>. ${tr('Соперники станут умнее', 'Opponents will be smarter')}. ` : n === 1 ? `${tr('Семь соперников пали', 'All seven opponents defeated')}. ` : n <= 4 ? `${tr('Достойный результат', 'Well played')}. ` : `${tr('Попробуйте другие таланты или героя, который сильнее против этих соперников', 'Try different talents or a hero who counters these opponents')}. `}${tr('Раундов', 'Rounds')}: ${g.last?.round ?? g.round - 1}, ${tr('побед', 'wins')}: ${g.me.wins}. ${tr('Лучшее место', 'Best finish')}: ${Math.min(best, n)}.</p>
  <div class="pgr" style="--h:${L.c}"><span><b>${L.name}</b><em class="${dl < 0 ? 'mi' : ''}">${dl > 0 ? '+' : ''}${dl}</em></span>${bar('gd', k, top ? `${r.lp}` : `${r.lp % STEP} / ${STEP}`)}</div>
  <div class="pgr" style="--h:${f.c}"><span><b>${f.name}: ${tr('мастерство', 'mastery')} ${r.m.l}</b><em>+${r.gain + r.ach.length * ACH_XP}</em></span>${bar('gd', r.m.need ? r.m.xp / r.m.need : 1, r.m.need ? `${r.m.xp} / ${r.m.need}` : tr('предел', 'cap'))}</div>${r.m.l > r.m0.l ? Array.from({ length: r.m.l - r.m0.l }, (_, i) => PERKS[r.m0.l + 1 + i]).filter(Boolean).map(t => `<p class="perk">${tr('Открыто', 'Unlocked')}: ${t}.</p>`).join('') : ''}
  ${r.ach.length ? `<h3>${tr('Новые достижения', 'New achievements')}</h3>${r.ach.map(x => `<div class="ach on"><b>${x.name}</b><span>${x.d}</span></div>`).join('')}` : ''}<div class="inv fin">${T.map(([id, l]) => ic(id, l, '', SCHOOLS[TECH[id].school].color)).join('')}</div><div class="end"><button class="b" data-a="menu">${tr('Сменить героя', 'Change hero')}</button><button class="b go" data-a="again">${tr('Ещё матч', 'Play again')}</button></div>`, true);
}
function profw() {
  const lg = leagueOf(prof.lp), L = LEAGUES[lg], got = ACH.filter(x => prof.a[x.id]).length, hs = Object.entries(prof.h).filter(([k]) => FIGHTER[k]).sort((a, b) => b[1] - a[1]), last = lg === LEAGUES.length - 1;
  open(`<div class="lgs">${LEAGUES.map(x => `<span class="${x.i === lg ? 'on' : x.i < lg ? 'was' : ''}" style="--c:${x.c}"><i></i>${x.name}</span>`).join('')}</div><div class="pgr" style="--h:${L.c}"><span><b>${L.name}</b></span>${bar('gd', last ? 1 : (prof.lp % STEP) / STEP, last ? `${prof.lp}` : `${prof.lp % STEP} / ${STEP}`)}</div><p>${tr('Места с 1-го по 4-е поднимают в лиге, с 5-го по 8-е опускают. Из взятой лиги не выпадают, но соперники в ней сильнее', 'Finishing in the top four earns league points. The bottom four lose points. You cannot drop a league, but opponents get stronger as you climb')}.</p>
  <div class="nums"><span><b>${prof.games}</b>${tr('матчей', 'matches')}</span><span><b>${prof.first}</b>${tr('первых мест', 'first places')}</span><span><b>${prof.wins}</b>${tr('побед в боях', 'fights won')}</span><span><b>${prof.parry}</b>${tr('отражено', 'parries')}</span></div>
  ${hs.length ? `<h3>${tr('Мастерство героев', 'Hero mastery')}</h3>${hs.map(([k, x]) => { const m = mastery(x); return `<div class="li ms">${pt(k)}<div class="pgr" style="--h:${FIGHTER[k].c}"><span><b>${FIGHTER[k].name}, ${m.l}</b></span>${bar('gd', m.need ? m.xp / m.need : 1, m.need ? `${m.xp} / ${m.need}` : tr('предел', 'cap'))}</div></div>`; }).join('')}` : ''}<h3>${tr('Что даёт мастерство', 'Mastery rewards')}</h3>${Object.entries(PERKS).map(([l, t]) => `<div class="li"><b class="tn">${l}</b><p>${t[0].toUpperCase() + t.slice(1)}</p><span></span></div>`).join('')}
  <h3>${tr('Достижения', 'Achievements')}: ${got} ${tr('из', 'of')} ${ACH.length}</h3><div class="achs">${ACH.map(x => `<div class="ach ${prof.a[x.id] ? 'on' : ''}"><b>${x.name}</b><span>${x.d}</span>${prof.a[x.id] || x.n < 2 ? '' : `<em>${Math.min(x.n, x.f(prof))} / ${x.n}</em>`}</div>`).join('')}</div>${endb}`);
}
// ---------- окна
function open(h, lock) { modal.classList.toggle('in', modal.hidden); modal.innerHTML = `<div class="box" role="dialog" aria-modal="true">${lock ? '' : `<i class="grab"></i><button class="x" data-a="close" aria-label="${tr('Закрыть', 'Close')}">${svg.x}</button>`}${h}</div>`; modal.dataset.lock = lock ? 1 : ''; modal.hidden = false; (modal.querySelector('.end .go') || modal.querySelector('.end .b:last-child') || modal.querySelector('button'))?.focus({ preventScroll: true }); }
const close = () => {
  modal.hidden = true;
  if (screen === 'prep' && !g.shopEndsAt) queueMicrotask(updateShopClock);
}; const endb = '';
function herow() {
  const p = g?.me, f = FIGHTER[p?.fighter || sel];
  open(`<div class="li hd">${pt(f.id)}<div><h2>${f.name}</h2><p>${f.title}. ${f.role}</p></div></div>
    ${[0, 1, 2].map(i => { const a = abil(f, i, p?.tal); return `<div class="li">${ic(f.id + i, 0, i === 2 ? 'ult' : '')}<p><b>${a.name}.</b> ${a.d}</p></div>`; }).join('')}
    ${abilityBond(f, p)}
    <h3>${tr('Сильное и слабое', 'Strengths and weaknesses')}</h3>${vsw(f)}<h3>${tr('Показатели', 'Stats')}</h3>${stats(f)}`);
}
function abilw(i) {
  const f = FIGHTER[g ? g.me.fighter : sel], a = abil(f, +i, g?.me.tal);
  open(`<div class="li hd">${ic(f.id + i, 0, i == 2 ? 'ult' : '')}<div><h2>${a.name}</h2><p>${i == 2 ? tr('Коронный приём, 100 энергии', 'Ultimate, 100 energy') : tr('Способность героя', 'Hero ability')}</p></div></div>
    <p class="lead">${a.d}</p>${abilityBond(f, g?.me, +i)}
    ${i == 2 ? `<div class="li">${ic(f.id + 2, 0, 'ult aw')}<p><b style="color:#ffe7a8">${tr('Пробуждение', 'Awakening')}: ${f.aw.name}.</b> ${nb(f.aw.d)}${g?.me.aw ? ` ${tr('Уже действует', 'Already active')}.` : ` ${tr('Ранг', 'Rank')} ${AWAKE_RANK}, ${AWAKE_COST} ${tr('золота, в дереве талантов', 'gold in the talent tree')}.`}</p><span></span></div>` : ''}${endb}`);
}
function tree() { const f = FIGHTER[g ? g.me.fighter : sel], t = g?.me.tal || [], fk = g ? g.fork(g.me) : -1, row = i => { const o = c => { const T = f.tal[i][c], st = t[i] === c ? 'on' : t[i] != null ? 'off' : fk === i ? 'can' : ''; return `<button class="${st}" ${fk === i ? `data-a="tal:${i}${c}"` : 'tabindex="-1"'}><b>${T.name}</b><p>${T.d}</p></button>`; }; return `<div class="tr">${o(0)}<span class="n ${g && g.me.rank >= TALENT_RANKS[i] ? 'on' : ''}">${TALENT_RANKS[i]}</span>${o(1)}</div>`; };
  open(`<div class="li hd">${pt(f.id)}<div><h2>${fk >= 0 ? tr('Выберите талант', 'Choose a talent') : tr('Дерево талантов', 'Talent tree')}</h2><p>${f.name}. ${tr('Развилки открываются на рангах', 'Choices unlock at ranks')} ${TALENT_RANKS.join(', ')}</p></div></div><div class="treeb"><button class="aw ${g?.me.aw ? 'on' : g?.canWake(g.me) ? 'can' : ''}" ${g && g.canWake(g.me) ? 'data-a="wake"' : 'tabindex="-1"'}>${ic(f.id + 2, 0, 'ult aw')}<span><b>${tr('Пробуждение', 'Awakening')}: ${f.aw.name}</b><p>${nb(f.aw.d)}</p></span>${g?.me.aw ? '' : `<em>${g && g.canWake(g.me) ? `<span class="g">${AWAKE_COST}</span>` : `${tr('ранг', 'rank')} ${AWAKE_RANK}`}</em>`}</button><div class="cap"><span>${tr('Закрыть слабость', 'Cover a weakness')}</span><span>${tr('Усилить сильное', 'Build on a strength')}</span></div>${[2, 1, 0].map(row).join('')}</div>${fk >= 0 ? `<div class="end"><button class="b" data-a="close">${tr('Решить позже', 'Decide later')}</button></div>` : ''}`); }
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
    : `<th>${tr('Урон при', 'Win')}<br>${tr('победе', 'damage')}</th><th>${tr('П / Пор', 'W / L')}.</th><th>${tr('Серия', 'Streak')}</th><th>${tr('Золото', 'Gold')}<br>${tr('сейчас / всего', 'now / total')}</th><th>${tr('Таланты', 'Talents')}</th><th>${tr('Ведущие школы', 'Top schools')}</th><th>${tr('Приёмы', 'Spells')}</th><th>${tr('Реликвии', 'Relics')}</th><th>${tr('Пробуждение', 'Awakening')}</th>`;
  const rows = order.map(p => {
    const f = FIGHTER[p.fighter];
    const hero = `<th scope="row"><button data-a="scout:${p.id}" title="${tr('Подробнее', 'Details')}: ${f.name}">
      <strong>${p.life}</strong>${pt(f.id)}<span>${p.name}<small>${f.name} · ${tr('ур', 'lv')}. ${p.rank}</small></span></button></th>`;
    const top = g.sch.filter(s => p.schoolPoints[s]).sort((a, b) => p.schoolPoints[b] - p.schoolPoints[a]).slice(0, 3);
    const talents = p.tal.map((c, i) => c == null ? '' : f.tal[i][c].name).filter(Boolean);
    const learned = Object.keys(p.techs);
    const cells = schools
      ? keys.map(s => `<td class="${g.sch.includes(s) ? '' : 'inactive'}">${p.schoolPoints[s] || '–'}</td>`).join('')
      : `<td>${winHit(p)}</td><td>${p.wins} / ${p.losses ?? '–'}</td><td class="${p.streak > 0 ? 'win' : 'los'}">${p.streak > 0 ? '+' : ''}${p.streak || '–'}</td>
        <td><span class="g">${p.gold}</span> / ${p.partialGold ? '≥' : ''}${p.earned}</td>
        <td><button class="stat-tree" data-a="scout:${p.id}" title="${talents.join(' · ') || tr('Нет талантов', 'No talents')}">${svg.tree}${talents.length}</button></td>
        <td><div class="stat-strip">${top.map(s => `<span title="${SCHOOLS[s].name}">${emblem(s)}${p.schoolPoints[s]}</span>`).join('') || '–'}</div></td>
        <td title="${tr('Активные / изученные', 'Active / learned')}">${learned.filter(id => inMatch(TECH[id])).length} / ${learned.length}</td>
        <td><div class="stat-strip">${p.relics.map(id => overviewRelic(p, id)).join('') || '–'}</div></td>
        <td>${p.aw ? tr('Да', 'Yes') : '–'}</td>`;
    return `<tr class="${!p.id ? 'self' : ''} ${p.life ? '' : 'out'}">${hero}${cells}</tr>`;
  }).join('');
  open(`<section class="overview"><h2>${tr('Статистика · раунд', 'Stats · round')} ${g.round}</h2>
    <div class="sg"><button class="b ${schools ? '' : 'on'}" data-a="overview:summary">${tr('Обзор', 'Overview')}</button><button class="b ${schools ? 'on' : ''}" data-a="overview:schools">${tr('Школы', 'Schools')}</button></div>
    <div class="stat-scroll" tabindex="0"><table aria-label="${tr('Статистика игроков', 'Player stats')}"><thead><tr><th>${tr('Игрок / герой', 'Player / hero')}</th>${headings}</tr></thead><tbody>${rows}</tbody></table></div>
    <p>${schools ? `${tr('Серым отмечены школы, закрытые на весь матч', 'Gray schools are banned for the whole match')}.` : `${tr('Победы / поражения · Серия побед (+) или поражений', 'Wins / losses · Win (+) or loss streak')} (−) · ${tr('Приёмы: активные / изученные. Золото включает стартовый запас, без перепродаж', 'Spells: active / learned. Gold includes starting funds but excludes resales')}.`}
    ${g.players.some(p => p.partialGold) && !schools ? `≥ — ${tr('в старом сохранении учтена только часть дохода', 'older save: only part of your income was recorded')}.` : ''}</p></section>`);
}
function bans() {
  const schools = Object.keys(SCHOOLS).filter(s => !g.sch.includes(s));
  const paused = Object.keys(g.me.techs).filter(id => !inMatch(TECH[id]));
  open(`<h2>${tr('Баны на весь матч', 'Match bans')}</h2><p class="lead">${BAN_RULE}</p>${schools.map(s => {
    const heroes = FIGHTERS.filter(f => f.love[0] === s).map(f => f.name);
    return `<div class="li">${emblem(s)}<b>${SCHOOLS[s].name}</b><span>${heroes.join(', ') || '—'}</span></div>`;
  }).join('')}${paused.length ? `<h3>${tr('Не действуют в этом матче', 'Unavailable this match')}</h3>` : ''}
  ${paused.map(id => `<button class="b" data-a="tech:${id}">${ic(id)}${TECH[id].name}</button>`).join('')}${endb}`);
}
function repick() {
  const prev = FIGHTER[g.repick];
  open(`<h2>${tr('Смена героя · раунд', 'Change hero · round')} ${g.round}</h2><p class="lead">${prev.name} ${tr('недоступен: школа', 'unavailable: school')} «${SCHOOLS[prev.love[0]].name}» ${tr('закрыта. Выберите свободного героя. Ранг, покупки и золото сохраняются', 'is banned. Choose another hero. You keep your rank, purchases and gold')}.</p>
    <div class="replacements">${g.replacements().map(f => `<button class="b" data-a="replace:${f.id}">${pt(f.id)}<span>${f.name}<small>${SCHOOLS[f.love[0]].name}</small></span></button>`).join('')}</div>`, true);
}
function ask() { if (g.repick) repick(); else if (g.landOffer) land(); else if (g.relicOffer) relic(); else if (g.fork(g.me) >= 0) tree(); else return false; return true; }
function land() { open(`<h2>${tr('Голосование за землю', 'Land vote')}</h2><p class="lead">${tr('Земля даёт бонус всем до конца матча. Ваш голос считается за два', 'The land grants everyone a bonus for the whole match. Your vote counts twice')}.</p><div class="rel">${g.landOffer.map(id => `<button data-a="vote:${id}">${ic(LAND[id].i)}<b>${LAND[id].name}</b><p>${nb(LAND[id].d)}</p></button>`).join('')}</div>`, true); }
function voted(o) { const L = LAND[g.land]; open(`<h2>${L.name}</h2><p class="lead">${g.votes[0] === g.land ? `${tr('Победила ваша земля', 'Your land won')}.` : `${tr('Соперники набрали больше голосов', 'Your opponents got more votes')}.`} ${tr('Бонус действует до конца матча', 'The bonus lasts the entire match')}.</p><div class="rel vt">${o.map(id => `<div class="${id === g.land ? 'on' : ''}">${ic(LAND[id].i)}<b>${LAND[id].name}</b><p>${nb(LAND[id].d)}</p><span class="who">${g.votes.map((v, i) => (v === id ? `<span class="${i ? '' : 'me'}">${pt(g.players[i].fighter)}${i ? '' : '<em>×2</em>'}</span>` : '')).join('')}</span></div>`).join('')}</div><div class="end"><button class="b go" data-a="on">${tr('Дальше', 'Continue')}</button></div>`, true); }
function relic() {
  const prompt = g.relicOffer.length === 1 ? `${tr('После поражения доступна одна реликвия. Нажмите, чтобы забрать её', 'After a loss, only one relic is available. Select it to claim it')}.` : `${tr('Выберите одну из трёх реликвий', 'Choose one of three relics')}.`;
  open(`<h2>${tr('Награда', 'Reward')}</h2><p class="lead">${prompt} ${tr('Она останется до конца матча', 'You keep it for the rest of the match')}.</p><div class="rel">${g.relicOffer.map(r => `<button data-a="take:${r}">${ic(r)}<b>${RELIC[r].name} ${TIERN[g.relicK]}</b><p>${relicText(RELIC[r], g.relicK)}</p></button>`).join('')}</div>`, true);
}
function runew() { const r = RUNE[g.me.rune]; if (r) open(`<div class="li hd">${ic(r.i)}<div><h2>${r.name}</h2><p>${tr('Руна, одна покупка за раунд', 'Rune, one purchase per round')}</p></div></div><p class="lead">${nb(r.d)}</p><div class="end"><button class="b go" data-a="rune" ${g.canRune(g.me) ? '' : 'disabled'}>${tr('Купить за', 'Buy for')} ${r.cost}</button></div>`); }
function tech(id) {
  const p = g.me, t = TECH[id], l = p.techs[id];
  const links = t.schools.map(s => `<button class="school-link" data-a="school:${s}">${emblem(s)}${SCHOOLS[s].name} · ${schoolProgress(SCHOOLS[s], p.schoolPoints[s])}</button>`).join(' / ');
  open(`<div class="li">${ic(id, l, '', SCHOOLS[t.school].color)}<div><h2>${t.name}</h2>${links}, ${RARITY[t.r].name.toLowerCase()}</div></div>
    <h3>${tr('Уровни', 'Levels')} · ${l}/${t.max}</h3>${Array.from({ length: t.max }, (_, i) => i + 1).map(k => `<div class="li"><b style="color:${k === l ? 'var(--gold)' : 'var(--dim)'}">${k}</b><p style="${k === l ? 'color:#fff' : ''}">${techText(t, k)}</p><span></span></div>`).join('')}
    <p>${tr('При продаже очки и бонусы школ сохраняются', 'Selling keeps school points and bonuses')}.</p>
    <div class="end"><button class="b" data-a="sell:${id}">${tr('Продать за', 'Sell for')} <span class="g">${g.sellPrice(p, id)}</span></button></div>`);
}
function scout(id) {
  const q = g.players[id], f = FIGHTER[q.fighter], rival = q !== g.me;
  const stats = p => makeFighter(g.build(p), 0);
  const mine = stats(g.me), m = rival ? stats(q) : mine;
  const rows = [['max', tr('Здоровье', 'Health')], ...heroStats.map(([key, label, , , unit]) => [key, label, unit])];
  if (m.healFlat || mine.healFlat) rows.push(['healFlat', tr('Бонус лечения', 'Healing bonus')]);
  if (m.shieldS || mine.shieldS) rows.push(['shieldS', tr('Щит на старте', 'Starting shield')]);
  if (m.barrier || mine.barrier) rows.push(['barrier', tr('Заслон на старте', 'Starting barrier')]);
  if (m.chaos || mine.chaos) rows.push(['chaos', tr('Разлад на старте', 'Starting Chaos')]);
  const comparison = rows.map(([key, label, unit = '']) => {
    const a = statValue(key, mine), b = statValue(key, m), diff = +(a - b).toFixed(2);
    return `<tr><th scope="row">${label}</th><td>${num(a)}${unit}</td>${rival ? `<td>${num(b)}${unit}</td>
      <td class="${diff > 0 ? 'ahead' : diff < 0 ? 'behind' : ''}">${diff ? `${diff > 0 ? '+' : ''}${num(diff)}${unit ? ` ${tr('п.п.', 'pp')}` : ''}` : '＝'}</td>` : ''}</tr>`;
  }).join('');
  const schools = Object.entries(q.schoolPoints).filter(([s]) => g.sch.includes(s)).sort((a, b) => b[1] - a[1]).map(([s, count]) => {
    const S = SCHOOLS[s], tier = schoolTier(s, count), next = S.at[tier];
    return `<div class="scout-school" style="border-color:${S.color}">
      <p><b>${emblem(s)}${S.name} · ${schoolProgress(S, count)} · ${tr('ур', 'lv')}. ${tier}</b> — ${tier ? bonusText(S, tier) : tr('бонус не активен', 'no active bonus')}</p>
      <p>${next ? `${tr('При', 'At')} ${next} ${tr('очк', 'pts')}.: ${bonusText(S, tier + 1)}` : tr('Максимальный бонус', 'Max bonus')}</p></div>`;
  }).join('');
  open(`<div class="li">${pt(q.fighter)}<div><h2>${q.name}</h2><p>${f.name}. ${f.role}. ${tr('Ранг', 'Rank')} ${q.rank}, ${tr('побед', 'wins')} ${q.wins}, ${tr('серия', 'streak')} ${q.streak > 0 ? '+' : ''}${q.streak}</p></div><b class="g">${q.gold}</b></div>
    ${q.life ? `<p>${tr('Урон сопернику при победе', 'Damage to opponent on victory')}: <b>${winHit(q)}</b>. ${g.trial ? tr('В испытании здоровье матча не теряется.', 'Trials cost no match HP.') : tr('Урон определён до начала боя.', 'Damage is fixed before combat.')}</p>` : ''}
    <table class="scout-stats"><thead><tr><th>${tr('До боя', 'Before battle')}</th><th>${tr('Вы', 'You')}</th>${rival ? `<th>${tr('Враг', 'Enemy')}</th><th>${tr('У вас', 'You')} ±</th>` : ''}</tr></thead><tbody>${comparison}</tbody></table>
    ${q.aw ? `<p style="margin:6px 0"><b style="color:#ffe7a8">${tr('Пробуждён', 'Awakened')}: ${f.aw.name}.</b> ${nb(f.aw.d)}</p>` : ''}${vsw(f)}
    ${schools ? `<h3>${tr('Школы', 'Schools')} · ${q.name}</h3>${schools}` : ''}
    <h3>${tr('Способности', 'Abilities')}</h3>${[0, 1, 2].map(i => { const a = abil(f, i, q.tal); return `<div class="li">${ic(f.id + i)}<p><b style="color:#fff">${a.name}.</b> ${a.d}</p><span></span></div>`; }).join('')}
    ${abilityBond(f, q)}
    ${q.tal.some(c => c != null) ? `<h3>${tr('Таланты', 'Talents')}</h3>${q.tal.map((c, i) => c == null ? '' : `<div class="li"><b class="tn">${TALENT_RANKS[i]}</b><p><b style="color:#fff">${f.tal[i][c].name}.</b> ${f.tal[i][c].d}</p><span></span></div>`).join('')}` : ''}
    <h3>${tr('Активные приёмы', 'Active spells')}</h3>${Object.entries(q.techs).filter(([id]) => inMatch(TECH[id])).map(([t, l]) => `<div class="li">${ic(t, l, '', SCHOOLS[TECH[t].school].color)}<p><b style="color:#fff">${TECH[t].name}.</b> ${techText(TECH[t], l)}<br>${schoolLabels(TECH[t])}</p><span></span></div>`).join('') || `<p>${tr('Нет активных приёмов', 'No active spells')}.</p>`}
    ${q.relics.length ? `<h3>${tr('Реликвии', 'Relics')}</h3>${q.relics.map(r => `<div class="li">${ic(r)}<p><b style="color:#fff">${RELIC[r].name}.</b> ${RELIC[r].d}</p><span></span></div>`).join('')}` : ''}${endb}`);
}
function school(s) {
  const S = SCHOOLS[s], p = g?.me;
  const points = p?.schoolPoints[s] || 0, tier = schoolTier(s, points);
  const banned = g && !g.sch.includes(s);
  const learned = screen === 'prep' && (phone.matches || shortScreen.matches) ? schoolSpells(s, p.techs)
    .filter(t => p.techs[t.id] && inMatch(t))
    .map(t => `<button class="b" data-a="tech:${t.id}">${ic(t.id, p.techs[t.id])}${t.name}</button>`).join('') : '';
  const bonuses = S.at.map((a, i) => `<div class="li ${!banned && i + 1 === tier ? 'current-tier' : ''}"><b>${tr('Ур', 'Lv')}. ${i + 1} · ${a} ${tr('очк', 'pts')}.</b><p>${bonusText(S, i + 1)}</p><strong>${banned ? '' : i + 1 === tier ? tr('Активно', 'Active') : i === tier ? `${tr('Ещё', 'Need')} ${a - points}` : ''}</strong></div>`);
  const list = schoolSpells(s, p?.techs).map(t => {
    const lv = p?.techs[t.id], offered = p?.shop.includes(t.id);
    return `<div class="li">${ic(t.id, lv || 0, '', S.color)}<p><b style="color:${RARITY[t.r].color}">${t.name}.</b> ${techText(t, lv || 1)}
      <span class="learned ${lv ? 'known' : ''}">${[lv ? `${tr('Изучено · ур', 'Learned · lv')}. ${lv}/${t.max}` : `${tr('Не изучен · ур', 'Not learned · lv')}. 0/${t.max}`, RARITY[t.r].name, t.schools.length > 1 && schoolLabels(t), !inMatch(t) ? tr('Закрыт в этом матче', 'Banned this match') : tier < RARITY[t.r].unlock && `${tr('С ур. школы', 'From school lv')} ${RARITY[t.r].unlock}`, offered && tr('В лавке', 'In shop')].filter(Boolean).join(' · ')}</span></p>
      <b class="g">${p ? g.cost(p, t.id) : RARITY[t.r].cost}</b></div>`;
  });
  const hero = FIGHTER[p?.fighter || sel];
  open(`<h2>${emblem(s)}${S.name} · ${schoolProgress(S, points)} · ${tr('ур', 'lv')}. ${tier}</h2>
    ${learned ? `<h3>${tr('Изученные приёмы', 'Learned spells')}</h3><div class="school-owned">${learned}</div>` : ''}
    ${hero.love[0] === s ? `<p class="fav">★ ${hero.name} · ${tr('рекомендуемая школа', 'recommended school')}. ${hero.affinity}</p>${abilityBond(hero, banned ? null : p)}` : ''}
    <p class="lead">${schoolNotes[s]}</p><p>${SCHOOL_RULE} ${tr('Действует только старший бонус', 'Only the highest bonus applies')}.${g && !g.sch.includes(s) ? ` ${tr('Школа закрыта до конца матча', 'Banned for the rest of the match')}.` : ''}</p>${bonuses.join('')}<h3>${tr('Приёмы школы', 'School spells')} · ${list.length}</h3>${list.join('')}`);
}
let bs = 0, bn = 1; function bet() { if (g.bet) { const q = g.players[g.feature[g.bet.side]]; open(`<h2>${tr('Ставка сделана', 'Bet placed')}</h2><p>${g.bet.sum} ${tr('на бойца', 'on')} ${q.name}, ${tr('коэффициент', 'odds')} ${num(g.bet.k)}. ${tr('Итог узнаете после своего боя', 'Results appear after your fight')}.</p>${endb}`); return; } const o = g.odds(), mx = g.maxBet(); bn = Math.max(1, Math.min(bn, mx)); open(`<h2>${tr('Ставки', 'Bets')}</h2><p class="lead">${tr('Пока вы дерётесь, на соседней арене идёт этот бой. Можно поставить до', 'This fight happens alongside yours. Bet up to')} ${g.maxBet()}.</p><div class="rel" style="grid-template-columns:1fr 1fr">${g.feature.map((id, i) => { const q = g.players[id]; return `<button data-a="side:${i}" class="${bs === i ? 'on' : ''}">${pt(q.fighter)}<b>${q.name}</b><p>${FIGHTER[q.fighter].name}, ${tr('выплата', 'payout')} ×${num(o[i])}</p></button>`; }).join('')}</div>${mx < 1 ? `<p style="margin-top:12px">${tr('Не хватает золота', 'Not enough gold')}.</p>` : `<label class="row" style="margin-top:12px"><span>${tr('Сумма', 'Amount')}: <b class="g" id="bv">${bn}</b></span><input id="bn" type="range" min="1" max="${mx}" value="${bn}"></label>`}<div class="end"><button class="b go" data-a="putbet" ${mx < 1 ? 'disabled' : ''}>${tr('Поставить', 'Place bet')}</button></div>`); }
const RULES = Object.fromEntries([[tr('Герой', 'Hero'), `${tr('У каждого две способности, коронный приём, сильная сторона и слабость. Коронный приём срабатывает, когда копится энергия', 'Each hero has two abilities, an ultimate, a strength and a weakness. The ultimate triggers at full energy')}.`], [tr('Таланты', 'Talents'), `${tr('На рангах 2, 4 и 6 выбирайте: закрыть слабость или усилить сильное', 'At ranks 2, 4 and 6, cover a weakness or build on a strength')}.`], [tr('Пробуждение', 'Awakening'), `${tr('С ранга', 'From rank')} ${AWAKE_RANK} ${tr('за', 'for')} ${AWAKE_COST} ${tr('золота усиливает коронный приём героя. Покупается в дереве талантов', 'gold to upgrade your ultimate in the talent tree')}.`], [tr('Порывы', 'Instincts'), `${tr('Герой применяет их в бою сам. Щит под коронный приём врага отражает его, Ярость ускоряет удары, Воля приближает свой коронный приём', 'Heroes use these automatically. Guard parries an incoming ultimate, Rage speeds up attacks and Will brings your ultimate closer')}.`], [tr('События', 'Events'), `${tr('С третьего раунда бой может пройти под кровавой луной, в грозу или тумане. Событие видно до боя', 'Starting in round three, fights may take place under a blood moon, in a storm or in fog. Check the event before battle')}.`], [tr('Лига', 'League'), `${tr('Место в матче двигает вас по лигам. Опыт героя открывает ему награды', 'Your final placement affects league progress. Hero XP unlocks rewards')}.`],
  [tr('Приёмы', 'Spells'), `${tr('Повторная покупка повышает уровень приёма. Максимум', 'Buying a duplicate levels up the spell. Maximum')}: ${Object.values(RARITY).map(r => `${r.name.toLowerCase()} — ${r.max}`).join(', ')}. ${tr('Золотая карта даёт сразу два уровня в пределах максимума. У двойного приёма один общий уровень', 'Golden cards grant two levels up to the cap. Dual-school spells share one level')}.`],
  [tr('Школы', 'Schools'), `${BAN_RULE} ${SCHOOL_RULE} ${tr('Уровни школы открываются на 1, 4, 10, 20 и 40 очках. Звездой отмечена любимая школа героя. Дробь показывает очки и ближайший порог', 'School bonuses unlock at 1, 4, 10, 20 and 40 points. A star marks your hero’s favorite school. The counter shows points and the next threshold')}.`],
  [tr('Земля', 'Land'), `${tr('Перед первым раундом все голосуют за бонус на весь матч. Ваш голос считается за два', 'Before round one, everyone votes on a match bonus. Your vote counts twice')}.`], [tr('Руны', 'Runes'), `${tr('Иногда появляются в лавке после обновления. Дают небольшую помощь, одна покупка за раунд', 'Sometimes appear after a shop refresh. Buy one per round for a small boost')}.`], [tr('Ранг', 'Rank'), `${tr('Открывает таланты и пробуждение. Число изученных приёмов не ограничено. Растёт сам и за золото', 'Unlocks talents and Awakening. There is no spell limit. Rank increases over time or by spending gold')}.`], [tr('Золото', 'Gold'), `${tr('За каждые 10 накопленных — плюс 1 в раунд, до 5. Серии побед и поражений тоже приносят золото', 'Earn 1 gold per round for every 10 saved, up to 5. Win and loss streaks also grant gold')}.`],
  [tr('Поражение', 'Defeat'), `${tr('Базовая потеря здоровья по рангам', 'Base match HP lost at ranks')} 1–${MAX_RANK}: ${Array.from({ length: MAX_RANK }, (_, i) => baseLoss(i + 1)).join(', ')}. ${tr('Урон определён до боя с учётом земли, события и предела по рангу. За поражение вы получаете до 4 золота. При нуле здоровья вы выбываете. Победа над тем, кто вас бил, — реванш и 2 золота.', 'Damage is fixed before combat, including land and event bonuses up to the rank cap. A loss grants up to 4 gold. At zero HP you are eliminated. Defeating a previous victor earns revenge and 2 gold.')}`],
  [tr('Испытания', 'Trials'), `${tr('В раундах 1, 2, 7 и 13 вы сражаетесь с чудовищами без потери здоровья матча. После раундов 2, 7 и 13 за победу можно выбрать одну из трёх реликвий, за поражение доступна только одна', 'Fight monsters in rounds 1, 2, 7 and 13 without risking match HP. After rounds 2, 7 and 13, choose from three relics on a win or take one fixed relic on a loss')}.`], [tr('Жара', 'Heat'), `${tr('После', 'After')} ${HEAT_AT}${tr('-й секунды боя арена жжёт обоих всё сильнее, лечение слабеет', ' seconds, the arena deals increasing damage to both fighters and healing weakens')}.`]]), RG = [[tr('Бой', 'Battle'), [tr('Герой', 'Hero'), tr('Порывы', 'Instincts'), tr('События', 'Events'), tr('Жара', 'Heat')]], [tr('Сборка', 'Build'), [tr('Приёмы', 'Spells'), tr('Школы', 'Schools'), tr('Таланты', 'Talents'), tr('Пробуждение', 'Awakening'), tr('Ранг', 'Rank'), tr('Руны', 'Runes')]], [tr('Матч', 'Match'), [tr('Золото', 'Gold'), tr('Поражение', 'Defeat'), tr('Испытания', 'Trials'), tr('Земля', 'Land'), tr('Лига', 'League')]]];
function help(first) { if (first) { open(`<h2>${tr('Три вещи перед боем', 'Before your first fight')}</h2><p class="lead">${tr('Восемь героев, один победитель. Герои дерутся сами', 'Eight heroes, one winner. Heroes fight automatically')}.</p><div class="li">${ic(g.me.shop.find(Boolean))}<p><b style="color:#fff">${tr('Собирайте приёмы', 'Collect spells')}.</b> ${tr('Одинаковые поднимают уровень, приёмы одной школы дают бонус', 'Duplicates level up spells. Spells from the same school unlock bonuses')}.</p><span></span></div><div class="li"><span class="ti">${svg.tree}</span><p><b style="color:#fff">${tr('Изучите соперника', 'Scout opponents')}.</b> ${tr('Нажмите на его портрет перед боем, чтобы сравнить характеристики и приёмы', 'Select a portrait before battle to compare stats and spells')}.</p><span></span></div><div class="li"><span class="ti">${svg.tree}</span><p><b style="color:#fff">${tr('Выбирайте таланты', 'Choose talents')}.</b> ${tr('На рангах 2, 4 и 6 можно закрыть слабость героя или усилить сильное', 'At ranks 2, 4 and 6, cover a weakness or build on a strength')}.</p><span></span></div><div class="end"><button class="b" data-a="help">${tr('Все правила', 'All rules')}</button><button class="b go" data-a="close">${tr('Понятно', 'Got it')}</button></div>`); return; } open(`<h2>${tr('Правила', 'Rules')}</h2><p class="lead">${tr('Восемь героев, один победитель. Герои дерутся сами. В бою можно переключаться между дуэлями в меню «Смотреть». Ваш бой продолжится', 'Eight heroes, one winner. Heroes fight automatically. Switch duels in the Watch menu without interrupting your own fight')}.</p>${RG.map(([n, L], i) => `<details ${i ? '' : 'open'}><summary>${n}</summary>${L.map(a => `<div class="li"><b>${a}</b><p>${RULES[a]}</p></div>`).join('')}</details>`).join('')}<h3>${tr('Школы', 'Schools')}</h3><div class="seg">${Object.entries(SCHOOLS).map(([k, s]) => `<button class="b" data-a="school:${k}" style="color:color-mix(in srgb,${s.color} 65%,#fff)">${s.name}</button>`).join('')}</div>`); }
function opts() { open(`<h2>${tr('Настройки', 'Settings')}</h2>${languageOptions}<h3>${tr('Графика', 'Graphics')}</h3><div class="sg">${[['low', tr('Простая', 'Low')], ['mid', tr('Средняя', 'Medium')], ['high', tr('Высокая', 'High')]].map(([k, n]) => `<button class="b ${stage.quality === k ? 'on' : ''}" data-a="q:${k}">${n}</button>`).join('')}</div><h3>${tr('Кровь', 'Blood')}</h3><div class="sg"><button class="b ${opt.blood ? 'on' : ''}" data-a="blood:1">${tr('Показывать', 'Show')}</button><button class="b ${opt.blood ? '' : 'on'}" data-a="blood:0">${tr('Скрыть', 'Hide')}</button></div><h3>${tr('Звук', 'Sound')}</h3><label class="row"><span>${tr('Эффекты', 'Effects')}</span><input id="vs" type="range" min="0" max="1" step=".05" value="${opt.sfx}"></label><label class="row"><span>${tr('Музыка', 'Music')}</span><input id="vm" type="range" min="0" max="1" step=".05" value="${opt.music}"></label><div class="end">${g && screen === 'prep' ? `<button class="b" data-a="quit">${tr('Сдаться и выйти', 'Forfeit and exit')}</button>` : ''}<button class="b" data-a="help">${tr('Правила', 'Rules')}</button></div>`); }
modal.addEventListener('input', e => { const v = +e.target.value; if (e.target.id === 'bn') { bn = v; $('#bv').textContent = v; } if (e.target.id === 'vs') { opt.sfx = audio.vol.sfx = v; } if (e.target.id === 'vm') { opt.music = audio.vol.music = v; } audio.apply(); store.set('opt', opt); });
// ---------- действия
function purchased(id, bonusCard = false, cube = false) {
  const t = TECH[id], level = g.me.techs[id];
  const gain = RARITY[t.r].points * (bonusCard ? 2 : 1);
  fresh = id;
  const messages = cube ? [`${RARITY[t.r].name} · ${t.name} · ${tr('ур', 'lv')}. ${level}/${t.max}`] : [];
  for (const s of t.schools) {
    const S = SCHOOLS[s], points = g.me.schoolPoints[s], tier = schoolTier(s, points);
    if (tier > schoolTier(s, points - gain)) messages.push(`${S.name} · ${tr('ур', 'lv')}. ${tier} · ${bonusText(S, tier)}`);
  }
  if (messages.length) toast(messages.join(' — '));
  audio.play(bonusCard ? 'lux' : level > 1 ? 'up' : 'buy');
  redraw();
}
const redraw = () => { drawPrep(); save(); }; const A = {
  panel: () => {
    const button = $('.mobile-panel');
    button.setAttribute('aria-expanded', button.getAttribute('aria-expanded') !== 'true');
    pads();
  },
  offer: i => phone.matches || shortScreen.matches ? offer(g.me, g.me.shop[i], +i, true) : A.buy(i),
  confirmBuy: i => { close(); A.buy(i); },
  language: changeLanguage,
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
  resume: () => { const d = store.get('run'); try { if (d.v !== 2) throw 0; g = restore(d); prep(); } catch { store.del('run'); g = null; toast(tr('Сохранение повреждено', 'Corrupt save')); pick(); } },
  buy: i => {
    const p = g.me, no = g.canBuy(p, +i);
    if (no) { toast(no === tr('школа закрыта', 'school banned') ? tr('Недостаточный уровень школы', 'School level too low') : no === tr('предел', 'cap') ? tr('Уже высший уровень', 'Already at max level') : no === tr('пусто', 'empty') ? tr('Уже куплено', 'Already purchased') : tr('Не хватает золота', 'Not enough gold')); audio.play('tap'); return; }
    const id = p.shop[i], lx = p.lux === +i;
    g.buy(p, +i);
    if (lx) { prof.lux++; keep(); }
    purchased(id, lx);
  },
  cube: () => {
    const id = g.buyCube(g.me);
    if (id) purchased(id, false, true);
  },
  roll: () => { if (g.reroll(g.me)) { audio.play('roll'); redraw(); } }, xp: () => { const r = g.me.rank; if (g.buyXp(g.me)) { audio.play(g.me.rank > r ? 'up' : 'coin'); redraw(); if (g.fork(g.me) >= 0) tree(); } }, lock: () => { g.me.locked = !g.me.locked; audio.play('tap'); redraw(); }, hero: herow, tech, tree, wake: () => { if (g.wake(g.me)) { prof.wake++; keep(); audio.play('revive'); redraw(); tree(); } else toast(`${tr('Нужно', 'Need')} ${AWAKE_COST} ${tr('золота', 'gold')}`); }, abil: abilw, tal: v => { g.pickTalent(g.me, +v[0], +v[1]); audio.play('up'); redraw(); if (g.fork(g.me) >= 0) tree(); else close(); }, scout: i => scout(+i), school, trial: () => { const f = FOES[g.trial]; open(`<h2>${f.name}</h2><p>${f.title}. ${tr('Здоровье', 'Health')} ${f.hp}, ${tr('атака', 'attack')} ${f.atk}, ${tr('броня', 'armor')} ${f.armor}.</p><p class="lead">${tr('Все участники бьются с одним и тем же врагом', 'Everyone fights the same enemy')}.</p>${endb}`); }, rel: r => { const k = g.me.rt[r] || 0; open(`<div class="li">${ic(r)}<div><h2 >${RELIC[r].name} ${TIERN[k]}</h2><p>${relicText(RELIC[r], k)}</p></div></div>${endb}`); }, runew, vote: id => { const o = g.landOffer; if (!g.vote(id)) return; audio.play('gong'); redraw(); voted(o); }, on: () => { close(); ask(); }, land: () => { const L = LAND[g.land]; open(`<div class="li hd">${ic(L.i)}<div><h2>${L.name}</h2><p>${tr('Земля этого матча', 'Current land')}</p></div></div><p class="lead">${nb(L.d)}</p>${endb}`); }, rune: () => { const k = g.me.rank, r = g.buyRune(g.me); if (!r) { toast(tr('Мало золота', 'Not enough gold')); return; } audio.play('up'); close(); redraw(); toast(r.name); if (g.me.rank > k && g.fork(g.me) >= 0) tree(); }, inc: () => {
    const p = g.me, i = g.income(p), cap = g.land === 'mint' ? 8 : 5;
    const reserve = i.interest * 10, rank = p.rank, next = rank < MAX_RANK;
    const need = next ? XP[rank] - p.xp : 0, cost = Math.ceil(need / 4) * XP_COST, passive = g.land === 'academy' ? 4 : 2;
    const coin = n => `<span class="g">${n}</span>`;
    const shop = g.spellPool(p), cube = g.spellPool(p, { cube: true });
    const chance = (pool, rarity) => {
      const n = pool.filter(t => t.r === rarity).length;
      return pool.length ? `${n}/${pool.length} · ${+(100 * n / pool.length).toFixed(1)}%` : '—';
    };
    open(`<h2>${tr('Казна', 'Treasury')} · ${coin(p.gold)}</h2>
      <div class="economy">
        <div class="sum"><span>${tr('Основа', 'Base')} ${coin(i.base)}</span><span>${tr('Процент', 'Interest')} ${coin(i.interest)}</span><span>${tr('Серия', 'Streak')} ${coin(i.streak)}</span>${i.relic ? `<span>${tr('Монета', 'Coin')} ${coin(i.relic)}</span>` : ''}<span class="tot">${tr('Доход', 'Income')} ${coin(i.base + i.interest + i.streak + i.relic)}</span></div>
        <p>${tr('Доход пересчитается после боя с учётом наград и новой серии', 'Income updates after battle with rewards and your new streak')}.</p>
        <div class="eco-steps" aria-label="${tr('Пороги золота', 'Gold thresholds')}">${Array.from({ length: cap }, (_, j) => `<span class="${j < i.interest ? 'earned' : ''}">${(j + 1) * 10}</span>`).join('')}</div>
        <p>${tr('Можно потратить', 'Spend up to')} ${coin(p.gold - reserve)} ${tr('без потери процентов', 'without losing interest')}. ${i.interest === cap ? `${tr('Процент максимальный', 'Max interest')}.` : `${tr('До следующего +1 не хватает', 'Needed for the next +1')} ${coin(reserve + 10 - p.gold)}.`}</p>
        <h3>${tr('Ранг', 'Rank')} ${rank}${next ? ` → ${rank + 1}` : ` · ${tr('высший', 'max')}`}</h3>
        ${next ? `${bar('xp', p.xp / XP[rank], `${tr('Опыт', 'XP')} ${p.xp} / ${XP[rank]}`)}
          <p>${tr('До повышения нужно', 'Next rank requires')} <b>${need}</b> ${tr('опыта. Покупка: +4 за', 'XP. Buy +4 for')} ${coin(XP_COST)}. ${tr('За раунд', 'Per round')}: +${passive}.</p>
          <div class="eco-plan">${tr('Повысить ранг сейчас', 'Rank up now')}: ${coin(cost)} · ${p.gold < cost ? `${tr('не хватает', 'short by')} ${coin(cost - p.gold)}` : `${tr('останется', 'remaining')} ${coin(p.gold - cost)}, ${tr('процент', 'interest')} +${g.income({ ...p, gold: p.gold - cost }).interest}`}</div>` : ''}
        <h3>${tr('Шанс на одну карту', 'Chance per card')}</h3>
        <p>${tr('Мифические приёмы открываются на 3-м уровне своей школы (10 очков), легендарные — на 4-м (20 очков). У каждого доступного приёма равный шанс. Общий приём учитывается один раз, даже если выбраны обе школы', 'Mythic spells unlock at school level 3 (10 points), legendary spells at level 4 (20 points). All eligible spells have equal odds. Dual-school spells count once even if both schools are active')}.</p>
        <table><thead><tr><th>${tr('Приём', 'Spell')}</th><th>${tr('Лавка', 'Shop')}</th><th>${tr('Кубик', 'Dice')}</th></tr></thead>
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
  speed: s => { opt.speed = stage.speed = +s; store.set('opt', opt); ui.querySelectorAll('.ctl .sg .b').forEach(b => b.classList.toggle('on', b.dataset.a === 'speed:' + s)); }, prof: profw, event: () => { const e = EVENTS[g.env]; open(`<h2 style="color:${e.c}">${e.name}</h2><p class="lead">${e.d}</p><p>${tr('Действует на обоих бойцов в этом раунде', 'Affects both fighters this round')}.</p>${endb}`); }, again: () => { close(); A.start(); }, skip: () => { if (fight.over) { done(); return; } while (!fight.over) { fight.step(); if (!fight.over) fight.ev.length = 0; } }, next: () => { close(); stage.arena.age(); prep(); }, final, menu: () => { close(); g = null; pick(); }, quit: () => { g.over = true; g.place = g.me.place = g.alive().length; g.fin = finish(prof, { place: g.place, wins: g.me.wins, hero: g.me.fighter, mode: g.mode, day: g.day }); keep(); final(); }, help: () => help(), opts, close: () => { close(); if (screen === 'prep' && (g?.landOffer || g?.relicOffer)) ask(); }, q: k => { opt.q = k; store.set('opt', opt); save(); location.reload(); }, blood: v => { opt.blood = stage.fx.blood = v === '1'; store.set('opt', opt); opts(); },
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
  await hz; st(); stage.fx.blood = opt.blood; stage.on = { sound: (s, a) => audio.play(s, a), done, word: (i, t) => floatText(i, t, '#d5dde2', false, -26), number: e => { if (e.type === 'dot' && e.n < 25) return; const m = fight && fight.f[e.on].max * .012; if (e.n < m) return; floatText(e.on, Math.round(e.n), e.crit ? '#ffb347' : e.type === 'magic' ? '#9cc8ff' : e.type === 'pure' ? '#ffe9a0' : e.on === 0 ? '#ff7a66' : '#fff', e.crit || e.src === 'ult'); }, ult: i => { const f = fight.f[i].base; if (f.ult) floatText(i, f.ult, '#ffe0a8', true); }, order: e => { floatText(e.who, ORDERS[e.k].name, ORDERS[e.k].c, true, -20); }, parry: e => { if (e.who === 0) { prof.parry++; keep(); } ban(e.who ? tr('Ваш приём отражён', 'Your ultimate was parried') : `${tr('Отражено', 'Parried')}!`, '', e.who ? '#ff9a80' : '#bfe0ff', 1100); } };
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
    if (returning?.resume) {
      returning = null;
      A.resume();
    }
    else if (d?.run?.v === 2 && FIGHTER[d.run.players[0].fighter]) { g = restore(d.run); prep(); }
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
  $('#loadt').textContent = /WebGL|context/i.test(e.message) ? `${tr('Браузер не дал запустить', 'Your browser could not start')} WebGL 2. ${tr('Обновите браузер или включите аппаратное ускорение', 'Update your browser or enable hardware acceleration')}.` : `${tr('Не удалось загрузить игру. Проверьте соединение и обновите страницу', 'Could not load the game. Check your connection and refresh the page')}.`;
}
boot().catch(loadError);
