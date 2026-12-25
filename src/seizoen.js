// Feestdagen: kerst op 24, 25 en 26 december, nieuwjaar op 1 januari. Andere dagen doet dit bestand niets.
// window.seizoen (bovenin index.html) bepaalt welke dag het is; data-season op <html> stuurt de opmaak.
import { reduceMotion } from './fx.js';
import { isDemo } from './scores.js';

const root = document.documentElement;
const nu = () => root.dataset.season || '';
export const wens = () => ({ kerst: 'Fijne kerst', nieuwjaar: 'Gelukkig nieuwjaar' }[nu()] || '');

// ---- Eén lampje (kerst) of champagneglas (nieuwjaar) per spel: aan/vol zodra je dat spel gespeeld hebt ----
const KLEUREN = ['rood', 'goud', 'groen', 'paars'];
let vorige = null; // stand van de vorige keer, om alleen het nieuwe lampje of glas te animeren
export const lampjes = (items, dag) => {
  const el = document.getElementById('lampjes'), s = nu();
  if (!s) { el.innerHTML = ''; return; }
  el.hidden = !items.length;
  const W = s === 'kerst' ? root.clientWidth : el.parentElement.clientWidth - 2 * parseFloat(getComputedStyle(el.parentElement).paddingLeft);
  const n = items.length, aan = items.filter((x) => x.aan).length;
  const net = (x) => vorige && vorige.dag === dag && x.aan && vorige.aan[x.key] === false;
  const cls = (x) => `${x.aan ? ' aan' : ''}${net(x) ? ' net' : ''}`;
  let binnen;
  if (s === 'kerst') {
    const bogen = Math.max(2, Math.round(W / 260)), diep = 9, top = 3;
    const y = (x) => { const f = (x / W * bogen) % 1; return top + 4 * diep * f * (1 - f); };
    let draad = `M0 ${top}`;
    for (let i = 0; i < bogen; i++) draad += ` Q${(i + .5) * W / bogen} ${top + 2 * diep} ${(i + 1) * W / bogen} ${top}`;
    binnen = `<path class="draad" d="${draad}"/>` + items.map((x, i) => {
      const px = (i + .5) * W / n, hoek = (y(px - 1) - y(px + 1)) * 9;
      return `<g class="lamp ${KLEUREN[i % KLEUREN.length]}${cls(x)}" style="--i:${i}" transform="translate(${px.toFixed(1)} ${y(px).toFixed(1)}) rotate(${hoek.toFixed(1)})">`
        + '<circle class="gloed" cy="11" r="13"/><rect class="fit" x="-2.6" y="-1.5" width="5.2" height="5.5" rx="1.4"/>'
        + '<path class="peer" d="M-2.6 4C-5 6.5-5.6 9-5.2 11.4-4.6 14.6-2 17 0 19 2 17 4.6 14.6 5.2 11.4 5.6 9 5 6.5 2.6 4Z"/>'
        + '<path class="glans" d="M-2.7 8.2C-3.3 9.8-3.2 11.4-2.4 13"/></g>';
    }).join('');
  } else {
    binnen = items.map((x, i) => `<g transform="translate(${((i + .5) * W / n).toFixed(1)} 40)"><g class="glas${cls(x)}" style="--i:${i};--k:${i % 2 ? -1 : 1}">`
      + '<path class="kelk" d="M-6-36C-6-23-5-15 0-14 5-15 6-23 6-36Z"/>'
      + (x.aan ? '<path class="wijn" d="M-5.6-30C-5.2-21-4.4-15.4 0-14.8 4.4-15.4 5.2-21 5.6-30Z"/><circle class="bel" cx="-1.6" cy="-18" r=".9"/><circle class="bel b2" cx="1.5" cy="-17" r=".8"/>' : '')
      + '<path class="voet" d="M0-14V-1M-5-1H5"/></g></g>').join('');
  }
  const h = s === 'kerst' ? 36 : 40;
  el.innerHTML = `<svg width="${W}" height="${h}" viewBox="0 0 ${W} ${h}" role="img" aria-label="${aan} van ${n} gespeeld">${binnen}</svg>`;
  el.classList.toggle('alles', n > 0 && aan === n);
  vorige = { dag, aan: Object.fromEntries(items.map((x) => [x.key, x.aan])) };
};

