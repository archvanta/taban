// Catalogue data, taken from the supplied TABAN catalogue screenshots.
// Dimensions in centimetres: W, D, H (overall), seat height.

/** Shell colour swatches shown on the catalogue cards (approximate sRGB picks). */
export const SHELL_PALETTE = [
  { id: 'blush', hex: '#f3c3c0', fa: 'صورتی ملایم', en: 'Blush' },
  { id: 'amber', hex: '#e0661f', fa: 'نارنجی', en: 'Orange' },
  { id: 'magenta', hex: '#e03fb8', fa: 'سرخابی', en: 'Magenta' },
  { id: 'black', hex: '#15161a', fa: 'مشکی', en: 'Black' },
  { id: 'red', hex: '#e2231f', fa: 'قرمز', en: 'Red' },
  { id: 'sky', hex: '#1592e6', fa: 'آبی', en: 'Blue' },
  { id: 'grey', hex: '#8d8f93', fa: 'خاکستری', en: 'Grey' },
  { id: 'green', hex: '#5cc42a', fa: 'سبز', en: 'Green' },
  { id: 'yellow', hex: '#f4c315', fa: 'زرد', en: 'Yellow' },
  { id: 'white', hex: '#f2f2ee', fa: 'سفید', en: 'White' },
];

/** Leg / seat colours offered in the catalogue. */
export const BASE_PALETTE = [
  { id: 'black', hex: '#121316', fa: 'مشکی', en: 'Black' },
  { id: 'white', hex: '#f1f1ed', fa: 'سفید', en: 'White' },
];

export const FINISHES = [
  { id: 'gloss', fa: 'براق', en: 'Gloss' },
  { id: 'satin', fa: 'نیم‌براق', en: 'Satin' },
  { id: 'matte', fa: 'مات', en: 'Matte' },
  { id: 'clear', fa: 'شیشه‌ای', en: 'Translucent', shellOnly: true },
];

export const CATALOGUE_CLAIMS = {
  material: { fa: 'پلیمر', en: 'Polymer' },
  load: { fa: '۱۵۰ کیلوگرم', en: '150 kg' },
  weight: { fa: '۶ کیلوگرم', en: '6 kg' },
  stack: { fa: 'قابل چیدن روی هم', en: 'Stackable' },
};

export const CHAIRS = [
  {
    id: 'luca', name: 'Luca', fa: 'لوکا',
    dims: { w: 51, d: 52, h: 82, seat: 47 },
    shell: 'green',
    tagline: { fa: 'پشتی پیوسته با بال‌های بالایی', en: 'Continuous moulded back with winged shoulders' },
    notes: {
      fa: ['پشتی رنگی یکپارچه با لبهٔ بالایی قوس‌دار', 'بال‌های بالایی که به جلو خم می‌شوند', 'نشیمن و تکیه‌گاه کمری مشکی، چهار پایهٔ باریک'],
      en: ['One-piece coloured back with an arched top edge', 'Upper wings that fold forward', 'Black seat with lumbar tab and four slender legs'],
    },
  },
  {
    id: 'mesh', name: 'Mesh', fa: 'مش',
    dims: { w: 45, d: 51, h: 87, seat: 46 },
    shell: 'red',
    tagline: { fa: 'پشتی بلند با بازشوهای نامنظم', en: 'Tall back with irregular openings' },
    notes: {
      fa: ['ده بازشوی نامنظم، هیچ‌کدام شبیه دیگری نیست', 'قاب زاویه‌دار و بلند', 'نشیمن و پایه‌های مشکی'],
      en: ['Ten irregular openings, no two alike', 'Tall, angular frame', 'Black seat and legs'],
    },
  },
  {
    id: 'lona', name: 'Lona', fa: 'لونا',
    dims: { w: 55, d: 53, h: 82, seat: 46 },
    shell: 'amber',
    tagline: { fa: 'پوستهٔ دورپیچ با دسته‌های مثلثی باز', en: 'Wraparound shell with open triangular arms' },
    notes: {
      fa: ['لبهٔ بالایی پیوسته از پشت تا دسته‌ها', 'بازشوی مثلثی در هر دو پهلو', 'نشیمن و پایه‌های مشکی'],
      en: ['One continuous top edge from back to arms', 'Open triangular region on each side', 'Black seat and legs'],
    },
  },
  {
    id: 'felora', name: 'Felora', fa: 'فلورا',
    dims: { w: 59, d: 60, h: 83, seat: 43 },
    shell: 'sky',
    tagline: { fa: 'پوستهٔ سبدی از نوارهای منحنی درهم‌تنیده', en: 'Open basket of fused, curving ribbons' },
    notes: {
      fa: ['نوارهای پهن و منحنی که به‌صورت ارگانیک به هم جوش خورده‌اند', 'نشیمن گرد سبدی', 'چهار پایهٔ مشکی باریک'],
      en: ['Broad curved ribbons, organically fused', 'Rounded basket seat', 'Four slender black legs'],
    },
  },
];

export const chairById = (id) => CHAIRS.find((c) => c.id === id);
export const shellHex = (id) => (SHELL_PALETTE.find((s) => s.id === id) || SHELL_PALETTE[0]).hex;
