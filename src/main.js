import { Capacitor, registerPlugin } from '@capacitor/core';
import { InAppBrowser, DefaultWebViewOptions, DefaultAndroidWebViewOptions } from '@capacitor/inappbrowser';

const play = async (url) => {
  if (!Capacitor.isNativePlatform()) { window.open(url, '_blank', 'noopener'); return; }
  try {
    await InAppBrowser.openInWebView({
      url,
      options: {
        ...DefaultWebViewOptions,
        showURL: false,
        showNavigationButtons: false,
        closeButtonText: 'Terug',
        // Logins en voortgang bewaren tussen sessies (standaard wist de plugin cookies en cache bij elke start).
        clearCache: false,
        clearSessionCache: false,
        // In het app-proces draaien, zodat cookies netjes worden weggeschreven als je het spel sluit.
        android: { ...DefaultAndroidWebViewOptions, hardwareBack: true, pauseMedia: true, isIsolated: false }
      }
    });
  } catch (err) {
    window.open(url, '_blank');
  }
};

import { metaFor, faviconFor, hostOf } from './catalog.js';
import { getReminders, setReminders, ensurePermission, reschedule } from './reminders.js';
import { getProfile, setProfile, newGroupCode, dayStr, saveScore, loadScores, loadTop, loadDayTop, loadForm, loadHistory, loadGroupGames, addGroupGame, removeGroupGame, parseScore, detectGame, isDemo } from './scores.js';

const KEY = 'spellenkast-v1';
const DEFAULT = [
  { name: 'Farflung', url: 'https://farflung.game' },
  { name: 'Krillion', url: 'https://krillion.io' },
  { name: 'Chainle', url: 'https://chainle.io' },
  { name: 'Extraplot', url: 'https://guessdash.com/extraplot?c=6pcx7c' }
];

const load = () => { try { const v = JSON.parse(localStorage.getItem(KEY)); if (Array.isArray(v)) return v; } catch (e) {} return DEFAULT.slice(); };
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(games)); } catch (e) {} };
let games = load();
// Nieuwe standaardspellen ook toevoegen aan een bestaande lijst, maar nooit een spel terugzetten dat je zelf hebt verwijderd.
{
  const SEEN='spellenkast-seen-defaults';
  let seen;
  try{seen=JSON.parse(localStorage.getItem(SEEN))}catch(e){}
  if(!Array.isArray(seen))seen=localStorage.getItem(KEY)?['https://farflung.game','https://krillion.io']:[];
  for(const d of DEFAULT){
    if(!seen.includes(d.url)){if(!games.some(g=>g.url===d.url))games.push({...d});seen.push(d.url)}
  }
  try{localStorage.setItem(SEEN,JSON.stringify(seen))}catch(e){}
  // Spellen die uit de standaardlijst zijn gehaald, één keer verwijderen (daarna zelf weer toe te voegen).
  const GONE='spellenkast-removed-defaults', REMOVE=['https://crowdict.com'];
  let gone; try{gone=JSON.parse(localStorage.getItem(GONE))}catch(e){}
  if(!Array.isArray(gone))gone=[];
  for(const u of REMOVE){ if(!gone.includes(u)){ games=games.filter(g=>g.url.replace(/\/$/,'')!==u); gone.push(u); } }
  try{localStorage.setItem(GONE,JSON.stringify(gone))}catch(e){}
  save();
}

const TINTS = ['#f3e2b8', '#d5efe4', '#e6dcef', '#f6dcc4', '#dbe7d2', '#efe3d0'];
const $ = (id) => document.getElementById(id);
const app = $('app'), grid = $('grid'), editBtn = $('edit');
const dlg = $('dlg'), form = $('form'), fname = $('fname'), furl = $('furl'), fmax = $('fmax'), err = $('err');

let editing = false;

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const hash = (s) => { let h = 0; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; };
const GRIP = '<svg viewBox="0 0 18 18" fill="currentColor" aria-hidden="true"><circle cx="6" cy="4" r="1.6"/><circle cx="12" cy="4" r="1.6"/><circle cx="6" cy="9" r="1.6"/><circle cx="12" cy="9" r="1.6"/><circle cx="6" cy="14" r="1.6"/><circle cx="12" cy="14" r="1.6"/></svg>';

const card = (g, i) => {
  const m = metaFor(g);
  const bg = m ? m.bg : TINTS[hash(g.name + g.url) % TINTS.length];
  const ini = esc((g.name.trim()[0] || '?').toUpperCase());
  const img = m
    ? `<img class="${m.fit}" src="${esc(m.image)}" alt="" loading="lazy" decoding="async" data-ini="${ini}">`
    : `<img class="icon" src="${esc(faviconFor(g))}" alt="" loading="lazy" data-ini="${ini}">`;
  return `<div class="card" role="button" tabindex="0" data-idx="${i}" aria-label="Speel ${esc(g.name)}">`
    + `<button class="del" type="button" data-del="${i}" aria-label="Verwijder ${esc(g.name)}">×</button>`
    + `<div class="art" style="--pbg:${bg}">${img}</div>`
    + `<div class="info"><span class="name">${g.isNew ? '<span class="newtag">Nieuw</span>' : ''}${esc(g.name)}${g.isNew && g.addedBy ? `<span class="newby">van ${esc(g.addedBy)}</span>` : ''}</span>${cardStats(g)}</div>`
    + `<span class="grip" data-grip aria-label="Versleep ${esc(g.name)}">${GRIP}</span></div>`;
};

// Max score van een spel: uit de catalogus, of zelf opgegeven bij toevoegen.
const maxFor = (g) => { const m = metaFor(g); return (m && m.max) || Number(g.max) || 0; };

// ---- Scores van vandaag op de Spellen-tab ----
let home = { day: null, rows: [], records: [] };
try { const c = JSON.parse(localStorage.getItem('quickplay-home')); if (c && c.rows) home = c; } catch (e) {}
const nf = (n) => Number(n).toLocaleString('nl-NL');
const todayRows = () => (home.day === dayStr() ? home.rows : []);
// Getoonde dag op Spellen (vandaag of een eerdere dag via de pijltjes in het dagscore-blok)
let shownDay = dayStr();
const pastRows = {}; // cache per dag
const isToday = () => shownDay === dayStr();
const shownRows = () => (isToday() ? todayRows() : (pastRows[shownDay] || []));
const goDay = async (delta) => {
  const p = getProfile(); if (!p) return;
  const d = new Date(shownDay + 'T12:00:00'); d.setDate(d.getDate() + delta);
  const nd = dayStr(d);
  if (nd > dayStr()) return;
  shownDay = nd;
  if (!isToday() && !pastRows[nd]) {
    render();
    try { pastRows[nd] = await loadScores(p.group, nd); } catch (e) { pastRows[nd] = []; }
  }
  render();
};

