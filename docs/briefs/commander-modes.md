# Brief: commander modes

Status: confirmed on 29 December 2026. Terms are defined in `GLOSSARY.md`. Spec: #41.

## Job and audience

A casual strategy player, alone, on a phone or laptop, with 10 to 24 minutes. They want to win ground by planning supply as well as by fighting. Visitor mode: Operate.

## Outcome

The player picks an operation, reads the front line at a glance, keeps squads coming through garrisons, and knows why the match ended as it did.

## Modes

| | Territory | Offensive | Defence |
|---|---|---|---|
| Player | Either team | Attacker (America at Omaha) | Defender (Germany at Omaha) |
| Start | Two sectors each, the middle one neutral | Enemy holds all five | Player holds all five |
| Win | Hold all five, or more than the enemy at 20:00 | Take all five before time runs out | Still hold a sector when time runs out |
| Time | 20 minutes | 8 minutes, plus 4 per sector taken, 24 at most | Same clock, after 60 seconds of preparation |
| Draw | Equal sectors at 20:00 | None | None |

These replace the A, B, C points and the score. Offensive and Defence share one set of rules, so the computer must be able to attack and to defend.

## Map: Omaha Beach

About 60 × 180 m, five sectors from the sea inland. The layout is mirrored (ADR 0002).

| Sector | Place | Strongpoints |
|---|---|---|
| 1 | Beach | 2 |
| 2 | Sea wall | 2 |
| 3 | Bluff | 3 |
| 4 | Vierville village | 2 |
| 5 | Inland road, German headquarters | 2 |

- Only sectors on the front line can be taken. A sector falls when the attacker holds all its strongpoints.
- A captured strongpoint stays captured after the squads leave, until the enemy takes it.
- In Offensive and Defence a fallen sector stays with the attacker for the rest of the match. In Territory it can be retaken.
- In Offensive the attackers land at the waterline, behind sector 1. The player is always at the bottom of the screen.
- Strongpoints in a sector that no longer touches the front line go back to that sector's owner.
- Taking a strongpoint takes 12 seconds, up from 7.
- Each headquarters has two nests. Tanks and grenades destroy them. They replace the headquarters gun that cannot be silenced today.
- Each side may have 8 squads, up from 6.

## Supply and garrisons

1. **Truck.** One per side, free, not a squad. The player taps one of their own sectors, and the truck drives there, sets down a crate and drives home. It keeps serving that sector until the player changes it, and can be redirected or recalled. It turns back if the sector falls on the way. A destroyed truck is replaced after 45 seconds. It brings only crates, never supplies.
2. **Supply drop.** Costs supplies, arrives 10 seconds after the call, and can be called every 2 minutes. Only in the player's own sectors or on the front line. Both sides see the parachute.
3. **Crate.** Infantry beside a crate in an enemy sector loots it in 6 seconds for 60 supplies. With both sides beside it, nobody can build or loot. When a sector falls, its crate goes to the new owner.
4. **Garrison.** Infantry next to a crate builds one in 10 seconds. One per sector, only in own sectors.
5. **Locked.** An enemy within 15 m locks it.
6. **Lost.** Enemy infantry left alone there for 8 seconds, tank fire, or the fall of the sector destroys it.
7. **Rally point.** Set once, and all new squads arrive there. If it is locked or lost, they arrive at headquarters and the HUD says so.
8. **Retreat.** To the nearest of the open garrisons and headquarters. If that garrison locks on the way, the squad picks again.

The enemy follows the same rules. Difficulty changes only its income and its speed of thought. All numbers are starting values for the balance tests.

