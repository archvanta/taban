// ?render=<id>&view=<persp|front|side|back|top>&shell=<paletteId>&finish=<gloss|...>&base=<black|white>
// Full-window transparent canvas for scripted gallery renders and model checks.
import { chairById } from './chairs/catalogue.js';
import { createStage } from './viewer/stage.js';
import { defaultConfig } from './studio.js';
import { SHELL_PALETTE, BASE_PALETTE } from './chairs/catalogue.js';

export async function run(params) {
  document.body.dataset.view = 'render';
  document.documentElement.style.background = 'transparent';
  document.body.style.background = 'transparent';
  document.body.replaceChildren();
  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;inset:0;';
  document.body.append(host);
  const chair = chairById(params.get('render'));
  const stage = createStage(host, { preserve: true, detail: +(params.get('detail') || 1), maxPixelRatio: 1, fitPadding: +(params.get('pad') || 1.02) });
  const cfg = defaultConfig(chair);
  if (params.get('shell')) { const p = SHELL_PALETTE.find((s) => s.id === params.get('shell')); cfg.shell.id = p.id; cfg.shell.hex = p.hex; }
  if (params.get('finish')) cfg.shell.finish = params.get('finish');
  if (params.get('base')) { const p = BASE_PALETTE.find((s) => s.id === params.get('base')); cfg.base.id = p.id; cfg.base.hex = p.hex; }
  await stage.setChair(chair.id, cfg, chair.dims);
  stage.setView(params.get('view') || 'persp', false);
  if (params.get('dims')) stage.setDims(true);
  if (params.get('explode')) { stage.setExploded(true); }
  stage.controls.update();
  await new Promise((r) => setTimeout(r, 400));
  stage.renderNow();
  window.__stage = stage;
  window.__ready = true;
}
