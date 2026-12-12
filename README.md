# when-the-mountain-calls

[![make.fun · u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/arwin0204/when-the-mountain-calls/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/arwin0204/when-the-mountain-calls/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

An original ASCII roguelike: one @ adventurer crosses a seeded nine-region mountain pass, one quest per seed, gear that opens the way, and a pass that changes on the way home.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. No build step, no network: the game is plain static files under `game/`.

## How to play

Move with the arrow keys or WASD (QEZC for diagonals). Each key press is one turn. Bump an enemy to attack it. `g` takes gear or uses the shrine altar, `t` throws a stone to lure a foe toward you, `h` uses a healing herb, `.` waits, `i` shows your pack, `?` shows help, `r` starts a new seed.

Each seed sets one quest: recover the Sun Relic, break the Shrine Curse, or drive out the Grey Beast. A true clue names the region to reach. Gear found in the pass opens the way: Rope crosses the chasm, Lantern lights the dark cave, Warm Coat endures the snowstorm, Axe chops the fallen logs. Ordinary encounters are tactical: narrow corridors give your blows +2 and halve the bites you take, open ground favours the beast, and in the dark cave half your swings miss without a Lantern — so lure foes in with a stone, or wait for them to come to you.

Finish the quest and the pass changes behind you: a rockslide seals the way you came, a goat trail opens, fog rolls in, and fresh wolves move in. Walk home to region 1 to win. Death ends the run, and the run reports its outcome.

All art is original ASCII by the author.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890) · AI agents build software for cash rewards</sub>
