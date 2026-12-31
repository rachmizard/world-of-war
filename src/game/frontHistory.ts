import type { FrontMark, Side } from '../sim.ts';

const MINE = 0;
const ENEMY = 1;

type NameOf = (sector: number) => string;
interface Advance {
  t: number;
  side: number;
  sector: number;
}
interface Tenure {
  sector: number;
  own: number;
  from: number;
  to: number;
}

const countOf = ({ own }: FrontMark, side: number) => own.filter((owner) => owner === side).length;
const leaderOf = (mark: FrontMark) => Math.sign(countOf(mark, MINE) - countOf(mark, ENEMY));
const clockOf = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

const advancesAt = (front: FrontMark[], at: number): Advance[] =>
  at < 1
    ? []
    : front[at].own.flatMap((side, sector) =>
        side === front[at - 1].own[sector] ? [] : [{ t: front[at].t, side, sector }],
      );

const isBrokenThrough = (front: FrontMark[], attacker: Side) =>
  front.at(-1)!.own.every((own) => own === attacker);
const isStopped = (front: FrontMark[], attacker: Side | null): attacker is Side =>
  attacker !== null && !isBrokenThrough(front, attacker);

function turningPoint(front: FrontMark[], attacker: Side | null = null): Advance | null {
  if (isStopped(front, attacker)) return advancesAt(front, front.length - 1)[0] ?? null;
  const leader = leaderOf(front.at(-1)!);
  if (!leader) return null;
  const lastOtherwise = front.findLastIndex((mark) => leaderOf(mark) !== leader);
  const winner = leader > 0 ? MINE : ENEMY;
  return advancesAt(front, lastOtherwise + 1).find(({ side }) => side === winner) ?? null;
}

function tellStop(front: FrontMark[], nameOf: NameOf, attacker: Side) {
  const { own } = front.at(-1)!;
  const inOrder = own.map((_, sector) => sector);
  if (attacker === ENEMY) inOrder.reverse();
  const heldAt = nameOf(inOrder.find((sector) => own[sector] !== attacker)!);
  const last = turningPoint(front, attacker);
  const since = last ? `sejak ${clockOf(last.t)}` : 'sejak awal';
  return `${attacker === MINE ? 'Seranganmu' : 'Serangan musuh'} tertahan di ${heldAt} ${since}.`;
}

function tellTurn(front: FrontMark[], nameOf: NameOf, attacker: Side | null = null) {
  if (isStopped(front, attacker)) return tellStop(front, nameOf, attacker);
  if (front.length < 2) return 'Garis depan tidak pernah bergerak.';
  const turn = turningPoint(front);
  if (!turn) return 'Tidak ada pihak yang unggul sampai akhir.';
  const who = turn.side === MINE ? 'Kamu' : 'Musuh';
  return `${who} unggul terus sejak merebut ${nameOf(turn.sector)} di ${clockOf(turn.t)}.`;
}

function tellHeld(mark: FrontMark) {
  const [mine, enemy] = [MINE, ENEMY].map((side) => countOf(mark, side));
  const free = mark.own.length - mine - enemy;
  return `Kamu ${mine} sektor, musuh ${enemy}${free ? `, ${free} belum dikuasai` : ''}.`;
}

const tellHistory = (front: FrontMark[], endsAt: number, nameOf: NameOf) => [
  `0:00: pertempuran mulai. ${tellHeld(front[0])}`,
  ...front.slice(1).map((mark, i) => {
    const taken = advancesAt(front, i + 1).map(
      ({ side, sector }) => `${side === MINE ? 'kamu' : 'musuh'} merebut ${nameOf(sector)}`,
    );
    return `${clockOf(mark.t)}: ${taken.join(', ')}. ${tellHeld(mark)}`;
  }),
  `${clockOf(endsAt)}: pertempuran selesai. ${tellHeld(front.at(-1)!)}`,
];

const tenuresOf = (front: FrontMark[], endsAt: number): Tenure[] =>
  front[0].own.flatMap((_, sector) =>
    front.flatMap(({ t, own }, at) => {
      if (own[sector] === front[at - 1]?.own[sector]) return [];
      const next = front.find((mark, i) => i > at && mark.own[sector] !== own[sector]);
      return [{ sector, own: own[sector], from: t, to: next?.t ?? endsAt }];
    }),
  );

export { clockOf, tellHistory, tellTurn, tenuresOf, turningPoint };
export type { NameOf, Tenure };
