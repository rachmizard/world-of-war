import { useStore } from 'zustand';
import { field } from '../../game/core.ts';
import { back, open, pickBattleMode } from '../../game/menu.ts';
import { BATTLE_MODES, BATTLEFIELDS } from '../../game/operations.ts';
import type { BattleMode } from '../../game/operations.ts';
import { ui } from '../../game/state.ts';
import { ON_PAPER, PaperCard, Sheet, YELLOW } from './kit.tsx';
import { MapDrawing } from './SectorMap.tsx';

function BattlefieldPicture() {
  const team = useStore(ui, (state) => state.team);
  return (
    <figure className="grid content-center justify-items-center text-[15px]/[1.3] font-semibold short:text-sm/4">
      <span aria-hidden="true">Musuh</span>
      <MapDrawing
        team={team}
        className="my-1 block h-[min(288px,42vh)] max-[374px]:h-[36vh] border border-print/60 short:h-[min(200px,calc(100vh-196px))]"
      />
      <span aria-hidden="true">Kamu</span>
    </figure>
  );
}

function Operation() {
  const battleMode = useStore(ui, (state) => state.battleMode);
  const { name, place } = BATTLEFIELDS[field.id];
  return (
    <Sheet title="Pilih operasi">
      <div className="grid grid-cols-[1fr_auto] gap-5 max-[374px]:gap-3 short:gap-7">
        <div
          role="group"
          aria-label="Mode"
          className="grid content-center gap-2.5 short:content-stretch short:gap-1.5"
        >
          {(Object.keys(BATTLE_MODES) as BattleMode[]).map((key) => (
            <PaperCard
              key={key}
              name={BATTLE_MODES[key].name}
              picked={key === battleMode}
              pick={() => pickBattleMode(key)}
            >
              <span className="text-base/[1.3] font-medium max-[374px]:text-[15px]/[1.2] short:text-[15px]/[1.2]">
                {BATTLE_MODES[key].goal}
              </span>
            </PaperCard>
          ))}
        </div>
        <BattlefieldPicture />
      </div>
      <p
        id="battlefield"
        className="mt-3 text-[15px]/[1.3] font-medium short:mt-1 short:text-[15px]/5"
      >
        <span className="block text-[17px]/[1.2] font-semibold short:inline short:text-[15px]/5 short:after:content-[',_']">
          {name}
        </span>
        {place}
      </p>
      <div className="mt-4 grid grid-cols-[auto_1fr] gap-2.5 short:mt-1.5">
        <button type="button" id="b2" className={ON_PAPER} onClick={back}>
          Kembali
        </button>
        <button
          type="button"
          id="b1"
          data-first
          className={`${YELLOW} focus-visible:outline-print`}
          onClick={() => open('setup')}
        >
          Lanjut
        </button>
      </div>
    </Sheet>
  );
}

export { Operation };
