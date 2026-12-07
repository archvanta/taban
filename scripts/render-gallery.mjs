// Renders the gallery images from the project's own 3D models (glossy polymer defaults).
// Usage: npm run render:gallery   (needs Chrome, Edge or Playwright's Chromium)
// Output: public/renders/<id>.webp (transparent) and public/renders/og.jpg (social preview).
import { createServer } from 'vite';
import { chromium } from 'playwright';
import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { CHAIRS } from '../src/chairs/catalogue.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const out = fileURLToPath(new URL('../public/renders/', import.meta.url));
await mkdir(out, { recursive: true });

const server = await createServer({ root, server: { port: 5199, strictPort: false }, logLevel: 'error' });
await server.listen();
const url = server.resolvedUrls.local[0];

async function launch() {
  for (const channel of [process.env.PW_CHANNEL, 'chrome', 'msedge', undefined]) {
    try { return await chromium.launch({ channel, args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); } catch { /* try next */ }
  }
  throw new Error('No Chromium-based browser available for rendering');
}
const browser = await launch();
const SIZE = 1200;
const page = await browser.newPage({ viewport: { width: SIZE, height: SIZE }, deviceScaleFactor: 1 });
page.on('pageerror', (e) => console.error('page error:', e.message));
const tiles = [];
try {
  for (const c of CHAIRS) {
    await page.goto(`${url}?render=${c.id}&view=persp&pad=1.0`);
    await page.waitForFunction(() => window.__ready === true, null, { timeout: 120000 });
    const png = await page.screenshot({ omitBackground: true, type: 'png' });
    const img = sharp(png).resize(900, 900);
    await img.clone().webp({ quality: 86, alphaQuality: 90, effort: 6 }).toFile(out + c.id + '.webp');
    tiles.push(await img.clone().png().toBuffer());
    console.log('rendered', c.id);
  }
  // social preview
  const W = 1200, H = 630, T = 330;
  const bg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs>
    <radialGradient id="a" cx="20%" cy="10%" r="70%"><stop offset="0" stop-color="#e3f6d8"/><stop offset="1" stop-color="#eef1f5" stop-opacity="0"/></radialGradient>
    <radialGradient id="b" cx="90%" cy="40%" r="60%"><stop offset="0" stop-color="#ffe2d2"/><stop offset="1" stop-color="#eef1f5" stop-opacity="0"/></radialGradient>
    <linearGradient id="c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6f7f9"/><stop offset="1" stop-color="#e5e9ee"/></linearGradient></defs>
    <rect width="100%" height="100%" fill="url(#c)"/><rect width="100%" height="100%" fill="url(#a)"/><rect width="100%" height="100%" fill="url(#b)"/>
    <text x="60" y="92" font-family="Segoe UI, Arial, sans-serif" font-size="44" font-weight="700" letter-spacing="6" fill="#12161c">TABAN</text>
    <text x="60" y="132" font-family="Segoe UI, Arial, sans-serif" font-size="24" fill="#4a5260">ChairStudio · Luca · Mesh · Lona · Felora</text></svg>`);
  const small = await Promise.all(tiles.map((t) => sharp(t).resize(T, T).png().toBuffer()));
  await sharp(bg).composite(small.map((t, i) => ({ input: t, left: 20 + i * 290, top: H - T - 10 }))).jpeg({ quality: 84 }).toFile(out + 'og.jpg');
  console.log('rendered og.jpg');
} finally {
  await browser.close();
  await server.close();
}
