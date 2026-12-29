import type { Diff, Match } from '../sim.ts';
import { AUTO, cam, field } from './core.ts';
import { setTeam } from './world.ts';
import { app, store } from './state.ts';
import type { Team, Tier } from './state.ts';
import { setQ } from './pipeline.ts';
import { ov, size } from './camera.ts';
import { showGuide } from './tutorial.ts';
import { demo, pause, play } from './menu.ts';
import { mountUi } from '../ui/App.tsx';
import { mountScene } from '../scene/Scene.tsx';

const roV = new ResizeObserver(size);
roV.observe(ov);
setQ(app.gset === 'auto' ? store.get<Tier>('auto') || AUTO : app.gset);
size();
// State storage owned by Claude Artifacts. The visual tests also use it to inject a match
interface Save {
  G: Match;
  step: number;
  tips: string[];
  cam: typeof cam;
  diff: Diff;
  slots: number[];
  groups: number[][];
  team: Team;
}
const hot = (
  window as {
    claude?: {
      hot?: {
        data?: Partial<Save>;
        snapshot?(f: () => Partial<Save>): void;
        ready?(f: (d?: Partial<Save>) => void): void;
      };
    };
  }
).claude?.hot;
hot?.snapshot?.(() =>
  app.mode === 'menu'
    ? {}
    : {
        G: app.G,
        step: app.step,
        tips: [...app.tips],
        cam,
        diff: app.diff,
        slots: app.slots,
        groups: app.groups,
        team: app.team,
      },
);
function start(d?: Partial<Save>) {
  if (d?.G?.v === 3 && d.G.map === field.id && !d.G.over) {
    app.G = d.G;
    if (d.team) setTeam(d.team);
    app.step = d.step ?? -1;
    app.tips = new Set(d.tips);
    Object.assign(cam, d.cam);
    app.diff = d.diff || app.diff;
    app.slots = d.slots || [];
    app.groups = d.groups || [];
    play();
    if (app.step >= 0) showGuide();
    pause();
  } else demo('title');
  mountUi();
  mountScene();
}
if (hot?.ready) hot.ready(start);
else start(hot?.data);
