// Feestdagen door het jaar. Op andere dagen doet dit bestand niets. Uiterlijk per dag: feestdagen.js.
// window.seizoen (bovenin index.html) bepaalt welke dag het is; data-season op <html> stuurt de opmaak.
import { confetti, reduceMotion } from './fx.js';
import { isDemo } from './scores.js';
import { FEEST } from './feestdagen.js';
import { randVoor } from './rand.js';

const root = document.documentElement;
const nu = () => root.dataset.season || '';
// Versiering: 'slinger' onder het logo, of 'kaart' (figuurtje per spelkaart en een rand op het bovenste blok)
let versiering = 'slinger';
if (isDemo) { versiering = 'kaart'; try { versiering = localStorage.getItem('quickplay-demo-versiering') || versiering; } catch (e) {} }
root.dataset.versiering = versiering;
const opKaart = () => !!nu() && versiering === 'kaart';

// ---- Figuurtje op een spelkaart: in kleur zodra je dat spel gespeeld hebt ----
let kaartVorige = null;
export const figuurtjes = (items, dag) => {
  const v = kaartVorige, net = (x) => v && dag && v.dag === dag && x.aan && v.aan[x.key] === false;
  const uit = items.map((x, i) => {
    if (!opKaart()) return '';
    const { kleuren, hanger, midden = -1 } = FEEST[nu()];
    return `<span class="fig" role="img" aria-label="${x.aan ? 'gespeeld' : 'nog niet gespeeld'}"><svg viewBox="-12 ${midden} 24 24"><g class="lamp${x.aan ? ' aan' : ''}${net(x) ? ' net' : ''}" style="--i:${i};--kl:${kleuren[i % kleuren.length]}">${hanger}</g></svg></span>`;
  });
  kaartVorige = { dag, aan: Object.fromEntries(items.map((x) => [x.key, x.aan])) };
  return uit;
};
export const rand = () => (opKaart() ? randVoor(nu(), document.getElementById('app').clientWidth - 2 * parseFloat(getComputedStyle(document.getElementById('app')).paddingLeft)) : '');
const twee = (n) => String(n).padStart(2, '0');
const volgendJaar = () => { const d = new Date(); return d.getFullYear() + (d.getMonth() === 11 ? 1 : 0); };
const totMiddernacht = () => { const d = new Date(); return Math.max(0, Math.ceil((new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1) - d) / 1000)); };
// Oudjaarsdag telt af op de plek van de wens
const aftelTekst = () => { const s = totMiddernacht(); return `${volgendJaar()} over ${Math.floor(s / 3600)}:${twee(Math.floor(s / 60) % 60)}:${twee(s % 60)}`; };
export const wens = () => (nu() === 'oudjaar' ? aftelTekst() : nu() ? FEEST[nu()].wens : '');

// ---- Slinger met per spel een hangertje (lampje, ster, ei, pompoen…): aan zodra je dat spel gespeeld hebt ----
let vorige = null; // stand van de vorige keer, om alleen het nieuwe lampje te animeren
export const lampjes = (items, dag) => {
  const el = document.getElementById('lampjes'), s = nu();
  if (!s || versiering !== 'slinger') { el.innerHTML = ''; el.hidden = true; return; }
  el.hidden = !items.length;
  const W = root.clientWidth;
  const n = items.length, aan = items.filter((x) => x.aan).length;
  const net = (x) => vorige && dag && vorige.dag === dag && x.aan && vorige.aan[x.key] === false;
  const cls = (x) => `${x.aan ? ' aan' : ''}${net(x) ? ' net' : ''}`;
  const bogen = Math.max(2, Math.round(W / 260)), diep = 9, top = 3;
  const y = (x) => { const f = (x / W * bogen) % 1; return top + 4 * diep * f * (1 - f); };
  let draad = `M0 ${top}`;
  for (let i = 0; i < bogen; i++) draad += ` Q${(i + .5) * W / bogen} ${top + 2 * diep} ${(i + 1) * W / bogen} ${top}`;
  const { kleuren, hanger } = FEEST[s];
  const binnen = `<path class="draad" d="${draad}"/>` + items.map((x, i) => {
    const px = (i + .5) * W / n, hoek = (y(px - 1) - y(px + 1)) * 9;
    return `<g class="lamp${cls(x)}" style="--i:${i};--kl:${kleuren[i % kleuren.length]}" transform="translate(${px.toFixed(1)} ${y(px).toFixed(1)}) rotate(${hoek.toFixed(1)})">${hanger}</g>`;
  }).join('');
  const h = 36;
  el.innerHTML = `<svg width="${W}" height="${h}" viewBox="0 0 ${W} ${h}" role="img" aria-label="${aan} van ${n} gespeeld">${binnen}</svg>`;
  el.classList.toggle('alles', n > 0 && aan === n);
  vorige = { dag, aan: Object.fromEntries(items.map((x) => [x.key, x.aan])) };
};

