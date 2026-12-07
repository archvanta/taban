const STR = {
  fa: {
    brandSub: 'استودیو صندلی',
    collection: 'مجموعه',
    langSwitch: 'English',
    langSwitchLabel: 'Switch to English',
    eyebrow: 'مجموعهٔ پلیمری تابان',
    title: 'چهار صندلی، یک زبان فرم',
    lead: 'هر مدل را باز کنید تا آن را بچرخانید، از نزدیک ببینید و رنگ و پرداختش را انتخاب کنید.',
    open: 'باز کردن در استودیو',
    renderAlt: (n) => `رندر سه‌بعدی صندلی ${n} با پوستهٔ پلیمر براق`,
    claimsTitle: 'مشخصات کاتالوگ',
    claimsNote: 'طبق کاتالوگ تابان؛ در این سایت اندازه‌گیری یا آزموده نشده است.',
    material: 'متریال', load: 'حداکثر تحمل وزن', weight: 'وزن صندلی', stack: 'چیدمان',
    disclaimer: 'مدل‌ها بازسازی بصری از تصاویر کاتالوگ‌اند. ابعاد کلی از کاتالوگ است و انحناها و بخش‌های پنهان تخمینی‌اند؛ نقشهٔ تولید نیستند.',
    back: 'مجموعه',
    backLabel: 'بازگشت به مجموعه',
    chairs: 'صندلی‌ها',
    shellColor: 'رنگ پوسته', shellFinish: 'پرداخت پوسته',
    baseColor: 'رنگ نشیمن و پایه‌ها', baseColorFelora: 'رنگ پایه‌ها',
    baseFinish: 'پرداخت نشیمن و پایه‌ها', baseFinishFelora: 'پرداخت پایه‌ها',
    reset: 'بازگشت به پیش‌فرض', resetHint: 'پلیمر براق، رنگ کاتالوگ',
    views: 'نما', persp: 'سه‌رخ', front: 'روبه‌رو', side: 'جانبی', backView: 'پشت', top: 'بالا',
    zoomIn: 'بزرگ‌نمایی', zoomOut: 'کوچک‌نمایی',
    tools: 'ابزار', dims: 'ابعاد', explode: 'جدا کردن اجزا', rotate: 'چرخش خودکار',
    explodeNote: 'جداسازی نمایشی است؛ مونتاژ واقعی تأیید نشده.',
    export: 'خروجی', png: 'ذخیرهٔ تصویر', glb: 'دانلود GLB',
    exportNote: 'خروجی‌ها پیکربندی فعلی را نشان می‌دهند.',
    hint: 'کشیدن: چرخش · اسکرول یا دو انگشت: زوم · راست‌کلیک یا Shift+جهت‌ها: جابه‌جایی',
    canvasLabel: (n) => `نمای سه‌بعدی ${n}. با کلیدهای جهت بچرخانید و با + و − زوم کنید.`,
    loading: 'در حال ساخت مدل…',
    noWebgl: 'نمایش سه‌بعدی در این مرورگر در دسترس نیست. تصویر رندرشده نمایش داده می‌شود.',
    error: 'ساخت مدل ناموفق بود. صفحه را دوباره بارگذاری کنید.',
    selected: 'انتخاب‌شده',
    dimsUnit: 'سانتی‌متر',
    w: 'عرض', d: 'عمق', h: 'ارتفاع', seat: 'ارتفاع نشیمن',
    footer: 'تابان · استودیو صندلی. رندرها از مدل‌های سه‌بعدی همین سایت ساخته شده‌اند.',
  },
  en: {
    brandSub: 'ChairStudio',
    collection: 'Collection',
    langSwitch: 'فارسی',
    langSwitchLabel: 'نمایش فارسی',
    eyebrow: 'TABAN polymer collection',
    title: 'Four chairs, one moulded language',
    lead: 'Open a chair to rotate it, look closely and choose its colour and finish.',
    open: 'Open in studio',
    renderAlt: (n) => `3D render of the ${n} chair in glossy polymer`,
    claimsTitle: 'Catalogue specifications',
    claimsNote: 'As stated in the TABAN catalogue; not measured or tested for this site.',
    material: 'Material', load: 'Max. load', weight: 'Chair weight', stack: 'Storage',
    disclaimer: 'Models are visual reconstructions from catalogue photos. Overall dimensions follow the catalogue; curvature and hidden parts are estimated. Not manufacturing data.',
    back: 'Collection',
    backLabel: 'Back to the collection',
    chairs: 'Chairs',
    shellColor: 'Shell colour', shellFinish: 'Shell finish',
    baseColor: 'Seat & legs colour', baseColorFelora: 'Legs colour',
    baseFinish: 'Seat & legs finish', baseFinishFelora: 'Legs finish',
    reset: 'Reset to default', resetHint: 'Glossy polymer, catalogue colour',
    views: 'View', persp: '3/4', front: 'Front', side: 'Side', backView: 'Back', top: 'Top',
    zoomIn: 'Zoom in', zoomOut: 'Zoom out',
    tools: 'Tools', dims: 'Dimensions', explode: 'Separate parts', rotate: 'Auto-rotate',
    explodeNote: 'Illustrative separation; real assembly not verified.',
    export: 'Export', png: 'Save image', glb: 'Download GLB',
    exportNote: 'Exports reflect the current configuration.',
    hint: 'Drag to rotate · scroll or pinch to zoom · right-drag or Shift+arrows to pan',
    canvasLabel: (n) => `3D view of ${n}. Use the arrow keys to rotate and + / − to zoom.`,
    loading: 'Building model…',
    noWebgl: '3D view is not available in this browser. Showing the rendered image instead.',
    error: 'The model could not be built. Please reload the page.',
    selected: 'selected',
    dimsUnit: 'cm',
    w: 'Width', d: 'Depth', h: 'Height', seat: 'Seat height',
    footer: 'TABAN · ChairStudio. Renders are generated from this site’s own 3D models.',
  },
};

let lang = 'fa';
try { const saved = localStorage.getItem('taban-lang'); if (saved === 'en' || saved === 'fa') lang = saved; } catch { /* storage unavailable */ }

export const getLang = () => lang;
export function setLang(l) {
  lang = l;
  try { localStorage.setItem('taban-lang', l); } catch { /* ignore */ }
  document.documentElement.lang = l;
  document.documentElement.dir = l === 'fa' ? 'rtl' : 'ltr';
}
export const t = (k, ...a) => { const v = STR[lang][k]; return typeof v === 'function' ? v(...a) : v ?? k; };
/** Pick the language variant of a {fa, en} object. */
export const L = (o) => (o && typeof o === 'object' ? o[lang] ?? o.en : o);
export const num = (n) => (lang === 'fa' ? String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[d]) : String(n));
