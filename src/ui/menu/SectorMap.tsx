import type { ReactNode } from 'react';
import { useStore } from 'zustand';
import { FREE, MARK, SD, field, mark } from '../../game/core.ts';
import { sandEdge } from '../../game/materials.ts';
import { BATTLE_MODES } from '../../game/operations.ts';
import type { BattleMode } from '../../game/operations.ts';
import { ui } from '../../game/state.ts';
import type { Team } from '../../game/state.ts';
import type { Road } from '../../maps.ts';
import { Sim } from '../../sim.ts';
import type { Point } from '../../sim.ts';

const MINE = 0;
const { width, depth, halfWidth, halfDepth } = field;
const [mine, enemy] = field.headquarters;
const BEACH_DEPTH = halfDepth - sandEdge;
const SEA_DEPTH = 4.5;
const WAVES = [1.3, 2.9];

const outline = ({ from, bends }: Road) => `M${from}${bends.map((bend) => `Q${bend}`).join('')}`;
const startOf = (mode: BattleMode) =>
  Sim.newGame(1, 'normal', true, field.id, BATTLE_MODES[mode].attacker).pt;
const START: Record<BattleMode, Point[]> = {
  territory: startOf('territory'),
  offensive: startOf('offensive'),
  defence: startOf('defence'),
};
const WHO_HOLDS_WHAT: Record<BattleMode, string> = {
  territory:
    'Kamu mulai di bawah, musuh di atas. Kalian masing-masing memegang dua sektor. Sektor tengah belum dikuasai.',
  offensive: 'Kamu mendarat di bawah. Musuh memegang kelima sektor, dan markasnya di atas.',
  defence: 'Kamu memegang kelima sektor, dan markasmu di bawah. Musuh mendarat di atas.',
};
const ADVANCE = [
  { from: mine, turn: 0 },
  { from: enemy, turn: 180 },
];
const borders = field.sectors.slice(1).map(({ south }) => south);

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

function Terrain({ team }: { team: Team }) {
  return (
    <>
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
    </>
  );
}

interface MapDrawingProps {
  team: Team;
  className: string;
  children?: ReactNode;
}
function MapDrawing({ team, className, children }: MapDrawingProps) {
  const battleMode = useStore(ui, (state) => state.battleMode);
  const advancing = BATTLE_MODES[battleMode].attacker ?? MINE;
  const { from, turn } = ADVANCE[advancing];
  return (
    <svg
      viewBox={`${-halfWidth} ${-halfDepth} ${width} ${depth}`}
      className={className}
      role="img"
      aria-label={`Peta medan. ${WHO_HOLDS_WHAT[battleMode]}`}
    >
      <Terrain team={team} />
      <path
        d="M0 -9V-34M-4.4 -29L0 -34.6L4.4 -29"
        fill="none"
        stroke={SD[advancing]}
        strokeWidth="2.4"
        transform={`translate(${from.x} ${from.z}) rotate(${turn})`}
      />
      {borders.map((z) => (
        <path
          key={z}
          d={`M${-halfWidth} ${z}H${halfWidth}`}
          stroke="#1e2216"
          strokeWidth=".7"
          strokeDasharray="2.4 1.8"
        />
      ))}
      {field.strongpoints.map(({ x, z }, i) => {
        const { own } = START[battleMode][i];
        return (
          <path
            key={`${x},${z}`}
            d={MARK[mark(own)]}
            fill={own < 0 ? FREE : SD[own]}
            stroke="#fff"
            strokeWidth="2.5"
            transform={`translate(${x - 3.5} ${z - 3.5}) scale(.22)`}
          />
        );
      })}
      <g transform={`translate(${mine.x - 3.5} ${mine.z - 6}) scale(.22)`}>
        <path d={MARK[0]} fill={SD[0]} stroke="#fff" strokeWidth="3" />
      </g>
      <g transform={`translate(${enemy.x - 3.5} ${enemy.z - 1}) scale(.22)`}>
        <path d={MARK[1]} fill={SD[1]} stroke="#fff" strokeWidth="3" />
      </g>
      {children}
    </svg>
  );
}

function SectorMap({ team }: { team: Team }) {
  return (
    <figure className="pointer-events-none fixed right-[4vw] bottom-10 hidden w-[min(210px,26vh)] rotate-[2.6deg] animate-deal bg-[#e4deC6] p-2.5 text-print shadow-[0_18px_36px_-6px_#000a] full:block">
      <MapDrawing team={team} className="block w-full">
        <Label x={mine.x + 13} y={mine.z - 0.6}>
          Kamu
        </Label>
        <Label x={enemy.x + 14} y={enemy.z + 4.4}>
          Musuh
        </Label>
      </MapDrawing>
    </figure>
  );
}

export { MapDrawing, SectorMap, Terrain };