// Geen spoilers: scores van anderen zie je pas als je dat spel vandaag zelf gespeeld hebt.
const iPlayed = (k) => { const p = getProfile(); return !!p && todayRows().some((r) => r.player === p.name && r.game === k && r.score !== null && r.score !== undefined); };
const iDoneAll = () => { const sc = games.filter((g) => maxFor(g)); return sc.length > 0 && sc.every((g) => iPlayed(gameKey(g))); };
const HIDDEN = '<span class="hid" title="Zie je als je zelf gespeeld hebt">•••</span>';

// Plek in de top 5 als deze score vandaag gehaald is (anders null)
const topRank = (player, k) => {
  if (!isToday()) return null;
  const r = (home.top || []).find((x) => x.game === k && x.player === player && x.day === dayStr());
  return r ? Number(r.rank) : null;
};
const dayRank = (player) => {
  if (!isToday()) return null;
  const r = (home.dayTop || []).find((x) => x.player === player && x.day === dayStr());
  return r ? Number(r.rank) : null;
};

const cardStats = (g) => {
  const p = getProfile();
  if (!p) return '';
  const k = gameKey(g);
  const all = shownRows().filter((r) => r.game === k && r.score !== null && r.score !== undefined);
  if (!all.length) return '';
  if (isToday() && !iPlayed(k)) {
    // nog niet zelf gespeeld: alleen wie al gespeeld heeft, zonder score
    return '<span class="stats">' + all.slice(0, 2).map((r) => `<span class="ts done" title="Gespeeld; score zie je als je zelf gespeeld hebt"><b>${esc(r.player)}</b><i>✓</i></span>`).join('') + '</span>';
  }
  const top = all.sort((a, b) => Number(b.score) - Number(a.score)).slice(0, 2);
  const best = top.length > 1 ? Number(top[0].score) : null;
  return '<span class="stats">' + top.map((r) => `<span class="ts${Number(r.score) === best ? ' win' : ''}${topRank(r.player, k) ? ' top' : ''}"><b>${topRank(r.player, k) ? `<span class="rk5">#${topRank(r.player, k)}</span>` : ''}${esc(r.player)}</b><i>${nf(r.score)}</i></span>`).join('') + '</span>';
};

// Dagscore: per spel score / max × 100 (max 100 per spel), opgeteld over alle spellen met een max.
const TROPHY = '<svg class="cup" viewBox="0 0 24 24" aria-label="winnaar"><path d="M7 3h10v2h3v3a4 4 0 0 1-4 4h-.3A5 5 0 0 1 13 14.9V17h3v3H8v-3h3v-2.1A5 5 0 0 1 8.3 12H8a4 4 0 0 1-4-4V5h3V3zm0 4H6v1a2 2 0 0 0 1 1.7V7zm10 0v2.7A2 2 0 0 0 18 8V7h-1z"/></svg>';

// Dagscore: per spel score / max × 100 (max 100 per spel), opgeteld over alle spellen met een max.
// Klaar = iedereen die vandaag meedoet heeft alle spellen met een max gespeeld.
const dayScores = () => {
  const p = getProfile();
  const scored = games.filter((g) => maxFor(g));
  const per = {}, played = {};
  shownRows().forEach((r) => {
    const g = scored.find((x) => gameKey(x) === r.game);
    if (!g || r.score === null || r.score === undefined) return;
    per[r.player] = (per[r.player] || 0) + Math.min(Number(r.score) / maxFor(g), 1) * 100;
    (played[r.player] = played[r.player] || new Set()).add(r.game);
  });
  if (p && Object.keys(per).length && !(p.name in per)) per[p.name] = 0;
  const list = Object.entries(per).map(([name, v]) => ({ name, score: Math.round(v) })).sort((a, b) => b.score - a.score);
  const done = list.length > 1 && scored.length > 0 && list.every((x) => (played[x.name] || new Set()).size >= scored.length);
  return { list, done };
};
const dayLabel = () => {
  if (isToday()) return '';
  if (shownDay === dayStr(new Date(Date.now() - 86400000))) return 'Gisteren';
  return new Date(shownDay + 'T12:00:00').toLocaleDateString('nl-NL', { weekday: 'short', day: 'numeric', month: 'short' });
};
const dayNav = () => `<div class="dnav"><button type="button" data-day="-1" aria-label="Vorige dag">‹</button><span>${esc(dayLabel())}</span><button type="button" data-day="1" aria-label="Volgende dag"${isToday() ? ' disabled' : ''}>›</button></div>`;
const renderDayBar = () => {
  const bar = $('daybar');
  const p = getProfile();
  if (!p || editing || !board.hidden) { bar.hidden = true; return; }
  const { list, done } = dayScores();
  const top = list.length > 1 ? list[0].score : null;
  const tie = list.length > 1 && list[0].score === list[1].score;
  bar.hidden = false;
  bar.classList.toggle('final', done);
  // dagscore is altijd zichtbaar (geen spoilerregel); alleen scores per spel worden verborgen
  const open = true;
  bar.classList.toggle('final', done && open);
  bar.innerHTML = dayNav() + (list.length
    ? '<div class="dp">' + list.map((x) => {
        const mine = x.name === p.name;
        if (!open && !mine) return `<div class="dpl"><b>${esc(x.name)}</b><i>${HIDDEN}</i></div>`;
        const lead = open && x.score === top;
        return `<div class="dpl${lead ? ' win' : ''}"><b>${dayRank(x.name) ? `<span class="rk5">#${dayRank(x.name)}</span>` : ''}${esc(x.name)}${lead && done && !tie ? ' ' + TROPHY : ''}${lead && !done ? ' <span class="st">★</span>' : ''}</b><i class="${dayRank(x.name) ? 'top' : ''}" data-to="${x.score}" data-key="${esc(shownDay + '|' + x.name)}">${shownScore[shownDay + '|' + x.name] ?? x.score}</i></div>`;
      }).join('') + '</div>'
    : `<span class="dn">${isToday() ? 'Nog niemand gespeeld vandaag' : 'Die dag speelde niemand'}</span>`);
  countUp();
  maybeCelebrateDay(done, open, list.length > 1 && !tie ? list[0].name : null);
};

// ---- Spellen delen met de groep ----
// Toevoegen en verwijderen gelden voor de hele groep (tabel group_games, met removed_at bij verwijderen).
const isDefault = (g) => DEFAULT.some((d) => gameKey(d) === gameKey(g));
const shareGame = (g, force) => {
  const p = getProfile();
  if (!p || (isDefault(g) && !force)) return;
  addGroupGame({ group: p.group, key: gameKey(g), name: g.name, url: g.url, max: g.max, by: p.name }).catch(() => {});
};
const unshareGame = (g) => {
  const p = getProfile();
  if (!p) return;
  removeGroupGame({ group: p.group, key: gameKey(g), name: g.name, url: g.url, by: p.name }).catch(() => {});
};
let syncing = false;
const syncGroupGames = async () => {
  const p = getProfile();
  if (!p || syncing) return;
  syncing = true;
  try {
    const remote = await loadGroupGames(p.group);
    const byKey = new Map(remote.map((r) => [r.game_key, r]));
    let changed = false;
    // door iemand in de groep verwijderd: ook hier weg
    const before = games.length;
    games = games.filter((g) => { const r = byKey.get(gameKey(g)); return !(r && r.removed_at); });
    if (games.length !== before) changed = true;
    // eigen spellen die de groep nog niet kent: delen
    games.filter((g) => !isDefault(g) && !byKey.has(gameKey(g))).forEach((g) => shareGame(g));
    // spellen van de groep die ik nog niet heb: toevoegen (onderaan)
    remote.forEach((r) => {
      if (r.removed_at) return;
      const mine = games.find((g) => gameKey(g) === r.game_key);
      if (!mine) {
        const g = { name: r.name, url: r.url };
        if (r.max_score) g.max = Number(r.max_score);
        if (r.added_by && r.added_by !== p.name) { g.isNew = true; g.addedBy = r.added_by; }
        games.push(g); changed = true;
      } else if (!mine.max && r.max_score && !metaFor(mine)) { mine.max = Number(r.max_score); changed = true; }
    });
    if (changed) { save(); if (!drag) render(); }
  } catch (e) { /* offline: volgende keer */ }
  finally { syncing = false; }
};

// Bolletje op Leaderboards: iemand anders heeft een score opgeslagen sinds je daar laatst keek.
const LB_SEEN = 'quickplay-lb-seen';
const lbSeen = () => { try { return localStorage.getItem(LB_SEEN) || ''; } catch (e) { return ''; } };
const markLbSeen = () => { try { localStorage.setItem(LB_SEEN, new Date().toISOString()); } catch (e) {} updateLbDot(); };
const updateLbDot = () => {
  const p = getProfile();
  const seen = lbSeen();
  const fresh = !!p && todayRows().some((r) => r.player !== p.name && r.created_at && (!seen || r.created_at > seen));
  const tab = document.querySelector('[data-tab=scores]');
  let dot = tab.querySelector('.dot');
  if (fresh && board.hidden && !dot) { dot = document.createElement('span'); dot.className = 'dot'; tab.appendChild(dot); }
  if ((!fresh || !board.hidden) && dot) dot.remove();
};

const refreshHome = async () => {
  const p = getProfile();
  if (!p) return;
  Object.keys(pastRows).forEach((k) => delete pastRows[k]); // eerdere dagen opnieuw ophalen (iemand kan later nog gespeeld hebben)
  if (!isToday()) { const d = shownDay; loadScores(p.group, d).then((r) => { pastRows[d] = r; if (shownDay === d && !drag) render(); }).catch(() => {}); }
  syncGroupGames();
  try {
    const day = dayStr();
    const [rows, top, dayTop] = await Promise.all([
      loadScores(p.group, day), loadTop(p.group).catch(() => home.top || []), loadDayTop(p.group).catch(() => home.dayTop || [])
    ]);
    home = { day, rows, records: [], top, dayTop };
    try { localStorage.setItem('quickplay-home', JSON.stringify(home)); } catch (e) {}
    if (!drag) render();
    planReminders();
    updateLbDot();
  } catch (e) { /* offline: laat de laatst bekende scores staan */ }
};

const render = () => {
  app.classList.toggle('manual', editing);
  grid.classList.toggle('editing', editing);
  grid.innerHTML = games.map(card).join('')
    + '<button class="add" type="button" id="addBtn"><span>+</span>Spel toevoegen</button>';
  renderDayBar();
};

// Icoon van een eigen spel laadt niet: toon de eerste letter.
document.addEventListener('error', (e) => {
  const img = e.target;
  if (img.tagName === 'IMG' && img.closest('.gboard')) { img.remove(); return; }
  if (img.tagName === 'IMG' && img.dataset.ini) {
    const s = document.createElement('span');
    s.className = 'ini'; s.textContent = img.dataset.ini;
    img.replaceWith(s);
  }
}, true);

let lastGame = null;
const open = (i) => {
  const g = games[i];
  if (!g || editing) return;
  if (g.isNew) { delete g.isNew; delete g.addedBy; save(); render(); }
  if (isDemo) { lastGame = { g, t: Date.now() - 5000 }; offerScore(); return; }
  lastGame = { g, t: Date.now() };
  hideToast();
  play(g.url);
};

// ---- Slepen (eigen volgorde) — werkt met vinger en muis via pointer events ----
let drag = null;
const place = () => {
  const el = drag.el;
  el.style.transform = 'none';
  const r = el.getBoundingClientRect();
  el.style.transform = `translate(${drag.x - drag.gx - r.left}px, ${drag.y - drag.gy - r.top}px) scale(1.02)`;
};
grid.addEventListener('pointerdown', (e) => {
  const handle = e.target.closest('[data-grip]');
  if (!handle || !editing) return;
  e.preventDefault();
  const el = handle.closest('.card');
  const r = el.getBoundingClientRect();
  drag = { el, id: e.pointerId, x: e.clientX, y: e.clientY, gx: e.clientX - r.left, gy: e.clientY - r.top };
  el.classList.add('dragging');
  handle.setPointerCapture(e.pointerId);
  place();
});
grid.addEventListener('pointermove', (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  drag.x = e.clientX; drag.y = e.clientY;
  const el = drag.el;
  el.style.visibility = 'hidden';
  const under = document.elementFromPoint(e.clientX, e.clientY);
  el.style.visibility = '';
  const target = under && under.closest('.card');
  if (target && target !== el && target.parentElement === grid) {
    const cards = [...grid.querySelectorAll('.card')];
    if (cards.indexOf(target) > cards.indexOf(el)) target.after(el); else target.before(el);
  }
  if (e.clientY < 70) window.scrollBy(0, -10);
  else if (e.clientY > window.innerHeight - 70) window.scrollBy(0, 10);
  place();
});
const endDrag = (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  const order = [...grid.querySelectorAll('.card')].map((c) => games[+c.dataset.idx]);
  drag.el.classList.remove('dragging');
  drag.el.style.transform = '';
  drag = null;
  games = order;
  save();
  render();
};
grid.addEventListener('pointerup', endDrag);
grid.addEventListener('pointercancel', endDrag);

grid.addEventListener('click', (e) => {
  if (e.target.closest('[data-grip]')) return;
  if (!e.target.closest('[data-del]')) grid.querySelectorAll('.del.sure').forEach((x) => { x.classList.remove('sure'); x.textContent = '×'; });
  const d = e.target.closest('[data-del]');
  if (d) {
    e.stopPropagation();
    // eerste tik: bevestigen; tweede tik: weg voor de hele groep
    if (!d.classList.contains('sure')) {
      grid.querySelectorAll('.del.sure').forEach((x) => { x.classList.remove('sure'); x.textContent = '×'; });
      d.classList.add('sure'); d.textContent = getProfile() ? 'Verwijderen voor iedereen' : 'Verwijderen';
      return;
    }
    const [gone] = games.splice(+d.dataset.del, 1);
    if (gone) unshareGame(gone);
    save(); render(); return;
  }
  if (e.target.closest('#addBtn')) { err.textContent = ''; form.reset(); dlg.showModal(); fname.focus(); return; }
  const c = e.target.closest('.card');
  if (c) open(+c.dataset.idx);
});
grid.addEventListener('keydown', (e) => {
  const c = e.target.closest('.card');
  if (c && e.target === c && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); open(+c.dataset.idx); }
});

