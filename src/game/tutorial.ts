import { Sim } from '../sim.ts';
import { $, C, U, app } from './core.ts';
import { tone } from './audio.ts';
import { STEP, mine } from './steps.ts';
import { hud } from './hud.ts';

function guide() {
  if (app.step < 0) return; const s = STEP[app.step]; if (!s) { app.step = -1; app.G.hold = 0; $('guide').hidden = true; hud(true); return; } if (s.go) app.G.hold = 0;
  if (s.time ? app.G.t - app.stepT > s.time : s.ok!()) { app.step++; app.stepT = app.G.t; if (STEP[app.step]?.go) app.G.hold = 0; tone([659, 880], .05); showGuide(); }
}
function showGuide() { const s = STEP[app.step], e = $('guide'); e.hidden = !s; if (!s) return; e.innerHTML = `<div></div>${app.G.hold ? '<button id="skip">Lewati panduan</button>' : ''}`; e.firstChild!.textContent = s.t; if ($('skip')) $('skip').onclick = () => { app.step = -1; app.G.hold = 0; e.hidden = true; hud(true); }; hud(true); }
function tip(k: string, t: string) { if (app.tips.has(k) || app.step >= 0 || app.G.t < app.tipEnd) return; app.tips.add(k); app.tipEnd = app.G.t + 9; const e = $('guide'); e.hidden = false; e.innerHTML = '<div></div>'; e.firstChild!.textContent = t; tone([659], .05); }
function tipsRun() {
  if (app.step >= 0) return; if (app.tipEnd && app.G.t > app.tipEnd && !$('guide').hidden) $('guide').hidden = true;
  const a = mine(), foe = app.G.units.filter(u => u.s && u.vis);
  if (a.some(u => u.sup >= C.prone && foe.some(e => e.k === 'mg'))) tip('mg', 'Regumu tiarap kena senapan mesin. Kirim regu lain memutar, di luar kipas merah.');
  if (a.some(u => u.k !== 'tank' && u.hp < U[u.k].hp * .45 && u.st !== 'retreat')) tip('back', 'Regu hampir habis. Pilih, lalu tekan Mundur. Mereka pulih di markas.');
  if (foe.some(u => u.k === 'tank')) tip('tank', 'Tank musuh! Dekati dengan infanteri dari belakang. Mereka melempar granat antitank.');
  if (foe.some(u => u.cov >= 0 && a.some(m => m.k === 'inf' && Sim.D(m, u) < 20))) tip('gren', 'Musuh berlindung. Pilih infanteri, tekan Granat, lalu ketuk musuh.');
  if (app.G.sd[0].sup >= U.tank.cost && !mine('tank').length) tip('buyt', 'Pasokanmu cukup untuk Tank.');
}

export { showGuide, guide, tipsRun };
