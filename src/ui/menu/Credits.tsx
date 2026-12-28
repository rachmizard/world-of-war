import { open } from '../../game/menu.ts';
import { ON_PAPER, Sheet } from './kit.tsx';

const CREDITS = [
  ['Musik', 'War Theme, Spring Spring. Battle Theme, Wolfgang_.'],
  ['Senjata', 'The Free Firearm Sound Library.'],
  [
    'Suara lain',
    'qubodup, florianreichelt, Kinoton, LilMati, michorvath, unfa, leonelmail, harrisonlace, greatmganga, kkenny101, Nox_Sound, craigsmith, dan Kostrava di Freesound.',
  ],
  ['Huruf', 'Saira Stencil One dan Saira Semi Condensed.'],
  ['Mesin 3D', 'Three.js dan React Three Fiber.'],
  ['Inspirasi', 'Company of Heroes.'],
];

function Credits() {
  return (
    <Sheet title="Kredit">
      <dl className="grid gap-2.5 short:gap-1">
        {CREDITS.map(([role, names]) => (
          <div key={role} className="grid grid-cols-[88px_1fr] gap-3 short:text-sm/[1.3]">
            <dt className="font-bold">{role}</dt>
            <dd className="text-pale">{names}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 border-t border-dashed border-print/40 pt-3 text-[15px]/[1.35] short:mt-2 short:pt-2">
        Semua musik dan suara berlisensi CC0.
      </p>
      <button
        type="button"
        id="b2"
        data-first
        className={`${ON_PAPER} mt-4 w-full`}
        onClick={() => open('root')}
      >
        Kembali
      </button>
    </Sheet>
  );
}

export { Credits };