editBtn.addEventListener('click', () => {
  editing = !editing;
  editBtn.textContent = editing ? 'Klaar' : 'Bewerken';
  editBtn.setAttribute('aria-pressed', editing);
  render();
});
$('cancel').addEventListener('click', () => dlg.close());
form.addEventListener('submit', (e) => {
  e.preventDefault();
  const name = fname.value.trim();
  let url = furl.value.trim();
  if (!name) { err.textContent = 'Geef het spel een naam.'; return; }
  if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
  try { const u = new URL(url); if (!u.hostname.includes('.')) throw 0; } catch (x) { err.textContent = 'Dat lijkt geen geldig webadres.'; return; }
  if (games.some((g) => g.url.replace(/\/$/, '') === url.replace(/\/$/, ''))) { err.textContent = 'Dit spel staat al in je lijst.'; return; }
  const maxRaw = (fmax.value || '').trim();
  const max = maxRaw === '' ? null : Number(maxRaw.replace(/\./g, '').replace(',', '.'));
  if (maxRaw !== '' && !(max > 0)) { err.textContent = 'De max score moet een getal groter dan 0 zijn.'; return; }
  const g = { name, url };
  if (max) g.max = max;
  games.push(g);
  shareGame(g, true);
  save(); render(); dlg.close();
});

