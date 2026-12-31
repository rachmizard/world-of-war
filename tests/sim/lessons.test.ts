import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CFG, Sim, type Kind, type Match } from '../../src/sim.ts';
import {
  LESSONS,
  instructionFor,
  isEnemyWaitOver,
  lessonsDone,
  nextLesson,
  type Instruction,
  type Lesson,
  type Situation,
} from '../../src/game/lessons.ts';
import { BLUFF, ENEMY, PLAYER, headquarters, own, place, strongpoints } from './kit.ts';

const SECONDS_TO_REACT = 2;
const MOST_SECONDS = 400;
const bluffPoints = strongpoints.flatMap(({ sector }, i) => (sector === BLUFF ? [i] : []));

class Learner {
  G: Match;

  learned = new Set<Lesson>();

  said: string[] = [];

  situation: Situation;

  constructor(G = Sim.newGame(5, 'normal', true)) {
    this.G = G;
    this.situation = {
      G,
      selected: new Set(),
      supplySector: -1,
      isShopOpen: false,
      isCommandMapOpen: false,
      isTappable: () => true,
    };
    this.notice();
  }

  notice() {
    lessonsDone(this.situation).forEach((lesson) => this.learned.add(lesson));
    if (isEnemyWaitOver(this.G, this.learned)) this.G.hold = 0;
  }

  lesson(): Lesson | undefined {
    return LESSONS[nextLesson(this.learned)];
  }

  instruction(): Instruction {
    return instructionFor(this.lesson()!, this.situation);
  }

  words(gesture = 1) {
    const { t } = this.instruction();
    return typeof t === 'string' ? t : t[gesture];
  }

  obey({ target, isWait }: Instruction) {
    const { G, situation } = this;
    if (isWait) return;
    if (target.on === 'field') {
      if (target.kind === 'squad') situation.selected = new Set([target.id]);
      else
        G.units
          .filter(({ id }) => situation.selected.has(id))
          .forEach((u) => Sim.move(G, u, target.x, target.z));
      situation.supplySector = -1;
      return;
    }
    const sector = situation.supplySector;
    const press = {
      squadCard: () => {
        if ('id' in target) situation.selected = new Set([target.id]);
      },
      sector: () => {
        if ('id' in target) situation.supplySector = target.id;
      },
      sendTruck: () => Sim.sendTruck(G, PLAYER, sector),
      build: () => {
        const builder = G.units.find((u) => !u.s && u.k === 'inf' && u.st !== 'retreat')!;
        assert.ok(Sim.workOn(G, builder, Sim.crateIn(G, sector)!));
      },
      rally: () => assert.ok(Sim.setRally(G, PLAYER, sector)),
      openShop: () => {
        situation.isShopOpen = true;
      },
      buyInfantry: () => {
        assert.ok(Sim.buy(G, PLAYER, 'inf'));
        situation.isShopOpen = false;
      },
      supplies: () => {},
      queue: () => Sim.cancel(G, PLAYER, 0),
      closeMap: () => {
        situation.isCommandMapOpen = false;
      },
    };
    press[target.kind]();
    if (['sendTruck', 'build', 'rally'].includes(target.kind)) situation.supplySector = -1;
  }

  pass(seconds: number) {
    const end = this.G.t + seconds;
    while (this.G.t < end && !this.G.over) {
      Sim.step(this.G);
      this.G.ev.length = 0;
      this.situation.selected.forEach((id) => {
        if (!Sim.get(this.G, id)) this.situation.selected.delete(id);
      });
      this.notice();
    }
  }

  follow(until: () => boolean = () => false) {
    const start = this.G.t;
    while (this.lesson() && !until()) {
      const instruction = this.instruction();
      const words = this.words();
      if (this.said.at(-1) !== words) this.said.push(words);
      this.obey(instruction);
      this.pass(SECONDS_TO_REACT);
      assert.ok(!this.G.over, 'the match ended');
      assert.ok(this.G.t - start < MOST_SECONDS, `stuck at "${words}"`);
    }
  }
}
const loseAll = (G: Match, ...kinds: Kind[]) => {
  G.units = G.units.filter((u) => u.s || !kinds.includes(u.k));
};

