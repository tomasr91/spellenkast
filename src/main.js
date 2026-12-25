import { Capacitor, registerPlugin, SystemBars, SystemBarsStyle } from '@capacitor/core';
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
import { esc, nf } from './util.js';
import { bigChart } from './chart.js';
import { confetti, reduceMotion } from './fx.js';
import { wens, lampjes, figuurtjes, rand, startSeizoen } from './seizoen.js';
import { makeBackup } from './backup.js';
import { checkForUpdate, openDownload, versionLabel } from './update.js';
const ICON_CHECK = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';
const ICON_PEN = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>';
import { getProfile, setProfile, newGroupCode, dayStr, saveScore, loadScores, deleteScore, loadTop, loadDayTop, loadForm, loadHistory, loadGroupGames, loadGameMax, addGroupGame, removeGroupGame, parseScore, detectGame, isDemo } from './scores.js';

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

const hash = (s) => { let h = 0; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; };
const GRIP = '<svg viewBox="0 0 18 18" fill="currentColor" aria-hidden="true"><circle cx="6" cy="4" r="1.6"/><circle cx="12" cy="4" r="1.6"/><circle cx="6" cy="9" r="1.6"/><circle cx="12" cy="9" r="1.6"/><circle cx="6" cy="14" r="1.6"/><circle cx="12" cy="14" r="1.6"/></svg>';

const card = (g, i, fig = '') => {
  const m = metaFor(g);
  const bg = m ? m.bg : TINTS[hash(g.name + g.url) % TINTS.length];
  const ini = esc((g.name.trim()[0] || '?').toUpperCase());
  const img = m
    ? `<img class="${m.fit}" src="${esc(m.image)}" alt="" loading="lazy" decoding="async" data-ini="${ini}">`
    : `<img class="icon" src="${esc(faviconFor(g))}" alt="" loading="lazy" data-ini="${ini}">`;
  return `<div class="card" role="button" tabindex="0" data-idx="${i}" aria-label="Speel ${esc(g.name)}">`
    + `<button class="del" type="button" data-del="${i}" aria-label="Verwijder ${esc(g.name)}">×</button>`
    + `<div class="art" style="--pbg:${bg}">${img}</div>${fig}`
    + `<div class="info"><span class="name">${g.isNew ? '<span class="newtag">Nieuw</span>' : ''}${esc(g.name)}${g.isNew && g.addedBy ? `<span class="newby">van ${esc(g.addedBy)}</span>` : ''}</span>${cardStats(g)}${myScoreBtn(g, i)}</div>`
    + `<span class="grip" data-grip aria-label="Versleep ${esc(g.name)}">${GRIP}</span></div>`;
};
// In Bewerken: knop om je eigen score van vandaag aan te passen
const myToday = (g) => { const p = getProfile(); return p ? todayRows().find((r) => r.player === p.name && r.game === gameKey(g)) : null; };
const myScoreBtn = (g, i) => {
  if (canAddPast()) return ''; // eerdere dag: toevoegen gaat via de regel in de scores (cardStats)
  const r = isToday() ? myToday(g) : null;
  return r ? `<button type="button" class="myscore" data-edit="${i}" aria-label="Jouw score aanpassen">${ICON_PEN}${nf(r.score)}</button>` : '';
};

// Max score van een spel: uit de catalogus, of zelf opgegeven bij toevoegen.
// Max per vast spel komt uit de database (game_max) en wordt bewaard voor offline gebruik;
// eigen spellen hebben hun max zelf (opgegeven bij toevoegen, gedeeld via group_games).
let gameMax = {};
try { gameMax = JSON.parse(localStorage.getItem('quickplay-game-max')) || {}; } catch (e) {}
const refreshGameMax = async () => {
  try {
    const rows = await loadGameMax();
    const next = {}; rows.forEach((r) => { next[r.game] = Number(r.max_score); });
    const changed = JSON.stringify(next) !== JSON.stringify(gameMax);
    gameMax = next;
    try { localStorage.setItem('quickplay-game-max', JSON.stringify(gameMax)); } catch (e) {}
    if (changed && !drag) render();
  } catch (e) { /* offline: bewaarde waarden gebruiken */ }
};
const maxFor = (g) => gameMax[gameKey(g)] || Number(g.max) || 0;

// ---- Scores van vandaag op de Spellen-tab ----
let home = { day: null, rows: [] };
try { const c = JSON.parse(localStorage.getItem('quickplay-home')); if (c && c.rows) home = c; } catch (e) {}
const todayRows = () => (home.day === dayStr() ? home.rows : []);
// Getoonde dag op Spellen (vandaag of een eerdere dag via de pijltjes in het dagscore-blok)
let shownDay = dayStr();
const pastRows = {}; // cache per dag
const isToday = () => shownDay === dayStr();
// Eerdere dag (zonder grens): pas als de scores van die dag geladen zijn
const canAddPast = () => !isToday() && !!getProfile() && shownDay in pastRows;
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
    return '<span class="stats">' + all.slice(0, 2).map((r) => `<span class="ts done" title="Gespeeld; score zie je als je zelf gespeeld hebt"><b>${esc(r.player)}</b><i aria-label="gespeeld">${ICON_CHECK}</i></span>`).join('') + '</span>';
  }
  const top = all.sort((a, b) => Number(b.score) - Number(a.score)).slice(0, 2);
  const best = top.length > 1 ? Number(top[0].score) : null;
  return '<span class="stats">' + top.map((r) => `<span class="ts${Number(r.score) === best ? ' win' : ''}${topRank(r.player, k) ? ' top' : ''}"><b>${topRank(r.player, k) ? `<span class="rk5">#${topRank(r.player, k)}</span>` : ''}${esc(r.player)}</b><i>${nf(r.score)}</i></span>`).join('') + '</span>';
};