// ---------------- Scores ----------------
// Sleutel per spel, gelijk voor iedereen met dezelfde link: host, plus eerste pad-deel als dat er is.
const gameKey = (g) => {
  let path = '';
  try { path = new URL(g.url).pathname.split('/')[1] || ''; } catch (e) {}
  return path ? hostOf(g.url) + '/' + path : hostOf(g.url);
};

const board = $('board'), boardList = $('boardList');
const setupDlg = $('setup'), setupForm = $('setupForm'), pname = $('pname'), pgroup = $('pgroup'), setupErr = $('setupErr');
const scoreDlg = $('scoreDlg'), scoreForm = $('scoreForm'), sgame = $('sgame'), stext = $('stext'), sval = $('sval'), scoreErr = $('scoreErr');
const toast = $('toast');
let viewDay = dayStr();
let afterSetup = null;

const fmt = (n) => (n === null || n === undefined || n === '') ? '–' : Number(n).toLocaleString('nl-NL');

const openSetup = (then) => {
  const p = getProfile();
  pname.value = p ? p.name : '';
  pgroup.value = p ? p.group : '';
  setupErr.textContent = '';
  afterSetup = then || null;
  setupDlg.showModal();
};
$('newCode').addEventListener('click', () => { pgroup.value = newGroupCode(); });
$('setupCancel').addEventListener('click', () => setupDlg.close());
setupForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const name = pname.value.trim(), group = pgroup.value.trim().toUpperCase();
  if (!name) { setupErr.textContent = 'Vul je naam in.'; return; }
  if (group.length < 4) { setupErr.textContent = 'Kies een groepscode van minstens 4 tekens, of tik op Nieuwe code.'; return; }
  setProfile({ name, group });
  setupDlg.close();
  home = { day: null, rows: [], records: [] };
  refreshHome();
  const f = afterSetup; afterSetup = null;
  if (f) f(); else if (!board.hidden) showBoard();
});

