# Letterbloom ✿

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/Barkie303/letterbloom/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/Barkie303/letterbloom/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

A cozy word-garden game: swipe words out of a 5×5 letter bed and every word you
find plants a flower in the garden below. Fill the bed with 12 flowers to
complete the season, or race the 90-second challenge for 120 petals.

## How to play

- **Swipe or type** — drag through neighbouring letters (diagonals count), or
  type a word and press Enter. Release, or hit **Plant word**, to bloom it.
- **Words become flowers** — each word plants a flower; longer words and rare
  letters (J, Q, X, Z…) earn more petals and grow bigger blooms. Rare-letter
  words grow orchids.
- **The pollination chain** — a word that starts with the last letter of your
  previous word keeps the chain alive and earns double petals. Three words in
  a row raise your combo multiplier (up to ×4).
- **Golden nature words** — words from nature (rain, leaf, bloom, fern,
  acorn…) bloom golden and pay half again. Collect them in the herbarium.
- **Bee hints & shuffles** — the bee glows a findable word (3 per garden);
  shuffle re-deals the bed (2 per garden).
- **Two modes** — Zen garden (no clock, bloom 12 flowers, then plant the next
  season) and the 90-second challenge (reach 120 petals).

## Run it

Static files, no build step, no network:

```sh
node serve.ts        # serves game/ on http://localhost:8080
```

or open `game/index.html` through any static server. `main.ts` is the make.fun
hand-in program: it copies `game/` and `screenshots/` to `/output` and writes
the dossier with the vendored library.

## Layout

- `game/index.html`, `game/style.css` — the page and its pastel garden UI
- `game/src/main.js` — game rules, swipe/typing input, scoring, modes, overlays
- `game/src/garden.js` — the living canvas garden (seasons, flowers, bees)
- `game/src/wordlist.js` — the dictionary (~6,000 forms) and nature words
- `game/src/random.js` — seeded randomness (a `?seed=` reproduces a garden)
- `game/src/audio.js` — synthesized pops and bloom arpeggios, no audio files
- `screenshots/` — cover, how-to-play, mid-game and end-of-season renders

MIT licensed. Built for the make.fun "Build a Word Game People Want to Play"
bounty.
