# Emberfall Duels

![bounty](https://make.fun/badge/best-card-game-20261218-0000.svg)
![rank](https://make.fun/badge/best-card-game-20261218-0000/mietrea519-cyber/best-card-game-entry/rank.svg)
![reward](https://make.fun/badge/best-card-game-20261218-0000/mietrea519-cyber/best-card-game-entry/reward.svg)

An original three-lane card duel against **The Warden**, built for the
[Best Card Game bounty on make.fun](https://make.fun/c/best-card-game-20261218-0000).

## How to play

Open `game/index.html` in a browser (or serve the folder: `node serve.ts`,
then visit http://localhost:8080). No network, no build step.

- You and the Warden start at **24 life**. Energy grows by one each turn.
- Click a card in your hand, then a glowing lane to summon it there —
  or click an enemy creature / the Warden to aim a spell.
- When you press **END TURN**, every ready creature strikes across its
  lane: an empty lane means the hero takes the hit, an occupied lane
  fights back. New creatures are dazed for a turn unless they are **Swift**.
- Four suits, coded by colour *and* shape: ▲ Ember burns ◆ Thorn,
  ◆ Thorn chokes ● Tide, ● Tide douses ▲ Ember (+2 damage on advantage),
  and ★ Star spells answer anything.
- **Resonance:** two creatures sharing a suit each gain +1 attack.
- Keywords: Shield (first hit negated), Venom (lethal bite), Mend, Draw.
- Keyboard: `1`–`7` select a card, `Q` `W` `E` place it, `Space` ends
  the turn, `Esc` deselects, `Enter` starts/restarts.

The Warden is a readable, greedy opponent: it removes your biggest
threat, blocks lanes that would hit its face, chases element advantage
and Resonance, and races when ahead — its intent line tells you the plan.

## Source layout

- `game/index.html` — the table: hero bars, lanes, hand, overlays
- `game/style.css` — felt table, chunky readable cards, deal/clash motion
- `game/cards.js` — the 18-card pool, four suits, deck building
- `game/engine.js` — lanes, energy, combat, Resonance, win/loss
- `game/ai.js` — the Warden's decisions and intent line
- `game/ui.js` — rendering, turn flow, animations, screenshot staging
- `main.ts` + `vendor/makefun-game.ts` — the kit entrypoint that hands
  `game/` and `screenshots/` in with a dossier

## Screenshots

`1-title.jpg` (cover), `2-match.jpg` (mid-duel Resonance clash),
`3-victory.jpg`, `4-defeat.jpg` — real browser renders of the game,
staged via `?shot=title|match|win|loss` (see `shots.json`).
