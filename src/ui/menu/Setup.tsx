import { useStore } from 'zustand';
import type { Diff } from '../../sim.ts';
import { C, field } from '../../game/core.ts';
import { back, pickTeam, setDiff, setGuided } from '../../game/menu.ts';
import { BATTLEFIELDS, fixedTeam, hasGuide } from '../../game/operations.ts';
import type { BattleMode } from '../../game/operations.ts';
import { startMatch } from '../../game/save.ts';
import { ui } from '../../game/state.ts';
import type { Team } from '../../game/state.ts';
import { Choices, ON_PAPER, PaperCard, Sheet, Switch, YELLOW } from './kit.tsx';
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
const GOAL_OF_MODE: Partial<Record<BattleMode, string>> = {
  offensive: 'rebut kelima sektor sebelum waktu habis',
  defence: 'tahan satu sektor sampai waktu habis',
};
const ENEMY: Record<Diff, string> = {
  easy: 'Pasokan musuh sekitar separuh pasokanmu, dan mereka lambat bertindak.',
  normal: 'Pasokan musuh lebih sedikit daripada pasokanmu, tapi mereka cukup sigap.',
  hard: 'Pasokan musuh hampir sama dengan pasokanmu, dan mereka cepat bertindak.',
};
const LEVELS = (Object.keys(C.diff) as Diff[]).map((key) => [key, C.diff[key].n] as const);

function FixedTeam({ team }: { team: Team }) {
  const { name, division, tank } = TEAMS[team];
  return (
    <div id="fixed-team" className="border-l-4 border-print pl-3">
      <div className="short:flex short:items-baseline short:gap-2.5">
        <p className="font-stencil text-[clamp(20px,6.4vw,24px)]/[1.15] short:text-lg/[1.15]">
          {name}
        </p>
        <p className="text-[15px]/[1.3] font-medium">
          {division}, {tank}
        </p>
      </div>
      <p className="mt-1.5 text-[15px]/[1.3] text-pale short:mt-0 short:text-sm/[1.2]">
        {BATTLEFIELDS[field.id].whyTeamIsFixed}
      </p>
    </div>
  );
}

function Setup() {
  const team = useStore(ui, (state) => state.team);
  const diff = useStore(ui, (state) => state.diff);
  const battleMode = useStore(ui, (state) => state.battleMode);
  const isTeamFixed = fixedTeam(battleMode, field.id) !== null;
  const goal = GOAL_OF_MODE[battleMode] ?? TEAMS[team].goal;
  const guided = useStore(ui, (state) => state.guided);
  const hasSave = useStore(ui, (state) => state.savedAt !== null);
  return (
    <>
      <Sheet title="Persiapan">
        {isTeamFixed ? (
          <FixedTeam team={team} />
        ) : (
          <div role="group" aria-label="Tim" className="grid grid-cols-2 gap-2.5">
            {(Object.keys(TEAMS) as Team[]).map((key) => (
              <PaperCard
                key={key}
                name={TEAMS[key].name}
                picked={key === team}
                pick={() => pickTeam(key)}
              >
                <span className="text-[15px]/[1.3] font-medium">
                  <span className="block short:inline short:after:content-[',_']">
                    {TEAMS[key].division}
                  </span>
                  {TEAMS[key].tank}
                </span>
              </PaperCard>
            ))}
          </div>
        )}
        <p className="mt-2.5 text-[17px]/[1.3] font-semibold short:mt-1.5 short:text-base/[1.2]">
          Tujuan: {goal}
        </p>
        <div className="mt-4 border-t border-dashed border-print/40 pt-4 short:mt-1.5 short:pt-1.5">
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
        {hasGuide(battleMode) && (
          <div className="short:absolute short:top-0 short:right-5 short:w-44">
            <Switch
              id="guided"
              label="Pakai panduan"
              on={guided}
              flip={() => setGuided(!guided)}
              paper
            />
          </div>
        )}
        {hasSave && (
          <p
            id="replaces"
            className="mt-2 text-[15px]/[1.3] font-semibold short:mt-1 short:text-sm/[1.2]"
          >
            Pertempuran yang tersimpan akan dihapus.
          </p>
        )}
        <div className="mt-3 grid grid-cols-[auto_1fr] gap-2.5 short:mt-1">
          <button type="button" id="b2" className={ON_PAPER} onClick={back}>
            Kembali
          </button>
          <button
            type="button"
            id="b1"
            data-first
            className={`${YELLOW} focus-visible:outline-print`}
            onClick={() => startMatch(guided)}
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
