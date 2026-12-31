import type { Page } from '@playwright/test';
import { CFG, Sim, type Kind, type Match, type Side } from '../../src/sim.ts';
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

const PLAYER = 0;
const ENEMY = 1;
const { strongpoints } = Sim.field('omaha');
export function landing(sectorsTaken = 0) {
  const enemyWaits = true;
  const G = Sim.newGame(5, 'normal', enemyWaits, 'omaha', PLAYER);
  G.units = [];
  G.sectors.forEach((sector, i) => {
    if (i < sectorsTaken) sector.own = PLAYER;
  });
  strongpoints.forEach(({ sector }, i) => {
    if (sector < sectorsTaken) G.pt[i].own = PLAYER;
  });
  if (sectorsTaken) G.front.push({ t: 0, own: G.sectors.map(({ own }) => own) });
  G.left += sectorsTaken * CFG.breakthrough.secondsPerSector;
  return G;
}
export function defence(sectorsLost = 0) {
  const enemyWaits = true;
  const G = Sim.newGame(5, 'normal', enemyWaits, 'omaha', ENEMY);
  const isLost = (sector: number) => sector >= G.sectors.length - sectorsLost;
  G.sectors.forEach((sector, i) => {
    if (isLost(i)) sector.own = ENEMY;
  });
  strongpoints.forEach(({ sector }, i) => {
    if (isLost(sector)) G.pt[i].own = ENEMY;
  });
  if (!sectorsLost) return G;
  G.units = [];
  G.t = CFG.breakthrough.prepareSeconds + 1;
  G.front.push({ t: G.t, own: G.sectors.map(({ own }) => own) });
  G.left += sectorsLost * CFG.breakthrough.secondsPerSector;
  return G;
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
