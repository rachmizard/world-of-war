import { Sim } from '../sim.ts';
import { C, calm, cam, clamp } from './core.ts';
import { app } from './state.ts';
import { fogPaint } from './world.ts';
import { draw } from './pipeline.ts';
import { mix } from './audio.ts';
import { events, world } from './fx.ts';
import { look } from './camera.ts';
import { overlay } from './overlay.ts';
import { measureFrame } from './autoGraphics.ts';
import { isTimeSlowed } from './commandMap.ts';
import { hud } from './hud.ts';
import { guide, holdTip, tipsRun } from './tutorial.ts';
import { edge, keys } from './input.ts';
import { direct } from './film.ts';
import { finish } from './menu.ts';
import { autosave, discardSave } from './save.ts';

// --- main loop ---
const EASY_PACE_ON_COMMAND_MAP = 0.3;
let ht = 0;
let ft = 0;
function frame(dt: number, now: number) {
  const matchDt = isTimeSlowed() ? dt * EASY_PACE_ON_COMMAND_MAP : dt;
  if (app.mode === 'play' || app.mode === 'menu') {
    app.acc += matchDt;
    let n = 0;
    while (app.acc >= C.dt && n++ < 5) {
      if (app.isCommandMapOpen) holdTip(C.dt);
      Sim.step(app.G);
      app.acc -= C.dt;
      events();
    }
    if (n > 5) app.acc = 0;
    if (app.mode === 'play') {
      guide();
      if (!app.isCommandMapOpen) tipsRun();
      for (const id of app.sel) if (!Sim.get(app.G, id)) app.sel.delete(id);
      if (app.G.over) {
        finish();
        discardSave();
      }
    }
  }
  autosave(dt);
  if (app.mode === 'play' && !app.isCommandMapOpen) {
    const s = cam.h * dt * 0.9 * app.cameraSpeed;
    const on = (k: string, w: string) => +(keys.has(`arrow${k}`) || keys.has(w));
    cam.x += s * clamp(on('right', 'd') - on('left', 'a') + edge.x, -1, 1);
    cam.z += s * clamp(on('down', 's') - on('up', 'w') + edge.z, -1, 1);
  }
  app.shake = calm.matches ? 0 : Math.max(0, app.shake - dt * 2.5);
  if (app.mode === 'menu') direct(dt, now);
  look();
  world(app.mode === 'pause' ? 0 : matchDt, Math.min(1, app.acc / C.dt), now);
  ft -= dt;
  if (ft < 0) {
    ft = 0.2;
    fogPaint();
  }
  draw(now);
  overlay(now, dt);
  mix(dt);
  ht -= dt;
  if (ht < 0) {
    ht = 0.15;
    if (app.mode === 'play') hud();
  }
}
function tick(now: number) {
  const raw = (now - app.last) / 1000;
  const dt = Math.min(0.1, raw || 0);
  app.last = now;
  frame(dt, now);
  measureFrame(raw);
}

export { tick };