// Dagscore: per spel score / max × 100 (max 100 per spel), opgeteld over alle spellen met een max.
const TROPHY = '<svg class="cup" viewBox="0 0 24 24" aria-label="winnaar"><path d="M7 3h10v2h3v3a4 4 0 0 1-4 4h-.3A5 5 0 0 1 13 14.9V17h3v3H8v-3h3v-2.1A5 5 0 0 1 8.3 12H8a4 4 0 0 1-4-4V5h3V3zm0 4H6v1a2 2 0 0 0 1 1.7V7zm10 0v2.7A2 2 0 0 0 18 8V7h-1z"/></svg>';

// Dagscore: per spel score / max × 100 (max 100 per spel), opgeteld over alle spellen met een max.
// Klaar = iedereen die vandaag meedoet heeft alle spellen met een max gespeeld.
// Spellen van de groep, ook verwijderde (voor de dagscore van eerdere dagen); bewaard voor offline.
let groupRows = [];
try { groupRows = JSON.parse(localStorage.getItem('quickplay-group-rows')) || []; } catch (e) {}
const rowFor = (key) => groupRows.find((r) => r.game_key === key);
const maxForKey = (key) => { const g = games.find((x) => gameKey(x) === key); return (g && maxFor(g)) || gameMax[key] || Number((rowFor(key) || {}).max_score) || 0; };
// Welke spellen telden mee op een dag: vandaag de huidige lijst, eerder wat er toen in de lijst stond.
const activeOn = (day) => {
  if (day === dayStr()) return games.filter((g) => maxFor(g)).map(gameKey);
  const local = (t) => (t ? dayStr(new Date(t)) : null);
  const keys = new Set([...Object.keys(gameMax), ...groupRows.map((r) => r.game_key), ...games.map(gameKey)]);
  return [...keys].filter((k) => {
    if (!maxForKey(k)) return false;
    const r = rowFor(k), gone = r && local(r.removed_at);
    if (gone && gone <= day) return false;
    if (DEFAULT.some((d) => gameKey(d) === k)) return true;
    return !r || !r.created_at || local(r.created_at) <= day;
  });
};
// Dagscore = gemiddeld percentage × 10 (0–1000) over de spellen van die dag (actief die dag, of die dag gespeeld).
const gamesOnDay = (day, rows) => new Set([...activeOn(day), ...rows.filter((r) => r.day === day && r.score !== null && maxForKey(r.game)).map((r) => r.game)]).size || 1;
const dayScores = () => {
  const p = getProfile();
  const active = activeOn(shownDay);
  const per = {}, played = {};
  shownRows().forEach((r) => {
    const max = maxForKey(r.game);
    if (!max || r.score === null || r.score === undefined) return;
    per[r.player] = (per[r.player] || 0) + Math.min(Number(r.score) / max, 1) * 100;
    if (active.includes(r.game)) (played[r.player] = played[r.player] || new Set()).add(r.game);
  });
  if (p && Object.keys(per).length && !(p.name in per)) per[p.name] = 0;
  const n = gamesOnDay(shownDay, shownRows());
  const list = Object.entries(per).map(([name, v]) => ({ name, score: Math.round(v / n * 10) })).sort((a, b) => b.score - a.score);
  const done = list.length > 1 && active.length > 0 && list.every((x) => (played[x.name] || new Set()).size >= active.length);
  return { list, done };
};
const dayLabel = () => {
  if (isToday()) return wens();
  if (shownDay === dayStr(new Date(Date.now() - 86400000))) return 'Gisteren';
  return new Date(shownDay + 'T12:00:00').toLocaleDateString('nl-NL', { weekday: 'short', day: 'numeric', month: 'short' });
};
const dayNav = () => `<div class="dnav"><button type="button" data-day="-1" aria-label="Vorige dag">‹</button><span>${esc(dayLabel())}</span><button type="button" data-day="1" aria-label="Volgende dag"${isToday() ? ' disabled' : ''}>›</button></div>`;
// Feestdagen: laagje sneeuw op het bovenste blok, en per spel een lampje (kerst) of ster (nieuwjaar)
const SNEEUWKAP = '<svg class="kap" viewBox="0 0 356 20" preserveAspectRatio="none" aria-hidden="true"><path class="k2" transform="translate(0 1.6)" d="M4 13C0 9 4 5 13 4 36 0 60 2 86 4s48-4 78-3 46 4 78 2 52-2 74 0 24 1 31 3 9 4 5 7c-3 3-9 1-14 0s-12 4-20 4-12-4-22-4-14 6-24 6-14-5-28-5-18 3-30 3-16-4-28-4-14 6-26 6-14-5-28-5-16 3-28 3-14-4-26-4-10 5-19 5-10-5-19-5-7 3-12 2-8-2-13-2-7 2-11 0Z"/><path class="k1" d="M4 13C0 9 4 5 13 4 36 0 60 2 86 4s48-4 78-3 46 4 78 2 52-2 74 0 24 1 31 3 9 4 5 7c-3 3-9 1-14 0s-12 4-20 4-12-4-22-4-14 6-24 6-14-5-28-5-18 3-30 3-16-4-28-4-14 6-26 6-14-5-28-5-16 3-28 3-14-4-26-4-10 5-19 5-10-5-19-5-7 3-12 2-8-2-13-2-7 2-11 0Z"/></svg>'; // alleen zichtbaar met kerst (css)
const renderLampjes = () => {
  const p = getProfile(), day = board.hidden ? shownDay : dayStr(), rows = board.hidden ? shownRows() : todayRows();
  const toen = activeOn(day); // eerdere dag: alleen de spellen die toen in de lijst stonden
  lampjes(games.filter((g) => day === dayStr() || !maxFor(g) || toen.includes(gameKey(g))).map((g) => { const key = gameKey(g); return { key, aan: !p || rows.some((r) => r.player === p.name && r.game === key && r.score !== null && r.score !== undefined) }; }), day === dayStr() ? day : '');
};
window.addEventListener('resize', () => renderLampjes());
const renderDayBar = () => {
  const bar = $('daybar');
  const p = getProfile();
  renderLampjes();
  if (!p || editing || !board.hidden) { bar.hidden = true; return; }
  const { list, done } = dayScores();
  const top = list.length > 1 ? list[0].score : null;
  const tie = list.length > 1 && list[0].score === list[1].score;
  bar.hidden = false;
  bar.classList.toggle('final', done);
  // dagscore is altijd zichtbaar (geen spoilerregel); alleen scores per spel worden verborgen
  const open = true;
  bar.classList.toggle('final', done && open);
  bar.innerHTML = SNEEUWKAP + rand() + dayNav() + (list.length
    ? '<div class="dp">' + list.map((x) => {
        const mine = x.name === p.name;
        if (!open && !mine) return `<div class="dpl"><b>${esc(x.name)}</b><i>${HIDDEN}</i></div>`;
        const lead = open && x.score === top;
        return `<div class="dpl${lead ? ' win' : ''}"><b>${dayRank(x.name) ? `<span class="rk5">#${dayRank(x.name)}</span>` : ''}${esc(x.name)}${lead && done && !tie ? ' ' + TROPHY : ''}</b><i class="${dayRank(x.name) ? 'top' : ''}" data-to="${x.score}" data-key="${esc(shownDay + '|' + x.name)}">${nf(shownScore[shownDay + '|' + x.name] ?? x.score)}</i></div>`;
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
    groupRows = remote;
    try { localStorage.setItem('quickplay-group-rows', JSON.stringify(remote)); } catch (e) {}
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
      } else if (r.max_score && !gameMax[r.game_key] && Number(r.max_score) !== Number(mine.max)) { mine.max = Number(r.max_score); changed = true; } // max van de groep volgen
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
    home = { day, rows, top, dayTop };
    try { localStorage.setItem('quickplay-home', JSON.stringify(home)); } catch (e) {}
    if (!drag) render();
    planReminders();
    updateLbDot();
  } catch (e) { /* offline: laat de laatst bekende scores staan */ }
};

const render = () => {
  app.classList.toggle('manual', editing);
  grid.classList.toggle('editing', editing);
  // Spel toevoegen staat alleen in Bewerken (via Instellingen)
  const me = getProfile(), mijn = shownRows();
  const figs = figuurtjes(games.map((g) => { const key = gameKey(g); return { key, aan: !me || mijn.some((r) => r.player === me.name && r.game === key && r.score !== null && r.score !== undefined) }; }), isToday() ? shownDay : ''); // dag leeg = niets animeren
  grid.innerHTML = games.map((g, i) => card(g, i, figs[i])).join('')
    + (editing ? '<button class="add" type="button" id="addBtn"><span>+</span>Spel toevoegen</button>' : '');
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

const open = (i) => {
  const g = games[i];
  if (!g || editing) return;
  if (g.isNew) { delete g.isNew; delete g.addedBy; save(); render(); }
  if (isDemo) return;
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
// Spel ingedrukt houden dat je op de getoonde dag niet hebt gespeeld: score zelf invullen
// (vandaag of een eerdere dag). Daarna opent de tik het spel niet.
let press = null, pressFired = false;
const cancelPress = () => { if (press) { clearTimeout(press.t); press = null; } };
grid.addEventListener('pointerdown', (e) => {
  const p = getProfile();
  if (editing || !p || e.button > 0 || !(isToday() || canAddPast())) return;
  const c = e.target.closest('.card'); if (!c) return;
  const g = games[+c.dataset.idx]; if (!g) return;
  const mine = shownRows().find((r) => r.player === p.name && r.game === gameKey(g));
  if (mine && !mine.typed) return; // via Delen ingevoerd: niet via vasthouden aan te passen
  const day = shownDay;
  cancelPress();
  press = { x: e.clientX, y: e.clientY, t: setTimeout(() => {
    press = null; pressFired = true;
    if (navigator.vibrate) navigator.vibrate(15);
    openScorePast(g, day, mine);
  }, 550) };
});
grid.addEventListener('pointermove', (e) => { if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 10) cancelPress(); });
['pointerup', 'pointercancel', 'pointerleave'].forEach((t) => grid.addEventListener(t, cancelPress));
window.addEventListener('scroll', cancelPress, { passive: true });
grid.addEventListener('contextmenu', (e) => { if (e.target.closest('.card') && !editing) e.preventDefault(); });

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
  if (pressFired) { pressFired = false; e.stopPropagation(); return; }
  if (e.target.closest('[data-grip]')) return;
  const ed = e.target.closest('[data-edit]');
  if (ed) { e.stopPropagation(); const g = games[+ed.dataset.edit]; openScoreEdit(g, myToday(g)); return; }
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

// Bewerken start vanuit Instellingen; 'Klaar' bovenin zet het weer uit.
const setEditing = (on) => {
  editing = on;
  editBtn.hidden = !on; $('bell').hidden = on;
  render();
};
editBtn.addEventListener('click', () => setEditing(false));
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
  home = { day: null, rows: [] };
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
  if (scores && editing) setEditing(false);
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
  const head = `<h3><span>${esc(title)}</span>${lead ? `<span class="lead">${esc(lead)}</span>` : ''}</h3>`;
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

// Scorebord voor twee spelers: namen één keer bovenaan, per spel één regel met gewonnen duels en een balk.
// Vaste kleur per speler (ik paars, de ander mint); gelijke stand grijs. Ingedrukt houden opent de grafiek.
const scoreboard = (form, me, other) => {
  const line = (title, key, day) => {
    const rows = form.filter((r) => r.game === key);
    const a = rows.find((r) => r.player === me), b = rows.find((r) => r.player === other);
    const wa = a ? a.wins : 0, wb = b ? b.wins : 0, ties = Math.min(a ? a.ties : 0, b ? b.ties : 0);
    const total = wa + wb + ties, played = !!(a || b);
    const pct = (n) => (total ? (n / total) * 100 : 0);
    const tie = !played || wa === wb;
    const num = (n, cls) => `<i class="${cls}${tie ? ' eq' : ''}">${played ? n : '–'}</i>`;
    return `<div class="sbr${day ? ' day' : ''}" data-chart="${esc(key)}"><span class="g">${esc(title)}</span>${num(wa, 'me')}`
      + `<span class="bar" role="img" aria-label="${esc(me)} ${wa}, gelijk ${ties}, ${esc(other)} ${wb}">${total ? `<span class="a" style="width:${pct(wa)}%"></span><span class="t" style="width:${pct(ties)}%"></span><span class="b" style="width:${pct(wb)}%"></span>` : ''}</span>`
      + `${num(wb, 'ot')}</div>`;
  };
  return `<div class="sb"><div class="sbh"><span></span><b class="me">${esc(me)}</b><b class="ot">${esc(other)}</b></div>`
    + line('Dagscore', '_dagscore', true)
    + games.map((g) => line(g.name, gameKey(g), false)).join('') + '</div>';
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
    const others = [...new Set(form.map((r) => r.player))].filter((n) => n !== p.name);
    if (others.length === 1) { boardList.innerHTML = scoreboard(form, p.name, others[0]); return; }
    boardList.innerHTML = formTile('Dagscore', form.filter((r) => r.game === '_dagscore'), p.name, true, true, '_dagscore')
      + games.map((g) => { const k = gameKey(g); return formTile(g.name, form.filter((r) => r.game === k), p.name, false, false, k); }).join('');
    return;
  }
  let rows, dayTop;
  try { [rows, dayTop] = await Promise.all([loadTop(p.group), loadDayTop(p.group)]); }
  catch (x) { boardList.innerHTML = `<p class="msg" style="grid-column:1/-1">Kon de leaderboards niet ophalen. Controleer je internetverbinding.</p>`; return; }
  if (lbView !== 'records') return;
  const today = dayStr();
  const row = (r, i, val, hide, brk) => `<li class="${r.player === p.name ? 'me' : ''}${r.day === today ? ' today' : ''}" data-day="${esc(fmtDay(r.day))}"${brk ? ` data-brk="${esc(r.player + '|' + r.day)}"` : ''}${r.day === today ? ' title="Vandaag gehaald"' : ''}><span class="rk">${i + 1}</span><span class="pn">${esc(r.player)}</span><span class="sc">${hide ? HIDDEN : val}</span></li>`;
  const spoil = (r, k) => !!k && r.day === today && r.player !== p.name && !iPlayed(k); // dagscore nooit verbergen
  // brede tegel bovenaan: hoogste dagscores ooit
  const dayTile = `<div class="lb wide">${SNEEUWKAP}${rand()}<h3><span class="gt">Dagscore</span><span class="gd"></span></h3>` + (dayTop.length
    ? '<ol>' + dayTop.map((r, i) => row(r, i, nf(r.day_score), spoil(r, null), true)).join('') + '</ol>'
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

// Dagscore ingedrukt houden: per spel welk percentage van de max je haalde.
const brkDlg = $('brkDlg');
const nameForKey = (k) => (games.find((g) => gameKey(g) === k) || DEFAULT.find((g) => gameKey(g) === k) || rowFor(k) || {}).name || k;
// top 5: de speler op wie je drukt; dagscore-blok op Spellen: altijd jezelf. De ander is het streepje.
const openBreakdown = async (pressed, day, self) => {
  const p = getProfile(); if (!p) return;
  const player = self ? p.name : pressed;
  $('brkTitle').textContent = player;
  $('brkSub').textContent = new Date(day + 'T12:00:00').toLocaleDateString('nl-NL', { weekday: 'short', day: 'numeric', month: 'short' });
  $('brkVs').hidden = true;
  $('brkBody').innerHTML = '<p class="none">Laden…</p>';
  brkDlg.showModal();
  let rows;
  try { rows = await loadScores(p.group, day); }
  catch (e) { $('brkBody').innerHTML = '<p class="none">Kon de scores niet ophalen.</p>'; return; }
  const ok = (r) => r.score !== null && r.score !== undefined && maxForKey(r.game);
  const keys = new Set([...activeOn(day), ...rows.filter(ok).map((r) => r.game)]);
  // tegenstander: de ander die die dag speelde
  const other = [...new Set(rows.filter(ok).map((r) => r.player))].find((n) => n !== player) || null;
  const today = day === dayStr();
  const pctOf = (who, k) => {
    if (!who) return null;
    const r = rows.find((x) => x.player === who && x.game === k && ok(x));
    return r ? Math.min(Number(r.score) / maxForKey(k), 1) * 100 : null;
  };
  // vandaag: scores van een ander zie je pas als je dat spel zelf gespeeld hebt
  const hideFor = (who, k) => today && who && who !== p.name && !iPlayed(k);
  // zelfde volgorde als de Spellen-tab; balk = jouw percentage van de max, streepje = wat de tegenstander haalde
  const pos = (k) => { const i = games.findIndex((g) => gameKey(g) === k); return i < 0 ? Infinity : i; };
  const items = [...keys].sort((a, b) => (pos(a) === pos(b) ? 0 : pos(a) - pos(b))).map((k) => {
    const pct = pctOf(player, k);
    return { name: nameForKey(k), pct, hidden: pct !== null && hideFor(player, k), vs: hideFor(other, k) ? null : pctOf(other, k) };
  });
  const shown = items.filter((x) => x.pct !== null && !x.hidden).map((x) => x.pct);
  const hi = shown.length > 1 ? Math.max(...shown) : null, lo = shown.length > 1 ? Math.min(...shown) : null;
  $('brkVs').lastElementChild.textContent = other || '';
  $('brkVs').hidden = !items.some((x) => x.vs !== null);
  $('brkBody').innerHTML = '<ul class="brk">' + items.map((x) => {
    const cls = x.pct === null ? 'miss' : x.hidden ? '' : hi !== lo && x.pct === hi ? 'best' : hi !== lo && x.pct === lo ? 'worst' : '';
    const val = x.pct === null ? 'niet gespeeld' : x.hidden ? HIDDEN : Math.round(x.pct) + '%';
    const w = x.pct === null || x.hidden ? 0 : x.pct;
    const mark = x.vs === null ? '' : `<s style="left:${x.vs}%"></s>`;
    return `<li class="${cls}"><span class="bn">${esc(x.name)}</span><span class="bp">${val}</span><span class="bb"><i style="width:${w}%"></i>${mark}</span></li>`;
  }).join('') + '</ul>';
};
$('brkClose').addEventListener('click', () => brkDlg.close());
brkDlg.addEventListener('click', (e) => { if (e.target === brkDlg) brkDlg.close(); });
let brkLp = null, brkFired = false;
boardList.addEventListener('pointerdown', (e) => {
  const li = e.target.closest('[data-brk]'); if (!li) return;
  brkFired = false;
  const [player, day] = li.dataset.brk.split('|');
  brkLp = { x: e.clientX, y: e.clientY, t: setTimeout(() => { brkFired = true; brkLp = null; try { navigator.vibrate && navigator.vibrate(12); } catch (x) {} clearPeek(); openBreakdown(player, day); }, 450) };
});
['pointermove', 'pointerup', 'pointercancel', 'pointerleave'].forEach((t) => boardList.addEventListener(t, (e) => {
  if (!brkLp) return;
  if (e.type === 'pointermove' && Math.hypot(e.clientX - brkLp.x, e.clientY - brkLp.y) < 10) return;
  clearTimeout(brkLp.t); brkLp = null;
}));
boardList.addEventListener('contextmenu', (e) => { if (e.target.closest('[data-brk]')) e.preventDefault(); });

// Tik op een score: die regel licht op en de datum staat bovenin de tegel (boven je duim).
let peekTimer = null;
const clearPeek = () => {
  clearTimeout(peekTimer);
  boardList.querySelectorAll('.lb.peeking').forEach((t) => t.classList.remove('peeking'));
  boardList.querySelectorAll('.lb li.peek').forEach((l) => l.classList.remove('peek'));
};
boardList.addEventListener('click', (e) => {
  if (brkFired) { brkFired = false; return; }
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
  if (b.dataset.tab === 'scores') { lbView = 'records'; boardList.innerHTML = ''; showBoard(); } else showGames();
});
$('who').addEventListener('click', () => openSetup());

let scoreEdit = null; // { game, day } als je een bestaande score aanpast
let scorePast = null; // { g, day } als je een score van een eerdere dag toevoegt
const resetDel = () => { const d = $('scoreDel'); d.classList.remove('sure'); d.textContent = 'Verwijderen'; };
const openScoreEdit = (g, row) => {
  if (!g || !row) return;
  scoreEdit = { g, day: row.day, typed: !!row.typed }; scorePast = null; scoreFromImage = false; $('sFull').hidden = false; $('sText').hidden = false; sval.placeholder = 'Wordt herkend uit de uitslag';
  sgame.innerHTML = games.map((x, i) => `<option value="${i}">${esc(x.name)}</option>`).join('');
  sgame.value = String(games.indexOf(g)); sgame.disabled = true;
  stext.value = row.result || ''; sval.value = String(Number(row.score)); scoreErr.textContent = '';
  $('scoreTitle').textContent = 'Score aanpassen';
  $('paste').hidden = true; $('scoreDel').hidden = false; resetDel();
  scoreDlg.showModal();
};
// imageText: gedeeld plaatje met eventueel tekst/link erbij → alleen het spel herkennen, score zelf typen
let scoreFromImage = false;
const openScore = (g, shared, imageText) => {
  const go = () => {
    scoreEdit = null; scorePast = null; sgame.disabled = false; $('sFull').hidden = false; $('sText').hidden = false; sval.placeholder = 'Wordt herkend uit de uitslag';
    $('scoreTitle').textContent = 'Score toevoegen'; $('paste').hidden = false; $('scoreDel').hidden = true;
    sgame.innerHTML = '<option value="" disabled>Kies het spel</option>' + games.map((x, i) => `<option value="${i}">${esc(x.name)}</option>`).join('');
    sgame.value = g ? String(games.indexOf(g)) : '';
    stext.value = ''; sval.value = ''; scoreErr.textContent = '';
    if (!scoreDlg.open) scoreDlg.showModal();
    scoreFromImage = imageText !== undefined;
    if (scoreFromImage) {
      $('sText').hidden = true; // geen uitslagtekst: alleen spel kiezen en score typen
      const i = findGameIn(imageText); if (i >= 0) sgame.value = String(i);
      stext.value = imageText.trim(); sval.placeholder = '';
      setTimeout(() => sval.focus(), 50);
    } else if (shared) { stext.value = shared.trim(); fillFromText(); } else tryPaste(true);
  };
  if (!getProfile()) openSetup(go); else go();
};
// Score zelf invullen (eerdere dag, of vandaag via Bewerken): spel en dag liggen vast (staan in de titel), alleen het getal.
// row: een eerder zelf ingetypte score van die dag → aanpassen (of verwijderen)
const openScorePast = (g, day, row) => {
  if (!g) return;
  scoreEdit = null; scorePast = { g, day, row: row || null }; scoreFromImage = false; $('sText').hidden = false;
  sgame.innerHTML = games.map((x, i) => `<option value="${i}">${esc(x.name)}</option>`).join('');
  sgame.value = String(games.indexOf(g)); sgame.disabled = true;
  const label = day === dayStr() ? 'vandaag' : new Date(day + 'T12:00:00').toLocaleDateString('nl-NL', { weekday: 'short', day: 'numeric', month: 'short' });
  $('scoreTitle').textContent = `${g.name} · ${label}`;
  $('sFull').hidden = true; $('scoreDel').hidden = !row; resetDel();
  stext.value = ''; sval.value = row ? String(row.score) : ''; sval.placeholder = ''; scoreErr.textContent = '';
  scoreDlg.showModal();
  sval.focus();
};
// Spel herkennen: bekende uitslagen, anders de naam of het webadres van een spel uit je lijst in de tekst.
const findGameIn = (text) => {
  const k = detectGame(text);
  let i = k ? games.findIndex((g) => gameKey(g) === k) : -1;
  if (i < 0) {
    const t = String(text || '').toLowerCase();
    i = games.findIndex((g) => { const h = (hostOf(g.url) || '').replace(/^www\./, ''); return (h && t.includes(h)) || (g.name.length > 3 && t.includes(g.name.toLowerCase())); });
  }
  return i;
};
const fillFromText = () => {
  if (!(scoreEdit || scorePast)) { const i = findGameIn(stext.value); if (i >= 0) sgame.value = String(i); }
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
$('scoreDel').addEventListener('click', async () => {
  const d = $('scoreDel');
  if (!d.classList.contains('sure')) { d.classList.add('sure'); d.textContent = 'Zeker weten?'; return; }
  const target = scoreEdit || (scorePast && scorePast.row ? scorePast : null);
  const p = getProfile(); if (!p || !target) return;
  d.disabled = true;
  try {
    await deleteScore({ group: p.group, player: p.name, game: gameKey(target.g), day: target.day });
    scoreDlg.close();
    if (target.day !== dayStr()) { try { pastRows[target.day] = await loadScores(p.group, target.day); } catch (x) {} }
    await refreshHome();
  } catch (x) { scoreErr.textContent = 'Verwijderen lukte niet. ' + x.message; }
  finally { d.disabled = false; resetDel(); }
});
scoreForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (sgame.value === '') { scoreErr.textContent = 'Welk spel is dit? Kies het spel.'; return; }
  const p = getProfile(), g = games[+sgame.value];
  if (!p || !g) return;
  const raw = sval.value.trim();
  const score = raw === '' ? null : Number(raw.replace(/\./g, '').replace(',', '.'));
  if (raw !== '' && !Number.isFinite(score)) { scoreErr.textContent = 'De score moet een getal zijn.'; return; }
  if (score === null && (scorePast || !stext.value.trim())) { scoreErr.textContent = scorePast ? 'Vul je score in.' : 'Plak je uitslag of vul een score in.'; return; }
  const btn = $('scoreSave'); btn.disabled = true; btn.textContent = 'Opslaan…';
  try {
    const editing0 = scoreEdit, past0 = scorePast;
    const day = editing0 ? editing0.day : past0 ? past0.day : dayStr();
    const added = await saveScore({ group: p.group, player: p.name, game: gameKey(g), day, score, result: stext.value.trim().slice(0, 2000) || null, onlyNew: !!past0 && !past0.row, typed: !!past0 || scoreFromImage || !!(editing0 && editing0.typed) });
    if (past0) {
      if (!added) { scoreErr.textContent = 'Je hebt voor die dag al een score bij dit spel.'; return; }
      scoreDlg.close();
      if (day !== dayStr()) { try { pastRows[day] = await loadScores(p.group, day); } catch (x) {} }
      await refreshHome(); // top 5 en dagscores bijwerken; geen confetti
      if (day === dayStr()) planReminders();
      return;
    }
    scoreDlg.close();
    await refreshHome();
    if (editing0) return; // aangepast vanuit Bewerken: blijf op Spellen
    showBoard();
    announceRecord(g);
  } catch (x) {
    scoreErr.textContent = 'Opslaan lukte niet. ' + x.message;
  } finally { btn.disabled = false; btn.textContent = 'Opslaan'; }
});

// ---- Viering ----
// dagscore telt even op naar het nieuwe getal
const shownScore = {};
const countUp = () => {
  document.querySelectorAll('#daybar [data-to]').forEach((el) => {
    const key = el.dataset.key, to = Number(el.dataset.to), from = shownScore[key] ?? to;
    shownScore[key] = to;
    if (from === to || reduceMotion()) { el.textContent = nf(to); return; }
    const t0 = performance.now(), dur = 700;
    const tick = (t) => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3); el.textContent = nf(Math.round(from + (to - from) * e)); if (k < 1) requestAnimationFrame(tick); };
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
  setTimeout(() => { confetti(); showInfo('Je wint vandaag'); }, 400);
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
    if (mine) parts.push(Number(mine.rank) === 1 ? `Nieuw record bij ${g.name}` : `Plek ${mine.rank} in de top 5 van ${g.name}`);
    if (myDay) parts.push(Number(myDay.rank) === 1 ? 'en je hoogste dagscore ooit' : `dagscore op plek ${myDay.rank}`);
    if (parts.length) { showInfo(parts.join(' · ')); confetti(); }
  } catch (e) {}
};
const showInfo = (text) => {
  $('toastText').textContent = text;
  $('toastGo').hidden = true;
  toast.hidden = false; toast.classList.add('info');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hideToast, 6000);
};

