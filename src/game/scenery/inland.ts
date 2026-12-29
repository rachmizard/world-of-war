import { field } from '../core.ts';
import { sandEdge } from '../materials.ts';
import type { SceneryKit } from '../world.ts';

const METRES_BETWEEN_POLES = 20;
const FROM_THE_SIDE = 2.5;
const LEANS = [0.12, -0.05, 0.05, -0.22, 0.1, -0.08];

function powerPoles({ P, at, box, cyl, hAt }: SceneryKit) {
  const poles = [];
  const northernmost = 22 - field.halfDepth;
  for (let i = 0; northernmost + i * METRES_BETWEEN_POLES < sandEdge; i++) {
    const z = northernmost + i * METRES_BETWEEN_POLES;
    const x = (i % 2 ? 1 : -1) * (field.halfWidth - FROM_THE_SIDE);
    const lean = LEANS[i % LEANS.length];
    const pole = [
      P(cyl(0.11, 0.15, 7, 8), '#5b4a37', 'wood', 0, 3.4, 0, 0, 0, lean),
      P(box(1.9, 0.12, 0.12), '#4f3f2e', 'wood', -lean * 6.2, 6.3, 0, 0, 0, lean),
      ...[-0.8, 0, 0.8].map((along) =>
        P(cyl(0.06, 0.08, 0.2, 6), '#cfd4cf', 'glass', -lean * 6.4 + along, 6.48 + along * lean, 0),
      ),
    ];
    poles.push(...at(pole, x, hAt(x, z), z, 0.4));
  }
  return poles;
}

export const inland = (kit: SceneryKit) => powerPoles(kit);