// ---- Achter de kaarten: sneeuw, alleen met kerst ----
let W, H, dpr, deeltjes = [], vlaag = 0, kleur = '#fff', loopt = false, vorig = 0;
const doek = document.getElementById('sneeuw'), ctx = doek.getContext('2d');
const deeltje = (start, extra) => {
  const z = Math.random(); // 0 = ver weg (klein, traag), 1 = dichtbij
  return { x: Math.random() * W, y: start ? -10 - Math.random() * (extra ? 160 : 20) : Math.random() * H, r: 1.1 + z * 2.3, v: 14 + z * 26,
    s: 6 + Math.random() * 12, f: Math.random() * 6.3, w: .4 + Math.random() * .6, a: .55 + z * .45, extra };
};
const maat = () => {
  dpr = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight;
  doek.width = W * dpr; doek.height = H * dpr;
  kleur = getComputedStyle(root).getPropertyValue('--vlok').trim() || '#fff';
  deeltjes = nu() === 'kerst' ? Array.from({ length: Math.min(110, Math.round(W * H / 5200)) }, () => deeltje(false)) : [];
};
const teken = (t) => {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = kleur;
  for (const q of deeltjes) {
    ctx.globalAlpha = q.a; ctx.beginPath(); ctx.arc(q.x + Math.sin(t * q.w + q.f) * q.s, q.y, q.r, 0, 6.3);
    ctx.fill();
  }
};
const stap = (ms) => {
  if (nu() !== 'kerst') { loopt = false; return; }
  requestAnimationFrame(stap);
  if (ms - vorig < 30) return; // ±30 beelden per seconde is genoeg en spaart de accu
  const dt = Math.min(.1, (ms - vorig) / 1000); vorig = ms;
  vlaag *= Math.pow(.35, dt);
  deeltjes = deeltjes.filter((q) => {
    q.y += q.v * dt * (1 + vlaag * 5);
    q.x += vlaag * 90 * dt; if (q.x > W + 20) q.x -= W + 40;
    if (q.y < H + 10) return true;
    if (q.extra) return false;
    Object.assign(q, deeltje(true)); return true;
  });
  teken(ms / 1000);
};
const achtergrond = () => {
  maat(); teken(0);
  if (nu() === 'kerst' && !loopt && !reduceMotion()) { loopt = true; requestAnimationFrame(stap); }
};