The player tried these rules in a prototype on 29 December 2026 and kept them (#38). In Offensive the attacker owns no sector at first, so the truck becomes useful once sector 1 has fallen.

## Screens

- **Pilih operasi**, new: three modes, each with its goal in one sentence, and the map. Only finished maps are listed.
- **Persiapan**: team, difficulty, guide. In Offensive and Defence the team is fixed, and the screen says why.
- **Match HUD**: the five sectors and the clock on top. Below, squads and one of three groups: Beli, Logistik, Perintah. From `full:` up, all groups stand side by side. On a narrow phone the 8 cards form two rows of four.
- **Peta komando**: a paper map drawn from the real battlefield, opened from the small map. The match goes on. A tap on a sector offers Truk, Droping or Titik kumpul. On Mudah, time slows while it is open.
- **Hasil**: the reason for the result, sectors held, garrisons built and lost, trucks lost, and a chart of the front line over the match.

Structure: the front line is the spine of the HUD, the small map and Peta komando, in the same order and direction. The paper, metal and yellow language stays. Three HUD mockups at 390 × 700, 844 × 390 and 1280 × 720 come before any HUD code, and the user picks one.

## Garrisons on the field

| Place | Form |
|---|---|
| Beach | Dugout in the sand under camouflage netting |
| Bluff | Timbered trench |
| Village | Ruined house with a radio |

Stages: crate, half built, open with the flag up, locked with the flag down, smoking rubble. Flag and equipment follow the team. The stage must also read in Ringan graphics and at the farthest zoom.

## Telling the player what to do

- One goal line stays on screen in all modes and names the next useful action, for example: "Rebut 2 titik di Tembok laut."
- Blocked orders give the reason and the way out: "Garnisun terkunci. Usir musuh di dekatnya."
- A headquarters under attack shows its nests as marks with their health. When an attack on it stalls, the goal line changes: "Markas dijaga 2 senapan mesin. Hancurkan dengan tank atau granat."
- The full guide runs in Territory: select a squad, take a strongpoint, send the truck, build a garrison, set the rally point. The enemy waits until the first garrison stands. Each step has one action, one arrow and one sentence.
- Offensive and Defence open with their goal and explain nests, the clock and the front line as each one first matters.
- Copy uses short, active sentences.

## States and ranges

- Squads 0–8, garrisons 0–5, sectors held 0–5, strongpoints in play 2–5.
- Truck: ready, on its way, returning, destroyed with a countdown.
- Supply drop: ready, too expensive, cooling down, falling.
- Rally point: headquarters, garrison, garrison locked.
- A match is saved on its own and can be continued after a reload.

## Boundaries

- Untouched: how squads move and fight, camera controls, sound, team strength.
- Out: multiplayer, other maps, manpower, ammunition and fuel as separate currencies, squads that act without orders.
- Wrong even if it looks good: a HUD that hides the battle on a phone, a match lost without a clear reason, or supply that feels like a chore.

## Constraints

- The size 60 × 88 is fixed in several places outside `CFG`, for example the fog of war canvas and shader. Map data must move out of the global `CFG` so that more maps can follow.
- The state shape changes, so `G.v` goes up. Screenshots and balance baselines are retaken.
- The balance tests must cover all three modes, with the computer in both roles.
- Equal bots finished the prototype in about 5 minutes on average, because the leading side sweeps the map. An even Territory match must last at least 10 minutes at the median. The first remedy to try is a pause of 45 seconds before the next sector opens.
- Supply must pay off: with the same bot on both sides, the side with supply wins at least 60% against the side without it.

## Order of work

One issue and one pull request per stage. Nothing is deployed until stage 2 is done, so the live game keeps the old mode until then.

0. Steady frame rate on real phones (#34).
1. Omaha map at 180 m, then a test on a real phone. If it is too slow, map size and squad limit are reconsidered (#36).
2. Territory, the new HUD, Pilih operasi, saved matches (#37).
3. Truck, garrisons, rally point, enemy supply, guide (#38).
4. Supply drop and Peta komando (#39).
5. Offensive and Defence, with nests and headquarters instructions (#40).

## Open

- Price of a supply drop: set by the balance tests.
- HUD layout: picked from the three mockups.
- Frame rate targets: set after the first phone measurement.
