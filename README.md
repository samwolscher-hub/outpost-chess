# Outpost chess trainer

A chess learning app that runs Stockfish 19 in the browser. No build step and no server code.

Serve this folder with any static web server and open it:

    python3 -m http.server 8000

Opening index.html directly from disk does not work, because browsers block modules and workers there.

- `engine/` Stockfish.js 19.0.2, lite single-threaded build (npm `stockfish`)
- `vendor/` chess.js 1.4.0, Chessground 10.1.1
- `fonts/` Figtree and Outfit (SIL Open Font License)
- `data/` lessons, opening repertoire, opening names, puzzles
- `js/` one file per view, plus `engine.js` (UCI), `coach.js` (grading and explanations), `store.js` (progress)

`sw.js` keeps the whole app on the device so it works offline once opened over https (or on localhost). After changing any file, run `node tools/build-sw.mjs` so installed copies update.

Progress is stored in the browser. When published as a Claude artifact it is also saved to your account there, and "Ask Claude" appears.

`tools/check-content.mjs` checks every lesson and opening line with Stockfish. `import-lichess.mjs` builds the puzzle file from the Lichess database (CC0). `gen-puzzles.mjs` and `build-puzzles.mjs` can make one from Stockfish games instead.

Licence: GPL v3 (see engine/LICENSE-GPL3.txt), as Stockfish and Chessground require.
