import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CFG, Sim, type Side } from '../../src/sim.ts';

const SQUAD_LIMIT = 8;
const PLAYER = 0;
const ENEMY = 1;
const PLENTY = 600;

test('buying stops at 8 squads, counts the ones on their way, and says the army is full', () => {
  for (const side of [PLAYER, ENEMY]) {
    const match = Sim.newGame(5, 'normal', true);
    match.sd[side].sup = PLENTY * 2;
    while (Sim.buy(match, side, 'inf'));

    assert.equal(Sim.count(match, side), SQUAD_LIMIT);
    assert.equal(match.sd[side].q.length, SQUAD_LIMIT - 2);
    assert.equal(Sim.can(match, side, 'inf'), 'full');

    const supplies = match.sd[side].sup;
    assert.equal(Sim.buy(match, side, 'inf'), false);
    assert.equal(match.sd[side].sup, supplies);
  }
});

test('a cancelled squad makes room for another one', () => {
  const match = Sim.newGame(5, 'normal', true);
  match.sd[PLAYER].sup = PLENTY * 2;
  while (Sim.buy(match, PLAYER, 'inf'));

  Sim.cancel(match, PLAYER, 0);

  assert.equal(Sim.can(match, PLAYER, 'mg'), '');
});

test('the enemy builds an army of 8 when it can pay for it, and never a ninth squad', () => {
  const match = Sim.newGame(5, 'hard', false);
  const squadsOf = (side: Side) => match.units.filter(({ s }) => s === side).length;
  match.units = match.units.filter(({ s }) => s === ENEMY);
  let most = 0;
  while (!match.over && match.t < 120) {
    match.sd[ENEMY].sup = PLENTY;
    Sim.step(match);
    match.ev.length = 0;
    assert.ok(Sim.count(match, ENEMY) <= SQUAD_LIMIT);
    most = Math.max(most, squadsOf(ENEMY));
  }

  assert.equal(most, SQUAD_LIMIT);
  assert.equal(CFG.popMax, SQUAD_LIMIT);
});
