# World of War

Browser WW2 RTS prototype (Omaha Beach, Normandy, 1944). TypeScript, Vite, React 19, Tailwind CSS 4, React Three Fiber, Zustand, Three.js 0.181. `README.md` has the file map, controls, mechanics and roadmap.

## Build

- Use Bun for packages and scripts (`bun install`, `bun add`, `bun run`, `bunx`). The `baseline:*` scripts call `node` on purpose: Bun's float rounding differs from Chrome's, so exact sim comparison fails under it.
- Edit `src/`, then run `bun run build`. Vite bundles everything except sound, Three.js included, into one root `index.html` that opens from `file://`. It is generated and committed: include the rebuilt file with every `src/` change.
- Vite does not check types. Run `bun run check` (`tsc`, strict) as well.
- Node runs `src/sim.ts` and the tests directly by stripping types: use erasable syntax only (no `enum`), and write the `.ts` extension in imports.

## Deploy

Cloudflare Workers static assets, no Worker script: `wrangler.jsonc` uploads `dist/` to `world-of-war.mizarlabs.tech`. `bun run deploy` publishes to production, so run it only when the user asks. The apex `mizarlabs.tech` serves another site; leave it alone.

## Architecture

- **Sim** (`src/sim.ts`) holds the rules, pathfinding and AI. It runs in Node and the browser, so it stays free of DOM and Three.js.
- **View** (`src/game/*.ts`) renders state `G` and issues orders through `Sim.*`.
- **UI** (`src/ui/*.tsx`) is React: HUD, guide and menus. It reads only the `ui` store (`state.ts`) and calls functions from `hud.ts`, `menu.ts`, `save.ts` and `tutorial.ts`. `hud()` copies what the HUD shows from `G` into the store about 7 times a second and after each order, so components never read `G`. A new HUD value goes into `HudView` and `hud()`.
- **Styling** is Tailwind classes in the JSX and in `src/index.html`. `src/ui/style.css` holds only the theme (`@theme`: colours, fonts, the breakpoints `row:` at 620px and `full:` at 1200px, `short:` for low screens such as a phone held sideways, and `desk:` for 1200px or wider that is not low) and the base look of `button`. Add a colour there when it has a meaning; use `[...]` values for one-offs. Write class names whole, never built from pieces, or Tailwind does not find them. In a template string, leave a space before `${`: Tailwind misses `size-[19px]${…}`. Element ids stay: tests and canvas code use them.
- **Match HUD** (`Hud.tsx`, layout "Peta di tepi" from `docs/mockups/hud-51/`): paper (`paper`, `print`) is for reading, metal (`board`, `metal`) is for pressing, and yellow (`go`) means only "selected" or "do this now". The map is the one exception: its sectors and the supplies below it are buttons on paper. Mine is a blue square, the enemy's a red diamond, nobody's a circle (`MARK` in `core.ts`), so nothing depends on colour alone.
  - Three layouts that exclude each other: upright (no prefix), `short:` for a phone held sideways, `desk:` for a laptop. Do not use `row:` or `full:` here; they belong to the menu.
  - `#rail` is the map on the right edge: clock, five sectors with the player at the bottom, supplies. A tap on a sector moves the camera there and a drag moves it freely. `drawMini()` draws the land, the front line and the squads behind the sector buttons. The front line has teeth on the map and on the field (`drawFrontLines()` in `overlay.ts`).
  - `#dock` holds eight cards in one row, always. It is 74px high upright and 66px sideways, and that height sets the canvas height through `--dk`. The row above it (`#orders`: orders, or buying while `app.isShopOpen`) floats, so it never resizes the canvas. On a laptop the dock floats too. A card may not get smaller than 43px on any screen (`eight cards fit a finger` in `controls.spec.ts`), so nothing may take width from that row.
  - A free card opens buying. With 8 squads there is none, so the supplies say "Regu penuh", and a tap there gives the reason.
  - Blocked buttons use `aria-disabled`, never `disabled`: a tap on one must still give the reason and the way out.
  - `fitBattle()` in `camera.ts` measures what the map and a floating dock cover. `look()` then puts `cam` in the middle of the open part, so the middle of the canvas is not where the camera looks. `besidePanels()` in `overlay.ts` moves squad plates out from under the HUD, and `WAY_OUT_OF` lists the panels that markers dodge.
  - `nextGoal()` in `goal.ts` writes the goal line. It needs only the sim, so `goal.test.ts` checks over whole matches that it never names something impossible. The guide takes its place while it runs.
  - `#supply` holds the orders of the supply truck for one sector (`app.supplySector`, `-1` when closed). A tap on a sector of the map opens it, `T` opens it for the player's sector nearest to the camera, and `T` again sends the truck. `Y` recalls it. It stands beside the map, and upright it stands above `#orders`, because a panel beside the map would cover the messages and the enemy. It closes after an order or a new selection.
  - A side has at most 8 squads (`CFG.popMax`); cards, number keys and the instance pools in `world.ts` follow that number, the card grid does not.
