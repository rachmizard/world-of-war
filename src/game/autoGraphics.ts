import { AUTO } from './core.ts';
import { app, store } from './state.ts';
import type { Tier } from './state.ts';
import { setQ } from './pipeline.ts';
import { size } from './camera.ts';
import { busy } from './overlay.ts';

interface Step {
  tier: Tier;
  resolution: number;
}
const LADDER: Step[] = [
  { tier: 'high', resolution: 1 },
  { tier: 'mid', resolution: 1 },
  { tier: 'low', resolution: 1 },
  { tier: 'low', resolution: 0.83 },
  { tier: 'low', resolution: 0.66 },
  { tier: 'low', resolution: 0.49 },
];
const stepOf = (tier: Tier) => LADDER.findIndex((step) => step.tier === tier);
const BEST_STEP = stepOf(AUTO);
const LOWEST_TIER_STEP = stepOf('low');
const LAST_STEP = LADDER.length - 1;

const LONGEST_FRAME_SECONDS = 1.5;
const SETTLING_SECONDS = 0.8;
const MEASURING_SECONDS = 3;
const FPS_REFRESH_SECONDS = 0.7;

const SMOOTH_FRAME = 1 / 55;
const SLOW_FRAME = 1 / 48;
const VERY_SLOW_FRAME = 0.036;
const TWO_TIERS_TOO_HIGH_FRAME = 0.07;
const STAYS_SLOW_SECONDS = 4;

const NO_GAIN_RATIO = 0.9;
const SMOOTH_ABOVE_CAP = 1.1;
const SLOW_ABOVE_CAP = 1.25;

const FIRST_CLIMB_WAIT_SECONDS = 30;
const LONGER_WAIT = 4;
const PROVING_FIGHT_SECONDS = 30;
const STRUGGLE_TO_REMEMBER_SECONDS = 60;
const CROWDED_FIGHT_SQUADS = 3;

let position = 0;
let averageFrame = 0;
let measuredFor = 0;
let nextFpsIn = 0;
let slowFor = 0;
let smoothFor = 0;
let struggledFor = 0;
let cappedFrame = 0;
let climbWaits: number[] = [];
let climb: { to: number; foughtFor: number } | null = null;
let descent: { from: number; frame: number } | null = null;

const battleIsCrowded = () =>
  (app.mode === 'play' || app.mode === 'pause') &&
  app.G.units.filter(busy).length >= CROWDED_FIGHT_SQUADS;
const remember = (tier: Tier) => store.set('auto', tier === AUTO ? null : tier);
const growOrDrain = (total: number, seconds: number, growing: boolean) =>
  growing ? total + seconds : Math.max(0, total - seconds);

function measureAnew() {
  averageFrame = 1 / 50;
  measuredFor = 0;
  slowFor = 0;
  smoothFor = 0;
}
function moveTo(step: number) {
  const { tier, resolution } = LADDER[step];
  position = step;
  app.qual = resolution;
  if (tier !== app.tier) {
    struggledFor = 0;
    setQ(tier);
  }
  size();
  measureAnew();
}
function startGraphics() {
  const remembered = store.get<Tier>('auto');
  const tier = app.gset === 'auto' ? remembered || AUTO : app.gset;
  position = stepOf(tier);
  const startsBelowBest = position > BEST_STEP;
  climbWaits = LADDER.map(() => FIRST_CLIMB_WAIT_SECONDS * (startsBelowBest ? LONGER_WAIT : 1));
  climb = null;
  descent = null;
  cappedFrame = 0;
  struggledFor = 0;
  app.qual = 1;
  setQ(tier);
  size();
  measureAnew();
}

function failClimb() {
  if (!climb) return;
  climbWaits[climb.to] *= LONGER_WAIT;
  remember(LADDER[climb.to + 1].tier);
  climb = null;
}
function proveClimb(seconds: number) {
  if (!climb || app.mode !== 'play' || slowFor || !battleIsCrowded()) return;
  climb.foughtFor += seconds;
  if (climb.foughtFor < PROVING_FIGHT_SECONDS) return;
  climbWaits.fill(FIRST_CLIMB_WAIT_SECONDS, climb.to);
  remember(app.tier);
  climb = null;
}
function stepDown() {
  descent ??= { from: position, frame: averageFrame };
  failClimb();
  const skipTier = averageFrame >= TWO_TIERS_TOO_HIGH_FRAME && position < LOWEST_TIER_STEP;
  moveTo(skipTier ? LOWEST_TIER_STEP : position + 1);
}
function stepUp() {
  descent = null;
  moveTo(position - 1);
  climb = { to: position, foughtFor: 0 };
}
function undoUselessDescent() {
  if (!descent || (position !== LOWEST_TIER_STEP && position !== LAST_STEP)) return false;
  const { from, frame } = descent;
  descent = null;
  if (averageFrame < SLOW_FRAME || averageFrame < frame * NO_GAIN_RATIO) return false;
  cappedFrame = averageFrame;
  moveTo(from);
  remember(app.tier);
  return true;
}
function noteStruggle(seconds: number, struggling: boolean) {
  struggledFor = growOrDrain(struggledFor, seconds, struggling);
  if (struggledFor < STRUGGLE_TO_REMEMBER_SECONDS) return;
  struggledFor = 0;
  remember(app.tier);
}
function adjust(seconds: number) {
  if (measuredFor < MEASURING_SECONDS || undoUselessDescent()) return;
  if (averageFrame < SMOOTH_FRAME) cappedFrame = 0;
  const slowestAllowed = cappedFrame * SLOW_ABOVE_CAP;
  const slow = averageFrame > Math.max(SLOW_FRAME, slowestAllowed);
  const verySlow = averageFrame > Math.max(VERY_SLOW_FRAME, slowestAllowed);
  const smooth = averageFrame < Math.max(SMOOTH_FRAME, cappedFrame * SMOOTH_ABOVE_CAP);
  slowFor = growOrDrain(slowFor, seconds, slow);
  smoothFor = growOrDrain(smoothFor, seconds, smooth);
  noteStruggle(seconds, !smooth);
  if (!slowFor) descent = null;
  proveClimb(seconds);
  const staysSlow = slowFor >= STAYS_SLOW_SECONDS && position < LOWEST_TIER_STEP;
  if ((verySlow || staysSlow) && position < LAST_STEP) stepDown();
  else if (position > BEST_STEP && smoothFor >= climbWaits[position - 1] && !battleIsCrowded())
    stepUp();
}
function measureFrame(seconds: number) {
  if (!(seconds > 0 && seconds < LONGEST_FRAME_SECONDS)) return;
  const settling = measuredFor < SETTLING_SECONDS;
  measuredFor += seconds;
  if (settling) return;
  averageFrame += (seconds - averageFrame) * Math.min(0.5, seconds * 1.6);
  nextFpsIn -= seconds;
  if (nextFpsIn < 0) {
    nextFpsIn = FPS_REFRESH_SECONDS;
    app.fps = Math.round(1 / averageFrame);
  }
  if (app.gset === 'auto') adjust(seconds);
}

export { measureFrame, startGraphics };
