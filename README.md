# AI_SHOT_005

A scripted 3D recreation of the 40.77 s vertical (9:16) game-ad shot "AI_SHOT_005", built with three.js and Vite.

The whole clip is a deterministic timeline: every object, the camera, the HUD counters and the overlay are pure functions of time, so the page can play it in real time, scrub to any moment, or render it frame by frame into a video.

## What it shows

1. **0 to 35.47 s, gameplay.** A top-down view of a desert map. A small king runs along a ring of fence posts around his hall, collects wood, and spends it to enclose more land: a nook by the wall, a ring around the sheep, a pen around the sawmill, and finally the rival's gold mine. Hungry villagers are fed and become sawmill workers, soldiers defeat the rival, rail tracks carry planks and gold to the hall, the hall is upgraded twice, and the camera pulls out to reveal a walled city at dusk. The three HUD counters (wood, meat, gold) follow the same values as the reference shot.
2. **35.47 to 40.77 s, end card.** A castle is assembled piece by piece on a grass field while a builder hammers, a crown emblem lands on the gable, and the 奔奔王国 title drops in letter by letter.

## Run it

Requires Node.js 18 or newer.

```bash
npm install
npm run dev       # http://127.0.0.1:5173
```

Press the play button (browsers need a click before they allow sound).

Production build:

```bash
npm run build
npm run preview   # http://127.0.0.1:4173
```

### Controls

| Input | Action |
| --- | --- |
| Space | Play or pause |
| Left / Right | Jump 1 s |
| Shift + Left / Right | Step one frame (1/30 s) |
| R | Restart |
| Slider | Scrub |
| Sound button | Mute or unmute |

### URL parameters

| Parameter | Effect |
| --- | --- |
| `?t=17.5` | Open frozen on that time |
| `?autoplay` | Start playing immediately (sound may stay blocked until a click) |
| `?mute` | Start muted |
| `?capture` | Hide the controls (used by the capture script) |

## Render it to a video

```bash
npm run build
npm run capture                          # out/recreation.mp4 (720x1280, 30 fps, with sound)
npm run capture -- --stills 4.5,17.5,39.5   # out/still-<t>.png only
```

The capture script drives a local Chrome or Chromium headlessly, steps through all 1223 frames, exports the synthesised soundtrack as a WAV, and encodes with `ffmpeg` (must be on `PATH`). Set `CHROME_PATH` if Chrome is not found automatically.

## Project layout

| File | Purpose |
| --- | --- |
| `src/timeline.js` | Timing of every event, world layout, king path, camera keys, HUD counter values |
| `src/world.js` | Gameplay scene: ground, river, cliffs, fences, buildings, characters, city |
| `src/endcard.js` | End-card scene: sky, field, castle assembly, builder |
| `src/models.js` | Low-poly models built from primitives in code |
| `src/overlay.js` | 2D canvas layer: HUD, title lettering, legal line, bubbles, icons, effects |
| `src/audio.js` | Music and sound effects synthesised with the Web Audio API |
| `src/main.js` | Renderer, transport (play, pause, seek), keyboard and URL parameters |
| `scripts/capture.mjs` | Frame-by-frame capture to stills or MP4 |

## Stand-ins and known differences

This is a recreation made from scratch, not a copy of the original footage.

- **Models and animation are stand-ins.** Every model is built in code from simple primitives, so characters, buildings and terrain are simpler than the original art, and the lighting is flatter.
- **Audio is a stand-in.** The music and sound effects are newly synthesised and timed to the same events. There is no voice-over.
- **Title lettering is typeset** in Noto Sans SC with drawn outlines and shading rather than the original hand-drawn logo.
- **Camera, layout and timing are matched by eye** against the reference, so framing can be off by a small amount in places and event times are accurate to roughly 0.2 s.
- Fence choreography, particle effects, the city and the cliffs are simplified.

No frames, crops, pixels or audio from the reference video are included in this repository.

## Credits

- [three.js](https://threejs.org/) (MIT)
- [Noto Sans SC](https://fonts.google.com/noto/specimen/Noto+Sans+SC) via `@fontsource/noto-sans-sc` (SIL Open Font License 1.1)
