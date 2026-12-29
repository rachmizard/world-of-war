import { AUTO } from './core.ts';
import { app, store } from './state.ts';
import type { Tier } from './state.ts';
import { setQ } from './pipeline.ts';
import { size } from './camera.ts';
import { isFighting } from './overlay.ts';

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
const LONGEST_COUNTED_FRAME_SECONDS = 0.1;
const SETTLING_SECONDS = 0.8;
const MEASURING_SECONDS = 3;
const FPS_REFRESH_SECONDS = 0.7;
const AVERAGE_FOLLOWS_PER_SECOND = 1.6;
const EXPECTED_FRAME_SECONDS = 1 / 50;

const SMOOTH_FRAME_SECONDS = 1 / 55;
const SLOW_FRAME_SECONDS = 1 / 48;
const VERY_SLOW_FRAME_SECONDS = 0.036;
const TWO_TIERS_TOO_HIGH_FRAME_SECONDS = 0.07;
const STAYS_SLOW_SECONDS = 4;
const VERY_SLOW_COUNTS_TIMES = 4;
const STEADY_DEVIATION_RATIO = 0.08;

const GAIN_RATIO = 0.9;
const SLOW_ABOVE_CAP_RATIO = 1.25;
const FIRST_CAP_TRUST_SECONDS = 120;

const FIRST_CLIMB_WAIT_SECONDS = 30;
const WAIT_GROWTH = 4;
const PROVING_FIGHT_SECONDS = 30;
const HOLD_TO_REMEMBER_SECONDS = 120;
const STRUGGLE_TO_REMEMBER_SECONDS = 60;
const CROWDED_FIGHT_SQUADS = 3;

let currentStep = 0;
let averageFrameSeconds = 0;
let deviationSeconds = 0;
let measuredFor = 0;
let nextFpsIn = 0;
let slowFor = 0;
let smoothFor = 0;
let struggledFor = 0;
let climbWaits: number[] = [];
let climb: { to: number; heldFor: number; foughtFor: number } | null = null;
let descent: { from: number; frameSeconds: number; uselessFor: number } | null = null;
let cappedFrameSeconds = 0;
let capTrustedFor = 0;
let nextCapTrust = 0;

const battleIsCrowded = () =>
  (app.mode === 'play' || app.mode === 'pause') &&
  app.G.units.filter(isFighting).length >= CROWDED_FIGHT_SQUADS;
const remember = (tier: Tier) => store.set('auto', tier === AUTO ? null : tier);
const growOrDrain = (total: number, seconds: number, growing: boolean) =>
  growing ? total + seconds : Math.max(0, total - seconds);

function forgetCap() {
  cappedFrameSeconds = 0;
  nextCapTrust = FIRST_CAP_TRUST_SECONDS;
}
function measureAnew() {
  averageFrameSeconds = EXPECTED_FRAME_SECONDS;
  deviationSeconds = EXPECTED_FRAME_SECONDS;
  measuredFor = 0;
  slowFor = 0;
  smoothFor = 0;
}
function moveTo(step: number) {
  const { tier, resolution } = LADDER[step];
  currentStep = step;
  app.qual = resolution;
  if (tier !== app.tier) {
    struggledFor = 0;
    setQ(tier);
  }
  size();
  measureAnew();
}
function startGraphics() {
  const tier = app.gset === 'auto' ? store.get<Tier>('auto') || AUTO : app.gset;
  climb = null;
  descent = null;
  struggledFor = 0;
  forgetCap();
  setQ(tier);
  moveTo(stepOf(tier));
  const startsBelowBest = currentStep > BEST_STEP;
  climbWaits = LADDER.map(() => FIRST_CLIMB_WAIT_SECONDS * (startsBelowBest ? WAIT_GROWTH : 1));
}

