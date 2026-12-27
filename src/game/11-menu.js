// --- menu ---
const difs = () => { $('dif').innerHTML = Object.entries(C.diff).map(([k, d]) => `<button data-d="${k}" aria-pressed="${k === diff}">${d.n}</button>`).join(''); }; $('dif').onclick = e => { const b = e.target.closest('[data-d]'); if (b) { diff = b.dataset.d; store.set('diff', diff); difs(); } };
let gset = store.get('gfx') || 'auto'; 
const gbt = () => { $('gb').innerHTML = [['auto', 'Otomatis'], ...Object.entries(QS).map(([k, v]) => [k, v.n])].map(([k, n]) => `<button data-g="${k}" aria-pressed="${k === gset}">${n}</button>`).join(''); $('gl0').textContent = 'Grafis' + (gset === 'auto' ? ': ' + QS[qn].n : '') + (fps ? ', ' + fps + ' fps' : ''); };
const gfx = k => { gset = k; store.set('gfx', k); qual = 1; slow = 1 / 50; warm = 0; setQ(k === 'auto' ? store.get('auto') || AUTO : k); size(); gbt(); }; $('gb').onclick = e => { const b = e.target.closest('[data-g]'); if (!b) return; if (b.dataset.g === 'auto') store.set('auto', null); gfx(b.dataset.g); }; let warm = 0;
ren.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); store.set('gfx', 'low'); cancelAnimationFrame(raf); $('hud').hidden = true; $('menu').hidden = false; $('mt').textContent = 'Grafis berhenti'; $('ms').textContent = 'Grafis diturunkan ke Ringan'; $('b1').textContent = 'Muat ulang'; $('b1').onclick = () => location.reload(); $('b2').hidden = true; });
function clearView() { for (const v of view.values()) if (v.g) scene.remove(v.g); view.clear(); wrecks.forEach(w => scene.remove(w.g)); for (const a of [wrecks, parts, debris, tracers, corpses, floats, stampQ]) a.length = 0; stampClear = true; }
function begin(g) { wake(); clearView(); G = Sim.newGame(Math.random() * 1e9 | 0, diff, g); sel.clear(); aim = false; tips.clear(); tipEnd = 0; step = g ? 0 : -1; stepT = 0; play(); cam.x = 0; cam.z = 24; cam.h = 42; $('msg').innerHTML = ''; $('guide').hidden = true; if (g) showGuide(); }
function play() { mode = 'play'; $('menu').hidden = true; $('hud').hidden = false; hud(true); fogPaint(); }
function demo() { clearView(); mode = 'menu'; G = Sim.newGame(Math.random() * 1e9 | 0, 'normal', 0); cam.h = 34; fogPaint(); }
const mmss = t => (t / 60 | 0) + ':' + String(t % 60 | 0).padStart(2, '0');
function menu(kind) {
  $('menu').hidden = false; $('b2').hidden = false; $('dif').hidden = false; difs(); gbt();
  if (kind === 'pause') { mode = 'pause'; $('mt').textContent = 'Jeda'; $('ms').textContent = ''; $('dif').hidden = true; $('mb').innerHTML = '<p>Ketuk regu, lalu ketuk tujuan. Ketuk musuh untuk menyerang. Geser untuk menggerakkan kamera, cubit untuk zoom.</p>'; $('b1').textContent = 'Lanjut'; $('b1').onclick = () => play(); $('b2').textContent = 'Keluar dari match'; $('b2').onclick = () => { $('hud').hidden = true; demo(); menu('main'); }; }
  else if (kind === 'over') { hud(true); mode = 'over'; const w = G.over.win === 0, s = G.sd[0]; $('mt').textContent = w ? 'Menang' : 'Kalah'; $('ms').textContent = `${C.diff[G.diff].n}, ${mmss(G.over.t)} menit`; $('mb').innerHTML = `<div class="fig"><div><b>${s.kill}</b>musuh dikalahkan</div><div><b>${s.lost}</b>regu hilang</div><div><b>${s.cap}</b>titik direbut</div></div>`; $('b1').textContent = 'Main lagi'; $('b1').onclick = () => begin(0); $('b2').textContent = 'Ulangi dengan panduan'; $('b2').onclick = () => begin(1); tone(w ? [392, 523, 659, 784] : [392, 330, 262]); }
  else { $('mt').textContent = 'World of War'; $('ms').textContent = 'Pantai Tarakan, 1945'; $('mb').innerHTML = TRI; $('b1').textContent = 'Mulai dengan panduan'; $('b1').onclick = () => begin(1); $('b2').textContent = 'Langsung main tanpa panduan'; $('b2').onclick = () => begin(0); }
  $('b1').disabled = false;
}
const TRI = $('mb').innerHTML; $('pause').onclick = () => menu('pause'); const sndT = () => { $('snd').style.opacity = muted ? .5 : 1; $('snd').setAttribute('aria-pressed', !muted); }; $('snd').onclick = () => { muted = !muted; store.set('mute', muted); wake(); sndT(); }; sndT();
document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play') menu('pause'); });