const setTab = (tab) => {
  document.querySelectorAll('[data-tab]').forEach((b) => {
    if (b.dataset.tab === tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  });
  const scores = tab === 'scores';
  if (!scores) refreshHome(); else markLbSeen();
  grid.hidden = scores; board.hidden = !scores;
  renderDayBar();
  document.querySelector('.hbtns').hidden = scores; $('who').hidden = !scores;
  if (scores && editing) { editing = false; editBtn.textContent = 'Bewerken'; editBtn.setAttribute('aria-pressed', false); render(); }
  window.scrollTo(0, 0);
};

// Leaderboards: Records (top 5) of Onderling (duels over een periode). Keuze wordt onthouden.
let lbView = 'records', lbDays = 30;
try { const v = JSON.parse(localStorage.getItem('quickplay-lb') || '{}'); if (v.view) lbView = v.view; if (v.days !== undefined) lbDays = v.days; } catch (e) {}
const saveLb = () => { try { localStorage.setItem('quickplay-lb', JSON.stringify({ view: lbView, days: lbDays })); } catch (e) {} };
const syncLbControls = () => {
  document.querySelectorAll('.seg [data-view]').forEach((b) => b.setAttribute('aria-selected', b.dataset.view === lbView));
  $('periods').hidden = lbView !== 'form';
  document.querySelectorAll('#periods [data-days]').forEach((b) => b.setAttribute('aria-pressed', Number(b.dataset.days) === lbDays));
};
document.querySelector('.seg').addEventListener('click', (e) => {
  const b = e.target.closest('[data-view]'); if (!b) return;
  lbView = b.dataset.view; saveLb(); boardList.innerHTML = ''; showBoard();
});
$('periods').addEventListener('click', (e) => {
  const b = e.target.closest('[data-days]'); if (!b) return;
  lbDays = Number(b.dataset.days); saveLb(); showBoard();
});

const formTile = (title, rows, me, isDay, wide, key = '') => {
  const spark = '';
  const list = rows.slice().sort((a, b) => b.wins - a.wins || (Number(b.avg_score) || 0) - (Number(a.avg_score) || 0));
  const duels = Math.max(0, ...list.map((r) => r.duels));
  const lead = list.length > 1 && list[0].wins > list[1].wins ? list[0].player : null;
  const head = `<h3><span>${esc(title)}</span>${lead ? `<span class="lead">♛ ${esc(lead)}</span>` : ''}</h3>`;
  const cls = `fm${wide ? ' wide' : ''}" data-chart="${esc(key)}`;
  if (!list.length) return `<div class="${cls}">${head}<p class="none">Nog niet gespeeld in deze periode</p></div>`;
  // dagscore: gemiddelde alleen over dagen waarop alles gespeeld is (kan dus leeg zijn)
  const avg = (r) => 'gem. ' + (r.avg_score === null || r.avg_score === undefined ? '–' : nf(r.avg_score));
  if (list.length === 2) {
    // ik links, de ander rechts
    const a = list.find((r) => r.player === me) || list[0], b = list.find((r) => r !== a);
    const ties = Math.min(a.ties, b.ties), total = a.wins + b.wins + ties;
    const pct = (n) => (total ? (n / total) * 100 : 0);
    return `<div class="${cls}">${head}`
      + `<div class="duel"><div class="who${lead === a.player ? ' lead' : ''}"><b>${esc(a.player)}</b><i>${a.wins}</i></div>`
      + `<div class="bar" role="img" aria-label="${esc(a.player)} ${a.wins}, gelijk ${ties}, ${esc(b.player)} ${b.wins}">${total ? `<span class="a" style="width:${pct(a.wins)}%"></span><span class="t" style="width:${pct(ties)}%"></span><span class="b" style="width:${pct(b.wins)}%"></span>` : ''}</div>`
      + `<div class="who r${lead === b.player ? ' lead' : ''}"><b>${esc(b.player)}</b><i>${b.wins}</i></div></div>`
      + `<div class="avg"><span>${avg(a)}</span><span>${duels} ${duels === 1 ? 'duel' : 'duels'}${ties ? ` · ${ties} gelijk` : ''}</span><span>${avg(b)}</span></div>${spark}</div>`;
  }
  // één speler of meer dan twee: lijstje
  return `<div class="${cls}">${head}<ul class="multi">` + list.map((r) => `<li><b>${esc(r.player)}</b><span>${r.wins} gewonnen</span><span>${avg(r)}</span></li>`).join('') + `</ul>${spark}</div>`;
};

// ---- Verloop per speler (voor de grafiek) ----
const seriesFor = (hist, filter, value) => {
  const out = {};
  hist.filter(filter).forEach((r) => { (out[r.player] = out[r.player] || []).push({ d: r.day, v: value(r) }); });
  return out;
};

const fmtDay = (d) => new Date(d + 'T12:00:00').toLocaleDateString('nl-NL', { day: 'numeric', month: 'short', year: 'numeric' });
const showBoard = async () => {
  setTab('scores');
  const p = getProfile();
  $('who').textContent = p ? `${p.name} · ${p.group}` : 'Instellen';
  if (!p) { boardList.innerHTML = '<p class="msg" style="grid-column:1/-1">Stel eerst je naam en groepscode in om scores met je vriend te delen.</p>'; openSetup(showBoard); return; }
  syncLbControls();
  if (lbView === 'form') {
    const since = lbDays ? dayStr(new Date(Date.now() - (lbDays - 1) * 86400000)) : null;
    let form;
    try { form = await loadForm(p.group, since); }
    catch (x) { boardList.innerHTML = '<p class="msg" style="grid-column:1/-1">Kon de onderlinge stand niet ophalen. Controleer je internetverbinding.</p>'; return; }
    if (lbView !== 'form') return;
    boardList.innerHTML = formTile('Dagscore', form.filter((r) => r.game === '_dagscore'), p.name, true, true, '_dagscore')
      + games.map((g) => { const k = gameKey(g); return formTile(g.name, form.filter((r) => r.game === k), p.name, false, false, k); }).join('');
    return;
  }
  let rows, dayTop;
  try { [rows, dayTop] = await Promise.all([loadTop(p.group), loadDayTop(p.group)]); }
  catch (x) { boardList.innerHTML = `<p class="msg" style="grid-column:1/-1">Kon de leaderboards niet ophalen. Controleer je internetverbinding.</p>`; return; }
  if (lbView !== 'records') return;
  const today = dayStr();
  const row = (r, i, val, hide) => `<li class="${r.player === p.name ? 'me' : ''}${r.day === today ? ' today' : ''}" data-day="${esc(fmtDay(r.day))}"${r.day === today ? ' title="Vandaag gehaald"' : ''}><span class="rk">${i + 1}</span><span class="pn">${esc(r.player)}</span><span class="sc">${hide ? HIDDEN : val}</span></li>`;
  const spoil = (r, k) => !!k && r.day === today && r.player !== p.name && !iPlayed(k); // dagscore nooit verbergen
  // brede tegel bovenaan: hoogste dagscores ooit
  const dayTile = `<div class="lb wide"><h3><span class="gt">Dagscore</span><span class="gd"></span></h3>` + (dayTop.length
    ? '<ol>' + dayTop.map((r, i) => row(r, i, nf(r.day_score), spoil(r, null))).join('') + '</ol>'
    : '<p class="none">Nog geen dagscores</p>') + '</div>';
  // zelfde volgorde als de Spellen-tab
  boardList.innerHTML = dayTile + games.map((g) => {
    const k = gameKey(g);
    const list = rows.filter((r) => r.game === k).sort((a, b) => a.rank - b.rank).slice(0, 5);
    return `<div class="lb"><h3><span class="gt">${esc(g.name)}</span><span class="gd"></span></h3>` + (list.length
      ? '<ol>' + list.map((r, i) => row(r, i, nf(r.score), spoil(r, k))).join('') + '</ol>'
      : '<p class="none">Nog geen scores</p>') + '</div>';
  }).join('');
};

// Tik op een score: die regel licht op en de datum staat bovenin de tegel (boven je duim).
let peekTimer = null;
const clearPeek = () => {
  clearTimeout(peekTimer);
  boardList.querySelectorAll('.lb.peeking').forEach((t) => t.classList.remove('peeking'));
  boardList.querySelectorAll('.lb li.peek').forEach((l) => l.classList.remove('peek'));
};
boardList.addEventListener('click', (e) => {
  const li = e.target.closest('.lb li');
  const was = li && li.classList.contains('peek');
  clearPeek();
  if (!li || was) return;
  const tile = li.closest('.lb');
  li.classList.add('peek');
  tile.querySelector('.gd').textContent = li.dataset.day;
  tile.classList.add('peeking');
  peekTimer = setTimeout(clearPeek, 4000);
});

const showGames = () => setTab('games');

document.querySelector('.tabs').addEventListener('click', (e) => {
  const b = e.target.closest('[data-tab]');
  if (!b) return;
  // Leaderboards opent altijd op Records (de top 5); de gekozen periode van Onderling blijft wel bewaard.
  if (b.dataset.tab === 'scores') { viewDay = dayStr(); lbView = 'records'; boardList.innerHTML = ''; showBoard(); } else showGames();
});
$('who').addEventListener('click', () => openSetup());

const openScore = (g, shared) => {
  const go = () => {
    sgame.innerHTML = games.map((x, i) => `<option value="${i}">${esc(x.name)}</option>`).join('');
    if (g) sgame.value = String(games.indexOf(g));
    stext.value = ''; sval.value = ''; scoreErr.textContent = '';
    if (!scoreDlg.open) scoreDlg.showModal();
    if (shared) { stext.value = shared.trim(); fillFromText(); } else tryPaste(true);
  };
  if (!getProfile()) openSetup(go); else go();
};
const fillFromText = () => {
  const k = detectGame(stext.value);
  if (k) { const i = games.findIndex((g) => gameKey(g) === k); if (i >= 0) sgame.value = String(i); }
  const n = parseScore(stext.value);
  if (n !== null && n !== undefined) sval.value = String(n);
};
const tryPaste = async (quiet) => {
  try {
    const t = await navigator.clipboard.readText();
    if (t && t.trim()) { stext.value = t.trim(); fillFromText(); }
    else if (!quiet) scoreErr.textContent = 'Het klembord is leeg. Tik eerst in het spel op Delen.';
  } catch (x) {
    if (!quiet) scoreErr.textContent = 'Plakken lukt hier niet automatisch. Houd het tekstvak ingedrukt en kies Plakken.';
  }
};
$('paste').addEventListener('click', () => tryPaste(false));
stext.addEventListener('input', fillFromText);
$('scoreCancel').addEventListener('click', () => scoreDlg.close());
scoreForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const p = getProfile(), g = games[+sgame.value];
  if (!p || !g) return;
  const raw = sval.value.trim();
  const score = raw === '' ? null : Number(raw.replace(/\./g, '').replace(',', '.'));
  if (raw !== '' && !Number.isFinite(score)) { scoreErr.textContent = 'De score moet een getal zijn.'; return; }
  if (score === null && !stext.value.trim()) { scoreErr.textContent = 'Plak je uitslag of vul een score in.'; return; }
  const btn = $('scoreSave'); btn.disabled = true; btn.textContent = 'Opslaan…';
  try {
    await saveScore({ group: p.group, player: p.name, game: gameKey(g), day: dayStr(), score, result: stext.value.trim().slice(0, 2000) || null });
    scoreDlg.close();
    viewDay = dayStr();
    await refreshHome();
    showBoard();
    announceRecord(g);
  } catch (x) {
    scoreErr.textContent = 'Opslaan lukte niet. ' + x.message;
  } finally { btn.disabled = false; btn.textContent = 'Opslaan'; }
});

