# World of War

Browser WW2 RTS prototype (Tarakan beach, 1945). Vanilla JS, no runtime dependencies (Playwright for tests only). `README.md` has the file map, controls, mechanics and roadmap.

## Build

- Use Bun for packages and scripts (`bun install`, `bun add`, `bun run`, `bunx`). The `baseline:*` scripts call `node` on purpose: Bun's float rounding differs from Chrome's, so exact sim comparison fails under it.
- Edit `src/`, then run `bun run build`. Root `index.html` is generated output and is committed: include the rebuilt file with every `src/` change.
- The build drops everything in `src/sim.js` from the first `if (typeof module` onward. Keep the Node export as the last statement.
- Source is inlined into `<script>` tags, so write a literal closing script tag as `<\/script>`.

## Architecture

- **Sim** (`src/sim.js`) holds the rules, pathfinding and AI. It runs in Node and the browser, so it stays free of DOM and Three.js.
- **View** (`src/game/*.js`) renders state `G` and issues orders through `Sim.*`.
- Sim reports one-off happenings by pushing to `G.ev`; `events()` in `05-fx.js` turns them into effects, sound and messages, then empties it. A new event kind needs a handler there.
- Sim is deterministic: use `rnd(G)` for randomness and `G.t` for time. `Math.random` and `performance.now` belong to the view.
- `G` is plain JSON, because `12-main.js` snapshots and restores it. Restore accepts only `G.v === 1`; bump both places when the state shape changes.
- All balance numbers go in `CFG`. `CFG.obst` and `CFG.cover` list half the map; the other half is mirrored from them.

### Shared scope in `src/game/`

Files are concatenated in filename order into one block:

- Top-level names must be unique across all files. Short ones are taken: `C` = `CFG`, `U` = `CFG.U`, `T` = `THREE`, `q` = active graphics tier, `V` = scratch vector. Grep before adding one.
- Code that runs at load can use only `const`/`let` from earlier files. Function bodies can use any file's.

### Conventions

- Side `0` = player, blue, south (`z+`). Side `1` = AI, red, north (`z-`).
- Units are metres and seconds. Angles are `atan2(dx, dz)`: `0` faces `z+`.
- Three.js is **r128** from a CDN global. Check APIs against r128; current docs differ (`outputEncoding`, `WebGLMultisampleRenderTarget`).
- UI text, comments and README are in Indonesian. Keep the existing dense style.

## Verify

- Sim or `CFG` change: run `bun run duel` and `bun run balance` before and after, in parallel (balance takes about 25 s), and compare. They print win-rate tables and have no pass/fail; `rusak` (NaN or out-of-bounds units) must be `0`.
- Refactor that must keep sim behaviour: `bun run baseline:sim` must report `Sama persis`. After an intended sim change, rerun it with `--update`, then retake the screenshots.
- View change: the build checks syntax only. Run `bun run baseline:visual` (about 5 min; add `gambar -g "low tank"` for one scene, `kontrol` for controls). Setup and notes: `tests/baseline/README.md`.
- Migration to React + React Three Fiber is in progress. Write migrated code in TypeScript. Compare every phase with `tests/baseline/`.

## Agent skills

Skills come from the `mattpocock-skills` plugin, enabled in `.claude/settings.json`.

### Issue tracker

GitHub Issues on `rachmizard/world-of-war`, via `gh`. See `docs/agents/issue-tracker.md`.

### Triage labels

The five default labels. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` and `docs/adr/` at the root, created when first needed. See `docs/agents/domain.md`.
