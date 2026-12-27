# Audio lives in separate files, not inside index.html

The build has always been one self-contained `index.html` that opens from `file://`. Recorded music, effects and voices add up to 5 MB, and embedding them would make every visitor download all of it before the first screen. We ship audio as separate files next to `index.html`, loaded behind the Loading screen.

## Consequences

- `index.html` on its own still runs. When the audio files are missing, the game uses its synthesized sounds, so that path must stay working.
- Code, Three.js and graphics stay in the single file. Only audio leaves it.
