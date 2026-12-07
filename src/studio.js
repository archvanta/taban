import { CHAIRS, SHELL_PALETTE, BASE_PALETTE, FINISHES, CATALOGUE_CLAIMS, chairById, shellHex } from './chairs/catalogue.js';
import { createStage, webglAvailable, loadChairData } from './viewer/stage.js';
import { t, L, getLang } from './i18n.js';
import { h, renderUrl, download } from './ui/dom.js';

/** Every chair opens, reloads, switches and resets to glossy polymer in its catalogue colour. */
export function defaultConfig(chair) {
  return {
    shell: { id: chair.shell, hex: shellHex(chair.shell), finish: 'gloss' },
    base: { id: 'black', hex: BASE_PALETTE[0].hex, finish: 'gloss' },
  };
}

/** Accessible radio group with roving tabindex and arrow-key navigation. */
function radioGroup({ label, name, options, value, onChange, renderOption, className = '' }) {
  const id = 'rg-' + name;
  const group = h('div', { class: 'radio-group ' + className, role: 'radiogroup', 'aria-labelledby': id });
  const buttons = options.map((o) => {
    const b = renderOption(o);
    b.setAttribute('role', 'radio');
    b.dataset.value = o.id;
    b.addEventListener('click', () => select(o.id, true));
    return b;
  });
  function select(v, fire) {
    buttons.forEach((b) => {
      const on = b.dataset.value === v;
      b.setAttribute('aria-checked', String(on));
      b.tabIndex = on ? 0 : -1;
      b.classList.toggle('is-selected', on);
    });
    if (fire) onChange(v);
  }
  group.addEventListener('keydown', (e) => {
    const keys = ['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp', 'Home', 'End'];
    if (!keys.includes(e.key)) return;
    e.preventDefault();
    const i = buttons.indexOf(document.activeElement);
    const rtl = getComputedStyle(group).direction === 'rtl';
    let n = i;
    if (e.key === 'Home') n = 0; else if (e.key === 'End') n = buttons.length - 1;
    else {
      const fwd = e.key === 'ArrowDown' || e.key === (rtl ? 'ArrowLeft' : 'ArrowRight');
      n = (i + (fwd ? 1 : -1) + buttons.length) % buttons.length;
    }
    buttons[n].focus(); select(buttons[n].dataset.value, true);
  });
  group.append(...buttons);
  select(value, false);
  return { el: h('div', { class: 'field' }, h('h3', { class: 'field-label', id }, label), group), set: (v) => select(v, false) };
}

function toggle(label, onChange, pressed = false) {
  const b = h('button', { class: 'toggle', type: 'button', 'aria-pressed': String(pressed) },
    h('span', { class: 'toggle-dot', 'aria-hidden': 'true' }), label);
  b.addEventListener('click', () => { const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(on)); onChange(on); });
  return b;
}

const ICON = {
  plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  minus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"/></svg>',
  reset: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v4h4"/></svg>',
  image: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="14" rx="3"/><circle cx="9" cy="10" r="1.6"/><path d="M20 16l-5-5-8 8"/></svg>',
  cube: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M12 12l8-4.5M12 12v9M12 12L4 7.5"/></svg>',
};
const icon = (k) => { const s = h('span', { class: 'icon' }); s.innerHTML = ICON[k]; return s; };

