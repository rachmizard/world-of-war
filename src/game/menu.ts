import { Sim } from '../sim.ts';
import type { Diff } from '../sim.ts';
import { AUTO, cam, ren } from './core.ts';
import { app, store, ui } from './state.ts';
import type { Tier } from './state.ts';
import { clearStamps, stampQ } from './materials.ts';
import { fogPaint, tankG } from './world.ts';
import { setQ } from './pipeline.ts';
import { tone, wake } from './audio.ts';
import { corpses, debris, floats, parts, tracers, view, wrecks } from './fx.ts';
import { size } from './camera.ts';
import { hud } from './hud.ts';
import { showGuide } from './tutorial.ts';

// --- menu actions. src/ui/Menu.tsx shows the menu that fits app.mode ---
function setDiff(d: Diff) {
  app.diff = d;
  store.set('diff', d);
}
function setGfx(k: Tier | 'auto') {
  if (k === 'auto') store.set('auto', null);
  app.gset = k;
  store.set('gfx', k);
  app.qual = 1;
  app.slow = 1 / 50;
  app.warm = 0;
  setQ(k === 'auto' ? AUTO : k);
  size();
}
function mute() {
  app.muted = !app.muted;
  store.set('mute', app.muted);
  wake();
}
// Choosing a sound while everything is muted turns the sound back on
function setSnd(k: 'sfx' | 'amb' | 'mus') {
  app[k] = app.muted || !app[k];
  store.set(k, app[k]);
  if (app.muted) mute();
  else wake();
}
ren.domElement.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
  store.set('gfx', 'low');
  ui.setState({ lost: true });
});
function clearView() {
  for (const v of view.values()) if (v.g) tankG.remove(v.g);
  view.clear();
  wrecks.forEach((w) => tankG.remove(w.g));
  for (const a of [wrecks, parts, debris, tracers, corpses, floats, stampQ]) a.length = 0;
  clearStamps();
}
function begin(g: boolean) {
  clearView();
  app.G = Sim.newGame((Math.random() * 1e9) | 0, app.diff, g);
  app.sel.clear();
  Object.assign(app, { aim: '', slots: [], groups: [], box: null, alert: null });
  app.tips.clear();
  app.tipEnd = 0;
  app.step = g ? 0 : -1;
  app.stepT = 0;
  play();
  wake();
  cam.x = 0;
  cam.z = 24;
  cam.h = 42;
  ui.setState({ msgs: [], guide: null });
  if (g) showGuide();
}
function play() {
  app.mode = 'play';
  hud();
  fogPaint();
}
function resume() {
  play();
  wake();
}
function pause() {
  app.mode = 'pause';
}
// Main menu, with a bot against AI match behind it
function demo() {
  clearView();
  app.mode = 'menu';
  app.G = Sim.newGame((Math.random() * 1e9) | 0, 'normal', 0);
  cam.h = 34;
  fogPaint();
}
function finish() {
  hud();
  const {
      over,
      diff,
      sd: [s],
    } = app.G,
    win = over!.win === 0;
  ui.setState({
    mode: 'over',
    end: { win, diff, t: over!.t, kill: s.kill, lost: s.lost, cap: s.cap },
  });
  tone(win ? [392, 523, 659, 784] : [392, 330, 262]);
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden && app.mode === 'play') pause();
});

export { begin, demo, finish, mute, pause, play, resume, setDiff, setGfx, setSnd };
