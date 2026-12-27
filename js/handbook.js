import { tr } from './i18n.js';
import { FIGHTERS, MAX_TECH_LEVEL, RARITY, RELICS, SCHOOLS, SCHOOL_RULE, BAN_RULE, TECHS, TIERN, relicText, techText } from './data.js';
import { RUNES, LANDS } from './runes.js';
import { EVENTS } from './meta.js';
import { schoolTier } from './sim.js';
import { emblem } from './emblems.js';

const chapters = {
  techs: tr('Приёмы', 'Spells'), schools: tr('Школы', 'Schools'), heroes: tr('Герои', 'Heroes'), relics: tr('Реликвии', 'Relics'),
  runes: tr('Руны', 'Runes'), lands: tr('Земли', 'Lands'), events: tr('События', 'Events'),
};
export const schoolNotes = {
  attack: tr('Скорость атаки определяет частоту обычных ударов.', 'Attack speed determines how often you make basic attacks.'),
  evasion: tr('Уклонение снижает физический урон на 60% до бонусов. От чистого урона уклониться нельзя.', 'Dodging reduces physical damage by 60% before bonuses. True damage cannot be dodged.'),
  crit: tr('Обычный крит наносит 150% физического урона. Чистый урон не бывает критическим.', 'A standard crit deals 150% physical damage. True damage cannot crit.'),
  health: tr('При нулевом здоровье герой погибает. Мастерство школы ускоряет срабатывание её периодических приёмов.', 'A hero dies at zero health. School mastery makes its periodic spells trigger more often.'),
  healing: tr('Лечение восстанавливает здоровье. Если школа не выбрана для матча, лечение слабее на 30%.', 'Healing restores health. If this school is not selected for the match, healing is 30% weaker.'),
  ultimate: tr('Когда энергия заполнена, герой автоматически применяет коронный приём.', 'At full energy, the hero automatically uses their ultimate.'),
  poison: tr('Яд срабатывает раз в секунду до ускорений. Первые 60 доз дают по 1 урону, остальные — по 0,25. Предел — 150 базового урона за срабатывание до усилений и сопротивлений. Затем исчезает 30% всех доз.', 'Poison triggers once per second before speed bonuses. The first 60 stacks deal 1 damage each, and each additional stack deals 0.25. Base damage is capped at 150 per tick before bonuses and resistances. Then 30% of all stacks expire.'),
  frost: tr('Иней замедляет атаки и набор энергии, гасит пыл. Каждую секунду тает 30% инея.', 'Frost slows attacks and energy gain, and cancels out fury. Each second, 30% of frost melts away.'),
  shield: tr('Каждая единица заслона снижает получаемый урон на 1. После срабатывания исчезает 30% заслона. Заслон и уязвимость погашают друг друга. Обычный щит героя отдельно поглощает урон.', 'Each point of barrier reduces incoming damage by 1. After it triggers, 30% of the barrier expires. Barrier and Injury cancel each other out. A hero’s regular shield absorbs damage separately.'),
  injury: tr('Каждая единица уязвимости увеличивает получаемый урон на 1. После срабатывания исчезает 30% уязвимости. Уязвимость и заслон погашают друг друга.', 'Each point of Injury increases incoming damage by 1. After it triggers, 30% of Injury expires. Injury and barrier cancel each other out.'),
  ward: tr('Призванный страж берёт на себя половину урона и атакует каждые 1,5 с. Базовое здоровье — 100, атака — 20.', 'A summoned ward takes half of incoming damage and attacks every 1.5 s. It starts with 100 health and 20 attack.'),
  fury: tr('Пыл ускоряет атаки и набор энергии, гасит иней. Каждую секунду исчезает 30% пыла.', 'Fury speeds up attacks and energy gain, and cancels out frost. Each second, 30% of fury expires.'),
  chaos: tr('При накоплении 100 очков разлада враг получает 60 урона до бонусов, а счётчик обнуляется.', 'At 100 chaos, the enemy takes 60 damage before bonuses and the counter resets to zero.'),
};
const normalize = s => s.toLowerCase().replaceAll('ё', 'е').trim();
const tierName = i => TIERN[i] || 'I';
const options = data => Object.entries(data).map(([id, x]) => `<option value="${id}">${x.name}</option>`).join('');
const card = (icon, name, meta, text, mark = '', color = 'var(--gold)') => `
  <article style="--accent:${color}">
    <div class="hb-head">${icon}<div><h3>${name}</h3>${meta ? `<div class="hb-meta">${meta}</div>` : ''}</div></div>
    <div>${text}</div>${mark ? `<strong>${mark}</strong>` : ''}
  </article>`;

export function schoolProgress(school, points = 0) {
  const max = school.at.at(-1);
  const goal = school.at.find(at => at > 1 && at > points) ?? max;
  return `${points}/${goal}`;
}