// Melding onderin (record, dagwinst)
let toastTimer = null;
function hideToast() { toast.hidden = true; toast.classList.remove('info'); $('toastGo').hidden = false; clearTimeout(toastTimer); }
$('toastX').addEventListener('click', hideToast);

// Gedeeld via het Android-deelmenu (Delen → Quickplay): meteen het venster Score toevoegen openen.
if (Capacitor.isNativePlatform()) {
  const ShareReceiver = registerPlugin('ShareReceiver');
  let lastShared = '', lastAt = 0;
  // image: er is een plaatje gedeeld (bijv. scorekaart). Spel herkennen aan de meegestuurde tekst/link,
  // de score typ je zelf (uit een plaatje lezen kan niet).
  const onShared = (text, image) => {
    text = text || '';
    if (!image && !text.trim()) return;
    const key = (image ? 'img:' : '') + text;
    if (key === lastShared && Date.now() - lastAt < 5000) return; // niet dubbel
    lastShared = key; lastAt = Date.now();
    hideToast();
    if (setupDlg.open) setupDlg.close();
    if (image) openScore(null, null, text); else openScore(null, text);
  };
  try {
    ShareReceiver.addListener('shared', (d) => d && onShared(d.text, d.image));
    ShareReceiver.getShared().then((r) => r && (r.text || r.image) && onShared(r.text, r.image)).catch(() => {});
  } catch (e) {}
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) { shownDay = dayStr(); refreshHome(); showUpdate(); } });