- **Menu** (`Menu.tsx`, `src/ui/menu/`): `ui.screen` says which screen is open, `open()` in `menu.ts` changes it, and `root` means the first screen of the current mode. Each screen has a camera station in `film.ts`, per team; `direct()` flies between them by writing `film.shot`, which `look()` obeys until `stopFilm()`. `stageScene()` places the squads the camera looks at. The menu keeps its subject right of the panel on a wide screen and above it on a tall one. Paper and metal mean the same as in the HUD, and the yellow plate marks the one item that Enter will press.
- **Operations** (`src/game/operations.ts`): `BATTLE_MODES` lists the modes that work, and Pilih operasi (`Operation.tsx`) shows one card for each. To add a mode, add its key to `BattleMode` and its entry there, only when it can be played. `ui.battleMode` holds the choice (`ui.mode` is something else: menu, play, pause or over). `begin()` does not read it yet, because Territory is the only mode. A stored mode that is not listed falls back to `FIRST_BATTLE_MODE`. `BATTLEFIELDS` names the maps for the player; the screen shows the one the view was built for.
- `back()` in `menu.ts` returns one step (`SCREEN_BEFORE`), for Kembali and `Esc`. Pilih operasi and Persiapan must fit a phone without scrolling, down to 568 x 320 sideways, also with the warning about a saved match (`fit every phone` in `controls.spec.ts`).
- **Scene** (`src/scene/Scene.tsx`) is React Three Fiber on the `#gl` canvas. It mounts the objects and groups that `world.ts` and `materials.ts` build, and its `Loop` calls `tick()` (`loop.ts`) once per frame: input, sim steps, effects, then `draw()`. R3F does not render by itself, because `draw()` runs all passes.
- Add a static object to a group in `world.ts` or mount it in `Scene.tsx`. Things that change every frame (soldiers, tracers, tanks) are updated in `fx.ts`, not through React state.
- Pixels cost the most, so passes draw less of them (`pipeline.ts`): on Sedang and Tinggi, `drawSmoke()` draws smoke, fire and flashes into a smaller target (`QS.smoke`) and tests them against the scene depth itself; the bloom and final passes blend it in. `drawReflection()` crops the mirror camera to the water in view, and `waterMask` opens the depth buffer only there, because craters all over the map hold water. From pixel ratio 2 up, Tinggi uses FXAA in place of MSAA: the models are so fine that MSAA shades each pixel several times, for a small gain on a dense screen: with FXAA, grass tips sparkle a little more. Very thin things in front of the half-size smoke fade into it.
- `merge()` in `world.ts` shares vertices that are equal to the bit, so the picture does not change. Three's own `mergeVertices` compares rounded values as strings, which is slow for this many. Cloth that bends uses `joinParts()`, which keeps corners separate so folds stay flat-shaded. `isInView()` leaves out men, tracks and wheels outside the view, with room for their shadow and reflection.
- Motion is code, not clips. `soldier.ts` poses every man from targets for feet and hands (two-bone IK) into one `InstancedMesh` per body part; blend weights such as `rn` (running) and `pr` (prone) live on `Soldier`. The step phase advances by distance, so feet do not slide. `tank.ts` puts the hull on springs and draws tracks and wheels as instances. `world()` in `fx.ts` tells both what each squad is doing. Sim knows nothing about any of it.
- The bluff rises 3 m (`bluffRise`), and the land north of it stays that high. Keep any slope under about 0.25: the flattest line of sight is 11°, and a steeper slope hides squads behind it. `look()` lifts the camera by `riseAt()`, and `direct()` lifts the menu stations the same way. `ground()` in `camera.ts` follows the pointer to the terrain itself, so orders land under the finger. Dragging the map and the view outline use `atHeight()`, a flat plane.
- Plants hold three versions in one index: near, far and shadow (`detailed()` in `world.ts`). `onBeforeRender` and `onBeforeShadow` choose the part to draw, so a plant never costs a second draw call. Reflections always use the far version. Props put their large parts first in the index, and only those cast shadows. The ground is cut into strips from south to north, which share their vertices and are culled one by one.
- `look()` in `camera.ts` places the camera. The tilt comes from the zoom (`tilt()`: 40° when close, 55° when far), and the shadow area is fitted to the ground in view. `cam` is the point looked at (`x`, `z`) and the height (`h`).
- `size()` in `camera.ts` sets the canvas size through R3F (`stageState`). Never call `ren.setSize` directly.
- Sound: `src/audio/*.mp3` are CC0 recordings. The build puts them next to `index.html` in `dist/` (`docs/adr/0001-audio-in-separate-files.md`), and they load after the first tap. Without them, as on `file://`, `noise()` synthesizes the main sounds: keep that path working. `audio.ts` picks takes by file name (`rifle0-1`), and `mix()` runs the loops and levels. It has its own `Rn`, because the visual tests seed `Math.random`. Add only CC0 files and list each one in `src/audio/README.md`.
- `#gl`, `#ov` and the SVG icons stay in `src/index.html`.
- Sim reports one-off happenings by pushing to `G.ev`; `events()` in `fx.ts` turns them into effects, sound and messages, then empties it. A new event kind needs a handler there.
- Sim is deterministic: use `rnd(G)` for randomness and `G.t` for time. `Math.random` and `performance.now` belong to the view.
- `G` is plain JSON, because `save.ts` stores and restores it. `fitsThisVersion()` in `save.ts` is the only version check, and it accepts only `G.v === 6` on the map the view was built for (`G.map === field.id`). When the state shape changes, or a map changes under the same id, bump `v` in `sim.ts` and in that function.
- `save.ts` keeps one match in `localStorage` under `wow.match`. It saves every 5 seconds of play, on pause, and when the page is hidden or closed. `ui.savedAt` is the match time of that save, or `null` when there is none. A match that ends or is discarded removes it. `snapshot()` and `restore()` also serve `window.claude.hot`, and an injected match wins over the stored one.
- All balance numbers go in `CFG`. No map data goes there.
- **Maps** (`src/maps.ts`) are data: size, headquarters, sectors with their strongpoints, sector names, obstacles, cover and roads. Omaha has one layout per sector (`beachAndInlandRoad`, `seaWallAndVillage`, `bluff`). Each lists the southern half; the other half is mirrored from it, and `northernKind` of the layout names the model there (a bunker on the sea wall is a house in the village). A `wreck` must stay a `wreck` on both sides, because only wrecks can be seen over. `sectorNames` are listed from the sea inland, and `sectorName()` in `core.ts` turns the list around for Germany. `G.map` names the map of the match. `Sim.field(id)` adds what is derived from it, once per map: half sizes, cover slots, walk grids and `strongpoints`, one flat list from south to north. `G.pt` has the same order.
- **Enemy** (`ai` and `strongpointPriority` in `sim.ts`): every squad gives each open strongpoint a score from `CFG.bot` and takes the best one, so squads split up without a stored plan. Tanks do not count as guards, because they cannot capture. `quietAndGuarded` sends surplus guards away: without it, a higher `guard` makes the enemy stand still, and most even matches run to 20:00. The same code plays the bots of `balance`, so a change there also changes the novice. `diff` holds only income and speed of thought.
- **Territory** (`contest`, `moveFront` and `judge` in `sim.ts`): `G.sectors[i].own` is stored, because an owner keeps a sector while its strongpoints change hands. A sector is open when one side can advance into it and its pause (`opensAt`, `CFG.sectorPauseSeconds`) is over. The strongpoints of a closed sector are reset to its owner in every step. `G.left` is the clock, which stands still while the guide holds the enemy back (`G.hold`). `captureBlock()` gives the reason why a side cannot take a strongpoint, and `wayOut()` in `overlay.ts` puts it into words. The bluff never becomes neutral again, so a draw needs a match in which nobody took it.
- **Supply** (`runSupply` in `sim.ts`): each side has one truck in `G.trucks`, which is not in `G.units`, so nothing counts or selects it. Its ids are `-1` and `-2`, so weapons aim at it like at a squad: use `Sim.target()` for anything that may be a truck, and `Sim.get()` for squads only. `truck.sector` is its standing duty; it stays when the truck is lost or the sector falls. `direct()` decides from that duty whether the truck drives out, turns back or waits. A truck at home is safe.
  - `G.crates` has no owner: a crate belongs to the owner of its sector. `depots` in `maps.ts` says where each side unloads.
  - `isSupplied()` answers whether a sector needs no crate. A garrison (#60, Build, lock and lose garrisons) must join that condition, and nothing else in the truck has to change.
  - `Sim.sendTruck()`, `recallTruck()` and `truckBlock()` work for both sides. The enemy does not use them yet (#62, The enemy supplies its front and raids yours).
  - `supplyModels.ts` holds the truck and the crate of each team, one mesh with vertex colours each, and `truck.ts` moves them as instances. A crate shows the model of the side that holds it now.
- Scenery of one part of Omaha goes in `src/game/scenery/`: `shore.ts` for the beach and the sea wall, `inland.ts` for the bluff, the village and the inland road. `inlandGround.ts` holds the shape and use of the ground there: the rise of the bluff, the trenches, and `landAt()` (turf, paving, wheat, ploughed soil), which the ground mesh carries as the vertex attribute `land`. Each gets the model tools from `world.ts` (`SceneryKit`) and returns parts in scenery coordinates, with the sea to the south. They import only the type of the kit from `world.ts`. `reseed()` gives each its own random numbers, so a change in one does not move the scenery of the other. `shoreModel()` in `shore.ts` picks the models of the beach and sea wall sectors by kind and place, and falls back to `M` in `world.ts`, which holds the models of `inlandModels()` too. Anything that looks solid and is not in `maps.ts` stands where nobody can walk: beyond `x` ±29 or in the sea past `z` 88. The landing craft, pontoon and tent follow this through `landingSite`. Things lower than about 0.35 m may lie anywhere.
- The view is built at load for one map, `field` in `core.ts`. Read every size and place from it, never write one by hand: scenery is placed from the edges (`halfWidth`, `halfDepth`), from a headquarters or from a sector. `sandEdge` is where the beach ends. The amount of grass, craters and stones grows with the length of the map (`scenerySets` in `world.ts`). Trees and bushes grow more slowly (`thinnedScenerySets`), because they cost the most triangles: a long map shows more of them at once. `groundReach` in `materials.ts` is how far the terrain goes past the centre. Choosing between maps in one page load would need the world rebuilt.

### Modules in `src/game/`

- Imports go one way, with no cycles: `operations` → `state` → `core` → `materials` → `scenery/` → `supplyModels` → `world` → `pipeline` → `audio` → `soldier` → `tank` → `truck` → `fx` → `camera` → `film` → `steps` → `overlay` → `autoGraphics` → `goal` → `hud` → `tutorial` → `input` → `menu` → `save` → `loop` → `src/ui`, `src/scene` → `main`. A module imports only from modules before it, because much of the code runs at load.
- State that several modules write lives in `app` (`state.ts`): `app.G`, `app.mode`, `app.sel` and so on. An imported `let` is read-only, so add a field to `app` or export a setter (`resize`, `clearStamps`). `app.mode`, `team`, `diff`, `muted`, `gset`, `tier` and `fps` are backed by the `ui` store: assigning one re-renders React.
- `app.touch` follows the last pointer used. A mouse and a finger have separate handlers in `input.ts`: left selects and right orders with a mouse, one tap does both by touch. Instructions that name the gesture are a `Txt` pair (`['Klik …', 'Ketuk …']`), and shortcut hints (`Cap.tsx`) show only for a mouse.
- `W`, `A`, `S`, `D` move the camera, so no order may use them. `B` opens buying. The browser must not react to touch during a match: `html` and `body` have `touch-action: none`, so a new element that scrolls needs `touch-pan-y`, and `input.ts` cancels `touchstart` outside buttons and `#menu`.
- `app.slots` holds the squad id per card. A squad keeps its card and number key until it is lost. Squads being built show in the free cards, first to arrive first.
- `status()` in `overlay.ts` says what a squad is doing, for its plate and its card. `say(…, bad)` marks a loss: red, larger, and shown longer. `markers` is where the marks of the strongpoints are drawn: they dodge plates and panels, and a tap on one means the strongpoint. A closed one is smaller and shows a lock. `keyTargets()` says which strongpoints `Z`, `X` and `C` mean: those of the open sector nearest to the camera, from left to right.
- Otomatis (`autoGraphics.ts`) walks one ladder: Tinggi, Sedang, Ringan, then lower resolutions on Ringan. It never climbs above `AUTO`, the first guess for the device.
  - Down: a tier that stays under about 48 fps for 4 s, or under 28 fps for 1 s. The resolution goes down only under 28 fps.
  - No gain: when Ringan is not faster than the tier it came from, the browser caps the frame rate (30 fps in a power-saving mode). The old tier comes back, and the cap is checked again after 2 minutes, then four times later each time.
  - Up: after 30 s of smooth or evenly paced frames, and never in a crowded fight. 60 fps on Ringan proves nothing about Sedang, because the browser stops at 60. So a step up is proven only by 30 s of crowded fighting, and a failed one makes the next wait four times longer.
  - `wow.auto` keeps a lower tier only after a failed step up or a minute of struggling, never after one short slow period. A step up that holds for 2 minutes replaces it.
- Short names: `C` = `CFG`, `U` = `CFG.U`, `T` = `THREE`, `q` = active graphics tier, `V` = scratch vector.

### Code style

- Write no code comments, in any file: no `//`, `/* */`, `{/* */}`, `<!-- -->`, JSDoc or section banners. The code explains itself:
  - Name things in whole words that carry the meaning and the unit (`secondsSinceShot`, not `gk`). The short names listed in this file stay.
  - Turn a condition or step that needs explaining into a named constant or function.
  - Give a magic number a name, or put it in `CFG` if it is a balance number.
- A reason the code cannot show (a browser bug, a pinned version, a trade-off) goes in this file or in `docs/adr/`.
- ESLint enforces this (`local/no-comments`). Comments older than the rule are counted per file in `eslint-suppressions.json`. When you change a function, move what its comments say into names, delete them, and run `bunx eslint . --prune-suppressions`. Never raise a count.
- Prettier and ESLint follow the Airbnb style: `.prettierrc.json` (100 columns, single quotes, trailing commas) and `eslint.config.mjs`. Before the build, run `bunx prettier --write <changed files>` and `bunx eslint <changed files>`; both must be clean. `bun run lint` checks everything in about 20 s.
- Airbnb rules that are off clash with the design here: `.ts` in imports (Node runs the source), exported `let` and changed properties of parameters (shared state in the view), and `++`, `continue`, `for…of` and bitwise operators (hot loops and the random generator). Fix the code before turning off another one.
- The `typescript` package stays on **6.x**, because `typescript-eslint` cannot use TypeScript 7. `tsc` comes from `@typescript/native`, which is 7.x.

### Conventions

- Side `0` = player, blue, south (`z+`). Side `1` = AI, red, north (`z-`).
- Team (`app.team`) changes looks only and never reaches the sim or `G`. `setTeam()` in `world.ts` dresses both sides and, for Germany, turns the scenery half around: `UU.uTurn` is `-1`, `hAt()` follows it, and anything placed by hand in the scenery or tied to north and south must too.
- Units are metres and seconds. Angles are `atan2(dx, dz)`: `0` faces `z+`.
- Three.js is pinned to **0.181.2** (bundled). Do not go to r182 or later without rewriting the soft shadows in `materials.ts`: they patch the shadow shader and read shadow depth packed as RGBA, which r182 changed.
- Colour management is off. Light and shader colours are linear; hex colours are converted by hand (`convertSRGBToLinear`). The last pass writes to the canvas and must output alpha 1.
- Reflection strength per material needs `envMap` set on the material: `envMapIntensity` does nothing for `scene.environment`.
- Code is in English: names, data keys, test names and output. Text that players see and the READMEs are in Indonesian.

## Verify

- Sim or `CFG` change: run `bun run duel` and `bun run balance` before and after, in parallel (balance takes about a minute on two cores), and compare. Rows of 24 matches can be 15 points off by chance; the two rows with a target (novice on Normal: 60 to 70% wins, even match: median of at least 10 minutes) have 192. A second argument shifts the seeds (`bun tests/balance.ts 24 9000000`): confirm a tuned number on seeds it was not tuned on. They print win-rate tables and have no pass/fail; `broken` (NaN or out-of-bounds units) must be `0`.
- Map or sim rule: `bun run test:sim` plays the public interface of the sim: maps on a second, shorter map, the rules of Territory on Omaha, the limit of 8 squads, the truck and crates for both sides, how the enemy attacks, defends and retakes, and the goal line.
- Refactor that must keep sim behaviour: `bun run baseline:sim` must report `Identical`. After an intended sim change, rerun it with `--update`, then retake the screenshots.
- View change: run `bun run baseline:visual` (about 12 min; add `scenes -g "low tank"` for one scene, `controls` for controls, `supply.spec` for the truck and crates, `graphics.spec` for Otomatis). Setup and notes: `tests/baseline/README.md`.
- **One browser test run at a time on the VPS**, across all agents and worktrees. It has 4 CPUs and no GPU, so Chrome draws WebGL on the CPU. Three parallel runs once pushed the load to 27 and slowed everything on the machine. Start every Playwright or `baseline:perf` run through the shared lock, in the background because it may wait its turn: `flock -o /tmp/wow-visual.lock bun run baseline:visual controls`. Never split a suite into parallel `playwright test` processes or raise `workers`. To save time, run only the scenes the change touches.
- Any refactor of rendering: compare with `tests/baseline/`. Update its screenshots only for an intended change.

## Agent skills

Skills come from the `mattpocock-skills` plugin, enabled in `.claude/settings.json`.

### Issue tracker

GitHub Issues on `rachmizard/world-of-war`, via `gh`. See `docs/agents/issue-tracker.md`.

### Triage labels

The five default labels. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` and `docs/adr/` at the root, created when first needed. See `docs/agents/domain.md`.
