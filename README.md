# Top-down island game

A small open-world game seen straight from above, in pixel art, that runs in the browser. Play it at https://ashwin.top/top-down-retro/

It is an original, unofficial game. The island, art, sounds, jobs and code were made for this project, and it uses nothing from any other game.

## What is different here

- **Darkness hides you.** Police see about 50 metres under a street lamp and about 12 in the dark. Turn off your headlights, or shoot out the lamps.
- **You can cut the island's power.** A switch by the docks blacks out every lamp and neon sign for a while.
- **People film you.** While someone is filming, the police know where you are. The clips also earn views, and views pay.

## Controls

| Key | Action |
|---|---|
| WASD, Shift | Walk or drive, sprint |
| Mouse | Aim, click to hit or shoot |
| Tab (hold) | Weapon wheel |
| E | Take or leave a car or boat, use things |
| T, Y | Open the phone, accept a job |
| M | Map |
| L | Headlights |
| Space, H | Handbrake or dive roll, horn |
| N, P | Sound, pause |

## Run it

```
npm install
npm run dev
npm run build
```

The build is one file, `dist/index.html`. The scripts in `test/` play the game by themselves in a headless browser: start `npx vite --port 5199`, then run `node test/deep.cjs`.

Drawn with [three.js](https://threejs.org) (MIT). Fonts are Barlow Condensed and Silkscreen (Open Font License).