render();
// ---------------- Grafiek bij ingedrukt houden ----------------
const chartDlg = $('chartDlg');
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
    // alleen complete dagen: de speler heeft alle spellen gespeeld die die dag in de lijst stonden
    const tot = {}, cnt = {}, act = {};
    hist.forEach((r) => {
      const m = maxForKey(r.game);
      if (!m || hideToday(r, null)) return;
      const k = r.player + '|' + r.day;
      tot[k] = (tot[k] || 0) + Math.min(Number(r.score) / m, 1) * 100;
      (cnt[k] = cnt[k] || new Set()).add(r.game);
    });
    Object.entries(tot).forEach(([k, v]) => {
      const [n, d] = k.split('|');
      const active = act[d] || (act[d] = activeOn(d));
      if (!active.length || !active.every((x) => cnt[k].has(x))) return;
      (series[n] = series[n] || []).push({ d, v: Math.round(v / gamesOnDay(d, hist) * 10) });
    });
  }
  $('chartBody').innerHTML = bigChart(series, p.name, from, to, lbDays);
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
  const t = e.target.closest('[data-chart]');
  if (!t || lbView !== 'form') return;
  const k = t.dataset.chart;
  lpStart(e, () => (k === '_dagscore' ? null : games.find((g) => gameKey(g) === k)));
});
['pointermove', 'pointerup', 'pointercancel', 'pointerleave'].forEach((t) => boardList.addEventListener(t, lpCancel));
boardList.addEventListener('contextmenu', (e) => { if (e.target.closest('.fm,.sb')) e.preventDefault(); });
// dagscore-blok op Spellen: ingedrukt houden op een naam toont de opbouw van die dagscore
let dbLp = null, dbFired = false;
$('daybar').addEventListener('pointerdown', (e) => {
  const el = e.target.closest('.dpl'); const k = el && el.querySelector('[data-key]'); if (!k) return;
  const name = k.dataset.key.split('|').slice(1).join('|');
  dbFired = false;
  dbLp = { x: e.clientX, y: e.clientY, t: setTimeout(() => { dbFired = true; dbLp = null; try { navigator.vibrate && navigator.vibrate(12); } catch (x) {} openBreakdown(name, shownDay, true); }, 450) };
});
['pointermove', 'pointerup', 'pointercancel', 'pointerleave'].forEach((t) => $('daybar').addEventListener(t, (e) => {
  if (!dbLp) return;
  if (e.type === 'pointermove' && Math.hypot(e.clientX - dbLp.x, e.clientY - dbLp.y) < 10) return;
  clearTimeout(dbLp.t); dbLp = null;
}));
$('daybar').addEventListener('contextmenu', (e) => { if (e.target.closest('.dpl')) e.preventDefault(); });
$('daybar').addEventListener('click', (e) => {
  if (dbFired) { dbFired = false; return; }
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
    if (t.dx < 0 && board.hidden) { lbView = 'records'; boardList.innerHTML = ''; showBoard(); }
    else if (t.dx > 0 && !board.hidden) showGames();
  }
}, { passive: true });

