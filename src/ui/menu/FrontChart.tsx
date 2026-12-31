import {
  clockOf,
  tellHistory,
  tellTurn,
  tenuresOf,
  turningPoint,
} from '../../game/frontHistory.ts';
import { FREE, MARK, SD, clamp, mark, sectorName } from '../../game/core.ts';
import type { FrontMark, Side } from '../../sim.ts';

const WIDTH = 330;
const LEFT = 97;
const RIGHT = WIDTH - 1;
const TOP = 19;
const ROW = 23;
const AXIS = 19;
const MARK_SIZE = 13;
const NARROWEST_WITH_MARK = MARK_SIZE + 5;
const LABEL_HALF_WIDTH = 16;
const TOOTH = 7;
const TOOTH_HEIGHT = 4;
const FIVE_MINUTES = 300;
const FEWEST_PIXELS_BETWEEN_TIMES = 38;
const INK = '#1e2216';
const HATCH = 'enemy-hatch';
const TINT = ['#1d5fa866', `url(#${HATCH})`, '#d6d0b6'];

const LEGEND = [
  [0, 'Kamu'],
  [1, 'Musuh'],
  [-1, 'Belum dikuasai'],
] as const;

interface FrontChartProps {
  attacker: Side | null;
  front: FrontMark[];
  endsAt: number;
}

function Mark({ own, x, y }: { own: number; x: number; y: number }) {
  return (
    <path
      d={MARK[mark(own)]}
      fill={own < 0 ? FREE : SD[own]}
      stroke="#fff"
      strokeWidth="3.5"
      transform={`translate(${x} ${y - MARK_SIZE / 2}) scale(${MARK_SIZE / 32})`}
    />
  );
}

function teethBetween(from: number, to: number, y: number) {
  const teeth = Math.floor((to - from) / TOOTH);
  const zigzag = Array.from({ length: teeth }, (_, i) => {
    const start = from + i * TOOTH;
    return `L${start + TOOTH / 2} ${y - TOOTH_HEIGHT}L${start + TOOTH} ${y}`;
  });
  return `L${from} ${y}${zigzag.join('')}L${to} ${y}`;
}

function FrontChart({ front, endsAt, attacker }: FrontChartProps) {
  const rows = front[0].own.length;
  const bottom = TOP + rows * ROW;
  const X = (t: number) => LEFT + (t / Math.max(endsAt, 1)) * (RIGHT - LEFT);
  const rowTop = (sector: number) => bottom - (sector + 1) * ROW;
  const middleOf = (sector: number) => rowTop(sector) + ROW / 2;
  const turn = turningPoint(front, attacker);
  const times = Array.from(
    { length: Math.floor(endsAt / FIVE_MINUTES) },
    (_, i) => (i + 1) * FIVE_MINUTES,
  ).filter((t) => RIGHT - X(t) > FEWEST_PIXELS_BETWEEN_TIMES);

  const lineAlong = (heightOf: (own: number[]) => number) =>
    front
      .map(({ t, own }, i) => {
        const y = bottom - heightOf(own) * ROW;
        return teethBetween(X(t), X(front[i + 1]?.t ?? endsAt), y);
      })
      .join('')
      .replace('L', 'M');
  const edgeOfMine = lineAlong((own) => own.filter((side) => side === 0).length);
  const edgeOfEnemy = lineAlong((own) => rows - own.filter((side) => side === 1).length);

  return (
    <figure id="front">
      <figcaption id="turn" className="text-[17px]/[1.25] font-bold text-balance">
        {tellTurn(front, sectorName, attacker)}
      </figcaption>
      <svg
        viewBox={`0 0 ${WIDTH} ${bottom + AXIS}`}
        className="mt-1 block w-full"
        aria-hidden="true"
        fontSize="13"
        fill={INK}
      >
        <defs>
          <pattern
            id={HATCH}
            width="5"
            height="5"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <rect width="5" height="5" fill="#b0301a40" />
            <rect width="1.6" height="5" fill="#b0301ab0" />
          </pattern>
        </defs>
        {front[0].own.map((_, sector) => (
          <text key={sectorName(sector)} x="0" y={middleOf(sector) + 4.5}>
            {sectorName(sector)}
          </text>
        ))}
        {tenuresOf(front, endsAt).map(({ sector, own, from, to }) => (
          <g key={`${sector}-${from}`} data-own={own}>
            <rect
              x={X(from)}
              y={rowTop(sector)}
              width={X(to) - X(from)}
              height={ROW}
              fill={TINT[mark(own)]}
            />
            {X(to) - X(from) >= NARROWEST_WITH_MARK && (
              <Mark own={own} x={X(from) + 3} y={middleOf(sector)} />
            )}
          </g>
        ))}
        {[edgeOfMine, edgeOfEnemy].map((edge) => (
          <path key={edge} d={edge} fill="none" stroke="#141a0e" strokeWidth="4" />
        ))}
        {[edgeOfMine, edgeOfEnemy].map((edge) => (
          <path key={edge} d={edge} fill="none" stroke="#fff" strokeWidth="1.8" />
        ))}
        {turn && (
          <g>
            <path
              d={`M${X(turn.t)} ${TOP - 3}V${bottom + 4}`}
              stroke={INK}
              strokeWidth="1.5"
              strokeDasharray="4 3"
            />
            <text
              x={clamp(X(turn.t), LEFT + LABEL_HALF_WIDTH, RIGHT - LABEL_HALF_WIDTH)}
              y={TOP - 6}
              textAnchor="middle"
              fontWeight="700"
            >
              {clockOf(turn.t)}
            </text>
          </g>
        )}
        <path d={`M${LEFT} ${bottom}H${RIGHT}`} stroke={INK} />
        {times.map((t) => (
          <g key={t}>
            <path d={`M${X(t)} ${bottom}v4`} stroke={INK} />
            <text x={X(t)} y={bottom + 16} textAnchor="middle">
              {clockOf(t)}
            </text>
          </g>
        ))}
        <text x={LEFT} y={bottom + 16}>
          0:00
        </text>
        <text x={RIGHT} y={bottom + 16} textAnchor="end">
          {clockOf(endsAt)}
        </text>
      </svg>
      <ul aria-hidden="true" className="mt-1 flex flex-wrap gap-x-4 text-[15px]">
        {LEGEND.map(([own, name]) => (
          <li key={name} className="flex items-center gap-1.5">
            <svg viewBox="0 0 32 32" className="size-3.5">
              <path d={MARK[mark(own)]} fill={own < 0 ? FREE : SD[own]} />
            </svg>
            {name}
          </li>
        ))}
      </ul>
      <ol className="sr-only" aria-label="Garis depan dari waktu ke waktu">
        {tellHistory(front, endsAt, sectorName).map((moment) => (
          <li key={moment}>{moment}</li>
        ))}
      </ol>
    </figure>
  );
}

export { FrontChart };