test('obeying every sentence teaches the five actions in order', () => {
  const learner = new Learner();
  learner.follow();
  assert.deepEqual(learner.said, [
    'Ketuk regu infanterimu.',
    'Ketuk titik yang ditunjuk panah untuk merebutnya.',
    'Tunggu regumu merebut titik ini.',
    'Ketuk sektor 2 di peta untuk mengirim truk ke sana.',
    'Tekan Truk untuk mengirim peti ke sini.',
    'Tunggu truk menurunkan peti di sektor 2.',
    'Ketuk sektor 2 di peta untuk membangun garnisun dari petinya.',
    'Tekan Bangun supaya infanterimu mulai bekerja.',
    'Tunggu infanterimu membangun garnisun di sini.',
    'Ketuk sektor 2 di peta untuk memasang titik kumpul.',
    'Tekan Titik kumpul supaya regu baru tiba di sini.',
  ]);
  assert.equal(Sim.rallyPoint(learner.G, PLAYER)?.sector, 1);
});
test('a mouse reads its own words', () => {
  const learner = new Learner();
  assert.equal(learner.words(0), 'Klik regu infanterimu.');
  learner.obey(learner.instruction());
  learner.notice();
  assert.equal(learner.words(0), 'Klik kanan titik yang ditunjuk panah untuk merebutnya.');
});

test('the enemy and the clock wait until the first garrison stands', () => {
  const learner = new Learner();
  const { G } = learner;
  const enemySquads = structuredClone(G.units.filter(({ s }) => s).map(({ x, z }) => [x, z]));
  learner.follow(() => Sim.workersAt(G, PLAYER, G.crates[0] ?? headquarters[0]).length > 0);
  learner.pass(CFG.garrison.buildSeconds / 2);
  assert.equal(G.hold, 1);
  assert.equal(G.left, CFG.matchSeconds);
  assert.equal(G.trucks[ENEMY].sector, -1);
  assert.deepEqual(
    G.units.filter(({ s }) => s).map(({ x, z }) => [x, z]),
    enemySquads,
  );
  learner.follow(() => learner.lesson() === 'rally');
  learner.pass(5);
  assert.equal(G.hold, 0);
  assert.ok(G.left < CFG.matchSeconds);
  assert.ok(G.units.some(({ s, path }) => s && path.length));
});
test('taking the bluff does not wake the enemy, but attacking its own sector does', () => {
  const learner = new Learner();
  own(learner.G, PLAYER, BLUFF);
  learner.notice();
  assert.equal(learner.G.hold, 1);
  learner.G.pt[strongpoints.findIndex(({ sector }) => sector === BLUFF + 1)].own = PLAYER;
  learner.notice();
  assert.equal(learner.G.hold, 0);
});

test('lessons done early are skipped, whatever the order', () => {
  const learner = new Learner(Sim.newGame(5, 'easy', true));
  const { G } = learner;
  Sim.sendTruck(G, PLAYER, 0);
  learner.pass(20);
  const [, builder] = G.units;
  Sim.workOn(G, builder, G.crates[0]);
  learner.pass(CFG.garrison.buildSeconds + 10);
  Sim.setRally(G, PLAYER, 0);
  learner.notice();
  assert.deepEqual([...learner.learned].sort(), ['garrison', 'rally', 'truck']);
  assert.equal(G.hold, 1);
  learner.follow(() => learner.learned.has('capture'));
  assert.ok(learner.said.every((words) => !/truk|Bangun|kumpul/i.test(words)));
  assert.equal(learner.lesson(), undefined);
  assert.equal(G.hold, 0);
});
test('a drop into my own sector replaces the truck', () => {
  const learner = new Learner();
  const { G } = learner;
  learner.follow(() => learner.lesson() === 'truck');
  assert.ok(Sim.callDrop(G, PLAYER, 0));
  learner.notice();
  assert.equal(learner.lesson(), 'garrison');
  assert.equal(learner.words(), 'Tunggu peti mendarat di sektor 1.');
  assert.equal(learner.instruction().target.kind, 'drop');
  learner.follow();
  assert.equal(G.trucks[PLAYER].sector, -1);
  assert.equal(Sim.rallyPoint(G, PLAYER)?.sector, 0);
});
test('a drop into a sector that is not mine yet does not replace the truck', () => {
  const learner = new Learner();
  const { G } = learner;
  learner.follow(() => learner.lesson() === 'truck');
  assert.ok(Sim.callDrop(G, PLAYER, BLUFF));
  learner.notice();
  assert.equal(learner.lesson(), 'truck');
  learner.follow();
  assert.equal(Sim.rallyPoint(G, PLAYER)?.sector, 1);
});
test('the enemy calls no drop while it waits, even with its truck lost', () => {
  const learner = new Learner();
  const { G } = learner;
  G.sd[ENEMY].sup = CFG.drop.cost * 5;
  Object.assign(G.trucks[ENEMY], { st: 'lost', path: [], replacedIn: CFG.truck.replaceSeconds });
  learner.pass(60);
  assert.equal(G.hold, 1);
  assert.equal(G.drops.length + G.crates.length, 0);
  assert.equal(G.sd[ENEMY].sup, CFG.drop.cost * 5);
});
test('a lesson stays learned when its result is lost again', () => {
  const learner = new Learner();
  Sim.sendTruck(learner.G, PLAYER, 1);
  learner.notice();
  Sim.recallTruck(learner.G, PLAYER);
  learner.notice();
  assert.ok(learner.learned.has('truck'));
});

