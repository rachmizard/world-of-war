# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Casual strategy players who read Indonesian. They play alone against the computer, in one sitting, on a phone or a laptop. Both devices count equally.

## Product Purpose

A real-time strategy game in the browser about battles between America and Germany in 1944–45. The player is the commander: they order squads, move supplies and build garrisons. A match succeeds when the player can say why they won or lost.

## Positioning

Hell Let Loose puts front lines, supply and garrisons in the hands of a single soldier among many. World of War gives them to one commander, in a browser tab, in 30 minutes or less.

## Operating Context

- Players open a link. There is nothing to install and no account.
- On a phone they tap with one or two fingers, upright or sideways. On a laptop they use mouse and keyboard.
- Matches take about 7 minutes today. The planned modes take 10 to 24 minutes, never more than 30.

## Capabilities and Constraints

- Live today: one mode with three points and a score, on one map of 60 × 88 m, with a limit of 6 squads.
- On `main`, not live: the Omaha Beach map of 60 × 180 m with five sectors. The three points are the strongpoints of the bluff until Territory replaces them.
- Planned: Territory, Offensive and Defence on that map. See `docs/briefs/commander-modes.md`.
- Later: more maps, only from the war between America and Germany.
- Not planned in this work: multiplayer.
- Teams differ in looks, never in strength.
- The game is one `index.html` that also opens from `file://`. Only sound lives in separate files.
- Words with a fixed meaning are in `GLOSSARY.md`.
- Undecided: frame rate targets per device. No real phone has been measured yet.

## Brand Commitments

- Name: World of War.
- Player text is in Indonesian: short, direct, active sentences.
- The field briefing look of the HUD and menus stays: paper for reading, metal for pressing, yellow for "selected" or "do this now".

## Evidence on Hand

- Screenshots of the live game: `tests/baseline/screens/`.
- Balance tables: `tests/baseline/balance.txt` and `duel.txt`.
- There are no testimonials, player numbers or reviews. Do not invent any.

## Product Principles

1. The player commands squads directly. Automation carries supplies and never fights for them.
2. The screen says what to do next, in words a first-time player understands.
3. A blocked order explains the reason and the way out.
4. The enemy plays by the player's rules, supply included.
5. A steady frame rate comes before extra detail.

## Accessibility & Inclusion

- Ownership never depends on colour alone: blue square, red diamond, neutral circle.
- Menus work by keyboard, mouse and touch.
- The game respects the reduced motion setting.