// ---------------- Herinneringen ----------------
const remDlg = $('remDlg'), remOn = $('remOn'), remTimes = $('remTimes'), remErr = $('remErr');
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
const timeRow = (t) => `<div class="trow"><input type="time" value="${esc(t)}" required><button type="button" data-rm aria-label="Tijd verwijderen">×</button></div>`;
const readTimes = () => [...remTimes.querySelectorAll('input[type=time]')].map((i) => i.value).filter(Boolean);
const syncRemUi = () => { $('remBox').hidden = !remOn.checked; };
// Wijzigingen meteen bewaren
const saveRem = async () => {
  remErr.textContent = '';
  if (remOn.checked && !(await ensurePermission())) {
    remOn.checked = false; syncRemUi();
    remErr.textContent = 'Quickplay mag nog geen meldingen sturen. Sta dat toe bij Instellingen → Apps → Quickplay → Meldingen.';
  }
  setReminders({ on: remOn.checked, times: readTimes() });
  await planReminders();
};
$('bell').addEventListener('click', () => {
  const r = getReminders();
  remOn.checked = r.on;
  remTimes.innerHTML = (r.times.length ? r.times : ['19:30']).map(timeRow).join('');
  remErr.textContent = '';
  const bi = $('backupInfo'); bi.textContent = '›'; bi.className = 'chev';
  syncRemUi();
  remDlg.showModal();
});
$('setClose').addEventListener('click', () => remDlg.close());
remDlg.addEventListener('click', (e) => { if (e.target === remDlg) remDlg.close(); });
$('editGo').addEventListener('click', () => { remDlg.close(); setEditing(true); window.scrollTo(0, 0); });
$('backupGo').addEventListener('click', async () => {
  const p = getProfile(), bi = $('backupInfo'), btn = $('backupGo');
  if (!p) { bi.textContent = 'Eerst groep kiezen'; bi.className = 'chev bad'; return; }
  btn.disabled = true; bi.textContent = '…'; bi.className = 'chev';
  try { const n = await makeBackup(p); bi.textContent = `${n} scores opgeslagen`; bi.className = 'chev ok'; }
  catch (e) { bi.textContent = 'Mislukt'; bi.className = 'chev bad'; }
  btn.disabled = false;
});
remOn.addEventListener('change', () => { syncRemUi(); saveRem(); });
remTimes.addEventListener('change', saveRem);
$('remAdd').addEventListener('click', () => {
  const last = readTimes().slice(-1)[0] || '19:30';
  const [h, m] = last.split(':').map(Number);
  const nt = `${String((h + 2) % 24).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  remTimes.insertAdjacentHTML('beforeend', timeRow(nt));
  saveRem();
});
remTimes.addEventListener('click', (e) => {
  const b = e.target.closest('[data-rm]');
  if (b && remTimes.children.length > 1) { b.closest('.trow').remove(); saveRem(); }
});

// ---------------- Weergave: licht / donker / systeem ----------------
const THEME_KEY = 'quickplay-theme';
const darkMq = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : null;
const getTheme = () => { try { return localStorage.getItem(THEME_KEY) || 'system'; } catch (e) { return 'system'; } };
const applyTheme = () => {
  const t = getTheme();
  const dark = t === 'dark' || (t === 'system' && darkMq && darkMq.matches);
  if (dark) document.documentElement.dataset.theme = 'dark'; else delete document.documentElement.dataset.theme;
  $('themeSel').value = t;
  // Statusbalk: lichte iconen op donker, donkere op licht
  if (Capacitor.isNativePlatform()) { try { SystemBars.setStyle({ style: dark ? SystemBarsStyle.Dark : SystemBarsStyle.Light }); } catch (e) {} }
};
$('themeSel').addEventListener('change', (e) => {
  try { localStorage.setItem(THEME_KEY, e.target.value); } catch (x) {}
  applyTheme();
});
if (darkMq) { try { darkMq.addEventListener('change', () => { if (getTheme() === 'system') applyTheme(); }); } catch (e) {} }
applyTheme();

// ---------------- Updatemelding ----------------
const showUpdate = async () => {
  const latest = await checkForUpdate();
  const bar = $('updbar');
  if (!latest) { bar.hidden = true; return; }
  bar.hidden = false;
  bar.innerHTML = `<span><b>Nieuwe versie</b> <small>build ${latest}</small></span><button type="button" class="btn on sm" id="updGo">Downloaden</button><button type="button" class="x" id="updX" aria-label="Later">×</button>`;
  $('updGo').onclick = () => openDownload();
  $('updX').onclick = () => { bar.hidden = true; };
};
$('appVersion').textContent = 'Quickplay ' + versionLabel();

startSeizoen(() => { if (!drag) render(); if (!board.hidden) showBoard(); });
updateBell();
refreshGameMax();
refreshHome();
updateLbDot();
showUpdate();
planReminders();
