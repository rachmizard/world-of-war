import { Sim } from '../sim.ts';
import { C, MINUTES_PER_SECTOR, U, field, sectorName } from './core.ts';
import { app, ui } from './state.ts';
import type { Txt } from './state.ts';
import { tone } from './audio.ts';
import { say } from './fx.ts';
import { LESSONS, instructionFor, isEnemyWaitOver, lessonsDone, nextLesson } from './lessons.ts';
import type { GuideTarget } from './lessons.ts';
import { mine, situation } from './steps.ts';
import { hud } from './hud.ts';

const idOf = (target: GuideTarget) => ('id' in target ? target.id : 0);
const isSameTarget = (a: GuideTarget | undefined, b: GuideTarget) =>
  !!a && a.kind === b.kind && idOf(a) === idOf(b);
const hasGuideStarted = () => app.step >= 0;
function wakeEnemy() {
  if (!app.G.hold) return;
  app.G.hold = 0;
  say('Musuh mulai bergerak.', field.headquarters[1]);
}
function guide() {
  if (!hasGuideStarted()) return;
  const now = situation();
  const before = nextLesson(app.learned);
  lessonsDone(now).forEach((lesson) => app.learned.add(lesson));
  if (isEnemyWaitOver(app.G, app.learned)) wakeEnemy();
  app.step = nextLesson(app.learned);
  if (!hasGuideStarted()) {
    say('Panduan selesai. Ikuti baris tujuan di kiri atas.');
    endGuide();
    return;
  }
  if (app.step !== before) tone([659, 880], 0.05);
  const { t, target } = instructionFor(LESSONS[app.step], now);
  const shown = ui.getState().guide;
  const isShown = `${shown?.t}` === `${t}` && isSameTarget(shown?.target, target);
  if (!isShown) ui.setState({ guide: { t, target } });
}
function endGuide() {
  app.step = -1;
  wakeEnemy();
  ui.setState({ guide: null });
  hud();
}
function skipGuide() {
  if (hasGuideStarted()) endGuide();
}
// Closed by hand: the next tip waits a while
function endTip() {
  app.tipEnd = app.G.t + 15;
  ui.setState({ guide: null });
}
function holdTip(seconds: number) {
  if (app.tipEnd > app.G.t) app.tipEnd += seconds;
}
function tip(k: string, t: Txt) {
  if (app.tips.has(k) || app.step >= 0 || app.G.t < app.tipEnd) return;
  app.tips.add(k);
  app.tipEnd = app.G.t + 9;
  ui.setState({ guide: { t, tip: true } });
  tone([659], 0.05);
}
const SECONDS_BEFORE_CLOCK_MATTERS = 60;
function explainTruck(opening: string, sector: number) {
  const order = `${sectorName(sector)} di peta, lalu Truk. Infanteri membangun garnisun dari petinya.`;
  tip('truck', [`${opening} Klik ${order}`, `${opening} Ketuk ${order}`]);
}
function explainOffensive() {
  const { G } = app;
  const taken = Sim.held(G, 0);
  const target = Sim.nextToTake(G, 0);
  const name = sectorName(target);
  const isTaking = G.pt.some(({ by, p }) => by === 0 && p > 0);
  const isLastSector = target === G.sectors.length - 1;
  tip('attack', `Kamu baru mendarat. Rebut kelima sektor sebelum waktu habis, mulai dari ${name}.`);
  if (isTaking || taken)
    tip(
      'front',
      'Rebut semua titik di satu sektor supaya sektornya jatuh. Sektor yang jatuh tetap milikmu sampai akhir.',
    );
  if (taken || G.t > SECONDS_BEFORE_CLOCK_MATTERS)
    tip(
      'clock',
      `Waktu terus berjalan. Tiap sektor yang jatuh menambah ${MINUTES_PER_SECTOR} menit.`,
    );
  if (taken) explainTruck('Truk sekarang bisa berangkat.', taken - 1);
  const nests = Sim.nestsOf(G, 1).length;
  if (isLastSector && nests)
    tip(
      'nests',
      `Markas musuh dijaga ${nests} senapan mesin. Peluru hampir tidak mempan. Hancurkan dengan tank atau granat.`,
    );
}
function explainDefence() {
  const { G } = app;
  const front = Sim.nextToTake(G, 1);
  const isPreparing = Sim.preparationLeft(G) > 0;
  const hasSectorFallen = front < G.sectors.length - 1;
  const isLosing = G.pt.some(({ by, p }) => by === 1 && p > 0);
  const nests = Sim.nestsOf(G, 0).length;
  tip(
    'hold-out',
    'Musuh akan mendarat di atas. Kamu menang kalau masih memegang satu sektor saat waktu habis.',
  );
  if (isPreparing) {
    tip(
      'prepare',
      `Bersiaplah sebelum musuh mendarat. Beli regu dan jaga semua titik di ${sectorName(front)}. Waktu baru berjalan saat musuh mendarat.`,
    );
    explainTruck('Truk sudah bisa berangkat.', front);
    return;
  }
  if (nests && front === 0)
    tip(
      'nests',
      `Ini sektor terakhirmu. ${nests} senapan mesin menjaga markasmu. Lindungi dari tank dan granat musuh.`,
    );
  if (isLosing || hasSectorFallen)
    tip(
      'front',
      'Sektor jatuh kalau musuh memegang semua titiknya. Tidak apa-apa: mundur, lalu tahan sektor berikutnya.',
    );
  if (hasSectorFallen || G.t > C.breakthrough.prepareSeconds + SECONDS_BEFORE_CLOCK_MATTERS)
    tip(
      'clock',
      `Bertahanlah sampai waktu habis. Tiap sektor yang jatuh memberi musuh ${MINUTES_PER_SECTOR} menit lagi.`,
    );
}
function tipsRun() {
  if (app.step >= 0) return;
  if (app.G.attacker === 0 && !app.G.over) explainOffensive();
  if (app.G.attacker === 1 && !app.G.over) explainDefence();
  if (app.tipEnd && app.G.t > app.tipEnd && ui.getState().guide) ui.setState({ guide: null });
  const a = mine();
  const foe = app.G.units.filter((u) => u.s && u.vis);
  if (a.some((u) => u.sup >= C.prone && foe.some((e) => e.k === 'mg')))
    tip(
      'mg',
      'Senapan mesin musuh membuat regumu tiarap. Serang dari samping dengan regu lain, di luar kipas merahnya.',
    );
  if (a.some((u) => u.k !== 'tank' && u.sup >= C.pin && u.st !== 'retreat'))
    tip(
      'pin',
      'Regu yang tertahan tidak bisa bergerak. Tekan Mundur supaya mereka bisa lepas dari tembakan.',
    );
  if (a.some((u) => u.k !== 'tank' && u.hp < U[u.k].hp * 0.45 && u.st !== 'retreat'))
    tip(
      'back',
      'Ada regumu yang hampir habis. Pilih regu itu, lalu tekan Mundur supaya pulih di markas atau garnisun.',
    );
  if (foe.some((u) => u.k === 'tank'))
    tip(
      'tank',
      'Ada tank musuh. Bawa infanteri ke belakangnya. Dari dekat, mereka otomatis melempar granat antitank.',
    );
  if (foe.some((u) => u.cov >= 0 && a.some((m) => m.k === 'inf' && Sim.D(m, u) < 20)))
    tip('gren', [
      'Musuh di dekat infanterimu sedang berlindung. Pilih infanteri, tekan Granat, lalu klik musuhnya.',
      'Musuh di dekat infanterimu sedang berlindung. Pilih infanteri, tekan Granat, lalu ketuk musuhnya.',
    ]);
  if (app.G.trucks[0].st === 'lost' && app.G.sd[0].sup >= C.drop.cost) {
    const arrival = `Peti jatuh dari pesawat dalam ${C.drop.fallSeconds} detik.`;
    tip('drop', [
      `Trukmu hancur. Klik sektor di peta, lalu Droping. ${arrival}`,
      `Trukmu hancur. Ketuk sektor di peta, lalu Droping. ${arrival}`,
    ]);
  }
  if (app.touch && a.length > 2)
    tip('hold', 'Tahan kartu regu untuk memilih beberapa regu sekaligus.');
  if (foe.length && a.length > 2)
    tip('go', [
      'Tekan Serbu, lalu klik tempat yang dituju. Regumu akan melawan musuh yang ditemui di jalan, lalu maju lagi.',
      'Tekan Serbu, lalu ketuk tempat yang dituju. Regumu akan melawan musuh yang ditemui di jalan, lalu maju lagi.',
    ]);
  if (app.G.sd[0].sup >= U.tank.cost && !mine('tank').length)
    tip(
      'buyt',
      'Pasokanmu sudah cukup untuk membeli Tank. Tank kuat menyerang, tapi tidak bisa merebut titik.',
    );
}

export { endTip, guide, holdTip, skipGuide, tipsRun };
