# AI_SHOT_005

A scripted 3D recreation of the 40.77 s vertical (9:16) game-ad shot "AI_SHOT_005", built with three.js and Vite.

The whole clip is a deterministic timeline: every object, the camera, the HUD counters and the overlay are pure functions of time, so the page can play it in real time, scrub to any moment, or render it frame by frame into a video.

## What it shows

1. **0 to 35.47 s, gameplay.** A top-down view of a desert map. A small king runs along a ring of fence posts around his hall, collects wood, and spends it to enclose more land: a nook by the wall, a ring around the sheep, a pen around the sawmill, and finally the rival's gold mine. Hungry villagers are fed and become sawmill workers, two helpers carry a wall round the rival's pen and then defeat him, rail tracks carry planks and gold to the hall, the hall is upgraded twice, and the camera pulls out to reveal a walled city at dusk. The three HUD counters (wood, meat, gold) follow the same values as the reference shot.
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
| `src/timeline.js` | Timing of every event, world layout, king path, HUD counter values |
| `src/camera-path.js` | Per-frame camera samples (see below) |
| `src/world.js` | Gameplay scene: ground, river, cliffs, fences, buildings, characters, city |
| `src/endcard.js` | End-card scene: sky, field, castle assembly, builder |
| `src/models.js` | Low-poly models built from primitives in code |
| `src/overlay.js` | 2D canvas layer: HUD, title lettering, legal line, bubbles, icons, effects |
| `src/audio.js` | Music and sound effects synthesised with the Web Audio API |
| `src/main.js` | Renderer, transport (play, pause, seek), keyboard and URL parameters |
| `scripts/capture.mjs` | Frame-by-frame capture to stills or MP4 |

## How the camera was matched

The camera is not keyed by hand. `src/camera-path.js` holds one sample per frame (30 per second) of five values: the ground point the camera looks at (x, z), the scale in pixels per world unit at that point, the yaw and the pitch. `cameraAt(t)` in `src/timeline.js` interpolates between samples.

- The field of view is 20.5 degrees. From about 2.1 s to the end of the gameplay the camera looks down at 41 degrees.
- The opening shot (0 to about 1.8 s) sits lower and closer, at about 32 degrees, and swings up to 41 degrees over the next third of a second.
- Positions of the fences, buildings and characters in `src/timeline.js` are world coordinates in the same frame, with the hall at the origin, so layout and camera were fitted together.

Only these numbers are stored. No image data from the reference is in the repository.

## Stand-ins and known differences

This is a recreation made from scratch, not a copy of the original footage.

- **Models are stand-ins.** Every model is built in code from simple primitives. Characters, sheep, buildings, rocks and cliffs have the right place, size and colour but far less detail than the original art, and they have no hand-made textures.
- **Animation is simpler.** Run, carry, chop and fight cycles are procedural. The original has squash and stretch, cloth and hit reactions that are only hinted at here.
- **Lighting is flatter.** There is one sun with soft shadows and a sky light. The original has baked shading and rim light on every model.
- **Effects are approximations.** Dust, sparkles, the golden light round the upgraded hall, the white flashes on new houses and the flying icons are drawn on a 2D layer and follow the timing and position of the originals, not their exact shapes.
- **City and cliffs.** The walled city has about thirty houses in three rings rather than the exact street plan, and the cliffs and waterfall are blocks.
- **End card.** The castle goes up in the same order and ends in the same place on screen, with a simpler stone surface, simpler rock pillars behind it and plainer grass.
- **Title lettering is typeset** in Noto Sans SC with drawn outlines, extrusion and shading. The stroke shapes differ from the original hand-drawn logo.
- **Audio is a stand-in.** The music and sound effects are newly synthesised and timed to the same events, at the same overall loudness. The melody and the individual sounds are not those of the original. There is no voice-over.
- **Timing.** Events were checked against the reference on exact frames and are mostly within two or three frames. Some fence posts and icons appear a few frames early or late.

No frames, crops, pixels or audio from the reference video are included in this repository.

## Credits

- [three.js](https://threejs.org/) (MIT)
- [Noto Sans SC](https://fonts.google.com/noto/specimen/Noto+Sans+SC) via `@fontsource/noto-sans-sc` (SIL Open Font License 1.1)