// ---- Achter de kaarten: sneeuw (kerst, omlaag) of champagnebelletjes (nieuwjaar, omhoog) ----
let W, H, dpr, deeltjes = [], vlaag = 0, kleur = '#fff', loopt = false, vorig = 0;
const doek = document.getElementById('sneeuw'), ctx = doek.getContext('2d');
const deeltje = (start, extra) => {
  const z = Math.random(), op = nu() === 'nieuwjaar'; // z: 0 = ver weg (klein, traag), 1 = dichtbij
  const buiten = 10 + Math.random() * (extra ? 160 : 20);
  return { x: Math.random() * W, y: !start ? Math.random() * H : op ? H + buiten : -buiten, r: 1.1 + z * (op ? 2.9 : 2.3), v: (14 + z * 26) * (op ? -1 : 1),
    s: (6 + Math.random() * 12) * (op ? .4 : 1), f: Math.random() * 6.3, w: .4 + Math.random() * .6, a: .55 + z * .45, extra };
};
const maat = () => {
  dpr = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight;
  doek.width = W * dpr; doek.height = H * dpr;
  kleur = getComputedStyle(root).getPropertyValue('--vlok').trim() || '#fff';
  deeltjes = nu() ? Array.from({ length: Math.min(110, Math.round(W * H / 5200)) }, () => deeltje(false)) : [];
};
const teken = (t) => {
  const ring = nu() === 'nieuwjaar';
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = ctx.strokeStyle = kleur; ctx.lineWidth = 1.2;
  for (const q of deeltjes) {
    ctx.globalAlpha = q.a; ctx.beginPath(); ctx.arc(q.x + Math.sin(t * q.w + q.f) * q.s, q.y, q.r, 0, 6.3);
    if (ring && q.r > 2) ctx.stroke(); else ctx.fill();
  }
};
const stap = (ms) => {
  if (!nu()) { loopt = false; return; }
  requestAnimationFrame(stap);
  if (ms - vorig < 30) return; // ±30 beelden per seconde is genoeg en spaart de accu
  const dt = Math.min(.1, (ms - vorig) / 1000); vorig = ms;
  vlaag *= Math.pow(.35, dt);
  deeltjes = deeltjes.filter((q) => {
    q.y += q.v * dt * (1 + vlaag * 5);
    if (nu() === 'kerst') { q.x += vlaag * 90 * dt; if (q.x > W + 20) q.x -= W + 40; }
    if (q.v > 0 ? q.y < H + 10 : q.y > -10) return true;
    if (q.extra) return false;
    Object.assign(q, deeltje(true)); return true;
  });
  teken(ms / 1000);
};
const achtergrond = () => {
  maat(); teken(0);
  if (nu() && !loopt && !reduceMotion()) { loopt = true; requestAnimationFrame(stap); }
};

// ---- Vuurwerk ----
const VUUR = ['#ffc23d', '#ff5d68', '#52d3a0', '#b98bf5', '#ff9a3d', '#5cb8ff'];
// duur en tempo in ms; stopt vanzelf als alles gedoofd is, of als stop() waar geeft
const vuurwerk = (c, duur, tempo, stop = () => false) => {
  const g = c.getContext('2d'), d = Math.min(2, devicePixelRatio || 1), w = innerWidth, h = innerHeight;
  c.width = w * d; c.height = h * d;
  let pijlen = [], vonken = [], t0 = 0, vorige = 0, volgende = 0, finale = false;
  const kies = () => VUUR[Math.floor(Math.random() * VUUR.length)];
  const pijl = () => { const y = h * (.08 + Math.random() * .66); pijlen.push({ x: w * (.1 + Math.random() * .8), y: h, doel: y, v: Math.sqrt(2 * 620 * (h - y)), dx: (Math.random() - .5) * 60, k: kies() }); };
  const knal = (p) => {
    const n = 64 + Math.floor(Math.random() * 30), kracht = Math.min(w, 620) * (.55 + Math.random() * .45), ring = Math.random() < .3, k2 = Math.random() < .5 ? kies() : p.k;
    for (let i = 0; i < n; i++) {
      const a = i / n * 6.283 + Math.random() * .1, s = kracht * (ring ? .85 : Math.sqrt(Math.random()));
      vonken.push({ x: p.x, y: p.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, l: 0, m: 1 + Math.random() * .7, k: i % 3 ? p.k : k2 });
    }
  };
  const beeld = (ms) => {
    if (!t0) { t0 = vorige = ms; }
    const dt = Math.min(.05, (ms - vorige) / 1000), el = ms - t0; vorige = ms;
    g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h);
    if (stop()) return;
    if (el < duur && el >= volgende) { pijl(); if (Math.random() < .4) pijl(); volgende = el + tempo * (.6 + Math.random() * .8); }
    if (el > duur * .72 && !finale) { finale = true; for (let i = 0; i < Math.round(duur / 500); i++) pijl(); }
    g.lineCap = 'round';
    pijlen = pijlen.filter((p) => {
      p.v -= 620 * dt; p.y -= p.v * dt; p.x += p.dx * dt;
      if (p.v < 60 || p.y <= p.doel) { knal(p); return false; }
      g.globalAlpha = .9; g.strokeStyle = p.k; g.lineWidth = 2.5; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.dx * .05, p.y + p.v * .04); g.stroke();
      return true;
    });
    const rem = Math.pow(.12, dt);
    vonken = vonken.filter((q) => {
      q.l += dt; if (q.l > q.m) return false;
      q.vx *= rem; q.vy = q.vy * rem + 110 * dt; q.x += q.vx * dt; q.y += q.vy * dt;
      const over = 1 - q.l / q.m;
      g.globalAlpha = Math.min(1, over * 1.6); g.strokeStyle = q.k; g.lineWidth = 1 + 2 * over;
      g.beginPath(); g.moveTo(q.x, q.y); g.lineTo(q.x - q.vx * .06, q.y - q.vy * .06 - .1); g.stroke();
      return true;
    });
    if (el < duur || pijlen.length || vonken.length) requestAnimationFrame(beeld); else g.clearRect(0, 0, w, h);
  };
  requestAnimationFrame(beeld);
};