export function mountStudio(root, initialId) {
  const hasGL = webglAvailable();
  const detail = window.matchMedia('(max-width: 720px)').matches ? 0.72 : 1;
  let chair = chairById(initialId);
  let config = defaultConfig(chair);
  let stage = null;
  const flags = { dims: false, explode: false, rotate: false };

  const stageHost = h('div', { class: 'stage', 'aria-busy': 'true' });
  const loading = h('div', { class: 'stage-loading', role: 'status', 'aria-live': 'polite' }, h('span', { class: 'spinner', 'aria-hidden': 'true' }), h('span', { class: 'loading-text' }, t('loading')));
  const fallbackImg = h('img', { class: 'stage-fallback', alt: '', hidden: true });
  const switcher = h('nav', { class: 'chair-switch glass', 'aria-label': t('chairs') });
  const viewBtns = ['persp', 'front', 'side', 'backView', 'top'].map((v) => h('button', {
    type: 'button', class: 'tool-btn', 'data-view': v,
    onclick: (e) => { stage?.setView(v === 'backView' ? 'back' : v); viewBtns.forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget))); },
    'aria-pressed': String(v === 'persp'),
  }, t(v)));
  const tools = h('div', { class: 'stage-tools glass', role: 'toolbar', 'aria-label': t('views') },
    h('div', { class: 'tool-group' }, ...viewBtns),
    h('span', { class: 'tool-sep', 'aria-hidden': 'true' }),
    h('div', { class: 'tool-group' },
      h('button', { type: 'button', class: 'tool-btn icon-btn', 'aria-label': t('zoomOut'), title: t('zoomOut'), onclick: () => stage?.zoom(1.2) }, icon('minus')),
      h('button', { type: 'button', class: 'tool-btn icon-btn', 'aria-label': t('zoomIn'), title: t('zoomIn'), onclick: () => stage?.zoom(0.83) }, icon('plus'))));
  const backLink = h('a', { class: 'back-link glass', href: '#/', 'aria-label': t('backLabel') }, h('span', { 'aria-hidden': 'true' }, getLang() === 'fa' ? '→' : '←'), t('back'));

  const stageWrap = h('div', { class: 'stage-wrap' },
    stageHost, fallbackImg, loading,
    h('div', { class: 'stage-top' }, backLink, switcher),
    tools,
    h('p', { class: 'stage-hint' }, t('hint')));

  const panel = h('aside', { class: 'panel glass', 'aria-label': getLang() === 'fa' ? 'پیکربندی' : 'Configurator' });
  const live = h('p', { class: 'sr-only', 'aria-live': 'polite' });
  const section = h('section', { class: 'studio' }, stageWrap, panel, live);
  root.append(section);

  function announce(msg) { live.textContent = ''; requestAnimationFrame(() => { live.textContent = msg; }); }

  function renderSwitcher() {
    switcher.replaceChildren(...CHAIRS.map((c) => h('a', {
      href: `#/chair/${c.id}`, class: 'switch-link' + (c.id === chair.id ? ' is-current' : ''),
      'aria-current': c.id === chair.id ? 'page' : null, style: `--accent:${shellHex(c.shell)}`, lang: 'en', dir: 'ltr',
    }, h('span', { class: 'switch-dot', 'aria-hidden': 'true' }), c.name)));
  }

  function applyConfig() {
    stage?.setConfig(config);
    section.style.setProperty('--accent', config.shell.hex);
    // machine-readable state for automated checks (scripts/verify.mjs)
    Object.assign(section.dataset, { chair: chair.id, shell: config.shell.id, shellFinish: config.shell.finish, base: config.base.id, baseFinish: config.base.finish });
    if (stage) section.dataset.material = JSON.stringify(stage.materialState());
  }

  let groups = {};
  function renderPanel() {
    const felora = chair.id === 'felora';
    const finishOpt = (o) => h('button', { type: 'button', class: 'seg-btn' }, h('span', { class: 'finish-chip finish-' + o.id, 'aria-hidden': 'true' }), L(o));
    groups.shellColor = radioGroup({
      label: t('shellColor'), name: 'shell-color', options: SHELL_PALETTE, value: config.shell.id, className: 'swatches',
      renderOption: (o) => h('button', { type: 'button', class: 'swatch', style: `--c:${o.hex}`, 'aria-label': L(o), title: L(o) }),
      onChange: (v) => { const p = SHELL_PALETTE.find((s) => s.id === v); config.shell.id = v; config.shell.hex = p.hex; applyConfig(); announce(`${t('shellColor')}: ${L(p)}`); updateResetState(); },
    });
    groups.shellFinish = radioGroup({
      label: t('shellFinish'), name: 'shell-finish', options: FINISHES, value: config.shell.finish, className: 'segmented',
      renderOption: finishOpt,
      onChange: (v) => { config.shell.finish = v; applyConfig(); announce(`${t('shellFinish')}: ${L(FINISHES.find((f) => f.id === v))}`); updateResetState(); },
    });
    groups.baseColor = radioGroup({
      label: felora ? t('baseColorFelora') : t('baseColor'), name: 'base-color', options: BASE_PALETTE, value: config.base.id, className: 'swatches',
      renderOption: (o) => h('button', { type: 'button', class: 'swatch', style: `--c:${o.hex}`, 'aria-label': L(o), title: L(o) }),
      onChange: (v) => { const p = BASE_PALETTE.find((s) => s.id === v); config.base.id = v; config.base.hex = p.hex; applyConfig(); announce(`${groups.baseColor.label}: ${L(p)}`); updateResetState(); },
    });
    groups.baseColor.label = felora ? t('baseColorFelora') : t('baseColor');
    groups.baseFinish = radioGroup({
      label: felora ? t('baseFinishFelora') : t('baseFinish'), name: 'base-finish', options: FINISHES.filter((f) => !f.shellOnly), value: config.base.finish, className: 'segmented',
      renderOption: finishOpt,
      onChange: (v) => { config.base.finish = v; applyConfig(); updateResetState(); },
    });
    const resetBtn = h('button', { type: 'button', class: 'reset-btn', onclick: reset }, icon('reset'), h('span', {}, h('strong', {}, t('reset')), h('small', {}, t('resetHint'))));
    groups.resetBtn = resetBtn;

    const dimsChips = h('dl', { class: 'dims' },
      ...[['w', chair.dims.w], ['d', chair.dims.d], ['h', chair.dims.h], ['seat', chair.dims.seat]].map(([k, v]) => h('div', { class: 'dim' }, h('dt', {}, t(k)), h('dd', { dir: 'ltr' }, `${v} cm`))));

    const toggles = h('div', { class: 'toggles' },
      toggle(t('dims'), (on) => { flags.dims = on; stage?.setDims(on); }, flags.dims),
      toggle(t('explode'), (on) => { flags.explode = on; stage?.setExploded(on); explodeNote.hidden = !on; }, flags.explode),
      toggle(t('rotate'), (on) => { flags.rotate = on; stage?.setAutoRotate(on); }, flags.rotate));
    const explodeNote = h('p', { class: 'note' }, t('explodeNote')); explodeNote.hidden = !flags.explode;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) toggles.lastChild.disabled = true;

    const exports = h('div', { class: 'exports' },
      h('button', { type: 'button', class: 'ghost-btn', disabled: !hasGL, onclick: async () => {
        const blob = await stage.snapshot('image/png'); download(blob, `TABAN-${chair.name}-${config.shell.id}-${config.shell.finish}.png`);
      } }, icon('image'), t('png')),
      h('button', { type: 'button', class: 'ghost-btn', disabled: !hasGL, onclick: async (e) => {
        const b = e.currentTarget; b.disabled = true;
        try { const blob = await stage.exportGLB(); download(blob, `TABAN-${chair.name}-${config.shell.id}-${config.shell.finish}.glb`); } finally { b.disabled = false; }
      } }, icon('cube'), t('glb')));

    panel.replaceChildren(
      h('header', { class: 'panel-head' },
        h('p', { class: 'eyebrow' }, t('eyebrow')),
        h('h1', { class: 'panel-title' }, h('span', { lang: 'en', dir: 'ltr', class: 'latin' }, chair.name), h('span', { class: 'panel-fa', lang: 'fa' }, chair.fa)),
        h('p', { class: 'panel-tag' }, L(chair.tagline)),
        dimsChips),
      h('div', { class: 'panel-section' }, groups.shellColor.el, groups.shellFinish.el),
      h('div', { class: 'panel-section' }, groups.baseColor.el, groups.baseFinish.el),
      resetBtn,
      h('div', { class: 'panel-section' }, h('h3', { class: 'field-label' }, t('tools')), toggles, explodeNote),
      h('div', { class: 'panel-section' }, h('h3', { class: 'field-label' }, t('export')), exports, h('p', { class: 'note' }, t('exportNote'))),
      h('div', { class: 'panel-section' },
        h('ul', { class: 'features' }, ...L(chair.notes).map((n) => h('li', {}, n))),
        h('dl', { class: 'claims-mini' }, ...['material', 'load', 'weight', 'stack'].map((k) => h('div', {}, h('dt', {}, t(k)), h('dd', {}, L(CATALOGUE_CLAIMS[k]))))),
        h('p', { class: 'note' }, t('claimsNote')),
        h('p', { class: 'note' }, t('disclaimer'))));
    updateResetState();
  }

  function isDefault() {
    const d = defaultConfig(chair);
    return d.shell.id === config.shell.id && d.shell.finish === config.shell.finish && d.base.id === config.base.id && d.base.finish === config.base.finish;
  }
  function updateResetState() { groups.resetBtn?.classList.toggle('is-dirty', !isDefault()); }

  function reset() {
    config = defaultConfig(chair);
    groups.shellColor.set(config.shell.id); groups.shellFinish.set(config.shell.finish);
    groups.baseColor.set(config.base.id); groups.baseFinish.set(config.base.finish);
    applyConfig(); updateResetState();
    announce(t('reset'));
  }

  async function loadChair(id) {
    chair = chairById(id);
    config = defaultConfig(chair);
    renderSwitcher(); renderPanel(); applyConfig();
    section.style.setProperty('--accent', config.shell.hex);
    stageHost.setAttribute('aria-label', t('canvasLabel', chair.name));
    if (!hasGL) {
      fallbackImg.hidden = false; fallbackImg.src = renderUrl(chair.id); fallbackImg.alt = t('renderAlt', chair.name);
      loading.querySelector('.loading-text').textContent = t('noWebgl'); loading.classList.add('is-static');
      stageHost.setAttribute('aria-busy', 'false');
      return;
    }
    loading.hidden = false; stageHost.setAttribute('aria-busy', 'true');
    try {
      const firstLoad = !stage.chair;
      await stage.setChair(id, config, chair.dims);
      if (chairById(id) !== chair) return; // superseded
      stage.setDims(flags.dims); stage.setExploded(flags.explode); applyConfig();
      stage.setView('persp', !firstLoad);
      viewBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === 'persp')));
      stage.renderer.domElement.setAttribute('aria-label', t('canvasLabel', chair.name));
    } catch (err) {
      console.error(err);
      loading.querySelector('.loading-text').textContent = t('error'); loading.classList.add('is-static');
      return;
    }
    loading.hidden = true; stageHost.setAttribute('aria-busy', 'false');
    // prefetch the other chairs in the background
    CHAIRS.filter((c) => c.id !== id).forEach((c, i) => setTimeout(() => loadChairData(c.id, detail).catch(() => {}), 600 + i * 400));
  }

  if (hasGL) {
    stage = createStage(stageHost, { detail });
  }
  loadChair(initialId);

  return {
    show(id) { if (id !== chair.id) loadChair(id); },
    destroy() { stage?.dispose(); section.remove(); },
  };
}
