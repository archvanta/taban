# TABAN ChairStudio

نمایشگاه و پیکربندی‌کنندهٔ سه‌بعدی چهار صندلی پلیمری تابان: **Luca**، **Mesh**، **Lona** و **Felora**.
An interactive 3D gallery and configurator for four TABAN polymer chairs, built with Vite and Three.js.

Live: https://archvanta.github.io/taban/

## خلاصه (فارسی)

- صفحهٔ اول چهار رندر نشان می‌دهد که از همین مدل‌های سه‌بعدی ساخته شده‌اند (نه عکس کاتالوگ).
- هر صندلی را باز کنید: چرخش، زوم و جابه‌جایی با موس، لمس یا کیبورد؛ تغییر رنگ و پرداخت پوسته و نشیمن/پایه‌ها؛ ابعاد؛ نمای جداشده (نمایشی)؛ بازگشت به پیش‌فرض؛ خروجی PNG و GLB.
- پیش‌فرض همیشه پلیمر براق است: پوسته در رنگ کاتالوگ، نشیمن و پایه‌ها مشکی براق. این پیش‌فرض با بارگذاری، بارگذاری مجدد، تعویض صندلی و دکمهٔ «بازگشت به پیش‌فرض» برمی‌گردد.
- رابط فارسی و راست‌به‌چپ است؛ دکمهٔ زبان در سربرگ، رابط را انگلیسی می‌کند.
- مدل‌ها بازسازی تقریبی از عکس‌های کاتالوگ‌اند، نه فایل تولید. ادعاهای کاتالوگ (پلیمر، ۱۵۰ کیلوگرم، ۶ کیلوگرم، قابل چیدن) فقط به‌عنوان ادعای تولیدکننده نمایش داده می‌شوند.

## Run locally

Requires Node.js 20.19+ or 22.12+.

```bash
npm ci
npm run dev          # http://localhost:5173/
npm run build        # production build in dist/, base path /taban/
npm run preview      # serve dist/ at http://localhost:4173/taban/
```

Optional tooling (uses Playwright with an installed Chrome or Edge; set `PW_CHANNEL=msedge` or `chrome`):

```bash
npm run render:gallery   # regenerate public/renders/*.webp and og.jpg from the 3D models
npm run verify           # end-to-end checks against the production build (run npm run build first)
node scripts/inspect-models.mjs   # print each model's bounding box vs. catalogue dimensions
```

## Deploy

`.github/workflows/static.yml` runs on every push to `main` (and manually): `npm ci`, `npm run build`, then uploads `dist/` to GitHub Pages. In the repository settings, Pages must use **Source: GitHub Actions**. The site is built for the `/taban/` sub-path (`vite.config.js`); change `base` there if the repository is renamed.

## Project layout

| Path | What it is |
| --- | --- |
| `index.html` | Shell page (RTL, meta, header). |
| `src/main.js` | Boot, routing (`#/` gallery, `#/chair/<id>` studio), gallery page. |
| `src/studio.js` | Configurator UI: swatches, finishes, tools, exports, reset. |
| `src/chairs/catalogue.js` | Chair data, dimensions, palettes, finishes, catalogue claims. |
| `src/chairs/models.js` | Parametric geometry for each chair. |
| `src/geometry/shell.js` | Perforated-shell mesher (surface + 2D mask → thick shell with rounded edges) and lofted legs. |
| `src/geometry/sdf.js` | 2D signed-distance helpers used by the masks. |
| `src/viewer/*` | Three.js stage, materials, procedural studio lighting, geometry Web Worker. |
| `src/render-mode.js` | Transparent full-window render used by `render:gallery`. |
| `src/styles.css` | Liquid glass design system and responsive layout. |
| `public/renders/` | Gallery renders and social image, generated from the models. |
| `scripts/` | Gallery rendering, model inspection and end-to-end verification. |

## Provenance

- **3D models**: written from scratch in `src/chairs/models.js`. Outlines and openings were traced by eye from the catalogue photographs supplied in the handoff package; sizes are scaled to the catalogue dimensions. No manufacturer CAD or mesh file was used.
- **Lona**: the Neural4D preview in the handoff was used only as a visual reference. No model file from it was obtained or used.
- **Renders** in `public/renders/` are produced by `npm run render:gallery` from these models.
- **Font**: Vazirmatn (SIL Open Font License) via `@fontsource-variable/vazirmatn`.
- **Catalogue claims** (polymer, 150 kg load, 6 kg weight, stackable) are the maker's statements and are labelled as such; they have not been tested.

## Known geometric approximations

Bounding boxes match the catalogue to within about 1 cm (W × D × H):

| Chair | Catalogue (cm) | Model (cm) |
| --- | --- | --- |
| Luca | 51 × 52 × 82, seat 47 | 50.6 × 53.1 × 83.0 |
| Mesh | 45 × 51 × 87, seat 46 | 44.8 × 50.9 × 87.1 |
| Lona | 55 × 53 × 82, seat 46 | 54.8 × 52.0 × 82.9 |
| Felora | 59 × 60 × 83, seat 43 | 59.1 × 59.8 × 83.6 |

- Shell thickness, edge radii, leg sections and the seat/shell joints are estimated; they are not taken from drawings.
- Mesh: the openings are traced from one front photo, so their exact shapes and spacing are approximate.
- Felora: the ribbon pattern is a rule-based approximation of the fused-ribbon basket, not a hole-for-hole copy.
- Lona: the triangle openings and the back's wrap angle are estimated from photos taken at oblique angles.
- Luca: wing curl and back tilt are estimated.
- The exploded view is illustrative only. It does not show a verified assembly or real fixings.
- Materials are visual approximations of glossy, satin and matte polymer. "Clear" is a translucent preview, not a claim that the product is offered in clear.

## Testing performed

`npm run verify` against the production build served at `/taban/` (Edge via Playwright), desktop 1440×900 and mobile 390×844: 33 of 33 checks pass.

- Gallery shows four model renders, all four chairs on the first screen, no horizontal overflow.
- Every chair opens with glossy defaults (shell gloss, black gloss seat and legs).
- Swatch and finish changes reach the material; the selected swatch is marked; reset and chair switch restore the defaults.
- Keyboard orbit, zoom and pan on the canvas; view buttons; dimension labels; exploded view.
- GLB export file name follows the current configuration.
- No console errors or failed requests.
- Reduced motion disables auto-rotate; without WebGL the studio falls back to the model render.

Build size: about 1.3 MiB for `dist/` (the previous single `index.html` was 53 MiB).
