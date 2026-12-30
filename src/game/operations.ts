type BattleMode = 'territory';

const BATTLE_MODES: Record<BattleMode, { name: string; goal: string }> = {
  territory: {
    name: 'Wilayah',
    goal: 'Rebut semua sektor, atau pegang lebih banyak sektor daripada musuh saat waktu habis.',
  },
};
const FIRST_BATTLE_MODE: BattleMode = 'territory';
const isBattleMode = (key: unknown): key is BattleMode =>
  typeof key === 'string' && Object.hasOwn(BATTLE_MODES, key);

const BATTLEFIELDS: Record<string, { name: string; place: string }> = {
  omaha: { name: 'Pantai Omaha', place: 'Vierville-sur-Mer, 6 Juni 1944' },
};

export { BATTLEFIELDS, BATTLE_MODES, FIRST_BATTLE_MODE, isBattleMode };
export type { BattleMode };
