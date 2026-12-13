# Emberfall Tactics

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/naipi11/tactics-game/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/naipi11/tactics-game/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)

At dusk the caldera lifts one last island of war. Four crystal heroes —
knight, archer, mage and cleric — hold the western rim of a 9×7 isometric
board; the ember host burns on the east. Take the high ground, shelter
behind crystal, and break them before the island falls. A full battle
runs five to ten minutes.

## How to play

- **Your turn:** click a hero, then a blue tile to move (the dotted line
  previews the path), then a red foe to strike. Hovering a foe shows the
  honest odds first — damage range and hit chance. Each hero may move
  once and act once, in either order of planning: move, then attack, use
  a skill, or **Wait**.
- **Skills** (gold pip = ready): the knight's Aegis Slam stuns, the
  archer's Piercing Volley reaches 4 tiles through cover, the mage's
  Ember Nova scorches a tile and everything beside it, and the cleric's
  Dawn Mend restores an ally. Skills cool down over 2–3 turns.
- **Terrain decides fights:** high ground adds +3 damage and +1 range for
  ranged units, crystal cover shaves 3 damage off every blow taken, and
  lava is simply not ground at all.
- **The ember host thinks:** it paths around the lava, focuses your
  wounded and fragile heroes, finishes killable targets, mends its own,
  and drops novas where two heroes stand close. Do not bunch up.
- **Keys:** Tab cycles ready heroes, Space waits, S arms a skill, Enter
  ends the turn, R restarts, M mutes.
- **Settlement:** wipe out the ember host to win. The grade (S/A/B/C)
  weighs turns taken against heroes still standing. Three difficulties
  field 3, 4 or 5 foes with scaled strength.

## Run it

Static files, no build step, no network: open `game/index.html` in a
desktop browser, or serve it:

```sh
node serve.ts        # http://localhost:8080
```

All art is drawn in code on a canvas — sky, island, tiles and both armies
— and every sound, from sword clashes to the caldera rumble, is
synthesised with WebAudio. There are no image, font or audio files.

## Layout

- `game/src/rules.js` — terrain, classes, movement reach, damage maths,
  victory grading and the ember battle-brain
- `game/src/render.js` — every pixel: dusk sky, floating island,
  isometric tiles, both armies, effects and banners
- `game/src/main.js` — battle flow, input, enemy turn, screenshot scenes
  (`?shot=cover|move|attack|victory`)
- `game/src/audio.js` — synthesised WebAudio sound
- `main.ts` — hand-in: stages `game/` + `screenshots/` and writes the dossier
- `serve.ts` — tiny static server for local play

MIT licensed; see `LICENSE`.
