import { field } from '../core.ts';
import { sandEdge } from '../materials.ts';
import type { SceneryKit } from '../world.ts';

const PEBBLES_PER_METRE = 2.5;
const BANK_DEPTH = 1.8;
const PEBBLE_COLOURS = ['#a39c8c', '#8f8a7e', '#b0a894'];

function shingleBank({ P, rock, hAt, rr }: SceneryKit) {
  return Array.from({ length: field.width * PEBBLES_PER_METRE }, (_, i) => {
    const x = (rr() - 0.5) * field.width;
    const z = sandEdge + rr() * BANK_DEPTH;
    const radius = 0.1 + rr() * 0.12;
    const colour = PEBBLE_COLOURS[i % PEBBLE_COLOURS.length];
    return P(rock(radius, i, 1), colour, 'stone', x, hAt(x, z), z, 0, rr() * 6, 0, 1, 0.6, 1);
  });
}

export const shore = (kit: SceneryKit) => shingleBank(kit);
