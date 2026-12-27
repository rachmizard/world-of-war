// --- putaran utama ---
let ht = 0, ft = 0;
function frame(dt, now) {
  if (mode === 'play' || mode === 'menu') { acc += dt; let n = 0; while (acc >= C.dt && n++ < 5) { if (mode === 'menu') Sim.ai(G, 0, C.diff.normal); Sim.step(G); acc -= C.dt; events(); } if (n > 5) acc = 0; if (mode === 'menu') { cam.x = Math.sin(now / 9000) * 11; cam.z = 4 + Math.cos(now / 13000) * 7; if (G.over) demo(); } else { guide(); tipsRun(); for (const id of sel) if (!Sim.get(G, id)) sel.delete(id); if (G.over) menu('over'); } }
  if (mode === 'play') { const s = cam.h * dt * .9, on = (...k) => k.some(q => keys.has(q)); if (on('a', 'arrowleft')) cam.x -= s; if (on('d', 'arrowright')) cam.x += s; if (on('w', 'arrowup')) cam.z -= s; if (on('s', 'arrowdown')) cam.z += s; }
  shake = Math.max(0, shake - dt * 2.5); look(); world(mode === 'pause' ? 0 : dt, Math.min(1, acc / C.dt), now); if ((ft -= dt) < 0) { ft = .2; fogPaint(); } draw(now); overlay(now, dt); if ((ht -= dt) < 0) { ht = .15; if (mode === 'play') hud(); }
}
// Otomatis: turunkan tingkat kalau patah-patah. Dihitung dalam detik, jadi HP yang berat cepat turun
function loop(now) { const raw = (now - last) / 1000, dt = Math.min(.1, raw || 0); last = now; frame(dt, now); raf = requestAnimationFrame(loop); if (!(raw > 0 && raw < 1.5)) return; if ((warm += raw) < .8) return; slow += (raw - slow) * Math.min(.5, raw * 1.6); if ((ft2 -= raw) < 0) { ft2 = .7; fps = Math.round(1 / slow); if (!$('menu').hidden) gbt(); }
  if (gset === 'auto' && warm > 3 && slow > .036) { if (qn !== 'low') { const k = qn === 'high' && slow < .07 ? 'mid' : 'low'; store.set('auto', k); setQ(k); size(); warm = 0; slow = 1 / 50; } else if (qual > .65) { qual -= .17; size(); warm = 0; slow = 1 / 50; } } }
let ft2 = 0;
let raf = 0; const roV = new ResizeObserver(size); roV.observe(ov); const roD = new ResizeObserver(() => document.body.style.setProperty('--dk', $('dock').offsetHeight + 'px')); roD.observe($('dock')); setQ(gset === 'auto' ? store.get('auto') || AUTO : gset); size();
const hot = window.claude?.hot; hot?.snapshot?.(() => mode === 'menu' ? {} : { G, step, tips: [...tips], cam, diff });
function start(d) { if (d?.G?.v === 1 && !d.G.over) { G = d.G; step = d.step ?? -1; tips = new Set(d.tips); Object.assign(cam, d.cam); diff = d.diff || diff; play(); if (step >= 0) showGuide(); menu('pause'); } else { demo(); menu('main'); } raf = requestAnimationFrame(loop); }
if (hot?.ready) hot.ready(start); else start(hot?.data);