export function abilityBond(f, p, slot) {
  const id = f.love[0], school = SCHOOLS[id], points = p?.schoolPoints?.[id] || 0;
  const tier = schoolTier(id, points), effects = f.bond(tier || 1);
  const next = tier && tier < school.at.length ? f.bond(tier + 1) : null;
  const status = tier ? `${tr('Активно · ур.', 'Active · Lv.')} ${tier} · ${points} ${tr('очк.', 'pts')}`
    : tr('Предпросмотр · ур. 1', 'Preview · Lv. 1');
  const rows = (slot == null ? [0, 1, 2] : [slot]).map(i => `
    <div class="bond-effect">${slot == null ? `<b>${i === 2 ? f.ult : f.ab[i][0]}:</b> ` : ''}${effects[i]}
      ${next ? `<div>${tr('Далее при', 'Next at')} ${school.at[tier]} ${tr('очк.', 'pts')}: ${next[i]}</div>` : ''}
    </div>`).join('');
  return `<div class="ability-bond" style="--school:${school.color}">
    <b>${emblem(id)}${tr('Связь со школой', 'School link')}: ${school.name}</b>
    <div>${status}</div>
    ${tier ? '' : `<div>${tr('Дополнительные эффекты открываются и усиливаются за очки школы', 'School points unlock and upgrade these extra effects')}: ${school.at.join('/')}</div>`}
    ${rows}
    <small>${tr('Значения до применения бонусов школ и других модификаторов.', 'Values shown before school bonuses and other modifiers.')}</small></div>`;
}

