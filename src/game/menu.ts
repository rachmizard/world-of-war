import { CFG, Sim } from '../sim.ts';
import type { Diff, Side } from '../sim.ts';
import { cam, field, ren } from './core.ts';
import { app, chosenTeam, store, ui } from './state.ts';
import { BATTLE_MODES, fixedTeam, hasGuide } from './operations.ts';
import type { BattleMode } from './operations.ts';
import type { Outcome, Screen, Team, Tier } from './state.ts';
import { clearStamps, stampQ } from './materials.ts';
import { fogPaint, setTeam, tankG } from './world.ts';
import { tone, wake } from './audio.ts';
import { corpses, debris, floats, parts, tracers, view, wrecks } from './fx.ts';
import { forgetDrops } from './drop.ts';
import { forgetTrucks } from './truck.ts';
import { forgetGarrisons } from './garrison.ts';
import { forgetNests } from './nest.ts';
import { startGraphics } from './autoGraphics.ts';
import { hud } from './hud.ts';
import { showGuide } from './tutorial.ts';
import { stageScene, stopFilm } from './film.ts';

// --- menu actions. src/ui/Menu.tsx shows the menu that fits app.mode ---
function setDiff(d: Diff) {
  app.diff = d;
  store.set('diff', d);
}
function setGfx(k: Tier | 'auto') {
  if (k === 'auto') store.set('auto', null);
  app.gset = k;
  store.set('gfx', k);
  startGraphics();
}
function mute() {
  app.muted = !app.muted;
  store.set('mute', app.muted);
  wake();
}
type Channel = 'sfx' | 'amb' | 'mus';
function setLevel(channel: Channel, level: number) {
  app[channel] = level;
  store.set(channel, level);
  if (app.muted && level) mute();
  else wake();
}
function setEdgeScroll(on: boolean) {
  app.edgeScroll = on;
  store.set('edgeScroll', on);
}
function setCameraSpeed(speed: number) {
  app.cameraSpeed = speed;
  store.set('cameraSpeed', speed);
}
function setGuided(guided: boolean) {
  ui.setState({ guided });
  store.set('guided', guided);
}
const nudge = () => tone([660], 0.018);
function pickBattleMode(battleMode: BattleMode) {
  ui.setState({ battleMode });
  store.set('battleMode', battleMode);
  dressStage(fixedTeam(battleMode, field.id) ?? chosenTeam());
  nudge();
}
function show(screen: Screen, notes: number[]) {
  wake();
  tone(notes, 0.04);
  ui.setState({ screen });
}
const open = (screen: Screen) => show(screen, screen === 'root' ? [523, 392] : [392, 523]);
const SCREEN_BEFORE: Partial<Record<Screen, Screen>> = { setup: 'operation' };
const back = () => show(SCREEN_BEFORE[ui.getState().screen] ?? 'root', [523, 392]);
ren.domElement.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
  store.set('gfx', 'low');
  ui.setState({ lost: true });
});
function clearView() {
  for (const v of view.values()) if (v.g) tankG.remove(v.g);
  view.clear();
  forgetDrops();
  forgetTrucks();
  forgetGarrisons();
  forgetNests();
  wrecks.forEach((w) => tankG.remove(w.g));
  for (const a of [wrecks, parts, debris, tracers, corpses, floats, stampQ]) a.length = 0;
  clearStamps();
}
function clearMatch() {
  clearView();
  stopFilm();
  app.sel.clear();
  Object.assign(app, {
    aim: '',
    isShopOpen: false,
    isCommandMapOpen: false,
    supplySector: -1,
    slots: [],
    groups: [],
    box: null,
    alert: null,
    tipEnd: 0,
    stepT: 0,
  });
  app.tips.clear();
  ui.setState({ msgs: [], guide: null });
}
const LAST_STRONGPOINT_Z = field.strongpoints.at(-1)!.z;
function begin(wantsGuide: boolean) {
  clearMatch();
  const { battleMode } = ui.getState();
  const { attacker } = BATTLE_MODES[battleMode];
  const isGuided = wantsGuide && hasGuide(battleMode);
  app.G = Sim.newGame((Math.random() * 1e9) | 0, app.diff, isGuided, field.id, attacker);
  app.step = isGuided ? 0 : -1;
  play();
  wake();
  cam.x = 0;
  cam.z = attacker === 1 ? LAST_STRONGPOINT_Z : field.headquarters[0].z - 13;
  cam.h = 42;
  if (isGuided) showGuide();
}
function play() {
  app.mode = 'play';
  ui.setState({ screen: 'root' });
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
function demo(screen: Screen = 'root') {
  clearView();
  app.G = stageScene();
  app.mode = 'menu';
  ui.setState({ screen });
}
function dressStage(team: Team) {
  if (team === app.team) return;
  clearView();
  setTeam(team);
  app.G = stageScene();
}
function pickTeam(team: Team) {
  if (team === app.team) return;
  store.set('team', team);
  dressStage(team);
  tone([392, 523], 0.04);
}
const TUNE: Record<Outcome, number[]> = {
  win: [392, 523, 659, 784],
  loss: [392, 330, 262],
  draw: [392, 392, 440],
};
const secondsWithoutClock = (attacker: Side | null) =>
  attacker === 1 ? CFG.breakthrough.prepareSeconds : 0;
function finish() {
  hud();
  const {
    over,
    diff,
    attacker,
    front,
    sd: [s],
  } = app.G;
  const onTheClock = (t: number) => Math.max(0, t - secondsWithoutClock(attacker));
  const outcomes: Outcome[] = ['win', 'loss'];
  const outcome = over!.win === null ? 'draw' : outcomes[over!.win];
  ui.setState({
    mode: 'over',
    screen: 'root',
    end: {
      battleMode: ui.getState().battleMode,
      outcome,
      secondsLeft: app.G.left,
      held: [Sim.held(app.G, 0), Sim.held(app.G, 1)],
      diff,
      t: onTheClock(over!.t),
      kill: s.kill,
      lost: s.lost,
      cap: s.cap,
      front: front.map(({ t, own }) => ({ t: onTheClock(t), own })),
    },
  });
  tone(TUNE[outcome]);
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden && app.mode === 'play') pause();
});

export {
  back,
  begin,
  clearMatch,
  demo,
  finish,
  mute,
  nudge,
  open,
  pause,
  pickBattleMode,
  pickTeam,
  play,
  resume,
  setCameraSpeed,
  setDiff,
  setEdgeScroll,
  setGfx,
  setGuided,
  setLevel,
};
export type { Channel };