const TROUBLES: Record<string, { during: Lesson; happen: (learner: Learner) => void }> = {
  'every squad is lost before the first order': {
    during: 'select',
    happen: ({ G }) => loseAll(G, 'inf'),
  },
  'every squad is lost on the way': {
    during: 'capture',
    happen: ({ G }) => loseAll(G, 'inf'),
  },
  'every squad is lost and there are no supplies': {
    during: 'capture',
    happen: ({ G }) => {
      loseAll(G, 'inf');
      G.sd[PLAYER].sup = 0;
    },
  },
  'the selection is dropped': {
    during: 'capture',
    happen: ({ situation }) => situation.selected.clear(),
  },
  'every squad retreats': {
    during: 'capture',
    happen: ({ G }) => G.units.filter(({ s }) => !s).forEach((u) => Sim.retreat(G, u)),
  },
  'only machine guns are left': {
    during: 'capture',
    happen: ({ G }) => {
      loseAll(G, 'inf');
      place(G, PLAYER, 'mg', headquarters[0]);
    },
  },
  'a drop costs the supplies for new infantry': {
    during: 'garrison',
    happen: ({ G }) => {
      G.sd[PLAYER].sup = CFG.drop.cost;
      Sim.recallTruck(G, PLAYER);
      assert.ok(Sim.callDrop(G, PLAYER, 0));
      loseAll(G, 'inf');
    },
  },
  'an enemy drop falls into the only sector left': {
    during: 'garrison',
    happen: ({ G }) => {
      Sim.recallTruck(G, PLAYER);
      own(G, ENEMY, 1);
      const { x, z } = Sim.field(G.map).sectors[0].depots[ENEMY];
      G.drops = [{ id: G.ids++, s: ENEMY, sector: 0, x, z, landsIn: CFG.drop.fallSeconds }];
    },
  },
  'the truck is recalled': {
    during: 'garrison',
    happen: ({ G }) => Sim.recallTruck(G, PLAYER),
  },
  'the truck is destroyed': {
    during: 'garrison',
    happen: ({ G }) =>
      Object.assign(G.trucks[PLAYER], {
        st: 'lost',
        path: [],
        replacedIn: CFG.truck.replaceSeconds,
      }),
  },
  'the truck is destroyed after a recall': {
    during: 'garrison',
    happen: ({ G }) =>
      Object.assign(G.trucks[PLAYER], {
        st: 'lost',
        sector: -1,
        path: [],
        replacedIn: CFG.truck.replaceSeconds,
      }),
  },
  'the sector of the truck falls': {
    during: 'garrison',
    happen: ({ G }) => own(G, ENEMY, 1),
  },
  'infantry is lost while the truck drives': {
    during: 'garrison',
    happen: ({ G }) => loseAll(G, 'inf'),
  },
  'the queue is full of tanks and no infantry is left': {
    during: 'garrison',
    happen: ({ G }) => {
      loseAll(G, 'inf');
      G.sd[PLAYER].q = Array.from({ length: CFG.popMax }, () => ({
        k: 'tank',
        t: CFG.U.tank.build,
      }));
    },
  },
  'the garrison is lost before the rally point is set': {
    during: 'rally',
    happen: ({ G }) => {
      G.garrisons = [];
    },
  },
  'the map covers the field': {
    during: 'garrison',
    happen: ({ situation }) => {
      situation.isCommandMapOpen = true;
    },
  },
};
for (const [trouble, { during, happen }] of Object.entries(TROUBLES))
  test(`nobody gets stuck when ${trouble}`, () => {
    const learner = new Learner();
    learner.follow(() => learner.lesson() === during);
    happen(learner);
    learner.follow();
  });
