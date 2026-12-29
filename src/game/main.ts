import { AUTO } from './core.ts';
import { app, store } from './state.ts';
import type { Tier } from './state.ts';
import { setQ } from './pipeline.ts';
import { ov, size } from './camera.ts';
import { demo } from './menu.ts';
import { canContinue, checkSave, restore, snapshot } from './save.ts';
import type { Save } from './save.ts';
import { mountUi } from '../ui/App.tsx';
import { mountScene } from '../scene/Scene.tsx';

const roV = new ResizeObserver(size);
roV.observe(ov);
setQ(app.gset === 'auto' ? store.get<Tier>('auto') || AUTO : app.gset);
size();
// State storage owned by Claude Artifacts. The visual tests also use it to inject a match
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
hot?.snapshot?.(() => (app.mode === 'menu' ? {} : snapshot()));
function start(injected?: Partial<Save>) {
  if (canContinue(injected)) restore(injected);
  else {
    demo('title');
    checkSave();
  }
  mountUi();
  mountScene();
}
if (hot?.ready) hot.ready(start);
else start(hot?.data);