export function handbook({ open, ic, pt, g }) {
  const p = g?.me;
  const absent = id => g?.sch && !g.sch.includes(id);
  const locked = tr(' · закрыто в этом матче', ' · unavailable in this match');
  let chapter = 'techs';
  open(`<section class="handbook">
    <h2>${tr('Справочник', 'Handbook')}</h2>
    <div class="hb-tools">
      <nav aria-label="${tr('Разделы справочника', 'Handbook chapters')}">${Object.entries(chapters).map(([id, name]) =>
        `<button data-chapter="${id}" aria-pressed="${id === chapter}">${name}</button>`).join('')}</nav>
      <div class="hb-filters">
        <input type="search" placeholder="${tr('Название или эффект', 'Name or effect')}" aria-label="${tr('Поиск по разделу', 'Search this chapter')}">
        <select name="school" aria-label="${tr('Школа', 'School')}"><option value="">${tr('Все школы', 'All schools')}</option>
          ${g?.sch ? `<option value="pool">${tr('Школы матча', 'Schools in this match')}</option>` : ''}${options(SCHOOLS)}</select>
        <select name="rarity" aria-label="${tr('Редкость', 'Rarity')}"><option value="">${tr('Любая редкость', 'Any rarity')}</option>${options(RARITY)}</select>
        <select name="level" aria-label="${tr('Уровень приёма', 'Spell level')}">${Array.from({ length: MAX_TECH_LEVEL }, (_, i) =>
          `<option value="${i + 1}">${tr('Ур.', 'Lv.')} ${i + 1}</option>`).join('')}</select>
        <select name="tier" aria-label="${tr('Ступень реликвии', 'Relic tier')}" hidden>${TIERN.map((_, i) =>
          `<option value="${i}">${tr('Ступень', 'Tier')} ${tierName(i)}</option>`).join('')}</select>
      </div>
      <div class="hb-summary"><span role="status"></span><button data-reset>${tr('Сбросить', 'Reset')}</button></div>
    </div>
    <div class="hb-list"></div>
  </section>`);

  const panel = document.querySelector('#modal .box .handbook');
  const find = s => panel.querySelector(s);
  const search = find('input'), school = find('[name=school]'), rarity = find('[name=rarity]');
  const level = find('[name=level]'), tier = find('[name=tier]'), list = find('.hb-list');
  const fits = id => !school.value || (school.value === 'pool' ? !absent(id) : school.value === id);
  const schoolName = id => emblem(id) + SCHOOLS[id].name;

  function render() {
    const words = normalize(search.value).split(/\s+/);
    const results = [];
    function add(...fields) {
      const haystack = normalize(fields.slice(1, 5).join(' ').replace(/<[^>]+>/g, ' '));
      if (words.every(w => haystack.includes(w))) results.push(card(...fields));
    }
    if (chapter === 'techs') {
      const cap = RARITY[rarity.value]?.max ?? MAX_TECH_LEVEL;
      if (+level.value > cap) level.value = cap;
      for (const option of level.options) option.disabled = +option.value > cap;
      for (const t of TECHS) {
        if (school.value === 'pool' && t.schools.some(absent)) continue;
        if (!t.schools.some(fits) || (rarity.value && +rarity.value !== t.r)) continue;
        const r = RARITY[t.r], own = p?.techs[t.id], lv = Math.min(t.max, +level.value);
        const names = t.schools.map(schoolName).join(' / ');
        const gain = `+${r.points} ${tr('очк.', r.points === 1 ? 'point' : 'points')}${t.schools.length > 1 ? tr(' каждой школе', ' per school') : ''}`;
        const unlock = r.unlock ? ` · ${tr('с ур. школы', 'requires school level')} ${r.unlock}` : '';
        add(ic(t.id, lv, '', r.color), t.name, `${names} · ${r.name} · ${tr('ур.', 'Lv.')} ${lv}/${t.max} · ${r.cost} ${tr('зол.', 'gold')} · ${gain}${unlock}${t.schools.some(absent) ? locked : ''}`,
          techText(t, lv), own ? `${tr('Изучено · ур.', 'Learned · Lv.')} ${own}/${t.max}` : '', SCHOOLS[t.school].color);
      }
    } else if (chapter === 'schools') {
      for (const [id, s] of Object.entries(SCHOOLS)) {
        const points = p?.schoolPoints[id] || 0, active = absent(id) ? 0 : schoolTier(id, points);
        const bonuses = s.at.map((at, i) => `<div class="hb-bonus"><b>${at}</b>
          <span>${tr('Ур.', 'Lv.')} ${i + 1}: ${s.bonus[i]}${active === i + 1 ? ` <strong>· ${tr('активно', 'active')}</strong>` : ''}</span></div>`).join('');
        add(emblem(id), s.name,
          p ? `${schoolProgress(s, points)} · ${tr('ур.', 'Lv.')} ${active}${absent(id) ? locked : ''}` : tr('Очки школы и бонусы', 'School points and bonuses'), schoolNotes[id] + bonuses, '', s.color);
      }
    } else if (chapter === 'heroes') {
      for (const f of FIGHTERS) {
        const id = f.love[0];
        if (fits(id)) add(pt(f.id), f.name, f.role, `<b>${tr('Любимая школа', 'Favorite school')}: ${schoolName(id)}${absent(id) ? locked : ''}</b><br>${f.affinity || f.title}${abilityBond(f, p?.fighter === f.id && !absent(id) ? p : null)}`,
          p?.fighter === f.id ? tr('Ваш герой', 'Your hero') : '', SCHOOLS[id].color);
      }
    } else if (chapter === 'relics') {
      for (const r of RELICS) {
        const k = +tier.value, flat = r.id === 'nail' || r.id === 'medal';
        if (flat && k) continue;
        const owned = p?.relics.includes(r.id);
        add(ic(r.id), r.name, flat ? tr('Без усиления', 'Cannot be upgraded') : `${tr('Ступень', 'Tier')} ${tierName(k)}`, relicText(r, k),
          owned ? tr('У вас', 'Owned') + (flat ? '' : ` · ${tierName(p.rt?.[r.id] || 0)}`) : '');
      }
    } else if (chapter === 'events') {
      for (const [id, e] of Object.entries(EVENTS)) {
        add(`<svg viewBox="0 0 24 24" aria-hidden="true">${e.i}</svg>`, e.name, tr('На один раунд', 'Lasts one round'), e.d,
          g?.env === id ? tr('В этом раунде', 'This round') : '', e.c);
      }
    } else if (chapter === 'runes') {
      for (const r of RUNES) add(ic(r.i), r.name, `${r.cost} ${tr('зол.', 'gold')}`, r.d, p?.rune === r.id ? tr('В лавке', 'In the shop') : '', '#bb9df7');
    } else {
      for (const l of LANDS) add(ic(l.i), l.name, tr('Для всех бойцов', 'Applies to all fighters'), l.d, g?.land === l.id ? tr('Земля матча', 'Land for this match') : '', '#6ebfb5');
    }
    find('[role=status]').textContent = `${chapters[chapter]} · ${results.length}`;
    list.innerHTML = results.join('') || `<p>${tr('Ничего не найдено. Измените запрос или сбросьте фильтры.', 'No results. Change your search or reset the filters.')}</p>`;
    find('.hb-rule')?.remove();
    if (chapter === 'schools') list.insertAdjacentHTML('beforebegin', `<p class="hb-rule">${BAN_RULE} ${SCHOOL_RULE}</p>`);
    panel.parentElement.scrollTop = 0;
  }

  panel.addEventListener('click', e => {
    const button = e.target.closest('button');
    if (!button) return;
    if (button.dataset.chapter) {
      chapter = button.dataset.chapter;
      find('[aria-pressed=true]').setAttribute('aria-pressed', 'false');
      button.setAttribute('aria-pressed', 'true');
      school.hidden = chapter !== 'techs' && chapter !== 'heroes';
      rarity.hidden = level.hidden = chapter !== 'techs';
      tier.hidden = chapter !== 'relics';
    }
    search.value = '';
    for (const select of panel.querySelectorAll('select')) select.selectedIndex = 0;
    render();
  });
  panel.addEventListener('input', render);
  render();
}