// ---- Viering ----
const reduceMotion = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const confetti = () => {
  if (reduceMotion()) return;
  const c = $('confetti'), ctx = c.getContext('2d');
  const W = c.width = innerWidth * devicePixelRatio, H = c.height = innerHeight * devicePixelRatio;
  const cols = ['#3b1760', '#e6a92a', '#8ed3b8', '#ff8fa3', '#ffd23d'];
  const parts = Array.from({ length: 140 }, () => ({
    x: W / 2 + (Math.random() - .5) * W * .3, y: H * .35, vx: (Math.random() - .5) * 14 * devicePixelRatio,
    vy: (-Math.random() * 16 - 6) * devicePixelRatio, s: (5 + Math.random() * 6) * devicePixelRatio, r: Math.random() * 6, vr: (Math.random() - .5) * .4, c: cols[Math.floor(Math.random() * cols.length)]
  }));
  const t0 = performance.now();
  const step = (t) => {
    const el = t - t0;
    ctx.clearRect(0, 0, W, H);
    parts.forEach((q) => { q.vy += .45 * devicePixelRatio; q.vx *= .99; q.x += q.vx; q.y += q.vy; q.r += q.vr;
      ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.r); ctx.globalAlpha = Math.max(0, 1 - el / 1800); ctx.fillStyle = q.c; ctx.fillRect(-q.s / 2, -q.s / 4, q.s, q.s / 2); ctx.restore(); });
    if (el < 1800) requestAnimationFrame(step); else ctx.clearRect(0, 0, W, H);
  };
  requestAnimationFrame(step);
};
// dagscore telt even op naar het nieuwe getal
const shownScore = {};
const countUp = () => {
  document.querySelectorAll('#daybar [data-to]').forEach((el) => {
    const key = el.dataset.key, to = Number(el.dataset.to), from = shownScore[key] ?? to;
    shownScore[key] = to;
    if (from === to || reduceMotion()) { el.textContent = to; return; }
    const t0 = performance.now(), dur = 700;
    const tick = (t) => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3); el.textContent = Math.round(from + (to - from) * e); if (k < 1) requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  });
};
// je wint de dag: één keer per dag confetti
const CELEB = 'quickplay-celebrated';
const maybeCelebrateDay = (done, open, winner) => {
  const p = getProfile();
  if (!p || !isToday() || !done || !open || winner !== p.name) return;
  let last = ''; try { last = localStorage.getItem(CELEB) || ''; } catch (e) {}
  if (last === dayStr()) return;
  try { localStorage.setItem(CELEB, dayStr()); } catch (e) {}
  setTimeout(() => { confetti(); showInfo('🏆 Je wint vandaag!'); }, 400);
};

// Nieuw record: kom je met deze score in een top 5 (spel of dagscore), dan zie je meteen welke plek.
const announceRecord = async (g) => {
  const p = getProfile();
  if (!p) return;
  try {
    const today = dayStr(), k = gameKey(g);
    const [top, dayTop] = await Promise.all([loadTop(p.group), loadDayTop(p.group)]);
    const mine = top.find((r) => r.game === k && r.player === p.name && r.day === today);
    const myDay = iDoneAll() ? dayTop.find((r) => r.player === p.name && r.day === today) : null;
    const parts = [];
    if (mine) parts.push(Number(mine.rank) === 1 ? `Nieuw record bij ${g.name}!` : `Plek ${mine.rank} in de top 5 van ${g.name}`);
    if (myDay) parts.push(Number(myDay.rank) === 1 ? 'en je hoogste dagscore ooit!' : `dagscore op plek ${myDay.rank}`);
    if (parts.length) { showInfo('🎉 ' + parts.join(' · ')); confetti(); }
  } catch (e) {}
};
const showInfo = (text) => {
  $('toastText').textContent = text;
  $('toastGo').hidden = true;
  toast.hidden = false; toast.classList.add('info');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hideToast, 6000);
};

// Na een spel: vraag of je je score wilt toevoegen.
let toastTimer = null;
function hideToast() { toast.hidden = true; toast.classList.remove('info'); $('toastGo').hidden = false; clearTimeout(toastTimer); }
const offerScore = () => {
  if (!lastGame || Date.now() - lastGame.t < 4000) return;
  const g = lastGame.g; lastGame = null;
  $('toastGo').hidden = false; toast.classList.remove('info');
  $('toastText').textContent = `${g.name} gespeeld?`;
  toast.hidden = false;
  $('toastGo').onclick = () => { hideToast(); openScore(g); };
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hideToast, 15000);
};
$('toastX').addEventListener('click', hideToast);

// Gedeeld via het Android-deelmenu (Delen → Quickplay): meteen het venster Score toevoegen openen.
if (Capacitor.isNativePlatform()) {
  const ShareReceiver = registerPlugin('ShareReceiver');
  let lastShared = '', lastAt = 0;
  const onShared = (text) => {
    if (!text || !text.trim()) return;
    if (text === lastShared && Date.now() - lastAt < 5000) return; // niet dubbel
    lastShared = text; lastAt = Date.now();
    hideToast(); lastGame = null;
    if (setupDlg.open) setupDlg.close();
    openScore(null, text);
  };
  try {
    ShareReceiver.addListener('shared', (d) => onShared(d && d.text));
    ShareReceiver.getShared().then((r) => onShared(r && r.text)).catch(() => {});
  } catch (e) {}
}
try { InAppBrowser.addListener('browserClosed', () => setTimeout(offerScore, 300)); } catch (e) {}
document.addEventListener('visibilitychange', () => { if (!document.hidden) { shownDay = dayStr(); setTimeout(offerScore, 300); refreshHome(); } });
window.addEventListener('focus', () => setTimeout(offerScore, 300));

