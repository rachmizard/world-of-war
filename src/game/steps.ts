import type { Kind, Pos } from '../sim.ts';
import { covered, scr, vh, vw } from './camera.ts';
import { app } from './state.ts';
import type { Situation } from './lessons.ts';

const mine = (k?: Kind) => app.G.units.filter((u) => !u.s && (!k || u.k === k));
const VIEW_MARGIN_PIXELS = 20;
const FIELD_CANVASES = ['gl', 'ov'];
const isFieldAt = (x: number, y: number) =>
  FIELD_CANVASES.includes(document.elementFromPoint(x, y)?.id ?? '');
const bottomOfGuide = () => document.getElementById('guide')?.getBoundingClientRect().bottom ?? 0;
function isTappable({ x, z }: Pos) {
  const [left, top] = scr(x, 0, z);
  return (
    left > VIEW_MARGIN_PIXELS &&
    left < vw - covered.right - VIEW_MARGIN_PIXELS &&
    top > bottomOfGuide() + VIEW_MARGIN_PIXELS &&
    top < vh - covered.bottom - VIEW_MARGIN_PIXELS &&
    isFieldAt(left, top)
  );
}
const situation = (): Situation => ({
  G: app.G,
  selected: app.sel,
  supplySector: app.supplySector,
  isShopOpen: app.isShopOpen,
  isCommandMapOpen: app.isCommandMapOpen,
  isTappable,
});

export { isTappable, mine, situation };
