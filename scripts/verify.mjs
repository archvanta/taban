// End-to-end check of the production build served at the GitHub Pages subpath.
// Usage: npm run build && npm run verify
import { preview } from 'vite';
import { chromium } from 'playwright';
import { readdir, stat, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const shots = fileURLToPath(new URL('../checks/', import.meta.url));
await mkdir(shots, { recursive: true });
const server = await preview({ root, preview: { port: 4173, strictPort: false }, logLevel: 'error' });
const base = server.resolvedUrls.local[0]; // ends with /taban/
const results = [];
const ok = (name, pass, info = '') => { results.push({ name, pass, info }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${info ? '  — ' + info : ''}`); };

async function dirSize(dir) {
  let total = 0;
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = dir + '/' + e.name;
    total += e.isDirectory() ? await dirSize(p) : (await stat(p)).size;
  }
  return total;
}

let browser;
for (const channel of [process.env.PW_CHANNEL, 'chrome', 'msedge', undefined]) {
  try { browser = await chromium.launch({ channel, args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); break; } catch { /* next */ }
}
try {
  ok('dist size', true, `${((await dirSize(root + 'dist')) / 1024 / 1024).toFixed(2)} MiB (was 53 MiB single HTML)`);

  for (const vp of [{ name: 'desktop', width: 1440, height: 900 }, { name: 'mobile', width: 390, height: 844, isMobile: true, hasTouch: true }]) {
    const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: vp.isMobile, hasTouch: vp.hasTouch });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('response', (r) => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });

    await page.goto(base);
    await page.waitForSelector('.chair-card');
    await page.waitForFunction(() => [...document.querySelectorAll('.card-render')].every((i) => i.complete && i.naturalWidth > 0));
    const imgs = await page.$$eval('.card-render', (els) => els.map((e) => e.getAttribute('src')));
    ok(`${vp.name}: gallery shows 4 model renders`, imgs.length === 4 && imgs.every((s) => /renders\/\w+\.webp$/.test(s)), imgs.join(', '));
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ok(`${vp.name}: no horizontal overflow on home`, overflow <= 0, `overflow ${overflow}px`);
    const cardsAboveFold = await page.$$eval('.chair-card', (els) => els.filter((e) => e.getBoundingClientRect().top < innerHeight).length);
    ok(`${vp.name}: all four chairs start on the first screen`, cardsAboveFold === 4, `${cardsAboveFold} cards start above the fold`);
    await page.screenshot({ path: `${shots}home-${vp.name}.png` });

    for (const id of ['luca', 'mesh', 'lona', 'felora']) {
      await page.goto(`${base}#/chair/${id}`);
      await page.waitForSelector('.stage-loading[hidden]', { state: 'attached', timeout: 90000 });
      const st = await page.$eval('.studio', (s) => ({ ...s.dataset, material: JSON.parse(s.dataset.material || '{}') }));
      ok(`${vp.name}: ${id} opens with glossy defaults`, st.chair === id && st.shellFinish === 'gloss' && st.baseFinish === 'gloss' && st.base === 'black' && st.material.shellFinish === 'gloss' && st.material.baseFinish === 'gloss' && st.material.base === '#121316', JSON.stringify(st.material));
      await page.screenshot({ path: `${shots}${id}-${vp.name}.png` });
    }

    // configure, switch chair, reset
    await page.goto(`${base}#/chair/luca`);
    await page.waitForSelector('.stage-loading[hidden]', { state: 'attached', timeout: 90000 });
    await page.click('.swatches .swatch[data-value="red"]');
    await page.click('.segmented .seg-btn[data-value="matte"]');
    let st = await page.$eval('.studio', (s) => ({ ...s.dataset, material: JSON.parse(s.dataset.material) }));
    ok(`${vp.name}: swatch + finish change the material`, st.shell === 'red' && st.material.shell === '#e2231f' && st.material.shellFinish === 'matte', JSON.stringify(st.material));
    const checked = await page.$eval('.swatch[data-value="red"]', (b) => b.getAttribute('aria-checked'));
    ok(`${vp.name}: selected swatch is marked`, checked === 'true');
    await page.click('.reset-btn');
    st = await page.$eval('.studio', (s) => ({ ...s.dataset, material: JSON.parse(s.dataset.material) }));
    ok(`${vp.name}: reset returns to glossy defaults`, st.shell === 'green' && st.shellFinish === 'gloss' && st.material.shellFinish === 'gloss' && st.baseFinish === 'gloss', JSON.stringify(st.material));
    await page.click('.swatches .swatch[data-value="sky"]');
    await page.click('.switch-link[href="#/chair/mesh"]');
    await page.waitForFunction(() => document.querySelector('.studio')?.dataset.chair === 'mesh');
    await page.waitForSelector('.stage-loading[hidden]', { state: 'attached', timeout: 90000 });
    st = await page.$eval('.studio', (s) => ({ ...s.dataset }));
    ok(`${vp.name}: switching chair restores glossy defaults`, st.shell === 'red' && st.shellFinish === 'gloss' && st.base === 'black');

    // keyboard on the canvas
    await page.focus('.stage-canvas');
    for (const k of ['ArrowRight', 'ArrowUp', '+', '-', 'Shift+ArrowLeft', '0']) await page.keyboard.press(k);
    await page.click('.tool-btn[data-view="side"]');
    await page.waitForTimeout(800);
    // dims + explode toggles
    const toggles = await page.$$('.toggle');
    await toggles[0].click(); await toggles[1].click();
    await page.waitForTimeout(900);
    const labels = await page.$$eval('.dim-label', (els) => els.filter((e) => e.offsetParent !== null).map((e) => e.textContent));
    ok(`${vp.name}: dimension labels`, labels.length === 4, labels.join(' | '));
    await page.screenshot({ path: `${shots}tools-${vp.name}.png` });
    // GLB export reflects the configuration
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('.exports .ghost-btn:nth-child(2)')]);
    ok(`${vp.name}: GLB export`, /TABAN-Mesh-red-gloss\.glb$/.test(dl.suggestedFilename()), dl.suggestedFilename());
    // back to collection
    await page.click('.back-link');
    await page.waitForSelector('.chair-card');
    ok(`${vp.name}: back link returns to the collection`, true);
    ok(`${vp.name}: no console errors or failed requests`, errors.length === 0, errors.slice(0, 5).join(' / '));
    await ctx.close();
  }

  // reduced motion
  const ctx = await browser.newContext({ reducedMotion: 'reduce', viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  await page.goto(`${base}#/chair/felora`);
  await page.waitForSelector('.stage-loading[hidden]', { state: 'attached', timeout: 90000 });
  const rotateDisabled = await page.$eval('.toggles .toggle:last-child', (b) => b.disabled);
  ok('reduced motion: auto-rotate disabled', rotateDisabled);
  await ctx.close();

  // no WebGL fallback
  const ctx2 = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await ctx2.addInitScript(() => { const orig = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { return /webgl/.test(t) ? null : orig.call(this, t, ...a); }; delete window.WebGL2RenderingContext; });
  const p2 = await ctx2.newPage();
  await p2.goto(`${base}#/chair/lona`);
  await p2.waitForSelector('.stage-fallback:not([hidden])', { timeout: 20000 });
  const fb = await p2.$eval('.stage-fallback', (i) => i.getAttribute('src'));
  ok('no-WebGL fallback shows the model render', /renders\/lona\.webp$/.test(fb), fb);
  await p2.screenshot({ path: `${shots}fallback.png` });
  await ctx2.close();
} finally {
  await browser.close();
  await new Promise((r) => server.httpServer.close(r));
}
const failed = results.filter((r) => !r.pass);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exitCode = failed.length ? 1 : 0;