function failClimb() {
  if (!climb) return;
  climbWaits[climb.to] *= WAIT_GROWTH;
  remember(LADDER[climb.to + 1].tier);
  climb = null;
}
function watchClimb(seconds: number) {
  if (!climb || slowFor) return;
  const wasHeldLong = climb.heldFor >= HOLD_TO_REMEMBER_SECONDS;
  climb.heldFor += seconds;
  if (!wasHeldLong && climb.heldFor >= HOLD_TO_REMEMBER_SECONDS) remember(app.tier);
  if (app.mode === 'play' && battleIsCrowded()) climb.foughtFor += seconds;
  if (climb.foughtFor < PROVING_FIGHT_SECONDS) return;
  climbWaits.fill(FIRST_CLIMB_WAIT_SECONDS, climb.to);
  remember(app.tier);
  climb = null;
}
function stepDown() {
  descent ??= { from: currentStep, frameSeconds: averageFrameSeconds, uselessFor: 0 };
  failClimb();
  const skipsTier =
    averageFrameSeconds >= TWO_TIERS_TOO_HIGH_FRAME_SECONDS && currentStep < LOWEST_TIER_STEP;
  moveTo(skipsTier ? LOWEST_TIER_STEP : currentStep + 1);
}
function stepUp() {
  descent = null;
  moveTo(currentStep - 1);
  climb = { to: currentStep, heldFor: 0, foughtFor: 0 };
}
function trustCap() {
  cappedFrameSeconds = averageFrameSeconds;
  capTrustedFor = nextCapTrust;
  nextCapTrust *= WAIT_GROWTH;
}
function isJudgingDescent(seconds: number) {
  if (!descent || (currentStep !== LOWEST_TIER_STEP && currentStep !== LAST_STEP)) return false;
  const gained =
    averageFrameSeconds < SLOW_FRAME_SECONDS ||
    averageFrameSeconds < descent.frameSeconds * GAIN_RATIO;
  if (gained) {
    descent = null;
    forgetCap();
    return false;
  }
  descent.uselessFor += seconds;
  if (descent.uselessFor >= STAYS_SLOW_SECONDS) {
    trustCap();
    moveTo(descent.from);
    descent = null;
    remember(app.tier);
  }
  return true;
}
function doubtCap(seconds: number) {
  if (averageFrameSeconds < SMOOTH_FRAME_SECONDS) forgetCap();
  capTrustedFor -= seconds;
  if (capTrustedFor <= 0) cappedFrameSeconds = 0;
}
function noteStruggle(seconds: number, struggling: boolean) {
  struggledFor = growOrDrain(struggledFor, seconds, struggling);
  if (struggledFor < STRUGGLE_TO_REMEMBER_SECONDS) return;
  struggledFor = 0;
  remember(app.tier);
}
function judgePace() {
  const slowestAllowed = cappedFrameSeconds * SLOW_ABOVE_CAP_RATIO;
  const verySlow = averageFrameSeconds > Math.max(VERY_SLOW_FRAME_SECONDS, slowestAllowed);
  const slow = averageFrameSeconds > Math.max(SLOW_FRAME_SECONDS, slowestAllowed);
  const steady = deviationSeconds < averageFrameSeconds * STEADY_DEVIATION_RATIO;
  return {
    verySlow,
    tooSlow: currentStep < LOWEST_TIER_STEP ? slow : verySlow,
    smooth: averageFrameSeconds < SMOOTH_FRAME_SECONDS || (steady && !verySlow),
  };
}
function adjust(seconds: number) {
  if (measuredFor < MEASURING_SECONDS || isJudgingDescent(seconds)) return;
  doubtCap(seconds);
  const { verySlow, tooSlow, smooth } = judgePace();
  slowFor = growOrDrain(slowFor, seconds * (verySlow ? VERY_SLOW_COUNTS_TIMES : 1), tooSlow);
  smoothFor = growOrDrain(smoothFor, seconds, smooth);
  noteStruggle(seconds, !smooth);
  watchClimb(seconds);
  if (!slowFor) descent = null;
  if (slowFor >= STAYS_SLOW_SECONDS && currentStep < LAST_STEP) stepDown();
  else if (
    currentStep > BEST_STEP &&
    smoothFor >= climbWaits[currentStep - 1] &&
    !battleIsCrowded()
  )
    stepUp();
}
function measureFrame(seconds: number) {
  if (!(seconds > 0 && seconds < LONGEST_FRAME_SECONDS)) return;
  const settling = measuredFor < SETTLING_SECONDS;
  measuredFor += seconds;
  if (settling) return;
  const counted = Math.min(seconds, LONGEST_COUNTED_FRAME_SECONDS);
  const follow = counted * AVERAGE_FOLLOWS_PER_SECOND;
  averageFrameSeconds += (counted - averageFrameSeconds) * follow;
  deviationSeconds += (Math.abs(counted - averageFrameSeconds) - deviationSeconds) * follow;
  nextFpsIn -= seconds;
  if (nextFpsIn < 0) {
    nextFpsIn = FPS_REFRESH_SECONDS;
    app.fps = Math.round(1 / averageFrameSeconds);
  }
  if (app.gset === 'auto') adjust(seconds);
}

export { measureFrame, startGraphics };
