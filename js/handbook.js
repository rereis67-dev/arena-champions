import { FIGHTERS, MAX_TECH_LEVEL, RARITY, RELICS, SCHOOLS, SCHOOL_RULE, BAN_RULE, TECHS, TIERN, relicText, techText } from './data.js';
import { RUNES, LANDS } from './runes.js';
import { EVENTS } from './meta.js';
import { schoolTier } from './sim.js';
import { emblem } from './emblems.js';

const chapters = {
  techs: 'Приёмы', schools: 'Школы', heroes: 'Герои', relics: 'Реликвии',
  runes: 'Руны', lands: 'Земли', events: 'События',
};
export const schoolNotes = {
  attack: 'Скорость атаки определяет частоту обычных ударов.',
  evasion: 'Уклонение снижает физический урон на 60% до бонусов. От чистого урона уклониться нельзя.',
  crit: 'Обычный крит наносит 150% физического урона. Чистый урон не бывает критическим.',
  health: 'При нулевом здоровье герой погибает. Мастерство школы ускоряет срабатывание её периодических приёмов.',
  healing: 'Лечение восстанавливает здоровье. Если школа не выбрана для матча, лечение слабее на 30%.',
  ultimate: 'Когда энергия заполнена, герой автоматически применяет коронный приём.',
  poison: 'Яд срабатывает раз в секунду до ускорений. Первые 60 доз дают по 1 урону, остальные — по 0,25. Предел — 150 базового урона за срабатывание до усилений и сопротивлений. Затем исчезает 30% всех доз.',
  frost: 'Иней замедляет атаки и набор энергии, гасит пыл. Каждую секунду тает 30% инея.',
  shield: 'Каждая единица заслона снижает получаемый урон на 1. После срабатывания исчезает 30% заслона. Заслон и уязвимость погашают друг друга. Обычный щит героя отдельно поглощает урон.',
  injury: 'Каждая единица уязвимости увеличивает получаемый урон на 1. После срабатывания исчезает 30% уязвимости. Уязвимость и заслон погашают друг друга.',
  ward: 'Призванный страж берёт на себя половину урона и атакует каждые 1,5 с. Базовое здоровье — 100, атака — 20.',
  fury: 'Пыл ускоряет атаки и набор энергии, гасит иней. Каждую секунду исчезает 30% пыла.',
  chaos: 'При накоплении 100 очков разлада враг получает 60 урона до бонусов, а счётчик обнуляется.',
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
  return `${Math.min(points, max)}/${goal}`;
}

export function handbook({ open, ic, pt, g }) {
  const p = g?.me;
  const absent = id => g?.sch && !g.sch.includes(id);
  let chapter = 'techs';
  open(`<section class="handbook">
    <h2>Справочник</h2>
    <div class="hb-tools">
      <nav aria-label="Разделы справочника">${Object.entries(chapters).map(([id, name]) =>
        `<button data-chapter="${id}" aria-pressed="${id === chapter}">${name}</button>`).join('')}</nav>
      <div class="hb-filters">
        <input type="search" placeholder="Название или эффект" aria-label="Поиск по разделу">
        <select name="school" aria-label="Школа"><option value="">Все школы</option>
          ${g?.sch ? '<option value="pool">Школы матча</option>' : ''}${options(SCHOOLS)}</select>
        <select name="rarity" aria-label="Редкость"><option value="">Любая редкость</option>${options(RARITY)}</select>
        <select name="level" aria-label="Уровень приёма">${Array.from({ length: MAX_TECH_LEVEL }, (_, i) =>
          `<option value="${i + 1}">Ур. ${i + 1}</option>`).join('')}</select>
        <select name="tier" aria-label="Ступень реликвии" hidden>${TIERN.map((_, i) =>
          `<option value="${i}">Ступень ${tierName(i)}</option>`).join('')}</select>
      </div>
      <div class="hb-summary"><span role="status"></span><button data-reset>Сбросить</button></div>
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
        const gain = `+${r.points} очк.${t.schools.length > 1 ? ' каждой школе' : ''}`;
        add(ic(t.id, lv, '', r.color), t.name, `${names} · ${r.name} · ур. ${lv}/${t.max} · ${r.cost} зол. · ${gain}${r.unlock ? ` · с ур. школы ${r.unlock}` : ''}${t.schools.some(absent) ? ' · закрыто в этом матче' : ''}`,
          techText(t, lv), own ? `Изучено · ур. ${own}/${t.max}` : '', SCHOOLS[t.school].color);
      }
    } else if (chapter === 'schools') {
      for (const [id, s] of Object.entries(SCHOOLS)) {
        const points = p?.schoolPoints[id] || 0, active = absent(id) ? 0 : schoolTier(id, points);
        const bonuses = s.at.map((at, i) => `<div class="hb-bonus"><b>${at}</b>
          <span>Ур. ${i + 1}: ${s.bonus[i]}${active === i + 1 ? ' <strong>· активно</strong>' : ''}</span></div>`).join('');
        add(emblem(id), s.name,
          p ? `${schoolProgress(s, points)} · ур. ${active}${absent(id) ? ' · закрыто в этом матче' : ''}` : 'Очки школы и бонусы', schoolNotes[id] + bonuses, '', s.color);
      }
    } else if (chapter === 'heroes') {
      for (const f of FIGHTERS) {
        const id = f.love[0];
        if (fits(id)) add(pt(f.id), f.name, f.role, `<b>Любимая школа: ${schoolName(id)}${absent(id) ? ' · закрыто в этом матче' : ''}</b><br>${f.affinity || f.title}`,
          p?.fighter === f.id ? 'Ваш герой' : '', SCHOOLS[id].color);
      }
    } else if (chapter === 'relics') {
      for (const r of RELICS) {
        const k = +tier.value, flat = r.id === 'nail' || r.id === 'medal';
        if (flat && k) continue;
        const owned = p?.relics.includes(r.id);
        add(ic(r.id), r.name, flat ? 'Без усиления' : `Ступень ${tierName(k)}`, relicText(r, k),
          owned ? 'У вас' + (flat ? '' : ` · ${tierName(p.rt?.[r.id] || 0)}`) : '');
      }
    } else if (chapter === 'events') {
      for (const [id, e] of Object.entries(EVENTS)) {
        add(`<svg viewBox="0 0 24 24" aria-hidden="true">${e.i}</svg>`, e.name, 'На один раунд', e.d,
          g?.env === id ? 'В этом раунде' : '', e.c);
      }
    } else if (chapter === 'runes') {
      for (const r of RUNES) add(ic(r.i), r.name, `${r.cost} зол.`, r.d, p?.rune === r.id ? 'В лавке' : '', '#bb9df7');
    } else {
      for (const l of LANDS) add(ic(l.i), l.name, 'Для всех бойцов', l.d, g?.land === l.id ? 'Земля матча' : '', '#6ebfb5');
    }
    find('[role=status]').textContent = `${chapters[chapter]} · ${results.length}`;
    list.innerHTML = results.join('') || '<p>Ничего не найдено. Измените запрос или сбросьте фильтры.</p>';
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
