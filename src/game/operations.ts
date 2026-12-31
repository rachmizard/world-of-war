import { FIRST_MAP, MAPS } from '../maps.ts';
import type { BattleMap } from '../maps.ts';
import type { Match, Side } from '../sim.ts';

type BattleMode = 'territory' | 'offensive' | 'defence';
type Team = BattleMap['attackingTeam'];
interface Rules {
  name: string;
  goal: string;
  attacker: Side | null;
}

const PLAYER = 0;
const ENEMY = 1;
const BATTLE_MODES: Record<BattleMode, Rules> = {
  territory: {
    name: 'Wilayah',
    goal: 'Kuasai lebih banyak sektor daripada musuh.',
    attacker: null,
  },
  offensive: {
    name: 'Serang',
    goal: 'Rebut kelima sektor sebelum waktu habis.',
    attacker: PLAYER,
  },
  defence: {
    name: 'Pertahanan',
    goal: 'Tahan satu sektor sampai waktu habis.',
    attacker: ENEMY,
  },
};
const FIRST_BATTLE_MODE: BattleMode = 'territory';
const isBattleMode = (key: unknown): key is BattleMode =>
  typeof key === 'string' && Object.hasOwn(BATTLE_MODES, key);
const modeOf = ({ attacker }: Pick<Match, 'attacker'>) =>
  (Object.keys(BATTLE_MODES) as BattleMode[]).find(
    (key) => BATTLE_MODES[key].attacker === attacker,
  ) ?? FIRST_BATTLE_MODE;
const hasGuide = (mode: BattleMode) => BATTLE_MODES[mode].attacker === null;
const OPPONENT_OF: Record<Team, Team> = { america: 'germany', germany: 'america' };
function fixedTeam(mode: BattleMode, map = FIRST_MAP): Team | null {
  const { attacker } = BATTLE_MODES[mode];
  const { attackingTeam } = MAPS[map];
  if (attacker === null) return null;
  return attacker === PLAYER ? attackingTeam : OPPONENT_OF[attackingTeam];
}

const BATTLEFIELDS: Record<string, { name: string; place: string; whyTeamIsFixed: string }> = {
  omaha: {
    name: 'Pantai Omaha',
    place: 'Vierville-sur-Mer, 6 Juni 1944',
    whyTeamIsFixed: 'Di Omaha, Amerika mendarat dan Jerman bertahan. Regu kedua tim sama kuat.',
  },
};

export { BATTLEFIELDS, BATTLE_MODES, FIRST_BATTLE_MODE, fixedTeam, hasGuide, isBattleMode, modeOf };
export type { BattleMode, Team };