render();
// ---------------- Grafiek bij ingedrukt houden ----------------
const chartDlg = $('chartDlg');
// Voortschrijdend gemiddelde per speler over 'win' kalenderdagen (alleen dagen waarop gespeeld is).
const movingAvg = (pts, win) => {
  const sorted = pts.slice().sort((a, b) => a.d.localeCompare(b.d));
  return sorted.map((x) => {
    const end = new Date(x.d + 'T12:00:00'), start = new Date(end); start.setDate(start.getDate() - (win - 1));
    const s0 = dayStr(start);
    const inWin = sorted.filter((y) => y.d >= s0 && y.d <= x.d);
    return { d: x.d, v: inWin.reduce((a, b) => a + b.v, 0) / inWin.length };
  });
};
const maWindow = (from, to) => {
  if (lbDays === 7) return 3;
  if (lbDays === 30) return 7;
  const span = Math.round((new Date(to + 'T12:00:00') - new Date(from + 'T12:00:00')) / 86400000) + 1;
  return Math.max(7, Math.min(30, Math.round(span / 8)));
};
const bigChart = (series, me, from, to) => {
  const players = Object.keys(series);
  const vals = players.flatMap((n) => series[n].map((x) => x.v));
  if (!vals.length) return '<p class="none">Nog geen scores in deze periode.</p>';
  let lo = Math.min(...vals), hi = Math.max(...vals);
  if (hi - lo < 1) { lo -= 1; hi += 1; }
  const pad = (hi - lo) * 0.08; lo -= pad; hi += pad;
  const W = 320, H = 170, L = 40, R = 8, T = 10, B = 22;
  const d0 = new Date(from + 'T12:00:00'), span = Math.max(1, Math.round((new Date(to + 'T12:00:00') - d0) / 86400000));
  const X = (d) => L + ((new Date(d + 'T12:00:00') - d0) / 86400000 / span) * (W - L - R);
  const Y = (v) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  const ticks = [lo + pad, (lo + hi) / 2, hi - pad].map((v) => `<line x1="${L}" x2="${W - R}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" class="g"/><text x="${L - 6}" y="${(Y(v) + 4).toFixed(1)}" class="yl">${nf(Math.round(v))}</text>`).join('');
  const xl = [from, to].map((d, i) => `<text x="${i ? W - R : L}" y="${H - 4}" class="xl" text-anchor="${i ? 'end' : 'start'}">${esc(new Date(d + 'T12:00:00').toLocaleDateString('nl-NL', { day: 'numeric', month: 'short' }))}</text>`).join('');
  // losse scores als lichte stipjes, lijn = voortschrijdend gemiddelde
  const win = maWindow(from, to);
  const lines = players.sort((a, b) => (a === me ? 1 : 0) - (b === me ? 1 : 0)).map((n) => {
    const pts = series[n].slice().sort((a, b) => a.d.localeCompare(b.d));
    const ma = movingAvg(pts, win);
    const cls = n === me ? 'me' : 'ot';
    return pts.map((x) => `<circle class="${cls} raw" cx="${X(x.d).toFixed(1)}" cy="${Y(x.v).toFixed(1)}" r="2.4"/>`).join('')
      + (ma.length > 1 ? `<polyline class="${cls}" points="${ma.map((x) => X(x.d).toFixed(1) + ',' + Y(x.v).toFixed(1)).join(' ')}"/>` : '')
      + (ma.length ? `<circle class="${cls}" cx="${X(ma[ma.length - 1].d).toFixed(1)}" cy="${Y(ma[ma.length - 1].v).toFixed(1)}" r="3.5"/>` : '');
  }).join('');
  const legend = players.sort((a, b) => (a === me ? -1 : 0) - (b === me ? -1 : 0)).map((n) => {
    const v = series[n].map((x) => x.v); const avg = Math.round(v.reduce((a, b) => a + b, 0) / v.length);
    return `<span class="${n === me ? 'me' : 'ot'}"><i></i>${esc(n)} <small>gem. ${nf(avg)} · beste ${nf(Math.round(Math.max(...v)))}</small></span>`;
  }).join('');
  return `<svg class="bigchart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Verloop van de scores">${ticks}${xl}${lines}</svg><div class="legend">${legend}</div>`;
};
const openChart = async (g) => {
  const p = getProfile();
  if (!p) return;
  $('chartTitle').textContent = g ? g.name : 'Dagscore';
  $('chartSub').textContent = lbDays ? `laatste ${lbDays} dagen` : 'altijd';
  $('chartBody').innerHTML = '';
  chartDlg.showModal();
  const to = dayStr();
  let from = lbDays ? dayStr(new Date(Date.now() - (lbDays - 1) * 86400000)) : null;
  let hist = [];
  try { hist = await loadHistory(p.group, from); } catch (e) { $('chartBody').innerHTML = '<p class="none">Kon de scores niet ophalen.</p>'; return; }
  if (!from) from = hist.length ? hist.map((r) => r.day).sort()[0] : to;
  // geen spoilers: scores van anderen van vandaag weglaten als je zelf nog niet (alles) gespeeld hebt
  const hideToday = (r, k) => !!k && r.day === to && r.player !== p.name && !iPlayed(k);
  let series = {};
  if (g) {
    const k = gameKey(g);
    series = seriesFor(hist, (r) => r.game === k && !hideToday(r, k), (r) => Number(r.score));
  } else {
    // alleen complete dagen: de speler heeft die dag alle spellen met een max gespeeld
    const scoredKeys = games.filter((x) => maxFor(x)).map(gameKey);
    const tot = {}, cnt = {};
    hist.forEach((r) => {
      const gg = games.find((x) => gameKey(x) === r.game); const m = gg && maxFor(gg);
      if (!m || hideToday(r, null)) return;
      const k = r.player + '|' + r.day;
      tot[k] = (tot[k] || 0) + Math.min(Number(r.score) / m, 1) * 100;
      (cnt[k] = cnt[k] || new Set()).add(r.game);
    });
    Object.entries(tot).forEach(([k, v]) => {
      if (!scoredKeys.length || cnt[k].size < scoredKeys.length) return;
      const [n, d] = k.split('|'); (series[n] = series[n] || []).push({ d, v: Math.round(v) });
    });
  }
  $('chartBody').innerHTML = bigChart(series, p.name, from, to);
};
$('chartClose').addEventListener('click', () => chartDlg.close());
chartDlg.addEventListener('click', (e) => { if (e.target === chartDlg) chartDlg.close(); });

