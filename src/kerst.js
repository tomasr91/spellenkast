// Kerstsfeer van 6 december t/m 6 januari. Het script bovenin index.html bepaalt of het zover is
// (data-season=kerst op <html>), zodat de kleuren er meteen staan; buiten die periode doet dit bestand niets.
import { reduceMotion } from './fx.js';

export const isKerst = () => document.documentElement.dataset.season === 'kerst';

// Wens op de lege plek tussen de pijltjes van het dagscore-blok, alleen op de dag zelf.
export const wens = (d = new Date()) => {
  if (!isKerst()) return '';
  const k = `${d.getDate()}-${d.getMonth() + 1}`;
  return k === '25-12' || k === '26-12' ? 'Fijne kerst' : k === '1-1' ? 'Gelukkig nieuwjaar' : '';
};

// ---- Lampjes: één per spel, aan zodra je dat spel gespeeld hebt. Alles aan = ze twinkelen. ----
const KLEUREN = ['rood', 'goud', 'groen', 'paars'];
let vorige = null; // welke lampjes brandden (per spel), om een nieuw lampje te laten aanfloepen
export const lampjes = (items, dag) => {
  const el = document.getElementById('lampjes');
  if (!isKerst()) return;
  el.hidden = !items.length;
  const W = document.documentElement.clientWidth, n = items.length;
  const bogen = Math.max(2, Math.round(W / 260)), diep = 9, top = 3;
  const y = (x) => { const f = (x / W * bogen) % 1; return top + 4 * diep * f * (1 - f); };
  let draad = `M0 ${top}`;
  for (let i = 0; i < bogen; i++) draad += ` Q${(i + .5) * W / bogen} ${top + 2 * diep} ${(i + 1) * W / bogen} ${top}`;
  const aan = items.filter((x) => x.aan).length;
  const net = (x) => vorige && vorige.dag === dag && x.aan && vorige.aan[x.key] === false;
  el.innerHTML = `<svg width="${W}" height="36" viewBox="0 0 ${W} 36" role="img" aria-label="${aan} van ${n} gespeeld"><path class="draad" d="${draad}"/>`
    + items.map((x, i) => {
      const px = (i + .5) * W / n, hoek = (y(px - 1) - y(px + 1)) * 9;
      return `<g class="lamp ${KLEUREN[i % KLEUREN.length]}${x.aan ? ' aan' : ''}${net(x) ? ' net' : ''}" style="--i:${i}" transform="translate(${px.toFixed(1)} ${y(px).toFixed(1)}) rotate(${hoek.toFixed(1)})">`
        + '<circle class="gloed" cy="11" r="13"/><rect class="fit" x="-2.6" y="-1.5" width="5.2" height="5.5" rx="1.4"/>'
        + '<path class="peer" d="M-2.6 4C-5 6.5-5.6 9-5.2 11.4-4.6 14.6-2 17 0 19 2 17 4.6 14.6 5.2 11.4 5.6 9 5 6.5 2.6 4Z"/>'
        + '<path class="glans" d="M-2.7 8.2C-3.3 9.8-3.2 11.4-2.4 13"/></g>';
    }).join('') + '</svg>';
  el.classList.toggle('alles', n > 0 && aan === n);
  vorige = { dag, aan: Object.fromEntries(items.map((x) => [x.key, x.aan])) };
};

// ---- Sneeuw: valt achter de kaarten langs, dus nooit over de scores heen ----
export const startSneeuw = () => {
  if (!isKerst()) return;
  const c = document.getElementById('sneeuw'), ctx = c.getContext('2d');
  let W, H, dpr, vlokken = [], vlaag = 0, kleur = '#fff';
  const leesKleur = () => { kleur = getComputedStyle(document.documentElement).getPropertyValue('--vlok').trim() || '#fff'; };
  leesKleur();
  // wisselen tussen licht en donker: vlokken kleuren mee
  new MutationObserver(() => { leesKleur(); if (reduceMotion()) teken(0); }).observe(document.documentElement, { attributeFilter: ['data-theme'] });
  const vlok = (boven, extra) => {
    const z = Math.random(); // 0 = ver weg (klein, traag), 1 = dichtbij
    return { x: Math.random() * W, y: boven ? -10 - Math.random() * (extra ? 160 : 20) : Math.random() * H, r: 1.1 + z * 2.3, v: 14 + z * 26,
      s: 6 + Math.random() * 12, f: Math.random() * 6.3, w: .4 + Math.random() * .6, a: .55 + z * .45, extra };
  };
  const maat = () => {
    dpr = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight;
    c.width = W * dpr; c.height = H * dpr;
    vlokken = Array.from({ length: Math.min(110, Math.round(W * H / 5200)) }, () => vlok(false));
  };
  const teken = (t) => {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = kleur;
    for (const q of vlokken) { ctx.globalAlpha = q.a; ctx.beginPath(); ctx.arc(q.x + Math.sin(t * q.w + q.f) * q.s, q.y, q.r, 0, 6.3); ctx.fill(); }
  };
  maat();
  addEventListener('resize', () => { if (innerWidth !== W || innerHeight > H) { maat(); teken(0); } });
  if (reduceMotion()) { teken(0); return; } // stille sneeuw
  let vorig = 0;
  const stap = (ms) => {
    requestAnimationFrame(stap);
    if (ms - vorig < 30) return; // ±30 beelden per seconde is genoeg en spaart de accu
    const dt = Math.min(.1, (ms - vorig) / 1000); vorig = ms;
    vlaag *= Math.pow(.35, dt);
    vlokken = vlokken.filter((q) => {
      q.y += q.v * dt * (1 + vlaag * 5); q.x += vlaag * 90 * dt;
      if (q.x > W + 20) q.x -= W + 40;
      if (q.y < H + 10) return true;
      if (q.extra) return false;
      Object.assign(q, vlok(true)); return true;
    });
    teken(ms / 1000);
  };
  requestAnimationFrame(stap);
  // Tik op het logo: de muts wiebelt en er komt een vlaag sneeuw langs
  const logo = document.querySelector('.logo');
  logo.addEventListener('click', () => {
    vlaag = 1;
    if (vlokken.length < 400) for (let i = 0; i < 70; i++) vlokken.push(vlok(true, true));
    logo.classList.remove('wiebel'); void logo.offsetWidth; logo.classList.add('wiebel');
  });
};
