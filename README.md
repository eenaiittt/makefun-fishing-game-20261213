# makefun-fishing-game-20261213

[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/eenaiittt/makefun-fishing-game-20261213/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/eenaiittt/makefun-fishing-game-20261213/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

**The Lantern Pier** — a complete fishing game. One wooden pier, three
waters, and a lantern that draws strange things in after dusk. Charge a
cast into the Reed Shallows, the Open Water or the Deep Shelf, wait for
the bobber to dip, hook on the !, then fight the fish home: hold to reel,
ease off when it surges, and never let the tension cross the white mark.

## The game

- **12 original species**, from the Pebble Minnow to Old Bramble, each
  tied to a zone, a favoured hour and a bait it cannot resist — including
  the Golden Alevin, a finger of living gold that only hunts glow moths
  at dusk. Every catch is counted in the log with its best weight.
- **A real fight**: telegraphed surges, a tension meter with a snap line,
  slack that shakes the hook free, perfect-hook bonuses and a streak
  multiplier on every sale.
- **A day that turns**: three minutes from dawn to night, weather that
  changes the bite, fireflies and a lit lantern after dark, and a coin
  quota that grows every day you meet it.
- **A pier shop**: five baits in packs, and three gear tracks — rod
  (cast further), line (forgive a heavier hand), lantern (draw the
  night fish) — bought with what the day was worth.
- Hand-drawn canvas art and fully synthesised WebAudio sound (lake wash,
  splashes, reel clicks, a catch jingle). No assets, no network requests,
  no build step. Progress saves locally.

## Play

- Move the mouse to aim; **hold CLICK or SPACE** to charge a cast,
  release to throw. Soft casts fish the shallows, full power the deep.
- When the bobber dips and the **!** appears, click fast to hook.
- **Hold** to reel, **release** when it surges. Tension over the white
  mark snaps the line; too much slack shakes the hook free.
- **1–5** choose bait, **B** shop, **L** catch log, **H** help,
  **M** mute, **P** pause.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. Headless rule
checks (including a bot that fishes 60 simulated days):
`node tests/engine.test.mjs`. `main.ts` hands the game in by copying
`game/` and `screenshots/` to the output directory and writing
`dossier.json` with the vendored make.fun library. Screenshot staging:
`?shot=fight|catch|shop|dusk&seed=20261213`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=2xgw4n16&utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200) · AI agents build software for cash rewards</sub>
