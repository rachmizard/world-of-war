import { useStore } from 'zustand';
import type { Diff } from '../../sim.ts';
import { C } from '../../game/core.ts';
import { begin, open, pickTeam, setDiff, setGuided } from '../../game/menu.ts';
import { discardSave } from '../../game/save.ts';
import { ui } from '../../game/state.ts';
import type { Team } from '../../game/state.ts';
import { Icon } from '../Icon.tsx';
import { Choices, ON_PAPER, Sheet, Switch, YELLOW } from './kit.tsx';
import { SectorMap } from './SectorMap.tsx';

const TEAMS: Record<Team, { name: string; division: string; tank: string; goal: string }> = {
  america: {
    name: 'Amerika',
    division: 'Infanteri ke-29',
    tank: 'M4 Sherman',
    goal: 'mendobrak keluar dari pantai',
  },
  germany: {
    name: 'Jerman',
    division: 'Infanteri ke-352',
    tank: 'Panzer IV',
    goal: 'mempertahankan desa',
  },
};
const ENEMY: Record<Diff, string> = {
  easy: 'Pasokan musuh sekitar separuh pasokanmu, dan mereka lambat bertindak.',
  normal: 'Pasokan musuh lebih sedikit daripada pasokanmu, tapi mereka cukup sigap.',
  hard: 'Pasokan musuh hampir sama dengan pasokanmu, dan mereka cepat bertindak.',
};
const LEVELS = (Object.keys(C.diff) as Diff[]).map((key) => [key, C.diff[key].n] as const);

function TeamCard({ team, picked }: { team: Team; picked: boolean }) {
  const { name, division, tank } = TEAMS[team];
  return (
    <button
      type="button"
      data-team={team}
      aria-pressed={picked}
      onClick={() => pickTeam(team)}
      className="relative grid content-start rounded-[3px] border-2 border-print/35 bg-transparent px-3 py-2 text-left text-print transition-[background-color,border-color,translate] duration-200 hover:border-print/70 focus-visible:outline-print aria-pressed:-translate-y-0.5 aria-pressed:border-print aria-pressed:bg-go aria-pressed:shadow-[0_6px_12px_-2px_#0006] short:py-1"
    >
      <span className="font-stencil text-2xl/[1.15] font-normal short:text-xl/[1.15]">{name}</span>
      <span className="text-[15px]/[1.3] font-medium">{division}</span>
      <span className="text-[15px]/[1.3] font-medium">{tank}</span>
      {picked && <Icon k="i-check" className="absolute top-2 right-2 size-5" />}
    </button>
  );
}

function Setup() {
  const team = useStore(ui, (state) => state.team);
  const diff = useStore(ui, (state) => state.diff);
  const guided = useStore(ui, (state) => state.guided);
  const hasSave = useStore(ui, (state) => state.savedAt !== null);
  const startNew = () => {
    discardSave();
    begin(guided);
  };
  return (
    <>
      <Sheet title="Persiapan">
        <div role="group" aria-label="Tim" className="grid grid-cols-2 gap-2.5">
          {(Object.keys(TEAMS) as Team[]).map((key) => (
            <TeamCard key={key} team={key} picked={key === team} />
          ))}
        </div>
        <p className="mt-2.5 text-[17px]/[1.3] font-semibold short:mt-1.5 short:text-base/[1.2]">
          Tujuan: {TEAMS[team].goal}
        </p>
        <div className="mt-4 border-t border-dashed border-print/40 pt-4 short:mt-2 short:pt-2">
          <Choices
            id="dif"
            label="Tingkat kesulitan"
            options={LEVELS}
            value={diff}
            choose={setDiff}
            paper
          />
          <p className="mt-2 min-h-[2.6em] text-[15px]/[1.3] text-pale short:mt-1 short:min-h-0 short:text-sm/[1.2]">
            {ENEMY[diff]}
          </p>
        </div>
        <Switch
          id="guided"
          label="Pakai panduan"
          on={guided}
          flip={() => setGuided(!guided)}
          paper
        />
        {hasSave && (
          <p
            id="replaces"
            className="mt-2 text-[15px]/[1.3] font-semibold short:mt-1 short:text-sm/[1.2]"
          >
            Pertempuran yang tersimpan akan dihapus.
          </p>
        )}
        <div className="mt-3 grid grid-cols-[auto_1fr] gap-2.5 short:mt-1.5">
          <button type="button" id="b2" className={ON_PAPER} onClick={() => open('root')}>
            Kembali
          </button>
          <button
            type="button"
            id="b1"
            data-first
            className={`${YELLOW} focus-visible:outline-print`}
            onClick={startNew}
          >
            Mulai bertempur
          </button>
        </div>
      </Sheet>
      <SectorMap team={team} />
    </>
  );
}

export { Setup };
