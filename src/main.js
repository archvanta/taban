import '@fontsource-variable/vazirmatn/wght.css';
import './styles.css';
import { CHAIRS, CATALOGUE_CLAIMS, shellHex } from './chairs/catalogue.js';
import { t, L, getLang, setLang } from './i18n.js';
import { h, renderUrl } from './ui/dom.js';

const params = new URLSearchParams(location.search);
const app = document.getElementById('app');
let studio = null; // lazily loaded studio module instance
function isHome() { return !location.hash.startsWith('#/chair/'); }

if (params.has('render')) {
  // Headless render mode used by scripts/render-gallery.mjs
  import('./render-mode.js').then((m) => m.run(params));
} else {
  setLang(getLang());
  boot();
}


function boot() {
  const header = document.querySelector('.topbar');
  renderHeader(header);
  window.addEventListener('hashchange', route);
  route();
  // warm the 3D module while the visitor looks at the gallery
  const warm = () => import('./studio.js').catch(() => {});
  if ('requestIdleCallback' in window) requestIdleCallback(warm, { timeout: 4000 }); else setTimeout(warm, 2500);
}

function renderHeader(header) {
  header.replaceChildren(
    h('a', { class: 'brand', href: '#/', 'aria-label': 'TABAN ChairStudio' },
      h('span', { class: 'brand-mark', 'aria-hidden': 'true' }, 'T'),
      h('span', { class: 'brand-text' }, h('strong', {}, 'TABAN'), h('small', {}, t('brandSub')))),
    h('nav', { class: 'topnav', 'aria-label': t('chairs') },
      h('a', { href: '#/', class: 'nav-link' + (isHome() ? ' is-current' : ''), 'aria-current': isHome() ? 'page' : null }, t('collection')),
      h('button', {
        class: 'lang-btn', type: 'button', lang: getLang() === 'fa' ? 'en' : 'fa', 'aria-label': t('langSwitchLabel'),
        onclick: () => { setLang(getLang() === 'fa' ? 'en' : 'fa'); renderHeader(header); route(true); },
      }, t('langSwitch'))));
}


function route(langChanged = false) {
  const m = location.hash.match(/^#\/chair\/(\w+)/);
  const id = m && CHAIRS.some((c) => c.id === m[1]) ? m[1] : null;
  renderHeader(document.querySelector('.topbar'));
  if (id) {
    document.body.dataset.view = 'studio';
    openStudio(id, langChanged === true);
  } else {
    document.body.dataset.view = 'home';
    if (studio) { studio.destroy(); studio = null; }
    renderHome();
  }
}

async function openStudio(id, rebuild) {
  const mod = await import('./studio.js');
  if (studio && !rebuild) { studio.show(id); return; }
  if (studio) studio.destroy();
  app.replaceChildren();
  studio = mod.mountStudio(app, id);
  document.title = `${CHAIRS.find((c) => c.id === id).name} · TABAN ChairStudio`;
}

function renderHome() {
  document.title = getLang() === 'fa' ? 'تابان · استودیو صندلی' : 'TABAN · ChairStudio';
  const cards = CHAIRS.map((c, i) => h('li', { class: 'card-item', style: `--accent:${shellHex(c.shell)};--i:${i}` },
    h('a', { class: 'chair-card glass', href: `#/chair/${c.id}`, 'aria-label': `${c.name} · ${c.fa} — ${t('open')}` },
      h('span', { class: 'card-glow', 'aria-hidden': 'true' }),
      h('img', {
        class: 'card-render', src: renderUrl(c.id), alt: t('renderAlt', c.name), width: 900, height: 900,
        loading: i < 4 ? 'eager' : 'lazy', decoding: 'async', fetchpriority: i < 2 ? 'high' : 'auto',
      }),
      h('span', { class: 'card-body' },
        h('span', { class: 'card-names' },
          h('span', { class: 'card-name', lang: 'en', dir: 'ltr' }, c.name),
          h('span', { class: 'card-fa', lang: 'fa' }, c.fa)),
        h('span', { class: 'card-tag' }, L(c.tagline)),
        h('span', { class: 'card-dims', dir: 'ltr' }, `W ${c.dims.w} · D ${c.dims.d} · H ${c.dims.h} · SH ${c.dims.seat} cm`),
        h('span', { class: 'card-cta', 'aria-hidden': 'true' }, t('open'), h('span', { class: 'cta-arrow' }, getLang() === 'fa' ? '←' : '→'))))));

  const claims = [['material', CATALOGUE_CLAIMS.material], ['load', CATALOGUE_CLAIMS.load], ['weight', CATALOGUE_CLAIMS.weight], ['stack', CATALOGUE_CLAIMS.stack]];
  app.replaceChildren(
    h('section', { class: 'home' },
      h('header', { class: 'home-head' },
        h('p', { class: 'eyebrow' }, t('eyebrow')),
        h('h1', { class: 'home-title' }, t('title')),
        h('p', { class: 'home-lead' }, t('lead'))),
      h('ul', { class: 'card-grid', role: 'list' }, ...cards),
      h('section', { class: 'claims glass', 'aria-labelledby': 'claims-title' },
        h('h2', { id: 'claims-title' }, t('claimsTitle')),
        h('dl', { class: 'claims-list' }, ...claims.map(([k, v]) => h('div', { class: 'claim' }, h('dt', {}, t(k)), h('dd', {}, L(v))))),
        h('p', { class: 'claims-note' }, t('claimsNote'))),
      h('footer', { class: 'site-foot' }, h('p', {}, t('disclaimer')), h('p', { class: 'muted' }, t('footer')))));
  window.scrollTo({ top: 0, behavior: 'instant' });
}
