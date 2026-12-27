# World of War

Browser WW2 RTS prototype (Tarakan beach, 1945). TypeScript, Vite, Three.js r128. `README.md` has the file map, controls, mechanics and roadmap.

## Build

- Use Bun for packages and scripts (`bun install`, `bun add`, `bun run`, `bunx`). The `baseline:*` scripts call `node` on purpose: Bun's float rounding differs from Chrome's, so exact sim comparison fails under it.
- Edit `src/`, then run `bun run build`. Vite bundles everything, Three.js included, into one root `index.html` that opens from `file://`. It is generated and committed: include the rebuilt file with every `src/` change.
- Vite does not check types. Run `bun run check` (`tsc`, strict) as well.
- Node runs `src/sim.ts` and the tests directly by stripping types: use erasable syntax only (no `enum`), and write the `.ts` extension in imports.

## Architecture

- **Sim** (`src/sim.ts`) holds the rules, pathfinding and AI. It runs in Node and the browser, so it stays free of DOM and Three.js.
- **View** (`src/game/*.ts`) renders state `G` and issues orders through `Sim.*`.
- Sim reports one-off happenings by pushing to `G.ev`; `events()` in `fx.ts` turns them into effects, sound and messages, then empties it. A new event kind needs a handler there.
- Sim is deterministic: use `rnd(G)` for randomness and `G.t` for time. `Math.random` and `performance.now` belong to the view.
- `G` is plain JSON, because `main.ts` snapshots and restores it. Restore accepts only `G.v === 1`; bump both places when the state shape changes.
- All balance numbers go in `CFG`. `CFG.obst` and `CFG.cover` list half the map; the other half is mirrored from them.

### Modules in `src/game/`

- Imports go one way, with no cycles: `core` → `materials` → `world` → `pipeline` → `audio` → `fx` → `camera` → `steps` → `overlay` → `hud` → `tutorial` → `input` → `menu` → `main`. A module imports only from modules before it, because much of the code runs at load.
- State that several modules write lives in `app` (`core.ts`): `app.G`, `app.mode`, `app.sel` and so on. An imported `let` is read-only, so add a field to `app` or export a setter (`resize`, `clearStamps`).
- Short names: `C` = `CFG`, `U` = `CFG.U`, `T` = `THREE`, `q` = active graphics tier, `V` = scratch vector.

### Conventions

- Side `0` = player, blue, south (`z+`). Side `1` = AI, red, north (`z-`).
- Units are metres and seconds. Angles are `atan2(dx, dz)`: `0` faces `z+`.
- Three.js is **r128** (`three@0.128.0`, bundled). Check APIs against r128; current docs differ (`outputEncoding`, `WebGLMultisampleRenderTarget`).
- UI text, comments and README are in Indonesian. Keep the existing dense style.

## Verify

- Sim or `CFG` change: run `bun run duel` and `bun run balance` before and after, in parallel (balance takes about 25 s), and compare. They print win-rate tables and have no pass/fail; `rusak` (NaN or out-of-bounds units) must be `0`.
- Refactor that must keep sim behaviour: `bun run baseline:sim` must report `Sama persis`. After an intended sim change, rerun it with `--update`, then retake the screenshots.
- View change: run `bun run baseline:visual` (about 5 min; add `gambar -g "low tank"` for one scene, `kontrol` for controls). Setup and notes: `tests/baseline/README.md`.
- Migration to React + React Three Fiber is in progress. Write migrated code in TypeScript. Compare every phase with `tests/baseline/`.

## Agent skills

Skills come from the `mattpocock-skills` plugin, enabled in `.claude/settings.json`.

### Issue tracker

GitHub Issues on `rachmizard/world-of-war`, via `gh`. See `docs/agents/issue-tracker.md`.

### Triage labels

The five default labels. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` and `docs/adr/` at the root, created when first needed. See `docs/agents/domain.md`.
