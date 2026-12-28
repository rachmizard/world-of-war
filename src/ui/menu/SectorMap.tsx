import { C, FREE, MARK, SD } from '../../game/core.ts';
import type { Team } from '../../game/state.ts';

const HALF_WIDTH = C.W / 2;
const HALF_HEIGHT = C.H / 2;
const BEACH_DEPTH = 9;
const SEA_DEPTH = 4.5;
const ROADS = [
  'M0 36Q-1 18 0 0Q1 -18 0 -36',
  'M0 30Q-16 24 -18 0Q-17 -22 0 -30',
  'M0 30Q17 22 18 0Q16 -24 0 -30',
  'M-18 0Q-9 -2 0 0Q9 2 18 0',
];
const WAVES = [1.3, 2.9];

function Label({ x, y, children }: { x: number; y: number; children: string }) {
  return (
    <text x={x} y={y} textAnchor="middle" fontSize="3.6" fontWeight="700" fill="#1e2216">
      {children}
    </text>
  );
}
function Shore({ atBottom }: { atBottom: boolean }) {
  return (
    <g transform={atBottom ? undefined : 'scale(1 -1)'}>
      <rect
        x={-HALF_WIDTH}
        y={HALF_HEIGHT - BEACH_DEPTH}
        width={C.W}
        height={BEACH_DEPTH}
        fill="#dcc48c"
      />
      <rect
        x={-HALF_WIDTH}
        y={HALF_HEIGHT - SEA_DEPTH}
        width={C.W}
        height={SEA_DEPTH}
        fill="#8fa9ad"
      />
      {WAVES.map((depth) => (
        <path
          key={depth}
          d={`M${-HALF_WIDTH} ${HALF_HEIGHT - depth}${'q2.5 -1.6 5 0t5 0'.repeat(C.W / 10)}`}
          fill="none"
          stroke="#5f7d82"
          strokeWidth=".35"
        />
      ))}
    </g>
  );
}

function SectorMap({ team }: { team: Team }) {
  return (
    <figure className="pointer-events-none fixed right-[4vw] bottom-10 hidden w-[216px] rotate-[2.6deg] animate-deal bg-[#e4deC6] p-2.5 text-print shadow-[0_18px_36px_-6px_#000a] full:block">
      <svg
        viewBox="-30 -44 60 88"
        className="block w-full"
        role="img"
        aria-label="Peta medan. Kamu mulai di bawah, musuh di atas. Titik A, B, dan C berjajar di tengah."
      >
        <rect x={-HALF_WIDTH} y={-HALF_HEIGHT} width={C.W} height={C.H} fill="#a9ab7c" />
        <g
          transform={team === 'america' ? undefined : 'rotate(180)'}
          fill="none"
          stroke="#cbb98a"
          strokeWidth="3.6"
        >
          {ROADS.map((road) => (
            <path key={road} d={road} />
          ))}
        </g>
        <Shore atBottom={team === 'america'} />
        {C.obst.map(({ x, z, w, d }) => (
          <rect key={`${x},${z}`} x={x - w} y={z - d} width={w * 2} height={d * 2} fill="#4b4f38" />
        ))}
        {C.cover.map(([x, z, angle]) => (
          <path
            key={`${x},${z}`}
            d="M-2.6 0H2.6"
            stroke="#5b4a30"
            strokeWidth="1.1"
            transform={`translate(${x} ${z}) rotate(${(angle * 180) / Math.PI})`}
          />
        ))}
        <path d="M0 30V13M-3.4 17L0 12.4L3.4 17" fill="none" stroke={SD[0]} strokeWidth="1.8" />
        {C.points.map(({ n, x, z }) => (
          <g key={n} transform={`translate(${x - 4} ${z - 4}) scale(.25)`}>
            <path d={MARK[2]} fill={FREE} stroke="#fff" strokeWidth="2.5" />
            <text x="16" y="22.5" textAnchor="middle" fontSize="18" fontWeight="700" fill="#fff">
              {n}
            </text>
          </g>
        ))}
        <g transform="translate(-2.5 31.5) scale(.156)">
          <path d={MARK[0]} fill={SD[0]} stroke="#fff" strokeWidth="3" />
        </g>
        <g transform="translate(-2.5 -38) scale(.156)">
          <path d={MARK[1]} fill={SD[1]} stroke="#fff" strokeWidth="3" />
        </g>
        <Label x={9} y={35.3}>
          Kamu
        </Label>
        <Label x={10} y={-34.2}>
          Musuh
        </Label>
      </svg>
    </figure>
  );
}

export { SectorMap };