// ---- Vuurwerk ----
const VUUR = { licht: ['#e09a12', '#d23a48', '#2f9b74', '#7a46b8', '#e8752a'], donker: ['#ffc23d', '#ff5d68', '#52d3a0', '#b98bf5', '#ff9a3d'] };
// duur en tempo in ms; stopt vanzelf als alles gedoofd is, of als stop() waar geeft
const vuurwerk = (c, duur, tempo, stop = () => false) => {
  const g = c.getContext('2d'), d = Math.min(2, devicePixelRatio || 1), w = innerWidth, h = innerHeight;
  c.width = w * d; c.height = h * d;
  let pijlen = [], vonken = [], t0 = 0, vorige = 0, volgende = 0, finale = false;
  const palet = VUUR[root.dataset.theme === 'dark' ? 'donker' : 'licht'], kies = () => palet[Math.floor(Math.random() * palet.length)];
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
    if (el > duur * .72 && !finale) { finale = true; for (let i = 0; i < Math.round(duur / 600); i++) pijl(); }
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

// ---- 1 januari: de eerste keer openen kort vuurwerk en een wens over de app heen; de app blijft gewoon te bedienen ----
const GEZIEN = 'quickplay-nieuwjaar';
let introOpen = false, demoGezien = false;
const intro = () => {
  if (nu() !== 'nieuwjaar' || introOpen || document.hidden || document.querySelector('dialog[open]')) return;
  if (isDemo) { if (demoGezien) return; demoGezien = true; } else {
    try { if (localStorage.getItem(GEZIEN) === String(volgendJaar())) return; localStorage.setItem(GEZIEN, String(volgendJaar())); } catch (e) { if (demoGezien) return; demoGezien = true; }
  }
  introOpen = true;
  const el = document.createElement('div');
  el.className = 'nieuwjaar';
  el.innerHTML = `<canvas aria-hidden="true"></canvas><p role="status"><span>Gelukkig nieuwjaar</span><b>${volgendJaar()}</b></p>`;
  document.body.appendChild(el);
  if (!reduceMotion()) vuurwerk(el.firstChild, 2400, 210, () => !el.isConnected);
  setTimeout(() => el.classList.add('weg'), 3600);
  setTimeout(() => { el.remove(); introOpen = false; }, 4300);
};

// ---- Hoed op het logo ----
const zetHoed = () => {
  const el = document.getElementById('hoed'), h = nu() && FEEST[nu()].hoed;
  el.hidden = !h; if (!h) { el.innerHTML = ''; return; }
  el.innerHTML = h.svg;
  el.style.cssText = `--b:${h.b}px;--h:${h.h}px;--l:${h.l}px;--t:${h.t}px;--r:${h.r}deg;z-index:${h.achter ? -1 : 1}`;
};

// ---- Oudjaarsdag: elke seconde aftellen, de laatste tien groot in beeld ----
const telAf = () => {
  const s = totMiddernacht(), oud = nu() === 'oudjaar';
  const plek = document.querySelector('#daybar .dnav span');
  if (oud && plek && / over \d/.test(plek.textContent)) plek.textContent = aftelTekst();
  let el = document.querySelector('.aftel');
  if (!oud || s > 10 || s < 1) { if (el) el.remove(); return; }
  if (!el) { el = document.createElement('div'); el.className = 'nieuwjaar aftel'; document.body.appendChild(el); }
  if (el.dataset.s !== String(s)) { el.dataset.s = s; el.innerHTML = `<p><b>${s}</b></p>`; }
};

// ---- Dag bijhouden: ook als de app open blijft staan of uit de achtergrond terugkomt ----
const DEMO_KEUZE = 'quickplay-demo-feestdag';
let demoKeuze = 'pasen';
if (isDemo) { try { demoKeuze = localStorage.getItem(DEMO_KEUZE) ?? demoKeuze; } catch (e) {} }
export const startSeizoen = (opnieuw) => {
  const check = () => {
    const s = isDemo ? demoKeuze : window.seizoen(new Date());
    if (s !== nu()) { if (s) root.dataset.season = s; else delete root.dataset.season; vorige = kaartVorige = null; zetHoed(); achtergrond(); opnieuw(); }
    telAf();
    intro();
  };
  zetHoed(); achtergrond(); check(); opnieuw();
  setInterval(check, 1000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
  addEventListener('resize', () => { if (innerWidth !== W || innerHeight > H) achtergrond(); });
  new MutationObserver(achtergrond).observe(root, { attributeFilter: ['data-theme'] }); // licht/donker: kleur mee
  // Tik op het logo: muts of hoedje wiebelt, met sneeuw, vuurpijlen of confetti
  const logo = document.querySelector('.logo');
  logo.addEventListener('click', () => {
    if (!nu() || reduceMotion()) return;
    if (nu() === 'nieuwjaar') vuurwerk(document.getElementById('confetti'), 1400, 260);
    else if (nu() !== 'kerst') confetti(FEEST[nu()].kleuren);
    else { vlaag = 1; if (deeltjes.length < 400) for (let i = 0; i < 70; i++) deeltjes.push(deeltje(true, true)); }
    logo.classList.remove('wiebel'); void logo.offsetWidth; logo.classList.add('wiebel');
  });
  if (isDemo) { // alleen in het voorbeeld: feestdag kiezen
    const rij = document.createElement('div'); rij.className = 'srow';
    rij.innerHTML = 'Voorbeeld van<select class="themesel" id="demoSeizoen" aria-label="Voorbeeld van">' + Object.entries(FEEST).map(([k, f]) => `<option value="${k}">${f.naam}</option>`).join('') + '<option value="">Gewone dag</option></select>';
    document.getElementById('themeRow').after(rij);
    const rij2 = document.createElement('div'); rij2.className = 'srow';
    rij2.innerHTML = 'Versiering<select class="themesel" id="demoVersiering" aria-label="Versiering"><option value="kaart">Op de kaarten</option><option value="slinger">Slinger</option></select>';
    rij.after(rij2);
    const s2 = rij2.lastElementChild; s2.value = versiering;
    s2.addEventListener('change', () => { versiering = root.dataset.versiering = s2.value; try { localStorage.setItem('quickplay-demo-versiering', versiering); } catch (e) {} document.getElementById('remDlg').close(); opnieuw(); });
    const sel = rij.lastElementChild; sel.value = demoKeuze;
    sel.addEventListener('change', () => { demoKeuze = sel.value; demoGezien = false; try { localStorage.setItem(DEMO_KEUZE, demoKeuze); } catch (e) {} document.getElementById('remDlg').close(); check(); });
  }
};
