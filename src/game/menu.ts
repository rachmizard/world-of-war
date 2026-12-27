import { Sim } from '../sim.ts';
import type { Diff } from '../sim.ts';
import { $, AUTO, C, app, cam, ren, scene, store } from './core.ts';
import type { Tier } from './core.ts';
import { QS, clearStamps, stampQ } from './materials.ts';
import { fogPaint } from './world.ts';
import { qn, setQ } from './pipeline.ts';
import { tone, wake } from './audio.ts';
import { corpses, debris, floats, parts, tracers, view, wrecks } from './fx.ts';
import { size } from './camera.ts';
import { hud } from './hud.ts';
import { showGuide } from './tutorial.ts';

// --- menu ---
const difs = () => { $('dif').innerHTML = Object.entries(C.diff).map(([k, d]) => `<button data-d="${k}" aria-pressed="${k === app.diff}">${d.n}</button>`).join(''); }; $('dif').onclick = e => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-d]'); if (b) { app.diff = b.dataset.d as Diff; store.set('diff', app.diff); difs(); } };
const gbt = () => { $('gb').innerHTML = [['auto', 'Otomatis'], ...Object.entries(QS).map(([k, v]) => [k, v.n])].map(([k, n]) => `<button data-g="${k}" aria-pressed="${k === app.gset}">${n}</button>`).join(''); $('gl0').textContent = 'Grafis' + (app.gset === 'auto' ? ': ' + QS[qn].n : '') + (app.fps ? ', ' + app.fps + ' fps' : ''); };
const gfx = (k: Tier | 'auto') => { app.gset = k; store.set('gfx', k); app.qual = 1; app.slow = 1 / 50; app.warm = 0; setQ(k === 'auto' ? store.get<Tier>('auto') || AUTO : k); size(); gbt(); }; $('gb').onclick = e => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-g]'); if (!b) return; if (b.dataset.g === 'auto') store.set('auto', null); gfx(b.dataset.g as Tier | 'auto'); };
ren.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); store.set('gfx', 'low'); cancelAnimationFrame(app.raf); $('hud').hidden = true; $('menu').hidden = false; $('mt').textContent = 'Grafis berhenti'; $('ms').textContent = 'Grafis diturunkan ke Ringan'; $('b1').textContent = 'Muat ulang'; $('b1').onclick = () => location.reload(); $('b2').hidden = true; });
function clearView() { for (const v of view.values()) if (v.g) scene.remove(v.g); view.clear(); wrecks.forEach(w => scene.remove(w.g)); for (const a of [wrecks, parts, debris, tracers, corpses, floats, stampQ]) a.length = 0; clearStamps(); }
function begin(g: boolean) { wake(); clearView(); app.G = Sim.newGame(Math.random() * 1e9 | 0, app.diff, g); app.sel.clear(); app.aim = false; app.tips.clear(); app.tipEnd = 0; app.step = g ? 0 : -1; app.stepT = 0; play(); cam.x = 0; cam.z = 24; cam.h = 42; $('msg').innerHTML = ''; $('guide').hidden = true; if (g) showGuide(); }
function play() { app.mode = 'play'; $('menu').hidden = true; $('hud').hidden = false; hud(true); fogPaint(); }
function demo() { clearView(); app.mode = 'menu'; app.G = Sim.newGame(Math.random() * 1e9 | 0, 'normal', 0); cam.h = 34; fogPaint(); }
const mmss = (t: number) => (t / 60 | 0) + ':' + String(t % 60 | 0).padStart(2, '0');
function menu(kind: 'main' | 'pause' | 'over') {
  $('menu').hidden = false; $('b2').hidden = false; $('dif').hidden = false; difs(); gbt();
  if (kind === 'pause') { app.mode = 'pause'; $('mt').textContent = 'Jeda'; $('ms').textContent = ''; $('dif').hidden = true; $('mb').innerHTML = '<p>Ketuk regu, lalu ketuk tujuan. Ketuk musuh untuk menyerang. Geser untuk menggerakkan kamera, cubit untuk zoom.</p>'; $('b1').textContent = 'Lanjut'; $('b1').onclick = () => play(); $('b2').textContent = 'Keluar dari match'; $('b2').onclick = () => { $('hud').hidden = true; demo(); menu('main'); }; }
  else if (kind === 'over') { hud(true); app.mode = 'over'; const w = app.G.over!.win === 0, s = app.G.sd[0]; $('mt').textContent = w ? 'Menang' : 'Kalah'; $('ms').textContent = `${C.diff[app.G.diff].n}, ${mmss(app.G.over!.t)} menit`; $('mb').innerHTML = `<div class="fig"><div><b>${s.kill}</b>musuh dikalahkan</div><div><b>${s.lost}</b>regu hilang</div><div><b>${s.cap}</b>titik direbut</div></div>`; $('b1').textContent = 'Main lagi'; $('b1').onclick = () => begin(false); $('b2').textContent = 'Ulangi dengan panduan'; $('b2').onclick = () => begin(true); tone(w ? [392, 523, 659, 784] : [392, 330, 262]); }
  else { $('mt').textContent = 'World of War'; $('ms').textContent = 'Pantai Tarakan, 1945'; $('mb').innerHTML = TRI; $('b1').textContent = 'Mulai dengan panduan'; $('b1').onclick = () => begin(true); $('b2').textContent = 'Langsung main tanpa panduan'; $('b2').onclick = () => begin(false); }
  $<HTMLButtonElement>('b1').disabled = false;
}
const TRI = $('mb').innerHTML; $('pause').onclick = () => menu('pause'); const sndT = () => { $('snd').style.opacity = app.muted ? '.5' : '1'; $('snd').setAttribute('aria-pressed', String(!app.muted)); }; $('snd').onclick = () => { app.muted = !app.muted; store.set('mute', app.muted); wake(); sndT(); }; sndT();
document.addEventListener('visibilitychange', () => { if (document.hidden && app.mode === 'play') menu('pause'); });

export { demo, menu, gbt, play };
