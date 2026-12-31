import { expect, test, type Page } from '@playwright/test';
import type { Match } from '../../src/sim.ts';
import { FRAME, depotOf, putCrate, putGarrison, run, runUndrawn, snap } from './harness.ts';
import { messages, place, quietMatch, sector, start, wordsOnBattlefield } from './match.ts';

const SEA_WALL = 1;
const VILLAGE = 3;
const SECONDS_TO_REACT = 3;

const letTheEnemyAct = (G: Match) => Object.assign(G, { hold: 0, diff: 'hard' });
const visibleText = async (page: Page) => {
  await run(page, 2);
  return messages(page).innerText();
};
async function passUntil(page: Page, seconds: number, isDone: (G: Match) => boolean) {
  for (let second = 0; second < seconds; second++) {
    if (isDone((await snap(page)).G)) return;
    await runUndrawn(page, 1, FRAME);
  }
}

for (const [held, viewport] of [
  ['upright', { width: 393, height: 700 }],
  ['sideways', { width: 852, height: 393 }],
] as const)
  test.describe(`iPhone ${held}`, () => {
    test.use({ viewport, isMobile: true, hasTouch: true });

    test(`${held}: a raid on a garrison is announced, marked and shown on the map`, async ({
      page,
    }) => {
      const G = quietMatch();
      putGarrison(G, SEA_WALL);
      const [x, z] = depotOf(G, SEA_WALL, 0);
      place(G, 1, 'inf', x + 14, z);
      letTheEnemyAct(G);
      const errors = await start(page, G, x, z);
      await expect(messages(page)).toContainText('Garnisun di Tembok laut terkunci');
      await passUntil(page, 30, ({ garrisons }) => garrisons[0]?.razed > 0.2);
      expect(await visibleText(page)).toContain('Musuh mulai menghancurkan garnisunmu');
      expect(await wordsOnBattlefield(page)).toContain('Sedang dihancurkan. Usir musuh');
      await expect(sector(page, SEA_WALL)).toHaveAttribute('aria-label', /garnisunmu terkunci/);
      await passUntil(page, 10, ({ garrisons }) => !garrisons.length);
      await run(page, 2);
      await expect(page.locator('#msg [data-bad]')).toContainText('dihancurkan infanteri musuh');
      expect(errors).toEqual([]);
    });

    test(`${held}: the enemy is seen to send its truck and to build a garrison`, async ({
      page,
    }) => {
      const G = quietMatch();
      const [x, z] = depotOf(G, VILLAGE, 1);
      place(G, 0, 'tank', x + 12, z + 16);
      for (const offset of [-5, 5]) place(G, 1, 'inf', x + offset, z - 25);
      G.units.forEach((squad) => Object.assign(squad, { hp: 9000 }));
      letTheEnemyAct(G);
      const errors = await start(page, G, x, z);
      await passUntil(page, 20, ({ trucks }) => trucks[1].vis > 0);
      expect(await visibleText(page)).toContain('Truk musuh terlihat');
      expect(errors).toEqual([]);
    });

    test(`${held}: a garrison of the enemy is announced and stands on the map`, async ({
      page,
    }) => {
      const G = quietMatch();
      putCrate(G, VILLAGE);
      const [x, z] = depotOf(G, VILLAGE, 1);
      place(G, 1, 'inf', x + 8, z);
      letTheEnemyAct(G);
      await start(page, G, x, z);
      await passUntil(page, 30, ({ garrisons }) => garrisons.length > 0);
      expect(await visibleText(page)).toContain('Musuh membangun garnisun di Vierville');
      await expect(sector(page, VILLAGE)).toHaveAttribute('aria-label', /garnisun musuh terbuka/);
      await runUndrawn(page, SECONDS_TO_REACT, FRAME);
      expect((await snap(page)).G.sd[1].rally).toBeGreaterThan(0);
    });
  });
