import type { Diff, Match } from '../sim.ts';
import { cam, field } from './core.ts';
import type { Lesson } from './lessons.ts';
import { modeOf } from './operations.ts';
import { app, store, ui } from './state.ts';
import type { Team } from './state.ts';
import { setTeam } from './world.ts';
import { look } from './camera.ts';
import { guide } from './tutorial.ts';
import { begin, clearMatch, demo, pause, play } from './menu.ts';

interface Save {
  G: Match;
  step: number;
  learned: Lesson[];
  tips: string[];
  tipEnd: number;
  cam: typeof cam;
  diff: Diff;
  slots: number[];
  groups: number[][];
  team: Team;
}
const STORE_KEY = 'match';
const SECONDS_BETWEEN_SAVES = 5;
let secondsUnsaved = 0;

const fitsThisVersion = (saved: Partial<Save>) => saved.G?.v === 12 && saved.G.map === field.id;
const canContinue = (saved?: Partial<Save> | null): saved is Partial<Save> & Pick<Save, 'G'> =>
  !!saved && fitsThisVersion(saved) && !saved.G!.over;

const snapshot = (): Save => ({
  G: app.G,
  step: app.step,
  learned: [...app.learned],
  tips: [...app.tips],
  tipEnd: app.tipEnd,
  cam,
  diff: app.diff,
  slots: app.slots,
  groups: app.groups,
  team: app.team,
});
function restore(saved: Partial<Save> & Pick<Save, 'G'>) {
  clearMatch();
  app.G = saved.G;
  ui.setState({ battleMode: modeOf(saved.G) });
  if (saved.team) setTeam(saved.team);
  Object.assign(cam, saved.cam);
  look();
  Object.assign(app, {
    step: saved.step ?? -1,
    learned: new Set(saved.learned),
    tips: new Set(saved.tips),
    tipEnd: saved.tipEnd ?? 0,
    diff: saved.diff || app.diff,
    slots: saved.slots || [],
    groups: saved.groups || [],
  });
  play();
  guide();
  pause();
  secondsUnsaved = SECONDS_BETWEEN_SAVES;
}

function discardSave() {
  store.remove(STORE_KEY);
  ui.setState({ savedAt: null, saveDropped: false });
}
function saveMatch() {
  secondsUnsaved = 0;
  if (store.set(STORE_KEY, snapshot())) ui.setState({ savedAt: app.G.t });
  else discardSave();
}
const isUnderway = () => app.mode === 'play' || app.mode === 'pause';
function autosave(dt: number) {
  if (!isUnderway()) return;
  if (app.mode === 'play') secondsUnsaved += dt;
  const justPaused = app.mode === 'pause' && secondsUnsaved > 0;
  if (justPaused || secondsUnsaved >= SECONDS_BETWEEN_SAVES) saveMatch();
}
function saveBeforeLeaving() {
  if (isUnderway()) saveMatch();
}
window.addEventListener('pagehide', saveBeforeLeaving);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) saveBeforeLeaving();
});

function checkSave() {
  const saved = store.get<Partial<Save>>(STORE_KEY);
  if (canContinue(saved)) {
    ui.setState({ savedAt: saved.G.t });
    return saved;
  }
  discardSave();
  ui.setState({ saveDropped: !!saved && !fitsThisVersion(saved) });
  return null;
}
function discardMatch() {
  discardSave();
  demo();
}
function continueSave() {
  const saved = checkSave();
  if (!saved) return;
  try {
    restore(saved);
  } catch {
    discardMatch();
    ui.setState({ saveDropped: true });
  }
}
function startMatch(guided: boolean) {
  discardSave();
  begin(guided);
}

export {
  autosave,
  canContinue,
  checkSave,
  continueSave,
  discardMatch,
  discardSave,
  restore,
  snapshot,
  startMatch,
};
export type { Save };
