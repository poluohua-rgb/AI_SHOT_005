// Deterministic frame-by-frame capture of the animation into PNG/JPEG stills or an MP4.
//
//   npm run build && npm run capture                 -> out/recreation.mp4 (needs ffmpeg on PATH)
//   npm run capture -- --stills 4.5,17.5,39.5        -> out/still-<t>.png only
//
// Requires a local Chrome/Chromium. Set CHROME_PATH if it is not found automatically.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import puppeteer from 'puppeteer-core';

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : fallback;
};
const outDir = resolve(opt('out', 'out'));
const stills = opt('stills', null);
const port = Number(opt('port', 4173));
const fps = Number(opt('fps', 30));
const every = Number(opt('every', 1)); // capture every Nth frame only (quick previews, no video)
const until = Number(opt('until', Infinity)); // stop at this time in seconds

const chrome = process.env.CHROME_PATH || [
  '/usr/local/bin/google-chrome', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
].find((p) => existsSync(p));
if (!chrome) {
  console.error('Chrome not found. Set CHROME_PATH.');
  process.exit(1);
}
if (!existsSync(resolve('dist/index.html'))) {
  console.error('dist/ not found. Run "npm run build" first.');
  process.exit(1);
}

mkdirSync(outDir, { recursive: true });
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(port), '--strictPort'], { stdio: 'ignore' });
const stopServer = () => server.kill();
process.on('exit', stopServer);

const url = `http://127.0.0.1:${port}/?capture=1`;
const waitForServer = async () => {
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch (e) {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('preview server did not start');
};

const dataUrlToBuffer = (d) => Buffer.from(d.slice(d.indexOf(',') + 1), 'base64');

await waitForServer();
const browser = await puppeteer.launch({
  executablePath: chrome,
  headless: true,
  args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'],
  defaultViewport: { width: 720, height: 1280, deviceScaleFactor: 1 },
  protocolTimeout: 600000,
});
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.error('[page error]', e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') console.error(`[page ${m.type()}]`, m.text());
  });
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction('window.__shot !== undefined');
  await page.evaluate('window.__shot.ready');
  const duration = await page.evaluate('window.__shot.duration');

  if (stills) {
    for (const s of stills.split(',')) {
      const t = Number(s);
      const d = await page.evaluate((tt) => window.__shot.frame(tt, 'image/png'), t);
      const file = resolve(outDir, `still-${t.toFixed(2)}.png`);
      writeFileSync(file, dataUrlToBuffer(d));
      console.log(file);
    }
  } else {
    const framesDir = resolve(outDir, 'frames');
    rmSync(framesDir, { recursive: true, force: true });
    mkdirSync(framesDir, { recursive: true });
    const total = Math.round(Math.min(duration, until) * fps);
    for (let i = 0; i < total; i += every) {
      const d = await page.evaluate((tt) => window.__shot.frame(tt, 'image/jpeg', 0.95), i / fps);
      writeFileSync(resolve(framesDir, `${String(i).padStart(5, '0')}.jpg`), dataUrlToBuffer(d));
      if (i % 150 === 0) console.log(`frame ${i}/${total}`);
    }
    if (every > 1 || until < duration) {
      console.log(framesDir);
      await browser.close();
      stopServer();
      process.exit(0);
    }
    const wav = await page.evaluate('window.__shot.wavBase64()');
    const wavFile = resolve(outDir, 'soundtrack.wav');
    if (wav) writeFileSync(wavFile, Buffer.from(wav, 'base64'));
    const mp4 = resolve(outDir, 'recreation.mp4');
    const ff = spawnSync('ffmpeg', [
      '-y', '-loglevel', 'error', '-framerate', String(fps), '-i', resolve(framesDir, '%05d.jpg'),
      ...(wav ? ['-i', wavFile] : []),
      '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', '-preset', 'medium',
      ...(wav ? ['-c:a', 'aac', '-b:a', '160k', '-shortest'] : []),
      '-movflags', '+faststart', mp4,
    ], { stdio: 'inherit' });
    if (ff.status === 0) console.log(mp4);
    else console.error('ffmpeg failed or is not installed; frames are in', framesDir);
  }
} finally {
  await browser.close();
  stopServer();
}