// ingedrukt houden (zonder te scrollen) op een spelkaart of het dagscore-blok
let lp = null, lpFired = false;
const lpStart = (e, target) => {
  if (e.target.closest('button')) return;
  lpFired = false;
  lp = { x: e.clientX, y: e.clientY, t: setTimeout(() => { lpFired = true; lp = null; try { navigator.vibrate && navigator.vibrate(12); } catch (x) {} openChart(target()); }, 450) };
};
const lpCancel = (e) => { if (!lp) return; if (e && e.type === 'pointermove' && Math.hypot(e.clientX - lp.x, e.clientY - lp.y) < 10) return; clearTimeout(lp.t); lp = null; };
boardList.addEventListener('pointerdown', (e) => {
  const t = e.target.closest('.fm[data-chart]');
  if (!t || lbView !== 'form') return;
  const k = t.dataset.chart;
  lpStart(e, () => (k === '_dagscore' ? null : games.find((g) => gameKey(g) === k)));
});
['pointermove', 'pointerup', 'pointercancel', 'pointerleave'].forEach((t) => boardList.addEventListener(t, lpCancel));
boardList.addEventListener('contextmenu', (e) => { if (e.target.closest('.fm')) e.preventDefault(); });
$('daybar').addEventListener('click', (e) => {
  const b = e.target.closest('[data-day]');
  if (b && !b.disabled) goDay(Number(b.dataset.day));
});

// ---------------- Omlaag trekken en vegen ----------------
const ptr = $('ptr');
let touch = null;
const anyDialogOpen = () => !!document.querySelector('dialog[open]');
document.addEventListener('touchstart', (e) => {
  if (anyDialogOpen() || drag || e.touches.length !== 1) { touch = null; return; }
  const t = e.touches[0];
  touch = { x: t.clientX, y: t.clientY, top: window.scrollY <= 0, inBar: !!e.target.closest('#daybar'), mode: null, dy: 0 };
}, { passive: true });
document.addEventListener('touchmove', (e) => {
  if (!touch) return;
  const t = e.touches[0], dx = t.clientX - touch.x, dy = t.clientY - touch.y;
  if (!touch.mode) {
    if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.4) touch.mode = 'swipe';
    else if (dy > 12 && touch.top && Math.abs(dy) > Math.abs(dx)) touch.mode = 'pull';
    else if (Math.abs(dy) > 12) { touch = null; return; }
  }
  if (touch.mode === 'pull') {
    touch.dy = Math.max(0, dy);
    const pull = Math.min(90, touch.dy * 0.5);
    ptr.style.transform = `translateY(${pull - 10}px) rotate(${pull * 4}deg)`;
    ptr.style.opacity = Math.min(1, pull / 40);
    ptr.classList.toggle('ready', pull >= 60);
  }
  touch.dx = dx;
}, { passive: true });
document.addEventListener('touchend', async () => {
  const t = touch; touch = null;
  if (!t) return;
  if (t.mode === 'pull') {
    if (Math.min(90, t.dy * 0.5) >= 60) {
      ptr.classList.remove('ready'); ptr.classList.add('spin'); ptr.style.transform = 'translateY(40px)';
      try { await refreshHome(); if (!board.hidden) await showBoard(); } catch (e) {}
      await new Promise((r) => setTimeout(r, 300));
    }
    ptr.classList.remove('spin', 'ready'); ptr.style.transform = ''; ptr.style.opacity = '';
    return;
  }
  if (t.mode === 'swipe' && Math.abs(t.dx || 0) > 60) {
    if (t.inBar && board.hidden) { goDay(t.dx > 0 ? -1 : 1); return; } // dagscore-blok: vorige/volgende dag
    if (editing) return;
    if (t.dx < 0 && board.hidden) { viewDay = dayStr(); lbView = 'records'; boardList.innerHTML = ''; showBoard(); }
    else if (t.dx > 0 && !board.hidden) showGames();
  }
}, { passive: true });

// ---------------- Herinneringen ----------------
const remDlg = $('remDlg'), remOn = $('remOn'), remTimes = $('remTimes'), remInfo = $('remInfo'), remErr = $('remErr');
const remaining = () => {
  const p = getProfile();
  if (!p) return games.length;
  return games.filter((g) => !todayRows().some((r) => r.player === p.name && r.game === gameKey(g) && r.score !== null && r.score !== undefined)).length;
};
const updateBell = () => {
  const r = getReminders();
  $('bell').classList.toggle('on', r.on);
};
const planReminders = async () => {
  const plan = await reschedule({ remainingToday: remaining(), totalGames: games.length });
  updateBell();
  return plan;
};
const nextText = (plan) => {
  if (!plan.length) return '';
  const at = plan.map((n) => n.schedule.at).sort((a, b) => a - b)[0];
  const today = dayStr(), tom = dayStr(new Date(Date.now() + 86400000)), d = dayStr(at);
  const hm = at.toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' });
  const when = d === today ? 'vandaag' : d === tom ? 'morgen' : at.toLocaleDateString('nl-NL', { weekday: 'long' });
  return `Volgende melding: ${when} om ${hm}.` + (remaining() === 0 && d !== today ? ' Je hebt vandaag alles gespeeld.' : '');
};
const timeRow = (t) => `<div class="trow"><input type="time" value="${esc(t)}" required><button type="button" data-rm aria-label="Tijd verwijderen">×</button></div>`;
const readTimes = () => [...remTimes.querySelectorAll('input[type=time]')].map((i) => i.value).filter(Boolean);
const syncRemUi = () => { remTimes.classList.toggle('off', !remOn.checked); $('remAdd').disabled = !remOn.checked; };
$('bell').addEventListener('click', async () => {
  const r = getReminders();
  remOn.checked = r.on;
  remTimes.innerHTML = (r.times.length ? r.times : ['19:30']).map(timeRow).join('');
  remErr.textContent = '';
  remInfo.textContent = r.on ? nextText(await reschedule({ remainingToday: remaining(), totalGames: games.length })) : '';
  syncRemUi();
  remDlg.showModal();
});
remOn.addEventListener('change', syncRemUi);
$('remAdd').addEventListener('click', () => {
  const last = readTimes().slice(-1)[0] || '19:30';
  const [h, m] = last.split(':').map(Number);
  const nt = `${String((h + 2) % 24).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  remTimes.insertAdjacentHTML('beforeend', timeRow(nt));
});
remTimes.addEventListener('click', (e) => {
  const b = e.target.closest('[data-rm]');
  if (b && remTimes.children.length > 1) b.closest('.trow').remove();
});
$('remCancel').addEventListener('click', () => remDlg.close());
$('remForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const times = readTimes();
  if (remOn.checked && !times.length) { remErr.textContent = 'Kies minstens één tijd.'; return; }
  if (remOn.checked && !(await ensurePermission())) {
    remErr.textContent = 'Quickplay mag nog geen meldingen sturen. Sta dat toe bij Instellingen → Apps → Quickplay → Meldingen.';
    return;
  }
  setReminders({ on: remOn.checked, times });
  const plan = await planReminders();
  remInfo.textContent = nextText(plan);
  remDlg.close();
});

updateBell();
refreshHome();
updateLbDot();
planReminders();
