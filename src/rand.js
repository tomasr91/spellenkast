// Versiering op de bovenrand van het bovenste blok, per feestdag. y=20 is de rand van het blok.
// (Kerst heeft een laagje sneeuw; dat staat in main.js.)
import { FEEST } from './feestdagen.js';

// vaste 'willekeur', zodat de rand bij elke keer tekenen hetzelfde blijft
const gok = (i) => { const x = Math.sin(i * 127.1 + 3.7) * 43758.5453; return x - Math.floor(x); };
const pop = (s, k, x, maat, draai = 0) => `<g class="lamp aan" style="--kl:${k}" transform="translate(${x.toFixed(1)} 20.5) rotate(${draai}) scale(${maat}) translate(0 -20.3)">${FEEST[s].hanger}</g>`;
const reeks = (van, tot, stap, f) => { let o = ''; for (let x = van, i = 0; x <= tot; x += stap, i++) o += f(x, i); return o; };

const RAND = {
  pasen: (W) => {
    const gras = (kleur, s, hoog) => `<path fill="${kleur}" d="${reeks(13, W - 15, 3.6, (x, i) => { const h = hoog * (.55 + gok(i + s) * .6), b = (gok(i * 3 + s) - .5) * 5; return `M${x.toFixed(1)} 21Q${(x + 1).toFixed(1)} ${(21 - h * .6).toFixed(1)} ${(x + 1.6 + b).toFixed(1)} ${(21 - h).toFixed(1)} ${(x + 3).toFixed(1)} ${(21 - h * .5).toFixed(1)} ${(x + 3.6).toFixed(1)} 21Z`; })}"/>`;
    const k = FEEST.pasen.kleuren;
    return gras('#5fae6e', 1, 11) + pop('pasen', k[0], W * .15, .95, -12) + pop('pasen', k[1], W * .15 + 13, .85, 10) + pop('pasen', k[3], W * .62, .9, 8) + pop('pasen', k[2], W * .86, .95, -8) + gras('#86c98d', 40, 7);
  },
  koningsdag: (W) => {
    const n = Math.round((W - 36) / 15), b = (W - 36) / n, k = ['#f47b16', '#c4283a', '#fffdf8', '#2c55a5'];
    return reeks(0, n - 1, 1, (i) => `<path fill="${k[i % 4]}"${i % 4 === 2 ? ' stroke="#cfc3b4" stroke-width=".7"' : ''} d="M${(18 + i * b + .8).toFixed(1)} 20h${(b - 1.6).toFixed(1)}l-${(b / 2 - .8).toFixed(1)} 10Z"/>`) + `<path d="M14 20H${W - 14}" stroke="#f47b16" stroke-width="2.2" stroke-linecap="round"/>`;
  },
  halloween: (W) => {
    const k = FEEST.halloween.kleuren[0];
    const web = `<g fill="none" stroke="var(--mute)" stroke-width="1.2" opacity=".5" transform="translate(${W - 1} 21) scale(.62) translate(${1 - W} -21)"><path d="M${W - 1} 36Q${W - 2} 22 ${W - 16} 21M${W - 4} 25 ${W - 40} 21M${W - 4} 25 ${W - 34} 37M${W - 4} 25 ${W - 18} 48M${W - 4} 25 ${W - 1} 54M${W - 17} 22Q${W - 14} 27 ${W - 15} 30 ${W - 11} 31 ${W - 9} 35 ${W - 6} 34 ${W - 2} 37M${W - 28} 22Q${W - 24} 28 ${W - 25} 33.5 ${W - 18} 35 ${W - 14} 42 ${W - 8} 40 ${W - 1} 46"/></g>`;
    const spook = `<g transform="translate(${W * .7} 20.5)"><path fill="#fffdf8" stroke="#b9a8cc" stroke-width="1" d="M-7.5 0V-9.500C-7.5-19 7.5-19 7.5-9.500V0L5-2 2.5 0 0-2-2.5 0-5-2Z"/><g fill="#3b1760"><ellipse cx="-2.5" cy="-10" rx="1.2" ry="1.7"/><ellipse cx="2.5" cy="-10" rx="1.2" ry="1.7"/><ellipse cy="-6" rx="1.3" ry="1.6"/></g></g>`;
    return web + pop('halloween', k, W * .12, .82, -5) + pop('halloween', k, W * .12 + 17, 1.05, 4) + spook;
  },
  sinterklaas: (W) => {
    const k = FEEST.sinterklaas.kleuren;
    const noten = [.27, .31, .36, .47, .53, .6, .92].map((f, i) => `<ellipse cx="${(W * f).toFixed(1)}" cy="${18 - (i === 1 ? .4 : 0)}" rx="3.2" ry="2.5" fill="${i % 2 ? '#a8672f' : '#8f5424'}"/><ellipse cx="${(W * f - .8).toFixed(1)}" cy="17.2" rx="1.1" ry=".6" fill="#d39a5e"/>`).join('');
    return noten + pop('sinterklaas', k[0], W * .11, 1.05) + pop('sinterklaas', k[2], W * .11 + 16, .8, 4) + pop('sinterklaas', k[1], W * .77, .85, -4) + pop('sinterklaas', k[3], W * .77 + 16, 1.05);
  },
  oudjaar: (W) => {
    const x = W * .16, k = FEEST.oudjaar.kleuren[0];
    const bol = (dx, dy, d) => `<g transform="translate(${dx} ${dy})">${pop('oudjaar', k, x, .72, d)}</g>`;
    const pijl = (px, c, d, h) => `<g transform="translate(${px.toFixed(1)} 20) rotate(${d})"><path d="M0 0V-${h}" stroke="#a8825a" stroke-width="1.3"/><path fill="${c}" d="M-2.6-${h - 3}V-${h + 5}L0-${h + 9} 2.6-${h + 5}V-${h - 3}Z"/><path fill="#ffc23d" d="M-2.6-${h}H2.600V-${h + 2}H-2.600Z"/></g>`;
    return bol(-11, -1.5, 0) + bol(0, -1.5, 40) + bol(11, -1.5, -30) + bol(-5.5, -9, 15) + bol(5.5, -9, -15) + `<path fill="#d9cfe4" stroke="#a893c2" stroke-width=".8" d="M${x - 21} 17.500H${x + 21}Q${x + 17} 21 ${x + 10} 21H${x - 10}Q${x - 17} 21 ${x - 21} 17.500Z"/>`
      + pijl(W * .8, '#d23a48', -12, 10) + pijl(W * .84, '#7a46b8', 4, 12) + pijl(W * .88, '#2f9b74', 16, 9);
  },
  nieuwjaar: (W) => {
    const k = ['#e3a21a', '#f6cf62', '#b97c10'];
    const draad = k.map((c, j) => `<path stroke="${c}" stroke-width="1.3" stroke-linecap="round" d="${reeks(15 + j, W - 15, 2.7, (x, i) => { const h = 3.5 + gok(i + j * 50) * 3.5, s = (gok(i * 2 + j * 9) - .5) * 5; return `M${(x - s).toFixed(1)} ${(20 - h).toFixed(1)}L${(x + s).toFixed(1)} ${(20 + h).toFixed(1)}`; })}"/>`).join('');
    const fonkels = [.14, .38, .6, .87].map((f, i) => `<g transform="translate(${W * f} ${i % 2 ? 17 : 21})"><path class="fonkel" style="--i:${i}" fill="#fff" stroke="#e3a21a" stroke-width=".5" d="M0-6 1.6-1.6 6 0 1.6 1.6 0 6-1.6 1.6-6 0-1.6-1.600Z"/></g>`).join('');
    return `<path d="M15 20H${W - 15}" stroke="#d99a1c" stroke-width="4" stroke-linecap="round"/>` + draad + fonkels;
  }
};
export const randVoor = (s, W) => (RAND[s] ? `<svg class="rand" viewBox="0 0 ${W} 56" preserveAspectRatio="none" aria-hidden="true">${RAND[s](W)}</svg>` : '');
