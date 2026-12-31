import { Sim } from '../sim.ts';
import { C, U } from './core.ts';
import { app, ui } from './state.ts';
import type { Txt } from './state.ts';
import { tone } from './audio.ts';
import { STEP, mine } from './steps.ts';
import { hud } from './hud.ts';

function guide() {
  if (app.step < 0) return;
  const s = STEP[app.step];
  if (!s) {
    endGuide();
    return;
  }
  const isFirstSectorTaken = app.G.sectors.some(({ own }, i) => own === 0 && Sim.isOpen(app.G, i));
  if (s.go || isFirstSectorTaken) app.G.hold = 0;
  if (s.time ? app.G.t - app.stepT > s.time : s.ok!()) {
    app.step++;
    app.stepT = app.G.t;
    if (STEP[app.step]?.go) app.G.hold = 0;
    tone([659, 880], 0.05);
    showGuide();
  }
}
function endGuide() {
  app.step = -1;
  app.G.hold = 0;
  ui.setState({ guide: null });
  hud();
}
function showGuide() {
  const s = STEP[app.step];
  ui.setState({ guide: s ? { t: s.t, skip: !!app.G.hold } : null });
  if (s) hud();
}
// Closed by hand: the next tip waits a while
function endTip() {
  app.tipEnd = app.G.t + 15;
  ui.setState({ guide: null });
}
function tip(k: string, t: Txt) {
  if (app.tips.has(k) || app.step >= 0 || app.G.t < app.tipEnd) return;
  app.tips.add(k);
  app.tipEnd = app.G.t + 9;
  ui.setState({ guide: { t, skip: false, tip: true } });
  tone([659], 0.05);
}
function tipsRun() {
  if (app.step >= 0) return;
  if (app.tipEnd && app.G.t > app.tipEnd && ui.getState().guide) ui.setState({ guide: null });
  const a = mine();
  const foe = app.G.units.filter((u) => u.s && u.vis);
  if (a.some((u) => u.sup >= C.prone && foe.some((e) => e.k === 'mg')))
    tip(
      'mg',
      'Senapan mesin musuh membuat regumu tiarap. Serang dari samping dengan regu lain, di luar kipas merahnya.',
    );
  if (a.some((u) => u.k !== 'tank' && u.sup >= C.pin && u.st !== 'retreat'))
    tip(
      'pin',
      'Regu yang tertahan tidak bisa bergerak. Tekan Mundur supaya mereka bisa lepas dari tembakan.',
    );
  if (a.some((u) => u.k !== 'tank' && u.hp < U[u.k].hp * 0.45 && u.st !== 'retreat'))
    tip(
      'back',
      'Ada regumu yang hampir habis. Pilih regu itu, lalu tekan Mundur supaya pulih di markas atau garnisun.',
    );
  if (foe.some((u) => u.k === 'tank'))
    tip(
      'tank',
      'Ada tank musuh. Bawa infanteri ke belakangnya. Dari dekat, mereka otomatis melempar granat antitank.',
    );
  if (foe.some((u) => u.cov >= 0 && a.some((m) => m.k === 'inf' && Sim.D(m, u) < 20)))
    tip('gren', [
      'Musuh di dekat infanterimu sedang berlindung. Pilih infanteri, tekan Granat, lalu klik musuhnya.',
      'Musuh di dekat infanterimu sedang berlindung. Pilih infanteri, tekan Granat, lalu ketuk musuhnya.',
    ]);
  if (app.touch && a.length > 2)
    tip('hold', 'Tahan kartu regu untuk memilih beberapa regu sekaligus.');
  if (foe.length && a.length > 2)
    tip('go', [
      'Tekan Serbu, lalu klik tempat yang dituju. Regumu akan melawan musuh yang ditemui di jalan, lalu maju lagi.',
      'Tekan Serbu, lalu ketuk tempat yang dituju. Regumu akan melawan musuh yang ditemui di jalan, lalu maju lagi.',
    ]);
  if (app.G.sd[0].sup >= U.tank.cost && !mine('tank').length)
    tip(
      'buyt',
      'Pasokanmu sudah cukup untuk membeli Tank. Tank kuat menyerang, tapi tidak bisa merebut titik.',
    );
}

export { endGuide, endTip, guide, showGuide, tipsRun };