test('nobody gets stuck when the crate is looted', () => {
  const learner = new Learner();
  const { G } = learner;
  learner.follow(() => G.crates.length > 0);
  G.crates = [];
  learner.follow();
});
test('a truck that lost its duty is not waited for', () => {
  const learner = new Learner();
  learner.follow(() => learner.lesson() === 'garrison');
  Sim.recallTruck(learner.G, PLAYER);
  assert.match(learner.words(), /^Ketuk sektor 2 di peta untuk mengirim truk/);
});
test('a locked garrison asks to drive the enemy off, and the guide goes on when it opens', () => {
  const learner = new Learner();
  const { G } = learner;
  learner.follow(() => learner.lesson() === 'rally');
  G.hold = 1;
  const { x, z } = G.garrisons[0];
  const raider = place(G, ENEMY, 'mg', { x: x + CFG.garrison.lockMetres - 2, z });
  loseAll(G, 'inf');
  learner.pass(0.5);
  assert.equal(learner.words(), 'Usir musuh di dekat garnisunmu supaya terbuka lagi.');
  G.units = G.units.filter((u) => u !== raider);
  learner.pass(0.5);
  assert.match(learner.words(), /titik kumpul/);
});
test('eight squads without infantry end the wait, because nothing else can', () => {
  const learner = new Learner();
  const { G } = learner;
  learner.follow(() => learner.lesson() === 'garrison');
  loseAll(G, 'inf');
  for (let card = 0; card < CFG.popMax; card++) place(G, PLAYER, 'mg', headquarters[0]);
  own(G, PLAYER, 1);
  learner.pass(30);
  assert.equal(G.hold, 0);
  assert.match(learner.words(), /tanpa infanteri/);
});

test('a target out of view is reached by its card or by moving the camera', () => {
  const learner = new Learner();
  learner.situation.isTappable = () => false;
  assert.equal(learner.instruction().target.kind, 'squadCard');
  learner.obey(learner.instruction());
  learner.notice();
  assert.equal(learner.words(), 'Seret layar sampai titik yang ditunjuk panah terlihat.');
  assert.equal(learner.instruction().target.kind, 'strongpoint');
});
test('an open sector panel is used as it is, when its sector can be supplied', () => {
  const learner = new Learner();
  learner.G.sd[PLAYER].cap = 1;
  learner.notice();
  learner.situation.supplySector = 0;
  assert.equal(learner.instruction().target.kind, 'sendTruck');
  learner.situation.supplySector = BLUFF;
  assert.equal(learner.instruction().target.kind, 'sector');
});
test('every sentence is short and asks for one thing', () => {
  const said = new Set<string>();
  for (const { during, happen } of Object.values(TROUBLES)) {
    const learner = new Learner();
    learner.follow(() => learner.lesson() === during);
    happen(learner);
    learner.follow();
    learner.said.forEach((words) => said.add(words));
  }
  for (const words of said) {
    assert.ok(words.split(' ').length <= 11, words);
    assert.equal(words.split('. ').length, 1, words);
  }
});
test('the first strongpoint is on the bluff', () => {
  const learner = new Learner();
  learner.obey(learner.instruction());
  learner.notice();
  const { target } = learner.instruction();
  assert.ok('id' in target && bluffPoints.includes(target.id));
});

test('on the map, a crate to build leads straight out of it', () => {
  const G = Sim.newGame(5, 'easy', true);
  const { x, z } = Sim.field(G.map).sectors[1].depots[PLAYER];
  G.crates = [{ id: G.ids++, sector: 1, x, z, looted: 0, built: 0, con: false, waitsFor: -1 }];
  const { target } = instructionFor('garrison', {
    G,
    selected: new Set(),
    supplySector: -1,
    isShopOpen: false,
    isCommandMapOpen: true,
    isTappable: () => true,
  });
  assert.equal(target.kind, 'closeMap');
});
