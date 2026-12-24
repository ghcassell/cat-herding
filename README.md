# Herding Cats: The Great Meowgration

You are Biscuit, a sheepdog. There are no sheep. A silly epic in 12 levels, plus an endless mode, for browsers and TVs.

**Play:** open `dist/index.html`. It is one self-contained file and works offline.

**On a TV:** run `npm install` once, then `npm start`, and open the printed network address in the TV's browser (same Wi-Fi). Or upload `dist/index.html` to any web host. TVs start on low graphics; raise it in Options.

**On a slow device:** the game lowers its graphics by itself. If it still runs under 24 frames a second on the lowest setting, it says so and suggests a more capable device. You can carry on anyway.

| | Move | Bark (tap) | Laser (hold) | Pause |
|---|---|---|---|---|
| Keyboard | arrows or WASD | Space / Enter / J | Space / Enter / K | Esc |
| TV remote | D-pad | OK | hold OK, press again to stop | Back |
| Gamepad | left stick | A | B or right stick | Start |
| Mouse | click, then point | left click | right button | on-screen button |
| Touch | drag on the left | tap on the right | hold on the right | on-screen button |

Get behind cats to push them to The Box. Bark to scatter or bowl them. The laser lures them, until its battery runs out. Box several in quick succession for a clowder bonus. Up to four dogs can play together: set "Dogs" on the title screen.

## Development

`npm run build` bundles `src/` into `dist/index.html`. `npm test` has a bot play every level and fails if one becomes unbeatable. `npm run smoke` drives the built game in Chrome with every input device.

`sim.js` is the whole game with no graphics, `levels.js` is all the content, `stage.js` draws it, `main.js` is the menus and flow.
