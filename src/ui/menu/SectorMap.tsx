import { FREE, MARK, SD, field } from '../../game/core.ts';
import { sandEdge } from '../../game/materials.ts';
import type { Team } from '../../game/state.ts';
import type { Road } from '../../maps.ts';

const { width, depth, halfWidth, halfDepth } = field;
const [mine, enemy] = field.headquarters;
const BEACH_DEPTH = halfDepth - sandEdge;
const SEA_DEPTH = 4.5;
const WAVES = [1.3, 2.9];

const outline = ({ from, bends }: Road) => `M${from}${bends.map((bend) => `Q${bend}`).join('')}`;
const pointNames = new Intl.ListFormat('id').format(field.points.map(({ n }) => n));

function Label({ x, y, children }: { x: number; y: number; children: string }) {
  return (
    <text x={x} y={y} textAnchor="middle" fontSize="5.4" fontWeight="700" fill="#1e2216">
      {children}
    </text>
  );
}
function Shore({ atBottom }: { atBottom: boolean }) {
  return (
    <g transform={atBottom ? undefined : 'scale(1 -1)'}>
      <rect
        x={-halfWidth}
        y={halfDepth - BEACH_DEPTH}
        width={width}
        height={BEACH_DEPTH}
        fill="#dcc48c"
      />
      <rect
        x={-halfWidth}
        y={halfDepth - SEA_DEPTH}
        width={width}
        height={SEA_DEPTH}
        fill="#8fa9ad"
      />
      {WAVES.map((offshore) => (
        <path
          key={offshore}
          d={`M${-halfWidth} ${halfDepth - offshore}${'q2.5 -1.6 5 0t5 0'.repeat(width / 10)}`}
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
    <figure className="pointer-events-none fixed right-[4vw] bottom-10 hidden w-[min(210px,26vh)] rotate-[2.6deg] animate-deal bg-[#e4deC6] p-2.5 text-print shadow-[0_18px_36px_-6px_#000a] full:block">
      <svg
        viewBox={`${-halfWidth} ${-halfDepth} ${width} ${depth}`}
        className="block w-full"
        role="img"
        aria-label={`Peta medan. Kamu mulai di bawah, musuh di atas. Titik ${pointNames} berjajar di tengah.`}
      >
        <rect x={-halfWidth} y={-halfDepth} width={width} height={depth} fill="#a9ab7c" />
        <g
          transform={team === 'america' ? undefined : 'rotate(180)'}
          fill="none"
          stroke="#cbb98a"
          strokeWidth="3.6"
        >
          {field.roads.map(outline).map((road) => (
            <path key={road} d={road} />
          ))}
        </g>
        <Shore atBottom={team === 'america'} />
        {field.obstacles.map(({ x, z, w, d }) => (
          <rect key={`${x},${z}`} x={x - w} y={z - d} width={w * 2} height={d * 2} fill="#4b4f38" />
        ))}
        {field.cover.map(([x, z, angle]) => (
          <path
            key={`${x},${z}`}
            d="M-2.6 0H2.6"
            stroke="#5b4a30"
            strokeWidth="1.1"
            transform={`translate(${x} ${z}) rotate(${(angle * 180) / Math.PI})`}
          />
        ))}
        <path
          d="M0 -9V-34M-4.4 -29L0 -34.6L4.4 -29"
          fill="none"
          stroke={SD[0]}
          strokeWidth="2.4"
          transform={`translate(${mine.x} ${mine.z})`}
        />
        {field.points.map(({ n, x, z }) => (
          <g key={n} transform={`translate(${x - 5} ${z - 5}) scale(.3125)`}>
            <path d={MARK[2]} fill={FREE} stroke="#fff" strokeWidth="2.5" />
            <text x="16" y="22.5" textAnchor="middle" fontSize="18" fontWeight="700" fill="#fff">
              {n}
            </text>
          </g>
        ))}
        <g transform={`translate(${mine.x - 3.5} ${mine.z - 6}) scale(.22)`}>
          <path d={MARK[0]} fill={SD[0]} stroke="#fff" strokeWidth="3" />
        </g>
        <g transform={`translate(${enemy.x - 3.5} ${enemy.z - 1}) scale(.22)`}>
          <path d={MARK[1]} fill={SD[1]} stroke="#fff" strokeWidth="3" />
        </g>
        <Label x={mine.x + 13} y={mine.z - 0.6}>
          Kamu
        </Label>
        <Label x={enemy.x + 14} y={enemy.z + 4.4}>
          Musuh
        </Label>
      </svg>
    </figure>
  );
}

export { SectorMap };
