# Ember Archive

![make.fun](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)
![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/aww17/ember-archive-deckbuilder-20261212/rank.svg)
![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/aww17/ember-archive-deckbuilder-20261212/reward.svg)

A complete, original roguelike deckbuilder for [make.fun](https://make.fun/c/best-roguelike-deckbuilder-game-20261212-1600).

You are a lantern-keeper climbing a burning library tower. Living books and ash spirits
guard its floors; you fight them with a deck of ember-spell cards, gathering relics and
better pages as you climb toward the Pyre Warden waiting at the top.

Everything — UI text, icons and sound — is original and generated in code. No external
assets, fonts, libraries or network requests: the game is static files under `game/`.

## How to Play

1. **Start** on the title screen with **Begin the Climb**.
2. **Climb the map.** Each floor is a branching room: Battle, Elite (harder, relic reward),
   Rest (heal or upgrade a card), Shop (spend gold) or Event (a choice). Paths reach a **Boss**
   at the top of the act. Clear it to advance to the next act — survive both to win.
3. **Fight** in turn-based combat. You have **Ember** (energy) each turn. Click a card to select
   it, then click an enemy for attacks (effects resolve immediately for untargeted cards).
   Enemies show their next move as an **intent** (`⚔ Attack 9`, `🛡 Guard`, `✦ Hex: Weak`).
   End your turn to let them act.
4. **Block** (`🛡`) absorbs damage and resets each turn. **Burn** (`🔥`) lingers and ticks at the
   enemy's turn. **Weak** cuts damage dealt by 25%, **Vulnerable** raises damage taken by 50%,
   **Frail** reduces Block gained, **Strength** adds flat damage.
5. **Rewards.** Winning a fight grants gold and a choice of one of three cards (or skip).
   Elites add relics. Relics are permanent passive effects shown as icons in the top bar.
6. **Deckbuilding.** Your starter deck is 10 cards; the card pool has 18+ distinct cards across
   attacks, skills and powers, in colored rarities (Starter / Common / Uncommon / Rare). Rest
   sites and the Ink Fountain upgrade cards (`+`); shops sell cards, relics, healing and card
   removal. HP, gold and deck persist across rooms.
7. **Death** ends the run; a **victory** screen plays when you topple the final boss.

## Controls

| Input | Action |
| --- | --- |
| Mouse / click | Select cards, choose targets, press buttons, pick map rooms |
| `1` – `9` | Select / play the matching hand card |
| `E` or `Space` | End turn |
| `M` | Toggle the tower map (view it mid-battle) |
| `Esc` | Close any overlay |
| Speaker icon | Mute / unmute (tiny synthesized WebAudio bleeps) |
| `?` | Open the help panel |

## Features

- Branching, generated tower map with non-crossing paths, visited/current/available states,
  and a boss at the top of each act.
- Full run loop: title → map → combat → card reward → rest / shop / event / elite → boss →
  victory or death → restart.
- Turn-based combat with energy, draw/discard/exhaust piles, block, and five statuses shown
  as chips; enemies telegraph intents above their HP bars.
- 29+cards (starter, common, uncommon, rare, plus a token) with rarity-colored frames,
  upgrade variants, and 10 relics with tooltips.
- Deterministic seeded RNG: the seed is shown on the title/end screens and every `?shot`
  scene is reproducible.
- Rich DOM/CSS rendering filling a fixed 1280x800 stage (scaled to any window) with a
  decorative ember backdrop; synthesized sound with a mute toggle.

## Project layout

```
game/index.html        static page + stylesheet link
game/src/main.js       boot, controller, input, flow
game/src/data.js       cards, relics, enemies, events
game/src/rng.js        seeded randomness
game/src/map.js        tower map generation
game/src/state.js      run state, deck, rewards, shop, rests
game/src/combat.js     turn-based combat rules
game/src/scenes.js     deterministic ?shot=1..4 scenes
game/src/ui.js         DOM rendering for every screen
game/src/audio.js      synthesized WebAudio bleeps
game/src/style.css     all visuals
```

Run locally with `node serve.ts` and open <http://localhost:8080>. Screenshot scenes are
reachable with `?shot=1` (combat), `?shot=2` (map), `?shot=3` (card reward), `?shot=4`
(boss fight); add `&seed=N` for a fixed seed.
