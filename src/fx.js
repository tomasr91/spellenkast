// Confetti bij een record of dagwinst
export const reduceMotion = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
export const confetti = (kleuren) => {
  if (reduceMotion()) return;
  const c = document.getElementById('confetti'), ctx = c.getContext('2d');
  const W = c.width = innerWidth * devicePixelRatio, H = c.height = innerHeight * devicePixelRatio;
  const cols = kleuren || (document.documentElement.dataset.season === 'kerst' ? ['#d23a48', '#eaa91f', '#2f9b74', '#ffffff', '#9fb4e2'] : ['#3b1760', '#e6a92a', '#8ed3b8', '#ff8fa3', '#ffd23d']);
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