// ---- 1 januari: de eerste keer openen groot vuurwerk over alles heen. Tikken sluit het. ----
const GEZIEN = 'quickplay-nieuwjaar';
let introOpen = false, demoGezien = false;
const jaar = () => { const d = new Date(); return d.getFullYear() + (d.getMonth() === 11 ? 1 : 0); }; // december komt alleen in het voorbeeld voor
const intro = () => {
  if (nu() !== 'nieuwjaar' || introOpen || document.hidden || document.querySelector('dialog[open]')) return;
  if (isDemo) { if (demoGezien) return; demoGezien = true; } else {
    try { if (localStorage.getItem(GEZIEN) === String(jaar())) return; localStorage.setItem(GEZIEN, String(jaar())); } catch (e) { if (demoGezien) return; demoGezien = true; }
  }
  introOpen = true;
  const el = document.createElement('div');
  el.className = 'nieuwjaar';
  el.innerHTML = `<canvas aria-hidden="true"></canvas><p role="status"><span>Gelukkig</span><span>nieuwjaar</span><b>${jaar()}</b></p>`;
  document.body.appendChild(el);
  let dicht = false;
  const sluit = () => { if (dicht) return; dicht = true; el.classList.add('weg'); setTimeout(() => { el.remove(); introOpen = false; }, 600); };
  el.addEventListener('click', sluit);
  ['touchstart', 'touchmove', 'touchend'].forEach((t) => el.addEventListener(t, (e) => e.stopPropagation(), { passive: true })); // niet vegen of verversen eronder
  if (!reduceMotion()) vuurwerk(el.firstChild, 6500, 120, () => !el.isConnected);
  setTimeout(sluit, reduceMotion() ? 4000 : 8000);
};

// ---- Dag bijhouden: ook als de app open blijft staan of uit de achtergrond terugkomt ----
const DEMO_KEUZE = 'quickplay-demo-seizoen';
let demoKeuze = 'nieuwjaar';
if (isDemo) { try { demoKeuze = localStorage.getItem(DEMO_KEUZE) ?? demoKeuze; } catch (e) {} }
export const startSeizoen = (opnieuw) => {
  const check = () => {
    const s = isDemo ? demoKeuze : window.seizoen(new Date());
    if (s !== nu()) { if (s) root.dataset.season = s; else delete root.dataset.season; vorige = null; achtergrond(); opnieuw(); }
    intro();
  };
  achtergrond(); check(); opnieuw();
  setInterval(check, 5000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
  addEventListener('resize', () => { if (innerWidth !== W || innerHeight > H) achtergrond(); });
  new MutationObserver(achtergrond).observe(root, { attributeFilter: ['data-theme'] }); // licht/donker: kleur mee
  // Tik op het logo: muts of hoedje wiebelt, met een vlaag sneeuw of een paar vuurpijlen
  const logo = document.querySelector('.logo');
  logo.addEventListener('click', () => {
    if (!nu() || reduceMotion()) return;
    if (nu() === 'nieuwjaar') vuurwerk(document.getElementById('confetti'), 1400, 260);
    else { vlaag = 1; if (deeltjes.length < 400) for (let i = 0; i < 70; i++) deeltjes.push(deeltje(true, true)); }
    logo.classList.remove('wiebel'); void logo.offsetWidth; logo.classList.add('wiebel');
  });
  if (isDemo) { // alleen in het voorbeeld: feestdag kiezen
    const rij = document.createElement('div'); rij.className = 'srow';
    rij.innerHTML = 'Voorbeeld van<select class="themesel" id="demoSeizoen" aria-label="Voorbeeld van"><option value="nieuwjaar">Nieuwjaar</option><option value="kerst">Kerst</option><option value="">Gewone dag</option></select>';
    document.getElementById('themeRow').after(rij);
    const sel = rij.lastElementChild; sel.value = demoKeuze;
    sel.addEventListener('change', () => { demoKeuze = sel.value; demoGezien = false; try { localStorage.setItem(DEMO_KEUZE, demoKeuze); } catch (e) {} document.getElementById('remDlg').close(); check(); });
  }
};
