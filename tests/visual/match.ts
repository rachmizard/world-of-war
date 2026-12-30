import type { Page } from '@playwright/test';
import { Sim, type Kind, type Match, type Side } from '../../src/sim.ts';
import { open, run } from './harness.ts';

export function quietMatch() {
  const G = Sim.newGame(5, 'easy', 1);
  G.units = [];
  return G;
}
export function place(G: Match, side: Side, kind: Kind, x: number, z: number) {
  Sim.spawn(G, side, kind);
  const squad = G.units.at(-1)!;
  Object.assign(squad, { x, z, px: x, pz: z });
  return squad.id;
}

export async function start(page: Page, G: Match, x = 0, z = 60, h = 40) {
  const errors = await open(page, 'low', { G, cam: { x, z, h } });
  await page.locator('#b1').click();
  await run(page, 2);
  return errors;
}
export const sector = (page: Page, i: number) => page.locator(`[data-sector="${i}"]`);
export const messages = (page: Page) => page.locator('#msg');
export const battleCentre = (page: Page) =>
  page.evaluate(() => {
    const isWide = matchMedia('(min-width: 1200px)').matches;
    const rail = document.getElementById('rail')!.getBoundingClientRect();
    const dock = document.getElementById('dock')!.getBoundingClientRect();
    const canvas = document.getElementById('ov') as HTMLCanvasElement;
    return { x: rail.left / 2, y: (isWide ? dock.top : canvas.clientHeight) / 2 };
  });
export const wordsOnBattlefield = (page: Page) =>
  page.evaluate(async () => {
    const words: string[] = [];
    const P = CanvasRenderingContext2D.prototype;
    const { fillText } = P;
    P.fillText = function record(text, ...rest) {
      words.push(text);
      fillText.call(this, text, ...rest);
    };
    await window.rig.run(1, 47);
    P.fillText = fillText;
    return words;
  });
