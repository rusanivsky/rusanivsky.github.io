/*
  Static build. Reads data/, writes plain HTML at the repo root, which is what
  GitHub Pages serves. No runtime framework, no client router.

  Both languages are rendered on the server: English at /, Ukrainian at /ua/.
  The language switch is a pair of real links, not a script that rewrites text
  after load — a crawler and a reader with no JavaScript both get the language
  they asked for.

  Idempotent: running it twice in a row changes nothing.
*/
import { mkdirSync, writeFileSync, readFileSync, copyFileSync, existsSync, readdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { Script } from 'node:vm';
import { projects, videoCatalogue, clients } from '../data/projects.mjs';
import { UI, PRACTICE_INTRO, CAPABILITIES } from '../data/ui.mjs';
import ladder from '../data/media-ladder.json' with { type: 'json' };
import brief from '../data/brief.json' with { type: 'json' };
import galleryHints from '../data/gallery-layout.json' with { type: 'json' };
import galleryLayout from './gallery-layout.js';
import { minifyCss, minifyJs } from './minify.mjs';

const short = (file) =>
  createHash('sha1').update(readFileSync(new URL('../' + file, import.meta.url))).digest('hex').slice(0, 8);

const sizes = JSON.parse(readFileSync(new URL('../data/media-sizes.json', import.meta.url), 'utf8'));
const rates = JSON.parse(readFileSync(new URL('../data/rates.json', import.meta.url), 'utf8'));

/* Comments and indentation are 45% of the stylesheet and 35% of the script,
   and the stylesheet holds up the first paint. The sources keep every word;
   the pages link the light copies written here. Edit the sources, never
   /min/: the next build writes it again. */
function light(source, target, minify) {
  const code = minify(readFileSync(new URL('../' + source, import.meta.url), 'utf8'));
  if (target.endsWith('.js')) new Script(code, { filename: target });   // throws on a syntax error
  // The copy lives in another folder, so an address counted from the source
  // would quietly miss there.
  for (const [whole, a, b, c] of target.endsWith('.css') ? code.matchAll(/url\((?:"([^"]*)"|'([^']*)'|([^)"']*))\)/g) : []) {
    if (!/^(?:\/|data:|https?:)/.test(a ?? b ?? c)) throw new Error(`${source}: ${whole} must start with /`);
  }
  const out = new URL('../' + target, import.meta.url);
  mkdirSync(dirname(fileURLToPath(out)), { recursive: true });
  writeFileSync(out, code);
  return short(target);
}

const CSS_V = light('styles/site.css', 'min/site.css', minifyCss);
const JS_V = light('scripts/site.js', 'min/site.js', minifyJs);
const GALLERY_V = short('scripts/gallery-layout.js');
const DESIGN_V = short('scripts/design-masonry.js');
// Social networks cache a card by URL and never re-fetch it, so the OG image
// carries a content hash too.
const OG_V = short('og-image.jpg');
// One version for the whole icon set: the rasters can change while the SVG
// stays put (a broken render once shipped under an unchanged ?v=).
const ICON_V = createHash('sha1')
  .update(['favicon.svg', 'favicon-dark.svg', 'favicon.ico', 'favicon-dark.ico',
    'apple-touch-icon.png', 'site.webmanifest']
    .map(short).join(''))
  .digest('hex').slice(0, 8);
const GA_V = short('scripts/google-analytics.js');

/* One switch separates the staging copy from the live site. Everything that
   differs between them — the host in every canonical and Open Graph URL, the
   robots line in the head, robots.txt and the CNAME — hangs off it, so going
   live is `SITE_ENV=live node scripts/build.mjs` and nothing is edited by
   hand at the moment it matters most. The default stays staging: a build run
   without thinking cannot publish the test host's pages to the index. */
const LIVE = process.env.SITE_ENV === 'live';
const SITE = LIVE ? 'https://rusanivsky.com' : 'https://test.rusanivsky.com';
const HOST = LIVE ? 'rusanivsky.com' : 'test.rusanivsky.com';
const EMAIL = 'info@rusanivsky.com';
const LANGS = ['en', 'ua'];

/* The one piece of module state: which language is being written right now. */
let LANG = 'en';

const esc = (s) => String(s).replace(/&(?!(?:amp|lt|gt|quot|#\d+);)/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const attr = (s) => esc(s).replace(/"/g, '&quot;');

/* Pick the current language out of a bilingual value; a plain string is
   language-neutral by definition (a video's own title, an email address). */
const L = (o) => (o == null ? '' : typeof o === 'string' ? o : o[LANG] ?? o.en);
const ui = (key) => L(UI[key]);

/* Paths: Ukrainian pages live under /ua/ and link to each other there. */
const href = (path) => (LANG === 'ua' ? '/ua' + path : path);
const other = (lang, path) => (lang === 'ua' ? '/ua' + path : path);

const t = (o, cls = '', tag = 'span') =>
  o ? `<${tag}${cls ? ` class="${cls}"` : ''}>${esc(L(o))}</${tag}>` : '';

const clientName = p => L(p.clientLabel || p.client);

const dim = (src) => sizes[src.split('?')[0]] || null;

function write(path, html) {
  const out = new URL('../' + path, import.meta.url);
  mkdirSync(dirname(fileURLToPath(out)), { recursive: true });
  writeFileSync(out, html.replace(/[ \t]+$/gm, '').replace(/\n{3,}/g, '\n\n'));
}

/* ---------------- shell ---------------- */

const NAV_MAIN = [['/', 'selected'], ['/photo/', 'photography'], ['/video/', 'video'], ['/design/', 'design'], ['/street/', 'street']];
/* Street photography is the author's own section, not a fourth practice:
   /street/ lists its series and each series lives under it
   (/street/after-five/). A project marked `section: 'street'` takes that
   path and stays off the practice hubs. */
const workPath = (p) => (p.section === 'street' ? `/street/${p.slug}/` : `/work/${p.slug}/`);
const ABOUT_PATH = '/aboutme/';
const NAV_SECOND = [[ABOUT_PATH, 'info'], ['/enquiries/', 'enquiries']];
const NAV_MINOR = [['/rates/', 'rates']];
/* The rail is the short list: the two places the work itself is published.
   The address and the full set of profiles live on Info, under «Elsewhere» —
   a panel that follows every page stays a way in, not a contact card. The
   drawer renders the same list in the same order, so the mobile menu is the
   rail, not a second idea of it. */
/* The profiles worth a visit, in the order a reader is likely to want them:
   the places the work itself lives first, the professional register after.
   One Instagram, not two — the personal account is the one that carries the
   pictures — and no handles: a list of names reads as a list, a list of
   @-handles reads as a form. Trimmed from ten to four on 2026-10-02 at the
   author's request; the order of the rest is unchanged. */
const PROFILES = [
  ['https://www.instagram.com/rusanivsky/', 'Instagram'],
  ['https://www.youtube.com/@rusanivsky', 'YouTube'],
  ['https://www.behance.net/rusanivsky', 'Behance'],
  ['https://www.linkedin.com/in/rusanivsky/', 'LinkedIn'],
];

const ELSEWHERE = [
  ['https://www.instagram.com/rusanivsky.photography/', 'Instagram'],
  ['https://www.behance.net/rusanivsky', 'Behance'],
];

const navLinks = (list, here) =>
  list.map(([path, key]) =>
    `<a href="${href(path)}"${path === here ? ' aria-current="page"' : ''}><span class="nav-label">${ui(key)}</span></a>`).join('');

const themeControl = () => {
  const modes = [
    ['auto', 'themeAuto', '<circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor" stroke="none"/>'],
    ['light', 'themeLight', '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/>'],
    ['dark', 'themeDark', '<path d="M20.9 13A9 9 0 0 1 11 3.1 9 9 0 1 0 20.9 13Z"/>'],
  ];
  return `<div class="theme theme-modes" role="group" aria-label="${attr(ui('theme'))}">` +
    modes.map(([mode, label, icon]) =>
      `<button type="button" data-theme-mode="${mode}" aria-label="${attr(ui(label))}" title="${attr(ui(label))}" aria-pressed="${mode === 'auto'}"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${icon}</svg></button>`).join('') +
    `</div>`;
};

/* Real links, so /ua/ is a page you can bookmark and a crawler can index. */
const langControl = (path) =>
  `<div class="theme lang">` +
  `<a href="${other('en', path)}" hreflang="en"${LANG === 'en' ? ' aria-current="true"' : ''}>EN</a>` +
  `<a href="${other('ua', path)}" hreflang="uk"${LANG === 'ua' ? ' aria-current="true"' : ''}>UA</a></div>`;

const rail = (here, path) => `
<nav class="rail" aria-label="${attr(ui('menu'))}">
  <a class="wordmark" href="${href('/')}">${ui('name')}</a>
  <div class="rail-mid">
    <div class="rail-nav">${navLinks(NAV_MAIN, here)}</div>
    <div class="rail-nav">${navLinks(NAV_SECOND, here)}</div>
  </div>
  <div class="rail-foot">
    ${navLinks(NAV_MINOR, here)}
    ${ELSEWHERE.map(([h, l]) => `<a href="${h}" target="_blank" rel="noopener">${l}</a>`).join('')}
    ${langControl(path)}
    <a class="rail-legal" href="${href('/privacy/')}">${esc(L(PRIVACY_TITLE))}</a>
    ${themeControl()}
    <p class="rail-meta"><span>${ui('copyright')}</span><span>${ui('kyiv')}</span></p>
  </div>
</nav>`;

/* The mobile menu lives at the bottom of the screen, where the thumb already
   is: one outlined button, centred, and the menu rises from the bottom as a
   sheet. The bar on top keeps only the name. The close button sits inside the
   sheet at exactly the same spot as the opener, and its word turns from
   «Menu» to «Close» as the sheet rises, while focus stays inside the dialog. */
const mobile = (here, path) => {
  const label = ui('menu');
  return `
<header class="bar">
  <a class="wordmark" href="${href('/')}">${ui('name')}</a>
</header>
<button type="button" id="menu-open" class="menu-btn" aria-expanded="false" aria-controls="drawer"><span class="lbl lbl-menu">${label}</span><span class="lbl lbl-close" aria-hidden="true">${ui('close')}</span></button>
<div class="drawer" id="drawer" role="dialog" aria-modal="true" aria-label="${attr(label)}" hidden>
  <div class="sheet">
    <div class="group">${navLinks(NAV_MAIN, here)}</div>
    <div class="group">${navLinks(NAV_SECOND, here)}</div>
    <div class="group small">
      ${navLinks(NAV_MINOR, here)}
      ${ELSEWHERE.map(([h, l]) => `<a href="${h}" target="_blank" rel="noopener">${l}</a>`).join('')}
      ${langControl(path)}
      ${themeControl()}
    </div>
  </div>
  <button type="button" id="menu-close" class="menu-btn"><span class="lbl lbl-menu" aria-hidden="true">${label}</span><span class="lbl lbl-close">${ui('close')}</span></button>
</div>`;
};

const lightbox = () => `
<div class="lb" id="lb" role="dialog" aria-modal="true" aria-label="${attr(ui('viewer'))}" hidden>
  <button type="button" class="lb-close" aria-label="${attr(ui('closeViewer'))}">${ui('close')}</button>
  <div class="lb-stage"><img src="" alt="" width="1600" height="1067"></div>
  <div class="lb-bar">
    <span id="lb-cap"></span>
    <span id="lb-count"></span>
    <span class="lb-nav">
      <button type="button" data-lb-prev aria-label="${attr(ui('prevAria'))}">← ${ui('prev')}</button>
      <button type="button" data-lb-next aria-label="${attr(ui('nextAria'))}">${ui('nextImage')} →</button>
    </span>
  </div>
</div>`;

/* The title card. It is not a loader: the page is already rendering behind it,
   it appears once per browsing session, and anyone who asked the system for
   less motion never sees it at all. It carries the full name, with the role
   set quietly to its right on the same line. */
const splash = () => `
<div class="splash" aria-hidden="true"><p class="splash-mark"><span class="splash-name">${ui('name')}</span><span class="splash-role">${ui('splashRole')}</span></p></div>`;

/* Заставка не просто відлічує секунди — вона прикриває завантаження.
   Іде, коли сторінка готова (подія load), але не раніше ніж через 1,25 с,
   щоб не блимнути, і не пізніше ніж через 6 с: одне неквапливе фото не
   має тримати екран замість того, щоб довантажитися вже під сторінкою.

   Сама заставка не гасне, а передає імʼя шапці: цим займається
   krSplashExit у site.js. Якщо скрипт так і не прийшов — старе згасання.

   Клас fx вмикає появу сторінки (рядки, блоки, прев'ю). Він ставиться тут,
   до першого малювання, щоб текст не блимнув видимим і не сховався знову;
   fx-ready через 3 с — страховка: якщо site.js не завантажився, сторінка
   однаково показується.

   fx-stay — перехід усередині сайту (той самий origin у referrer). Шапка й
   бічна колонка на обох сторінках однакові, тож лишаються на місці: якби
   вони щоразу гасли й заходили наново поверх переходу браузера, сторінка
   виглядала б так, ніби вантажиться двічі. Повний вхід — лише першої сторінки.

   Заставка — лише для входу через головну. Хто прийшов за посиланням просто
   на проєкт, хоче бачити проєкт, а не титульну картку; така сторінка лише
   позначає сесію як побачену, тож і подальший перехід на головну обходиться
   без картки. */
const splashBoot = (home) => `(function(){try{
if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
var r=document.documentElement;r.className+=' fx';
try{if(new URL(document.referrer).origin===location.origin)r.className+=' fx-stay';}catch(e){}
setTimeout(function(){r.className+=' fx-ready';},3000);
if(sessionStorage.getItem('kr-seen'))return;
sessionStorage.setItem('kr-seen','1');${home ? '' : 'return;'}
r.className+=' splash-on';
var t0=Date.now(),done=false;
function finish(){if(done)return;done=true;
setTimeout(function(){if(window.krSplashExit){window.krSplashExit();return;}
r.className+=' splash-off';
setTimeout(function(){r.className=r.className.replace(/ splash-o(n|ff)/g,'');},260);
},Math.max(0,1250-(Date.now()-t0)));}
addEventListener('load',finish);
setTimeout(finish,6000);}catch(e){}})();`;

/* The face is decided before the first paint, so the headlines do not start in
   one font and jump to the other. */
const foot = () => `
<div class="foot">
  <a href="${href('/rates/')}">${ui('rates')}</a>
  <a href="${href('/privacy/')}">${esc(L(PRIVACY_TITLE))}</a>
  <span>${ui('kyiv')}</span>
  <span>${ui('copyright')}</span>
</div>`;

/* The production site spent years on these lines and Google has them
   indexed. The redesign moved the pages but not the words: where a new page
   answers for an old one, its description — and on the home page its title —
   is the one the old page carried. Pages with no single predecessor keep the
   description the build derives from their own text.

   Two deliberate departures from the old wording, and no others. The home
   title now opens with what the work is called rather than a list of trades,
   and keeps the trades behind a rule so the search match is not thrown away.
   And the three practices are named in the order the site itself uses —
   photography, video, design, the order of the rail — instead of the order
   the old site happened to settle on. Metadata that contradicts the page it
   describes is worse than metadata that has aged. */
const SEO = {
  "/privacy/": {
    "d": "A short privacy notice for rusanivsky.com and its use of Google Analytics."
  },
  "/ua/privacy/": {
    "d": "Коротка інформація про приватність і використання Google Analytics на сайті Кирила Русанівського."
  },
  "/": {
    "t": "Kyrylo Rusanivsky — Visual Artist | Photography, Video, Design",
    "d": "Kyrylo Rusanivsky is a Kyiv-based photographer, video editor and graphic designer. Event photography, video editing, book and cover design, editorial layout."
  },
  "/ua/": {
    "t": "Кирило Русанівський — митець | Фотографія, відео, дизайн",
    "d": "Кирило Русанівський — фотограф, відеомонтажер і графічний дизайнер із Києва. Репортажна фотографія, монтаж відео, дизайн книжок і обкладинок, верстка."
  },
  "/rates/": {
    "d": "Work terms, prices and payment for Kyrylo Rusanivsky — photographer, video editor and graphic designer in Kyiv. Rates, timelines, revisions and paperwork."
  },
  "/ua/rates/": {
    "d": "Умови роботи та контакти Кирила Русанівського — фотографа, відеомонтажера і графічного дизайнера з Києва."
  },
  "/work/reportage/": {
    "d": "Reportage photographer in Kyiv. Kyrylo Rusanivsky documents public events, cultural programmes, celebrations, nightlife and audiences."
  },
  "/work/portraits/": {
    "d": "Portrait photographer in Kyiv. Portraits by Kyrylo Rusanivsky for individuals, artists and creative professionals, in studio or on location."
  },
  "/work/backstage/": {
    "d": "Backstage photographer in Kyiv. Behind-the-scenes photography by Kyrylo Rusanivsky for film crews, productions, photo shoots, stages and live events."
  },
  "/work/culture-and-art/": {
    "d": "Culture and art photography in Kyiv: galleries, installations, openings, performances, concerts, theatre, artists and cultural projects by Kyrylo Rusanivsky."
  },
  "/ua/work/reportage/": {
    "d": "Репортажний фотограф у Києві. Кирило Русанівський знімає публічні заходи, культурні програми, святкування, нічне життя й аудиторії."
  },
  "/ua/work/portraits/": {
    "d": "Портретний фотограф у Києві. Портрети для людей, митців і творчих професіоналів — у студії або на локації."
  },
  "/ua/work/backstage/": {
    "d": "Бекстейдж-фотограф у Києві. Фотографія процесів зйомок, знімальних груп, постановок, сцен і живих подій."
  },
  "/ua/work/culture-and-art/": {
    "d": "Фотографія культури та мистецтва в Києві: галереї, інсталяції, відкриття, перформанси, концерти, театр, митці й культурні проєкти."
  },
  "/design/": {
    "d": "Book cover designer in Kyiv. Cover design, editorial typography, book layout and printed matter by Kyrylo Rusanivsky for publishers, authors and cultural projects."
  },
  "/ua/design/": {
    "d": "Дизайнер книжкових обкладинок у Києві. Обкладинки, редакційна типографіка, верстка книжок і поліграфія для видавців, авторів і культурних проєктів."
  }
};

const OG_ALT = {
  en: 'Kyrylo Rusanivsky — photographer, video editor and graphic designer, Kyiv',
  ua: 'Кирило Русанівський — фотограф, відеомонтажер і графічний дизайнер, Київ',
};

/* A page the reader is about to open is fetched while the pointer still rests
   on its link, so it opens at once. Only documents, and only this site's own:
   the pictures and the films stay where they are until they are needed. */
const PREFETCH = JSON.stringify({ prefetch: [{
  where: { and: [
    { href_matches: '/*' },
    { not: { href_matches: ['/media/*', '/r/*', '/*.txt'] } },
    { not: { selector_matches: '[download], [target="_blank"], [data-lb]' } },
  ] },
  eagerness: 'moderate',
}] });

function page({ here, path, title, description, body, ogImage = '/og-image.jpg', head = '', index = true }) {
  const canonical = other(LANG, path);
  const seo = SEO[canonical];
  if (seo) {
    if (seo.t) title = seo.t;
    if (seo.d) description = seo.d;
  }
  /* Every page but the home page carries the green of the old site in its
     top right corner; the home page keeps the neutral paper and gives the
     colour to the work alone. */
  const sub = !body.includes('<main class="home"');
  const ogUrl = `${SITE}${ogImage}${ogImage.startsWith('/og-image') ? `?v=${OG_V}` : ''}`;
  return `<!DOCTYPE html>
<html lang="${LANG === 'ua' ? 'uk' : 'en'}" data-theme="auto"${sub ? ' class="sub"' : ''}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${attr(description)}">
<meta name="author" content="Kyrylo Rusanivsky">
${LIVE ? (index ? '' : '<meta name="robots" content="noindex">\n') : '<meta name="robots" content="noindex, nofollow">\n'}<link rel="canonical" href="${SITE}${canonical}">
<link rel="alternate" hreflang="en" href="${SITE}${other('en', path)}">
<link rel="alternate" hreflang="uk" href="${SITE}${other('ua', path)}">
<link rel="alternate" hreflang="x-default" href="${SITE}${other('en', path)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Kyrylo Rusanivsky">
<meta property="og:locale" content="${LANG === 'ua' ? 'uk_UA' : 'en_US'}">
<meta property="og:locale:alternate" content="${LANG === 'ua' ? 'en_US' : 'uk_UA'}">
<meta property="og:url" content="${SITE}${canonical}">
<meta property="og:title" content="${attr(title)}">
<meta property="og:description" content="${attr(description)}">
<meta property="og:image" content="${ogUrl}">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${attr(OG_ALT[LANG])}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${attr(title)}">
<meta name="twitter:description" content="${attr(description)}">
<meta name="twitter:image" content="${ogUrl}">
<meta name="theme-color" content="#f8f8f8">
<link rel="icon" href="/favicon.ico?v=${ICON_V}" sizes="32x32">
<link rel="icon" href="/favicon.svg?v=${ICON_V}" type="image/svg+xml">
<link rel="icon" href="/favicon-dark.ico?v=${ICON_V}" sizes="32x32" media="(prefers-color-scheme: dark)">
<link rel="icon" href="/favicon-dark.svg?v=${ICON_V}" type="image/svg+xml" media="(prefers-color-scheme: dark)">
<link rel="apple-touch-icon" href="/apple-touch-icon.png?v=${ICON_V}">
<link rel="manifest" href="/site.webmanifest?v=${ICON_V}">
<link rel="preload" href="/fonts/fixel-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/fonts/prata-${LANG === 'ua' ? 'cyrillic' : 'latin'}.woff2" as="font" type="font/woff2" crossorigin>
${LANG === 'ua' ? '<link rel="preload" href="/fonts/fixel-cyrillic.woff2" as="font" type="font/woff2" crossorigin>\n' : ''}<link rel="stylesheet" href="/min/site.css?v=${CSS_V}">
${head}<script>${splashBoot(!sub)}</script>
<script src="/scripts/gallery-layout.js?v=${GALLERY_V}" defer fetchpriority="high"></script>
<script src="/min/site.js?v=${JS_V}" defer fetchpriority="high"></script>
${here === '/design/' ? `<script src="/scripts/design-masonry.js?v=${DESIGN_V}" defer></script>` : ''}
${LIVE ? `<script src="/scripts/google-analytics.js?v=${GA_V}" defer></script>\n` : ''}
<script type="speculationrules">${PREFETCH}</script>
</head>
<body>
<a class="skip" href="#main">${ui('skip')}</a>
${sub ? '' : splash()}
<div class="shell">
${rail(here, path)}
${mobile(here, path)}
${body}
</div>
${lightbox()}
</body>
</html>
`;
}

/* ---------------- shared pieces ---------------- */

const DISCIPLINE = {
  photography: { en: 'Photography', ua: 'Фотографія' },
  video: { en: 'Video', ua: 'Відео' },
  design: { en: 'Design', ua: 'Дизайн' },
};
const ROLE = {
  Photography: { en: 'Photography', ua: 'Фотографія' },
  Producing: { en: 'Producing', ua: 'Продюсування' },
  Camera: { en: 'Camera', ua: 'Камера' },
  Editing: { en: 'Editing', ua: 'Монтаж' },
  'Cover design': { en: 'Cover design', ua: 'Дизайн обкладинки' },
};

function projectMeta(p) {
  const discipline = p.section === 'street' ? ui('street') : p.disciplines.map((d) => L(DISCIPLINE[d])).join(' / ');
  const bits = [discipline];
  // A role that only restates the practice, or a client that only restates
  // the title, adds nothing to the row.
  const roles = p.scopeRole ? [L(p.scopeRole)] : p.roles.filter((r) => L(ROLE[r] || r) !== discipline).map((r) => L(ROLE[r] || r));
  if (roles.length) bits.push(roles.join(', '));
  if (p.client && clientName(p) !== L(p.title)) bits.push(clientName(p));
  if (p.year) bits.push(p.year);
  return bits;
}

/* Рік не має ламатися навпіл: «2024–» на одному рядку, «2025» на
   другому — це не перенос, це помилка набору. Тому рік іде одним
   нерозривним шматком і, коли не вміщається, переходить на наступний
   рядок цілим. */
function metaBits(p, esc) {
  const year = p.year;
  return projectMeta(p).map((b) => (b === year ? `<span class="nowrap">${esc(b)}</span>` : esc(b)));
}


/* Ширина сітки на великому екрані — це вікно мінус бічна панель (14.5rem)
   і два поля (по 3rem у верхній межі clamp). 328px — саме ця сума, і вона
   стоїть у `sizes` числом, бо `sizes` читається до каскаду і змінних CSS
   не бачить. Нижче 59rem панелі немає, лишаються самі поля. */
const GRID = '100vw - 328px';
const sizesFor = (n) => `(min-width: 59rem) calc((${GRID}) * ${n} / 12), 100vw`;
/* Плитка на сцені головної — не частка сітки. Сцена займає 8 колонок із
   12 (плюс пів проміжку й поле праворуч, мінус 2.5rem відступу слайда з
   кожного боку — разом ≈ −32px), а стіна кадрів росте, доки не впреться
   в ширину або у висоту панелі (100vh мінус 5rem полів). Плитка — це
   стіна, поділена на кількість колонок, а самотній кадр ще й зменшений
   на --solo. Стара формула 12/c рахувала всю сітку й віддавала браузеру
   ширину в півтора-три рази більшу, ніж плитка має насправді, — і він
   тягнув 960-піксельний файл туди, де вистачає 480. */
const stageSizes = (wall, cols, solo) =>
  `(min-width: 59rem) calc(min((${GRID}) * 2 / 3 - 32px, (100vh - 80px) * ${wall.toFixed(3)})${solo ? ` * ${solo}` : ''} / ${cols}), 100vw`;
// A conservative half-page estimate until the runtime knows each tile's width.
const collageSizes = `(min-width: 59rem) calc((${GRID}) / 2), (min-width: 46rem) 50vw, 100vw`;

/* Скільки пікселів справді треба, вирішує браузер: ми лише кажемо, які
   файли є (srcset) і яку частину екрана картинка займе (sizes). Без sizes
   браузер припускає всю ширину вікна й тягне найбільший крок на кожну
   дрібну плитку. */
function img(src, alt, { lazy = true, eager = false, sizes = '100vw', skip = '', cls = '' } = {}) {
  const d = dim(src);
  const steps = ladder[src];
  const srcset = steps && steps.length > 1
    ? ` srcset="${steps.map(([w, u]) => `${u} ${w}w`).join(', ')}" sizes="${attr(sizes)}"`
    : '';
  const tag = `<img${cls ? ` class="${attr(cls)}"` : ''} src="${src}"${srcset} alt="${attr(alt || '')}"${d ? ` width="${d.w}" height="${d.h}"` : ''}` +
    `${eager ? ' fetchpriority="high"' : ''} loading="${lazy && !eager ? 'lazy' : 'eager'}" decoding="async">`;
  return skip ? `<picture><source media="${skip}" srcset="${BLANK}">${tag}</picture>` : tag;
}

/* Картинка, яку на цьому екрані сховано (display: none), але яка має
   вантажитись одразу на іншому, все одно тягнеться браузером: eager не
   дивиться на каскад. На головній це чотири кадри стіни на телефоні, де
   стіни немає, — вони відбирали мережу в першого превʼю й тримали сплеш до
   `load`. Тому на «чужому» екрані таке зображення отримує порожній гіф
   через <picture>, і запиту немає зовсім. */
const BLANK = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
const PHONE = '(max-width: 58.99rem)';
const DESK = '(min-width: 59rem)';

/* A cover that is not 16:9 gets cropped to the band. Where the crop sits is
   a property of the picture — a title in the lower third, a motif in the
   upper half — so it is carried in the data and nothing is guessed here. */
const focusStyle = (p) => (p.coverFocus ? ` style="--focus:${attr(p.coverFocus)}"` : '');

/* How wide a frame stands in a project's sequence is not a taste call and not
   a fixed column count — it comes from the frame's own shape. Two pictures
   read as the same size when they cover the same area, and the area of a
   frame set to a given width goes as w² / ratio, so the width itself goes as
   √ratio. Sixteen-by-nine is the anchor at six columns of twelve; everything
   else follows from it and is rounded to the grid. Three columns is the
   floor and eight the ceiling: narrower than three a frame stops being a
   frame, wider than eight it stops being one of several and the page loses
   its rhythm. A standing 9:16 lands on three, a 4:3 on five, a square on
   four or five — all of them covering roughly the same area, which is what
   makes them look like one set and not a pile. */
const spanAt = (anchor, d, lo, hi) =>
  (d
    ? Math.min(hi, Math.max(lo, Math.round((anchor / Math.sqrt(16 / 9)) * Math.sqrt(d.w / d.h))))
    : anchor);
const spanFor = (d) => spanAt(6, d, 3, 8);

function player(item, eager = false) {
  const d = dim(item.poster);
  const vertical = d && d.h > d.w;
  if (item.platform === 'cf') {
    const labels = LANG === 'ua'
      ? { play: 'Відтворити', sound: 'Увімкнути звук' }
      : { play: 'Play', sound: 'Unmute' };
    const icon = (cls, path) => `<svg class="${cls}" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
    return `<div class="server-player">
  <div class="video-toolbar">
    <span class="video-status" role="status"></span>
    <button type="button" class="video-toggle" aria-label="${labels.play} — ${attr(item.title)}">${icon('icon-play', '<path d="m9 5 11 7-11 7Z"/>')}${icon('icon-pause', '<path d="M8 5v14M16 5v14"/>')}</button>
    <button type="button" class="video-sound" aria-label="${labels.sound} — ${attr(item.title)}">${icon('icon-volume', '<path d="M11 5 6 9H3v6h3l5 4Z"/><path class="sound-waves" d="M15 8a6 6 0 0 1 0 8M18 5a10 10 0 0 1 0 14"/><path class="sound-cross" d="m16 9 6 6m0-6-6 6"/>')}</button>
  </div>
  <div class="player${vertical ? ' vertical' : ''}">
    ${img(item.poster, item.title, { lazy: !eager, eager, cls: 'video-poster' })}
    <video class="cf-video" data-src="${attr(item.src)}" poster="${attr(item.poster)}" title="${attr(item.title)}" muted playsinline loop controls preload="none"></video>

  </div>
  <noscript><a href="${attr(item.src)}">${labels.play} — ${esc(item.title)}</a></noscript>
</div>`;
  }
  /* Every film plays right here, in its own frame, from one tap on the
     poster: YouTube and Vimeo alike. The player itself is only fetched then
     (site.js), so a page of twenty films loads no third-party code. */
  const btn = `<button type="button" class="player-btn" data-platform="${item.platform}" data-video-id="${item.videoId}"${item.src ? ` data-src="${attr(item.src)}"` : ''} aria-label="${attr(ui('play') + ' — ' + item.title)}"></button>`;
  return `<div class="player${vertical ? ' vertical' : ''}">
  ${img(item.poster, '', { eager, sizes: sizesFor(12) })}
  ${btn}
</div>`;
}

/* ---------------- home ---------------- */

/* The stage shows several frames from a project, not one cover: screenshots
   for the video work, photographs for the photography. The pick looks
   arbitrary but is not random — a build has to be reproducible, so the
   shuffle is seeded with the project's own slug and gives the same set every
   time. Real randomness would change the HTML on every run.

   The panel is about eight hundred pixels across, so the cap is what stays
   legible in it rather than what exists: at four frames in two rows of two
   each one is still a picture, and past that the wall becomes a contact
   sheet. Design shows what it has, which is one or two. */
const STAGE_MAX = { photography: 4, video: 4, design: 4 };

function seeded(slug) {
  let h = 2166136261;
  for (let i = 0; i < slug.length; i++) {
    h ^= slug.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h ^= h << 13; h >>>= 0;
    h ^= h >> 17;
    h ^= h << 5; h >>>= 0;
    return h / 4294967296;
  };
}

/* Stills a project actually owns: its own photographs, or the poster frame of
   each of its films. Nothing is generated and nothing is borrowed. */
function stills(p) {
  const out = [];
  for (const m of p.media || []) {
    if (m.type === 'image' && m.src) out.push({ src: m.src, alt: L(m.alt) || L(p.title) });
    else if (m.poster) out.push({ src: m.poster, alt: m.title || L(p.title) });
  }
  if (!out.length && p.cover) out.push({ src: p.cover, alt: L(p.title) });
  const seen = new Set();
  return out.filter((x) => (seen.has(x.src) ? false : seen.add(x.src)));
}

/* One wall, one shape. A single standing frame among wide ones cannot share a
   cell with them without either cropping it or leaving a hole, so the odd ones
   out step aside — but only while the project still has two frames of its own
   dominant shape. A film whose only poster is vertical keeps it. */
function sameShape(items) {
  const tall = (x) => { const d = dim(x.src); return !!d && d.h > d.w; };
  const standing = items.filter(tall);
  const lying = items.filter((x) => !tall(x));
  const major = lying.length >= standing.length ? lying : standing;
  return major.length >= 2 ? major : items;
}

function stagePick(p) {
  if (p.disciplines[0] === 'photography') {
    const all = stills(p);
    const requested = galleryHints[p.slug]?.stage;
    const unique = Array.isArray(requested) ? [...new Set(requested)] : [];
    const selected = unique.map((src) => all.find((item) => item.src === src)).filter(Boolean);
    const cover = all.find((item) => item.src === p.cover);
    const fallback = (cover ? [cover] : []).concat(all.filter((item) => item !== cover));
    if (!selected.length) return fallback.slice(0, 3);
    // Keep an intentional one- or two-frame edit; replace stale hint slots
    // with stable unselected frames instead of silently shrinking the stage.
    return selected.concat(fallback.filter((item) => !selected.includes(item)))
      .slice(0, Math.min(3, unique.length));
  }
  const all = sameShape(stills(p));
  const cap = STAGE_MAX[p.disciplines[0]] ?? 6;
  if (all.length <= cap) return all;
  /* The cover leads, the rest are drawn from the whole set rather than the
     first ten in file order, so the stage is not just the top of the folder. */
  const rest = all.filter((x) => x.src !== p.cover);
  const rnd = seeded(p.slug);
  for (let i = rest.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [rest[i], rest[j]] = [rest[j], rest[i]];
  }
  const lead = all.find((x) => x.src === p.cover);
  return (lead ? [lead] : []).concat(rest).slice(0, cap);
}

/* Rows of two or three. Each frame's cell is as wide as its own proportions
   ask for, so nothing is cropped to fit its neighbour. */
/* Choosing the arrangement.

   The wall is a plain grid and every frame in it is the same size as every
   other — no frame is singled out. Only arrangements that fill their grid
   exactly are allowed, so the wall never ends on an empty cell.

   Which arrangement depends on the frames themselves. A cell's proportions are
   (stageAspect · rows / columns); the closer that is to the proportions of the
   pictures, the less empty room is left around each one. Nothing is cropped —
   a picture that does not match its cell simply keeps a little air. Two wide
   screenshots therefore stack one above the other, while two standing frames
   stand side by side. */
const STAGE_ASPECT = 0.94;

/* One or two across, never three. Three columns inside a panel eight hundred
   pixels wide turns every frame into a thumbnail, and a count that no column
   number divides — five, say — used to fall back to a single tall column,
   which is the worst of both. Rows are rounded up instead of required to come
   out even, and an odd last frame is centred under the pair above it. */
function arrangements(n) {
  const out = [];
  for (let c = 1; c <= 2; c++) out.push({ n, c, rows: Math.ceil(n / c) });
  return out;
}

function median(xs) {
  const a = [...xs].sort((x, y) => x - y);
  return a[Math.floor(a.length / 2)];
}

function compose(cells, cap) {
  const ratio = median(cells.map((x) => x.ratio));
  /* A project with only a handful of frames shows all of them — three
     screenshots are three screenshots, not two. Trimming is only ever a way of
     keeping a long photographic series to a sensible number. */
  /* Two is the smallest wall worth calling one, so the search may go all the
     way down to a pair. Whether it does is settled by the frames themselves:
     four photographs in two rows of two fill the panel well, while four wide
     sixteen-by-nines in the same arrangement are half the size they could be —
     stacked as a pair each one spans the panel. The penalty below is what
     makes showing more worth a little imperfection, and it is a fifth of a
     step per dropped frame: enough to keep a series a series, not enough to
     keep a shape nobody would choose. */
  const floor = Math.min(cells.length, 2);
  let best = null;
  for (let n = Math.min(cap, cells.length); n >= floor; n--) {
    for (const a of arrangements(n)) {
      const cellAspect = (STAGE_ASPECT * a.rows) / a.c;
      /* Distance in proportion, not in pixels, so a cell half as wide as its
         picture counts the same as one twice as wide. */
      const fit = Math.abs(Math.log(cellAspect / ratio));
      /* Showing more of the project is worth a little imperfection — a
         photography series is meant to read as a series — but not a cell so
         badly shaped that the picture floats in it. */
      const score = fit + (cells.length - n) * 0.2;
      if (!best || score < best.score) best = { ...a, score };
    }
  }
  return best;
}

/* The rule for a lone frame. A full wall fills the panel; one frame on its own
   would either float in it or fill it like a poster, so it is given a fixed
   share of the panel's AREA — not of its width. Width alone would make a wide
   still a thin strip and a standing cover a tall slab; equal area makes them
   weigh the same, and each keeps its own proportions. Width follows from the
   frame's own ratio: area = w · w · (stageAspect / ratio), so w = √(area ·
   ratio / stageAspect), with a ceiling so nothing touches the edges. */
const SOLO_AREA = 0.32;

/* How much of the panel a wall covers when it is allowed to grow as large as
   it fits: limited by the panel's width when the wall is the wider shape, by
   its height when it is the taller one. */
const fitShare = (wall) => Math.min(STAGE_ASPECT / wall, wall / STAGE_ASPECT);

function soloScale(wall) {
  return Math.min(Math.sqrt(SOLO_AREA / fitShare(wall)), 0.88).toFixed(3);
}

/* The panel is near square on the screens people use (0.69–1.08 measured
   from 1000×700 to 2560×1440) and wide only on ultrawide monitors (~1.5).
   Each photographic stage is composed for both shapes; the stylesheet picks
   the wide one by a container query on the slide, so no script is involved
   and the first paint is already the right one. */
const WIDE_STAGE_ASPECT = 1.5;

function photographyMosaic(p, eager) {
  const picked = stagePick(p);
  const width = 1000;
  const frames = picked.map((item, n) => {
    const d = dim(item.src);
    return { n, w: d?.w || 1600, h: d?.h || 1000 };
  });
  const composition = galleryLayout.composeStage(frames, width, 14, { aspect: STAGE_ASPECT });
  const wide = galleryLayout.composeStage(frames, width, 14, { aspect: WIDE_STAGE_ASPECT });
  const wall = width / composition.height;
  const wallWide = width / wide.height;
  const same = JSON.stringify(wide) === JSON.stringify(composition);
  const soloK = picked.length === 1 ? soloScale(wall) : null;
  const pct = (value, total) => (value / total * 100).toFixed(5) + '%';
  const vars = (tile, height, k = '') =>
    `--${k}x:${pct(tile.x, width)};--${k}y:${pct(tile.y, height)};--${k}w:${pct(tile.w, width)};--${k}h:${pct(tile.h, height)}`;
  const tiles = composition.tiles.map((tile, i) => {
    const item = picked[tile.n];
    const geometry = vars(tile, composition.height) + (same ? '' : ';' + vars(wide.tiles[i], wide.height, 'w'));
    return `<span class="tile" style="${geometry}"><span class="tile-in">${img(item.src, item.alt, { lazy: !eager, eager, sizes: stageSizes(wall, width / tile.w, soloK), skip: eager ? PHONE : '' })}</span></span>`;
  }).join('');
  const walls = `--wall-n:${wall.toFixed(6)}${same ? '' : `;--wall-w:${wallWide.toFixed(6)}`}`;
  return `<a class="mosaic editorial${soloK ? ' solo' : ''}" href="${href(workPath(p))}" tabindex="-1" style="${walls}${soloK ? `;--solo:${soloK}` : ''}">${tiles}</a>`;
}

function mosaic(p, eager) {
  if (p.disciplines[0] === 'photography') return photographyMosaic(p, eager);
  const picked = stagePick(p).map((x) => {
    const d = dim(x.src);
    return { ...x, ratio: d ? d.w / d.h : 1.6 };
  });
  const cap = STAGE_MAX[p.disciplines[0]] ?? 6;
  const a = compose(picked, Math.min(cap, 9));
  const cells = picked.slice(0, a.n);

  /* The wall is given the shape of the frames it holds — columns and rows
     multiplied by the frames' own proportions — so it grows to the largest
     size that fits the panel and every cell comes out the shape of its
     picture. Cells that filled the panel regardless of shape left the air
     between the rows instead, and the wall read as torn apart. */
  const wall = (a.c / a.rows) * median(cells.map((x) => x.ratio));
  const soloK = a.n === 1 ? soloScale(wall) : null;
  const solo = soloK ? `;--solo:${soloK}` : '';

  const odd = a.c === 2 && a.n % 2 === 1;
  /* The lead frame of a wall made of the author's own films may play a few
     muted seconds of its film while the reader stays on the row (site.js).
     It plays a six-second clip cut from the film (media/video/previews/,
     ~0.5 MB), never the film itself: a hover must not cost a download of
     tens of megabytes. Only server films; YouTube and Vimeo are not ours. */
  const clipOf = (x) => {
    const film = p.media.find((m) => m.platform === 'cf' && m.poster === x.src);
    const clip = film && `/media/video/previews/${film.videoId}.mp4`;
    return clip && existsSync(new URL('..' + clip, import.meta.url)) ? clip : null;
  };
  const previewAt = cells.findIndex(clipOf);
  const tiles = cells.map((x, i) =>
    /* The inner frame takes the picture's own shape inside its cell, so the
       hover push is clipped at the picture's edge and not at the cell's —
       a frame that is narrower than its cell does not grow into the air. */
    `<span class="tile${odd && i === a.n - 1 ? ' orphan' : ''}"><span class="tile-in" style="--r:${x.ratio.toFixed(4)}"${i === previewAt ? ` data-preview="${attr(clipOf(x))}"` : ''}>${img(x.src, x.alt, { lazy: !eager, eager, sizes: stageSizes(wall, a.c, soloK), skip: eager ? PHONE : '' })}</span></span>`).join('');
  /* The wall is a link to the project, the same place its row leads. It is
     out of the tab order: the stage is aria-hidden, and the row beside it is
     already the way in for a keyboard or a screen reader. */
  return `<a class="mosaic${a.n === 1 ? ' solo' : ''}" href="${href(workPath(p))}" tabindex="-1" style="--mc:${a.c};--mr:${a.rows};--wall:${wall.toFixed(3)}${solo}">${tiles}</a>`;
}

/* Eight is the whole selection on the home page: the list is a door, not an
   archive. The eighth row is the author's street series, which the standfirst
   names; the list scrolls inside its column if the window is short. */
const featured = projects
  .filter((p) => p.featured)
  .sort((a, b) => a.featuredOrder - b.featuredOrder)
  .slice(0, 8);

/* On a phone the home list carries the preview the desktop stage would show.
   A photographic project shows its stage frames as a strip the height of the
   16:9 preview, each frame whole, scrolled sideways; the row keeps the rhythm
   of the list and a photograph is no longer cut to a band. Video and design
   keep the single 16:9 cover. */
const stripSizes = (ratio) => `(min-width: 59rem) 1px, calc((100vw - 2.5rem) * 0.5625 * ${ratio.toFixed(3)})`;

function rowPreview(p, i) {
  if (p.disciplines[0] !== 'photography') {
    return `<span class="row-preview"${focusStyle(p)}>${img(p.cover, L(p.title), { lazy: i > 0, eager: i === 0, sizes: sizesFor(4), skip: i === 0 ? DESK : '' })}</span>`;
  }
  const frames = stagePick(p).map((x, k) => {
    const d = dim(x.src);
    const ratio = d ? d.w / d.h : 1.5;
    const eager = i === 0 && k === 0;
    return `<span class="strip-frame" style="--r:${ratio.toFixed(4)}">${img(x.src, k === 0 ? L(p.title) : '', { lazy: !eager, eager, sizes: stripSizes(ratio), skip: eager ? DESK : '' })}</span>`;
  }).join('');
  return `<span class="row-preview row-strip">${frames}</span>`;
}

const STANDFIRST = {
  en: 'Kyrylo Rusanivsky works in Kyiv across three practices — photography, video and graphic design — and keeps a street-photography series of his own. Currently taking commissions for video editing and graphic design. Selected projects below.',
  ua: 'Кирило Русанівський працює в Києві у трьох практиках — фотографія, відео і графічний дизайн — і веде власну серію вуличних світлин. Зараз приймає замовлення на відеомонтаж і графічний дизайн. Нижче — обрані проєкти.',
};

/* Three responsive art-wall compositions share the same media nodes.
   Video positions are authored: upper left, middle, and lower right/left,
   with photographs between them in every layout. No YouTube artwork. */
function homeCollage() {
  const photoProjects = featured.filter(p => p.disciplines[0] === 'photography');
  const selections = photoProjects.map(p => {
    const picked = stagePick(p);
    return picked.concat(stills(p).filter(x => !picked.some(y => y.src === x.src)))
      .map(item => ({ ...item, p }));
  });
  const photos = Array.from({ length: 4 }, (_, i) => selections.map(a => a[i]).filter(Boolean)).flat().slice(0, 13);
  const horizontal = selections.flat().filter(item => {
    const d = dim(item.src);
    return d.w / d.h >= 1.3 && !photos.some(p => p.src === item.src);
  }).slice(0, 2);
  // Home-only edit: replace the three street frames with event photographs.
  const reportage = photoProjects.find(p => p.slug === 'reportage');
  const eventFrames = [
    '20260723-194913-A.webp',
    '20260502-153447-A.webp',
    '20260522-205321-A.webp',
  ].map(file => {
    const frame = stills(reportage).find(item => item.src.endsWith(`/${file}`));
    if (!frame) throw new Error(`Missing home event photograph: ${file}`);
    return { ...frame, p: reportage };
  });
  let eventIndex = 0;
  photos.forEach((item, i) => {
    if (item.p.section === 'street') photos[i] = eventFrames[eventIndex++];
  });
  const preview = (slug, id) => {
    const p = featured.find(p => p.slug === slug);
    const film = p.media.find(m => m.videoId === id && m.platform === 'cf');
    const clip = `/media/video/previews/${id}-loop.mp4`;
    if (!film || !existsSync(new URL('..' + clip, import.meta.url))) throw new Error(`Missing collage preview: ${id}`);
    return { p, src: film.poster, alt: film.title, clip };
  };
  const items = [
    preview('kmbs-defence-programmes', 'das-graduation-episode-3'),
    photos[0], photos[1], preview('reels', 'dyvoshyv'),
    photos[2], photos[3], photos[4], preview('kmbs-defence-programmes', 'ssa-start-2025'),
    ...photos.slice(5, 9), ...horizontal, ...photos.slice(9),
  ];
  const plans = [
    { n: 2, widths: [610, 370], starts: [0, 48], columns: [[0, 2, 4, 6], [1, 3, 5, 12]] },
    { n: 3, widths: [358, 244, 358], starts: [36, 0, 72], columns: [[0, 2, 4, 10, 12], [1, 3, 9, 11, 13], [5, 6, 8, 7]] },
    { n: 4, widths: [270, 230, 210, 230], starts: [0, 60, 24, 90], columns: [[0, 2, 8, 14, 13], [1, 4, 9, 17, 12], [5, 3, 10, 11], [6, 15, 16, 7]] },
  ];
  const vars = items.map(() => []);
  const ratios = plans.map(plan => {
    let x = 0;
    const placed = [];
    plan.columns.forEach((column, c) => {
      let y = plan.starts[c];
      const w = plan.widths[c];
      column.forEach(i => {
        const d = dim(items[i].src);
        const h = w * d.h / d.w;
        placed.push({ i, x, y, w, h });
        y += h + 20;
      });
      x += w + 20;
    });
    const height = Math.max(...placed.map(t => t.y + t.h));
    placed.forEach(t => vars[t.i].push(`--x${plan.n}:${t.x / 10}%;--y${plan.n}:${t.y / height * 100}%;--w${plan.n}:${t.w / 10}%;--h${plan.n}:${t.h / height * 100}%`));
    return `--ratio${plan.n}:${1000 / height}`;
  });
  const tiles = items.map((item, i) => {
    const expandedOnly = i === 7 || (i >= 8 && i !== 12);
    const skip = i >= 14 ? '(max-width: 89.99rem)' : expandedOnly ? '(max-width: 79.99rem)' : PHONE;
    return `<a class="collage-tile${i === 7 ? ' expanded-video' : i === 12 ? ' compact-photo' : ''}" href="${href(workPath(item.p))}" tabindex="-1" style="${vars[i].join(';')}"${item.clip ? ` data-preview="${item.clip}"${i === 7 ? ' data-preview-min-width="80rem"' : ''}` : ''}>${img(item.src, item.alt, { lazy: false, eager: i === 0, sizes: '(min-width: 90rem) 17vw, (min-width: 80rem) 24vw, (min-width: 59rem) 28vw, 1px', skip })}</a>`;
  }).join('\n');
  return `<div class="home-collage" style="${ratios.join(';')}">${tiles}</div>`;
}

function homePage() {
  const rows = featured.map((p, i) => `<a class="row" href="${href(workPath(p))}">
  <span class="row-head">
    <span class="row-no">${String(i + 1).padStart(2, '0')}</span>
    ${t(p.title, 'row-title')}
  </span>
  <span class="row-meta">${metaBits(p, esc).join('<span class="dot">·</span>')}</span>
  ${rowPreview(p, i)}
</a>`).join('\n');

  const body = `
<main class="home" id="main">
  <div class="index-col">
    <h1 class="eyebrow">${ui('selectedWork')}<span class="sr"> — ${ui('name')}</span></h1>
    ${t(STANDFIRST, 'standfirst t-lead', 'p')}
    <div class="index">
${rows}
    </div>
    ${foot()}
  </div>
  <div class="stage" id="stage">
    <button type="button" id="collage-motion-toggle" class="collage-motion-toggle" aria-pressed="false" data-pause="${LANG === 'ua' ? 'Зупинити відео' : 'Pause videos'}" data-resume="${LANG === 'ua' ? 'Відтворити відео' : 'Play videos'}" hidden>${LANG === 'ua' ? 'Зупинити відео' : 'Pause videos'}</button>
    <div class="stage-frame" aria-hidden="true">
${homeCollage()}
    </div>
  </div>
</main>`;

  return page({
    here: '/',
    path: '/',
    title: LANG === 'ua' ? 'Кирило Русанівський — обрані роботи' : 'Kyrylo Rusanivsky — Selected Work',
    description: L(STANDFIRST),
    body,
  });
}

/* ---------------- practice indexes ---------------- */

/* A selection is not a catalogue. In a catalogue every row is the same
   height because the rows are an index; in a selection the first project is
   the one the page is arguing for, and the rest follow it. The width still
   comes from the picture's own shape — the same equal-area law the project
   pages use — only the anchor changes: nine columns for the lead, six for
   the others. Nothing is placed by hand, so adding a project cannot break
   the page, and a standing cover is never flattened into a band to make the
   row line up. The ragged right edge is the point: it is where the page
   breathes. */
const LEAD_SPAN = (d) => spanAt(9, d, 6, 9);
const RESTSPAN = (d) => spanAt(6, d, 3, 6);

/* The lead card opens its page, so its cover is the first thing drawn there
   and is asked for first; every other cover waits for the scroll. */
function workCard(p, { lead = false, curated = false } = {}) {
  const meta = projectMeta(p);
  const d = dim(p.cover);
  const vars = [];
  if (curated) {
    vars.push(`--span:${(lead ? LEAD_SPAN : RESTSPAN)(d)}`);
    if (d) vars.push(`--ar:${d.w}/${d.h}`);
  }
  if (p.coverFocus) vars.push(`--focus:${p.coverFocus}`);
  const style = vars.length ? ` style="${attr(vars.join(';'))}"` : '';
  return `<a class="work" href="${href(workPath(p))}"${curated ? style : ''}>
  <span class="work-cover"${curated ? '' : focusStyle(p)}>${img(p.cover, L(p.title), { eager: lead, sizes: sizesFor(curated ? (lead ? LEAD_SPAN : RESTSPAN)(d) : 6) })}</span>
  ${t(p.title, 'work-title')}
  <span class="work-meta">${metaBits(p, esc).slice(1).join(' · ') || esc(meta[0])}</span>
</a>`;
}

function practicePage({ here, discipline, extra = '' }) {
  const list = projects.filter((p) => !p.section && p.disciplines.includes(discipline));
  if (discipline === 'design') list.sort((a, b) => (a.designOrder ?? 99) - (b.designOrder ?? 99));
  const title = L(DISCIPLINE[discipline]);
  const intro = PRACTICE_INTRO[discipline];
  const body = `
<main class="page g12" id="main">
  <div class="page-head col-8">
    <p class="eyebrow">${ui('practice')}</p>
    <h1 class="page-title t-title">${esc(title)}</h1>
    ${t(intro, 'page-intro t-lead col-7', 'p')}
  </div>
  <section class="section col-full">
    <h2 class="section-label">${ui('projects')}</h2>
    <div class="works ${discipline === 'design' ? 'design-masonry' : 'selection'}">${list
      .map((p, i) => workCard(p, { lead: i === 0, curated: true }))
      .join('\n')}</div>
  </section>
${extra}
  <div class="col-full">${foot()}</div>
</main>`;
  return page({
    here,
    path: here,
    title: `${title} — ${ui('name')}`,
    description: L(intro),
    body,
  });
}

function catalogueBlock() {
  return videoCatalogue.map((g) => `
  <section class="section col-full">
    <h2 class="section-label">${esc(L(g.title))}</h2>
    <div class="works">
      ${g.items.map((v) => `<div class="work">
        ${player(v)}
        <p class="vid-title">${esc(v.title)}</p>
        <p class="vid-meta">${[v.role, v.client].filter(Boolean).map(esc).join(' · ')}</p>
      </div>`).join('\n')}
    </div>
  </section>`).join('\n');
}

/* ---------------- collage ----------------
   Direct anchors keep source order for keyboard navigation and the viewer.
   Native dimensions also make the no-script flow usable before packing. */
function collage(items, groupId, eagerFirst = false) {
  const galleryId = `gallery-${groupId}`;
  const heroHint = galleryHints[groupId]?.hero;
  const heroes = new Set(Array.isArray(heroHint) ? heroHint : []);
  const cells = items.map((item, i) => `<a class="cell" href="${attr(item.src)}" data-lb${heroes.has(item.src) ? ' data-gallery-hero' : ''}>
      <figure class="shot">${img(item.src, item.alt, { eager: eagerFirst && i === 0, sizes: collageSizes })}</figure>
    </a>`).join('\n');
  return `<div id="${attr(galleryId)}" class="collage" data-gallery data-lb-group="${attr(groupId)}">${cells}</div>`;
}

/* ---------------- design case told as a system ----------------
   word&music is the one case whose subject is a system rather than a set of
   pictures, so it carries a `story`: chapters that show the mark, the
   typeface, the system and the work, in that order. Every picture still
   lives in `media` and is drawn in a static .design-frame like any other
   case; the chapters only decide where each one stands.

   The marks are vector paths taken from the Full font's own outlines
   (data/wordmusic-marks.json), never the font: the Full build is not
   published. Live text is set in a subset of the Retail build that holds
   only the characters these two pages use — enough to read, not enough to
   set anything else. */

const marks = JSON.parse(readFileSync(new URL('../data/wordmusic-marks.json', import.meta.url), 'utf8'));
// The subset carries its content hash in its name (scripts/build-case-font.py).
const CASE_FONT = readdirSync(new URL('../fonts/', import.meta.url)).find((f) => /^tembrava-case-[0-9a-f]{8}\.woff2$/.test(f));
const CASE_CSS_V = short('styles/wordmusic-case.css');
if (projects.some((p) => p.story) && !CASE_FONT) throw new Error('fonts/tembrava-case-<hash>.woff2 is missing: run scripts/build-case-font.py');

// The specimen mixes Ukrainian, French and English on both pages; a screen
// reader needs to be told which is which wherever it differs from the page.
const textLang = (s) => (/[\u0400-\u04ff]/.test(s) ? 'uk' : /[àâçéèêëîïôûù]/i.test(s) ? 'fr' : 'en');
const langAttr = (s) => (textLang(s) === (LANG === 'ua' ? 'uk' : 'en') ? '' : ` lang="${textLang(s)}"`);
const CHAPTER_KINDS = new Set(['mark', 'typeface', 'system', 'in-use', 'second-event', 'mockups', 'website']);

const markSvg = (key, label, cls = '') => {
  const m = marks.marks[key] || marks.lines[key];
  if (!m || !/^[MLCQZHVmlcqzhv0-9 .,eE-]+$/.test(m.d)) throw new Error(`wordmusic-marks.json: no clean path for ${key}`);
  const [x, y, w, h] = m.viewBox.map(Number);
  return `<svg class="wm-mark${cls ? ' ' + cls : ''}" viewBox="${x} ${y} ${w} ${h}" role="img" aria-label="${attr(label)}"${langAttr(label)}><path d="${m.d}" fill="currentColor"/></svg>`;
};

const caseHead = () => `${CASE_FONT ? `<link rel="preload" href="/fonts/${CASE_FONT}" as="font" type="font/woff2" crossorigin>
<style>@font-face{font-family:'Tembrava Case';src:url('/fonts/${CASE_FONT}') format('woff2');font-weight:400;font-display:swap}</style>
` : ''}<link rel="stylesheet" href="/styles/wordmusic-case.css?v=${CASE_CSS_V}">
`;

function storyFrame(m, sizes) {
  return `<figure class="design-figure">
        <div class="design-frame">${img(m.src, L(m.caption) || m.alt, { sizes })}</div>
        ${m.caption ? t(m.caption, 'design-caption', 'figcaption') : ''}
      </figure>`;
}

const GROUP_SIZES = {
  formats: '(min-width: 59rem) calc((100vw - 18rem) / 2), 100vw',
  wide: '(min-width: 59rem) calc(100vw - 18rem), 100vw',
  strip: '(min-width: 59rem) calc((100vw - 18rem) / 4), 50vw',
  pair: '(min-width: 59rem) calc((100vw - 18rem) / 2), 100vw',
  mixed: '(min-width: 59rem) calc((100vw - 18rem) * .61), 100vw',
};

function storyChapter(p, c) {
  if (!CHAPTER_KINDS.has(c.chapter)) throw new Error(`${p.slug}: unknown chapter ${c.chapter}`);
  const byId = (id) => p.media.find((m) => m.id === id) || (() => { throw new Error(`${p.slug}: no media ${id}`); })();
  const frames = (ids, layout) => {
    if (!GROUP_SIZES[layout]) throw new Error(`${p.slug}: unknown layout ${layout}`);
    return `<div class="wm-group wm-${layout === 'pair' ? 'pair-grid' : layout}${ids.length === 3 ? ' wm-three' : ''}">${ids.map((id) => storyFrame(byId(id), GROUP_SIZES[layout])).join('')}</div>`;
  };
  const head = `<div class="design-chapter-head"><h2 class="t-title"${langAttr(L(c.title))}>${esc(L(c.title))}</h2>${c.body ? t(c.body, 'design-chapter-copy', 'p') : ''}</div>`;
  let inner = '';
  if (c.chapter === 'mark') {
    inner = `<div class="wm-marks">${['light', 'night'].map((tone) => `<div class="wm-ground wm-${tone}">${c.marks.map((k) =>
      `<div class="wm-mark-cell wm-mark-${k.key}">${markSvg(k.key, k.label)}<span class="wm-mark-name">${esc(L(k.role))}</span></div>`).join('')}</div>`).join('')}</div>`;
  } else if (c.chapter === 'typeface') {
    const lic = LANG === 'ua' ? '/ua/tembrava/license/' : '/tembrava/license/';
    inner = `<div class="wm-type">
      ${c.specimen.map((s) => `<p class="tembrava wm-specimen"${langAttr(s)}>${esc(s)}</p>`).join('')}
      <p class="tembrava wm-specimen-line"${langAttr(c.specimenLine)}>${esc(c.specimenLine)}</p>
      <div class="wm-alphabet" role="group" tabindex="0" aria-label="${attr(L(c.title))}">${c.lines.map((k) => markSvg(k, marks.lines[k].text, 'wm-line')).join('')}</div>
      <div class="wm-pair">
        <figure><p class="tembrava wm-ss"${langAttr(c.ss01.text)}>${esc(c.ss01.text)}</p><figcaption>${esc(L(c.ss01.default))}</figcaption></figure>
        <figure><p class="tembrava wm-ss wm-ss01"${langAttr(c.ss01.text)}>${esc(c.ss01.text)}</p><figcaption>${esc(L(c.ss01.feature))}</figcaption></figure>
      </div>
      <div class="wm-dlig">
        <p class="tembrava wm-typed">${esc(c.dlig.typed)}</p>
        <span class="wm-arrow" aria-hidden="true">→</span>
        ${markSvg('wordmusic', 'word&music')}
      </div>
      ${t(c.dlig.note, 'design-chapter-copy wm-note', 'p')}
      <p class="prose wm-links"><a href="${lic}">${esc(L(c.licence))}</a></p>
    </div>`;
  } else if (c.chapter === 'system') {
    inner = `<div class="wm-palettes">${c.palettes.map((pal) => `<div class="wm-palette">
        <p class="wm-palette-name"${langAttr(L(pal.name))}>${esc(L(pal.name))}</p>
        <ul class="wm-swatches">${pal.colours.map((col) => /^#[0-9a-f]{6}$/i.test(col.hex) ? col : (() => { throw new Error(`${p.slug}: bad colour ${col.hex}`); })()).map((col) => `<li><span class="wm-chip" style="background:${attr(col.hex)}"></span><span class="wm-role">${esc(L(c.roles[col.role]))}</span><span class="wm-hex">${esc(col.hex.toUpperCase())}</span></li>`).join('')}</ul>
      </div>`).join('')}</div>
      <dl class="wm-hierarchy">${c.hierarchy.map((h) => `<div class="wm-level wm-${h.size}"><dt>${esc(L(h.level))}</dt><dd><span class="${h.face === 'tembrava' ? 'tembrava ' : ''}wm-sample"${langAttr(h.text)}>${esc(h.text)}</span>${h.note ? ` <span class="wm-note-small"${langAttr(h.note)}>${esc(h.note)}</span>` : ''}</dd></div>`).join('')}</dl>
      ${frames(c.media, 'pair')}`;
  } else {
    inner = c.groups.map((g) => frames(g.media, g.layout)).join('\n');
  }
  return `<section class="design-chapter wm-chapter col-full" data-chapter="${attr(c.chapter)}">
      ${head}
      ${inner}
    </section>`;
}

/* ---------------- project pages ---------------- */

/* Two projects can carry one name — word&music is filmed here and drawn there.
   In a tab or a search result the discipline tells them apart. */
const ownTitle = (p) =>
  projects.some((o) => o !== p && L(o.title) === L(p.title))
    ? `${L(p.title)}, ${L(DISCIPLINE[p.disciplines[0]]).toLowerCase()}`
    : L(p.title);

function projectPage(p, index) {
  const meta = projectMeta(p);
  const isVideo = p.media[0].type === 'video';
  const leadItems = p.media.filter((m) => m.lead);
  const restItems = p.media.filter((m) => m.type === 'image' && !m.lead);

  let sequence;
  if (isVideo) {
    sequence = p.media.map((m) => ({ ...m, title: L(m.title) })).map((v, i) => `<div class="span-${spanFor(dim(v.poster))}">
      ${player(v, i === 0)}
${p.slug === 'reels' ? '' : `      <p class="vid-title">${esc(v.title)}</p>`}
    </div>`).join('\n');
  } else if (p.disciplines.includes('photography')) {
    // The whole series, on the page: the chosen frames lead and the rest
    // follow in the same collage. Nothing waits behind a button — a series
    // cut short reads as all there is. The frames past the first screen are
    // lazy, so the page still costs only what is scrolled to.
    const series = leadItems.length ? leadItems.concat(restItems) : p.media;
    sequence = `<div class="col-full">${collage(series, p.slug, true)}</div>`;
  } else if (p.story) {
    sequence = p.story.map((c) => storyChapter(p, c)).join('\n');
  } else if (p.selectedIds) {
    // Each design case is a deliberate image sequence, with source-specific
    // captions and optional chapters. Artwork keeps its native proportions.
    sequence = p.media.map((m, i) => `<section class="design-chapter col-full">
      ${m.title ? `<div class="design-chapter-head"><h2 class="t-title">${esc(L(m.title))}</h2>${m.body ? t(m.body, 'design-chapter-copy', 'p') : ''}</div>` : ''}
      <figure class="design-figure">
        <div class="design-frame">${img(m.src, L(m.caption) || m.alt, { eager: i === 0, sizes: '(min-width: 59rem) calc(100vw - 18rem), 100vw' })}</div>
        ${m.caption ? t(m.caption, 'design-caption', 'figcaption') : ''}
      </figure>
    </section>`).join('\n');
  } else {
    // Design projects are one or two deliberate objects; a collage of two
    // items is not a collage, it is two pictures with an excuse.
    sequence = p.media.map((m, i) =>
      `<div class="span-${spanFor(dim(m.src))}"><figure class="shot">${img(m.src, m.alt, { eager: i === 0, sizes: sizesFor(spanFor(dim(m.src))) })}</figure></div>`).join('\n');
  }

  const others = projects.filter((o) => o.slug !== p.slug);
  const related = [others[(index + 1) % others.length], others[(index + 2) % others.length]];
  const roles = p.scopeRole ? [L(p.scopeRole)] : p.roles.filter((r) => L(ROLE[r] || r) !== meta[0]).map((r) => L(ROLE[r] || r));

  const body = `
<main class="project g12" id="main">
  <div class="project-head col-8">
    <p class="eyebrow">${esc(meta[0])}${p.context === 'personal' && !p.section ? ' · ' + ui('personal') : ''}</p>
    <h1 class="project-title t-display">${esc(L(p.title))}</h1>
    ${t(p.shortDescription, 'project-dek t-lead col-7', 'p')}
    ${(p.descriptionParagraphs || []).map(paragraph => t(paragraph, 'project-dek t-lead col-7', 'p')).join('')}
    ${p.client || roles.length || p.year ? `<dl class="facts">
      ${p.client ? `<div><dt>${ui('client')}</dt><dd>${esc(clientName(p))}</dd></div>` : ''}
      ${roles.length ? `<div><dt>${ui('role')}</dt><dd>${esc(roles.join(', '))}</dd></div>` : ''}
      ${p.year ? `<div><dt>${ui('year')}</dt><dd>${esc(p.year)}</dd></div>` : ''}
    </dl>` : ''}
    ${p.execution ? `<p class="execution-note">${esc(L({ en: 'Execution work for ', ua: 'Виконавча робота для ' }))}${esc(clientName(p))}.</p>` : ''}
  </div>

  <div class="seq col-full g12" style="padding-inline:0">
${sequence}
  </div>

  ${p.imageNote ? t(p.imageNote, 'image-note t-meta col-7', 'p') : ''}

  ${p.credits.length ? `<div class="credits col-7">
    <h2 class="section-label">${ui('credits')}</h2>
    <ul>${p.credits.map((c) => t(c, '', 'li')).join('')}</ul>
  </div>` : ''}

  ${p.externalLinks.length ? `<div class="col-7" style="margin-top:2rem">
    <ul class="bullets">${p.externalLinks.map((l) => `<li><a href="${l.href}" target="_blank" rel="noopener">${esc(l.label)} →</a></li>`).join('')}</ul>
  </div>` : ''}

  <section class="section col-full">
    <h2 class="section-label">${ui('next')}</h2>
    <div class="works works-pair">${related.map(workCard).join('')}</div>
  </section>

  <div class="col-full">${foot()}</div>
</main>`;

  return page({
    here: p.section ? `/${p.section}/` : '',
    path: workPath(p),
    title: `${ownTitle(p)} — ${ui('name')}`,
    description: L(p.shortDescription),
    body,
    ogImage: p.cover,
    head: p.story ? caseHead() : '',
  });
}

/* ---------------- text pages ---------------- */

function ratesPage() {
  const renderRows = (rows) => {
    const out = [];
    let prices = [], bullets = [], steps = [];
    const flush = () => {
      if (prices.length) { out.push(`<ul class="rate-list">${prices.join('')}</ul>`); prices = []; }
      if (bullets.length) { out.push(`<ul class="bullets">${bullets.join('')}</ul>`); bullets = []; }
      if (steps.length) { out.push(`<ol class="steps">${steps.join('')}</ol>`); steps = []; }
    };
    for (const r of rows) {
      if (r.kind === 'price') {
        /* A short amount sits opposite its label; a long one is a condition,
           not a figure, so it takes its own line and reads left-aligned. */
        const long = L(r.amount).length > 28;
        prices.push(`<li>${t(r.label)}${t(r.amount, long ? 'amount amount-long' : 'amount')}</li>`);
        continue;
      }
      if (r.kind === 'bullet') { bullets.push(t(r, '', 'li')); continue; }
      if (r.kind === 'step') {
        steps.push(`<li><span class="n">${String(steps.length + 1).padStart(2, '0')}</span><span>${t(r.title, '', 'b')}${t(r.text)}</span></li>`);
        continue;
      }
      flush();
      if (r.kind === 'group') out.push(`<div class="rate-group"><h3>${esc(L(r))}</h3></div>`);
      else out.push(t(r, r.kind === 'note' ? 'page-intro' : '', 'p'));
    }
    flush();
    return out.join('\n');
  };

  const sections = rates.sections.map((s) => `
  <section class="section col-full g12" style="padding-inline:0">
    <h2 class="section-label col-full" id="${s.id}">${esc(L(s.title))}</h2>
    <div class="prose col-8" style="margin-top:1.1rem">${renderRows(s.rows)}</div>
  </section>`).join('\n');

  const body = `
<main class="page g12" id="main">
  <div class="page-head col-8">
    <p class="eyebrow">${ui('commercial')}</p>
    <h1 class="page-title t-title">${ui('rates')}</h1>
    <div class="prose t-lead col-7" style="margin-top:1.2rem">${rates.intro.map((p) => t(p, '', 'p')).join('')}</div>
  </div>
  ${sections}
  <div class="col-full">${foot()}</div>
</main>`;
  return page({
    here: '/rates/',
    path: '/rates/',
    title: `${UI.rates[LANG].replace('&amp;', '&')} — ${ui('name')}`,
    description: L(rates.intro[0]),
    body,
  });
}

const ABOUT = [
  {
    en: 'I currently work in video editing and graphic design, and take commissions in both: I edit interviews, YouTube series and social-media videos, design and typeset books, and create publications and printed materials. I am also an experienced photographer and videographer: I have photographed people and events, and keep a street-photography series about the city, spontaneous scenes and landscapes. I work remotely.',
    ua: 'Зараз займаюся відеомонтажем і графічним дизайном та беру замовлення в цих напрямках: монтую інтерв’ю, YouTube-серії й ролики для соцмереж, проєктую й верстаю книжки, створюю видання та поліграфічну продукцію. Також маю досвід фото- й відеозйомки: знімав людей і події, веду серію вуличних світлин — про місто, випадкові сцени і краєвиди. Працюю дистанційно.',
  },
];

const PORTRAIT_ALT = {
  en: 'Kyrylo Rusanivsky with a camera at a cafe table in Kyiv',
  ua: 'Кирило Русанівський з камерою за столиком кафе в Києві',
};

function infoPage() {
  const body = `
<main class="page g12" id="main">
  <div class="about-copy">
    <p class="eyebrow">${ui('info')}</p>
    <h1 class="page-title t-title">${ui('name')}</h1>
    <div class="prose t-lead about-prose">${ABOUT.map((p) => t(p, '', 'p')).join('')}</div>
  </div>
  <div class="about-figure">
    <figure class="portrait">
      <picture>
        <source type="image/avif" srcset="/media/portrait/photo-640.avif 640w, /media/portrait/photo-768.avif 768w" sizes="(min-width: 59rem) 20.4rem, (min-width: 34rem) 22.1rem, 92vw">
        <source type="image/webp" srcset="/media/portrait/photo-640.webp 640w, /media/portrait/photo-768.webp 768w" sizes="(min-width: 59rem) 20.4rem, (min-width: 34rem) 22.1rem, 92vw">
        <img src="/media/portrait/photo-768.webp" width="768" height="960" alt="${attr(L(PORTRAIT_ALT))}" fetchpriority="high" loading="eager" decoding="async">
      </picture>
    </figure>
  </div>

  <section class="section col-full g12" style="padding-inline:0">
    <div class="pair-left">
      <h2 class="section-label">${ui('capabilities')}</h2>
      <dl class="spec-list">
        ${CAPABILITIES.map((c) => `<div><dt>${esc(L(c.k))}</dt><dd>${esc(L(c.v))}</dd></div>`).join('')}
      </dl>
    </div>
    <div class="pair-right">
      <h2 class="section-label">${ui('selectedClients')}</h2>
      <ul class="client-list">
        ${clients.map((c) => `<li><a href="${c.href}" target="_blank" rel="noopener">${esc(c.name)}</a></li>`).join('')}
      </ul>
    </div>
  </section>

  <section class="section col-full g12" style="padding-inline:0">
    <h2 class="section-label col-full">${ui('elsewhere')}</h2>
    <ul class="client-list two-col col-7">
      <li><a href="mailto:${EMAIL}">${EMAIL}</a></li>
      ${PROFILES.map(([h, l]) => `<li><a href="${h}" target="_blank" rel="noopener">${l}</a></li>`).join('\n      ')}
    </ul>
  </section>
  <div class="col-full">${foot()}</div>
</main>`;
  return page({
    here: ABOUT_PATH,
    path: ABOUT_PATH,
    title: `${ui('info')} — ${ui('name')}`,
    description: L(ABOUT[0]),
    body,
  });
}

const ENQ_TITLE = {
  en: 'Tell me the format, the deadline and the budget.',
  ua: 'Напишіть формат, дедлайн і бюджет.',
};
const ENQ_INTRO = {
  en: 'Write in whichever channel suits you. I reply within one business day.',
  ua: 'Пишіть у зручний спосіб. Відповідаю протягом одного робочого дня.',
};
const ENQ_FORM_NOTE = {
  en: 'This opens your mail client with the answers filled in — nothing is sent anywhere else.',
  ua: 'Форма відкриє ваш поштовий клієнт із заповненими відповідями — більше нікуди нічого не йде.',
};

function enquiriesPage() {
  const body = `
<main class="page g12 enquiries-page" id="main">
  <div class="page-head col-8">
    <p class="eyebrow">${ui('enquiries')}</p>
    <h1 class="page-title t-title">${esc(L(ENQ_TITLE))}</h1>
    ${t(ENQ_INTRO, 'page-intro t-lead', 'p')}
  </div>

  <section class="section col-full g12" style="padding-inline:0">
    <h2 class="section-label col-7">${ui('direct')}</h2>
    <ul class="channels col-7">
      <li><a href="mailto:${EMAIL}"><span>${EMAIL}</span><span class="who">Email</span></a></li>
      <li><a href="https://t.me/rusanivsky" target="_blank" rel="noopener"><span>@rusanivsky</span><span class="who">Telegram</span></a></li>
      <li><a href="https://wa.me/380938676581" target="_blank" rel="noopener"><span>+38 093 867 65 81</span><span class="who">WhatsApp</span></a></li>
    </ul>
  </section>

  <section class="section col-full g12" style="padding-inline:0">
    <h2 class="section-label col-7">${ui('shortBrief')}</h2>
    <p class="page-intro col-7">${esc(L(ENQ_FORM_NOTE))} <a href="${href('/rates/')}">${ui('rates')}</a> ${ui('ratesCovers')}</p>
    <form class="brief col-7" id="brief" data-mailto="${EMAIL}" data-subject="${attr(ui('briefSubject'))}"${brief.endpoint ? ` data-endpoint="${attr(brief.endpoint)}"` : ''}
          data-sending="${attr(ui('briefSending'))}" data-sent="${attr(ui('briefSent'))}"
          data-fallback="${attr(ui('briefFallback'))}">
      <label for="b-contact">${ui('yourContact')}</label>
      <input id="b-contact" name="Contact" type="text" required
             aria-describedby="b-contact-note" autocomplete="email">
      <p class="field-note" id="b-contact-note">${ui('contactHint')}</p>
      <label for="b-disc">${ui('discipline')}</label>
      <span class="brief-select">
        <select id="b-disc" name="Discipline">
          <option>${ui('videoEditing')}</option>
          <option>${ui('graphicDesign')}</option>
        </select>
      </span>
      <label for="b-dead">${ui('deadline')}</label>
      <input id="b-dead" name="Deadline" type="text" autocomplete="off">
      <label for="b-budget">${ui('budget')}</label>
      <input id="b-budget" name="Budget" type="text" autocomplete="off">
      <label for="b-msg">${ui('message')}</label>
      <textarea id="b-msg" name="Message"></textarea>
      <p class="hp" aria-hidden="true">
        <label for="b-company">Company</label>
        <input id="b-company" name="company" type="text" tabindex="-1" autocomplete="off">
      </p>
      <button type="submit">${ui('send')}</button>
      <p class="brief-state" id="brief-state" role="status" aria-live="polite"></p>
      <noscript><p class="field-note">${ui('briefNoJs')}</p></noscript>
    </form>
  </section>

  <div class="col-full">${foot()}</div>
</main>`;
  return page({
    here: '/enquiries/',
    path: '/enquiries/',
    title: `${ui('enquiries')} — ${ui('name')}`,
    description: L(ENQ_INTRO),
    body,
  });
}

/* Street photography: not commissioned, never finished, gathered into named
   series. The section intro is the text the placeholder page carried before
   the frames landed; the list below it grows a card per series. */
const STREET_INTRO = {
  en: 'Street-photography series about the city, spontaneous scenes and landscapes. It is not commissioned work and it is never finished — it runs alongside everything else.',
  ua: 'Серії вуличних світлин — про місто, випадкові сцени і краєвиди. Це не замовна робота і вона ніколи не завершена: вона триває поряд з усім іншим.',
};

function streetPage() {
  const list = projects.filter((p) => p.section === 'street');
  const body = `
<main class="page g12" id="main">
  <div class="page-head col-8">
    <p class="eyebrow">${ui('personal')}</p>
    <h1 class="page-title t-title">${ui('street')}</h1>
    ${t(STREET_INTRO, 'page-intro t-lead col-7', 'p')}
  </div>
  <section class="section col-full">
    <h2 class="section-label">${ui('series')}</h2>
    <div class="works selection">${list
      .map((p, i) => workCard(p, { lead: i === 0, curated: true }))
      .join('\n')}</div>
  </section>
  <div class="col-full">${foot()}</div>
</main>`;
  return page({
    here: '/street/',
    path: '/street/',
    title: `${ui('street')} — ${ui('name')}`,
    description: L(STREET_INTRO),
    body,
  });
}

/* The privacy notice is the one page of the old site that is not portfolio:
   a legal text with its own indexed URL. Every sentence below is copied
   verbatim from rusanivsky.com/privacy/ and its Ukrainian twin — the words
   are not re-edited here, only moved into the two-language rendering the
   rest of the site uses. The date the notice carries is the date it was last
   changed by its author, not the date of this port. */
const PRIVACY_TITLE = { en: 'Privacy', ua: 'Приватність' };
const PRIVACY_DEK = {
  en: 'This short notice explains what happens when you visit rusanivsky.com. It was last updated on 12 September 2026.',
  ua: 'Це коротке повідомлення пояснює, що відбувається, коли ви відвідуєте rusanivsky.com. Оновлено 12 вересня 2026 року.',
};
const PRIVACY = [
  { h: { en: 'Analytics', ua: 'Аналітика' },
    p: [
      { en: 'This site uses Google Analytics 4 to understand which pages are visited and how the site is used. Google Analytics may collect page views, session information, approximate location, browser and device information, and interactions such as scrolling and clicks on contact links.',
        ua: 'Цей сайт використовує Google Analytics 4, щоб розуміти, які сторінки відвідують і як використовують сайт. Google Analytics може збирати перегляди сторінок, інформацію про сеанси, приблизне місцезнаходження, дані браузера й пристрою, а також взаємодії — наприклад прокручування та кліки на контактні посилання.' },
      { en: 'The site does not send the contents of your messages or contact details to Google Analytics. The Analytics tag uses the first-party _ga cookie to distinguish visitors and sessions.',
        ua: 'Сайт не надсилає вміст ваших повідомлень або контактні дані до Google Analytics. Тег Analytics використовує власний cookie-файл _ga, щоб розрізняти відвідувачів і сеанси.' },
    ] },
  { h: { en: 'Your choices', ua: 'Ваш вибір' },
    p: [
      { en: 'You can delete or block cookies in your browser settings. You can also use browser tools that disable Google Analytics measurement. Some site functions, such as language preference, may use local browser storage.',
        ua: 'Ви можете видалити або заблокувати cookie у налаштуваннях браузера. Також можна використовувати інструменти браузера, які вимикають вимірювання Google Analytics. Деякі функції сайту, наприклад вибір мови, можуть використовувати локальне сховище браузера.' },
    ],
    link: { href: 'https://policies.google.com/privacy',
            label: { en: 'Read Google’s Privacy Policy', ua: 'Читайте Політику конфіденційності Google' } } },
  { h: { en: 'Contact', ua: 'Контакт' },
    p: [], mail: { en: 'For questions about this notice or the site, write to ',
                   ua: 'Якщо у вас є запитання про це повідомлення або сайт, напишіть на ' } },
];

function privacyPage() {
  const sections = PRIVACY.map((s) => `
  <section class="section col-full g12" style="padding-inline:0">
    <h2 class="section-label col-full">${esc(L(s.h))}</h2>
    <div class="prose col-7" style="margin-top:1.1rem">
      ${s.p.map((x) => t(x, '', 'p')).join('')}
      ${s.link ? `<p><a href="${s.link.href}" target="_blank" rel="noopener">${esc(L(s.link.label))}</a></p>` : ''}
      ${s.mail ? `<p>${esc(L(s.mail))}<a href="mailto:${EMAIL}">${EMAIL}</a>.</p>` : ''}
    </div>
  </section>`).join('');

  const body = `
<main class="page g12" id="main">
  <div class="page-head col-8">
    <p class="eyebrow">${esc(L(PRIVACY_TITLE))}</p>
    <h1 class="page-title t-title">${esc(L(PRIVACY_TITLE))}</h1>
    ${t(PRIVACY_DEK, 'page-intro t-lead col-7', 'p')}
  </div>
${sections}
  <div class="col-full">${foot()}</div>
</main>`;
  return page({
    here: '/privacy/',
    path: '/privacy/',
    title: `${L(PRIVACY_TITLE)} — ${ui('name')}`,
    description: L(PRIVACY_DEK),
    body,
  });
}

/* The download preserves the original EULA bytes. The HTML changes only
   paragraph wrapping; all words and section headings come from the same text. */
const TEMBRAVA_EULA = readFileSync(new URL('../data/tembrava-license.txt', import.meta.url), 'utf8');
const TEMBRAVA_TITLE = { en: 'Tembrava Display licence', ua: 'Ліцензія Tembrava Display' };
const TEMBRAVA_DEK = {
  en: 'Commercial font licence. EULA 1.0, 1 October 2026, for Tembrava Display 0.9.5 and later updates. Current version: Tembrava Display 1.0.',
  ua: 'Комерційна ліцензія шрифту. EULA 1.0 від 1 жовтня 2026 року для Tembrava Display 0.9.5 і наступних оновлень. Поточна версія — Tembrava Display 1.0.',
};
const TEMBRAVA_TYPES = [
  { h: 'Desktop', p: {
    en: 'Install on up to 5 computers by default. Create commercial printed matter, PDF, images, video, packaging, signage, merchandise, logos and other static artwork for yourself or clients.',
    ua: 'За замовчуванням — до 5 комп’ютерів. Друк, PDF, зображення, відео, пакування, вивіски, товари, логотипи й інші статичні роботи для себе та клієнтів; комерційне використання результату дозволено.',
  } },
  { h: 'Web', p: {
    en: 'Self-host WOFF2 via CSS @font-face on the domains named in the Licence Certificate. The default limit is 50,000 page views per month. Serve font files only to those domains and do not offer direct downloads.',
    ua: 'Самостійний хостинг WOFF2 через CSS @font-face на доменах, вказаних у Licence Certificate. За замовчуванням — 50 000 переглядів на місяць. Файли мають обслуговувати лише ці домени й бути недоступними для прямого завантаження.',
  } },
  { h: 'App / Digital Publication', p: {
    en: 'Embed in applications, games or electronic publications without exposing a separate font file to end users. The default limit is 1 title.',
    ua: 'Вбудовування в застосунки, ігри та електронні видання без доступу користувачів до окремого файла шрифту. За замовчуванням — 1 назва.',
  } },
  { h: { en: 'Broadcast / Advertising', ua: 'Трансляція / Реклама' }, p: {
    en: 'Films, television, streaming, online video advertising and paid social campaigns are covered by Desktop. Embedding in broadcast graphics systems requires App.',
    ua: 'Фільми, телебачення, стрімінг, відеореклама та платні кампанії в соцмережах входять у Desktop. Вбудовування в системи телевізійної графіки потребує App.',
  } },
  { h: { en: 'Extended Scope', ua: 'Розширена ліцензія' }, p: {
    en: 'Higher limits, server-side or on-demand generation of customised products, and AI or machine-learning training data sets require a separate written licence.',
    ua: 'Більші ліміти, серверна генерація персоналізованих продуктів або генерація на вимогу, а також навчальні набори даних для ШІ чи машинного навчання потребують окремої письмової ліцензії.',
  } },
];
const TEMBRAVA_NOTES = [
  {
    en: 'This overview explains the licence; the full English EULA below is authoritative. The purchased types and limits are recorded in your invoice or Licence Certificate. If a limit is not stated, the EULA defaults apply. The font is licensed, not sold.',
    ua: 'Цей огляд пояснює ліцензію; юридично чинний текст — повна англійська EULA нижче. Придбані типи й ліміти вказуються у рахунку або Licence Certificate. Якщо ліміт не вказано, діють ліміти EULA за замовчуванням. Ви отримуєте ліцензію на використання шрифту.',
  },
  {
    en: 'Editable document embedding is permitted. Recipients may view, print and edit the document but may not install or extract the font for independent use. Font files may not be shared; modification is limited to the exceptions in Section 5.',
    ua: 'Вбудовування в документи з можливістю редагування дозволено. Отримувачі можуть переглядати, друкувати й редагувати документ, але не встановлювати чи витягувати шрифт для окремого використання. Поширювати файли шрифту заборонено; винятки щодо модифікації визначені у розділі 5.',
  },
  {
    en: 'Artwork converted to outlines may be used in your own logos and trademarks, except for the reserved word&music and wm marks. A client needs its own licence to edit or produce further material; a Desktop licence may be transferred once to a client with written notice to the Licensor and deletion of your copies.',
    ua: 'Текст, переведений у криві, можна використовувати у власних логотипах і торгових знаках, крім зарезервованих знаків word&music та wm. Клієнтові для редагування або створення подальших матеріалів потрібна власна ліцензія. Desktop можна один раз передати клієнтові, письмово повідомивши ліцензіара та видаливши власні копії.',
  },
];

const licenceParagraphs = text => text.trim().split(/\n\s*\n/).map(p => `<p>${esc(p.replace(/\n/g, ' '))}</p>`).join('\n      ');

function tembravaLicencePage() {
  const [preamble, ...clauses] = TEMBRAVA_EULA.split(/(?=^\d+\. [A-Z][A-Z ]+$)/m);
  const sections = clauses.map(clause => {
    const end = clause.indexOf('\n');
    return `
    <section class="section g12" style="padding-inline:0">
      <h2 class="section-label col-full">${esc(clause.slice(0, end))}</h2>
      <div class="prose col-7" style="margin-top:1.1rem">
      ${licenceParagraphs(clause.slice(end))}
      </div>
    </section>`;
  }).join('');
  const body = `
<main class="page g12" id="main">
  <div class="page-head col-8">
    <p class="eyebrow">${esc(L({ en: 'Font licence', ua: 'Ліцензія шрифту' }))}</p>
    <h1 class="page-title t-title">${esc(L(TEMBRAVA_TITLE))}</h1>
    ${t(TEMBRAVA_DEK, 'page-intro t-lead', 'p')}
  </div>
  <section class="section col-full g12" style="padding-inline:0">
    <h2 class="section-label col-full">${esc(L({ en: 'Overview', ua: 'Стислий виклад' }))}</h2>
    <div class="prose col-7" style="margin-top:1.1rem">
      ${TEMBRAVA_NOTES.map(p => t(p, '', 'p')).join('\n      ')}
      <p><a href="/tembrava/license/LICENSE.txt" download="LICENSE.txt">${esc(L({ en: 'Download the full EULA (LICENSE.txt)', ua: 'Завантажити повну EULA (LICENSE.txt)' }))}</a></p>
      <p>${esc(L({ en: 'For a licence purchase or a question about scope, write to ', ua: 'Щоб придбати ліцензію або уточнити її обсяг, напишіть на ' }))}<a href="mailto:${EMAIL}">${EMAIL}</a>.</p>
    </div>
    <dl class="spec-list col-7">
      ${TEMBRAVA_TYPES.map(s => `<dt>${esc(L(s.h))}</dt><dd>${esc(L(s.p))}</dd>`).join('\n      ')}
    </dl>
  </section>
  <article class="col-full" id="full-eula" lang="en">
    <div class="g12" style="margin-top:3.4rem">
      <div class="prose col-7">${licenceParagraphs(preamble)}</div>
    </div>
${sections}
  </article>
  <div class="col-full">${foot()}</div>
</main>`;
  return page({ here: '', path: '/tembrava/license/', title: `${L(TEMBRAVA_TITLE)} — ${ui('name')}`, description: L(TEMBRAVA_DEK), body });
}

function notFound() {

  const body = `
<main class="page g12" id="main">
  <div class="page-head col-8">
    <p class="eyebrow">404</p>
    <h1 class="page-title t-title">${ui('notFound')}</h1>
    <p class="page-intro t-lead">${ui('tryInstead')} <a href="${href('/')}">${ui('selectedWork')}</a>, <a href="${href('/photo/')}">${ui('photography')}</a>, <a href="${href('/video/')}">${ui('video')}</a>, <a href="${href('/design/')}">${ui('design')}</a>, <a href="${href('/street/')}">${ui('street')}</a>.</p>
  </div>
  <div class="col-full">${foot()}</div>
</main>`;
  return page({ here: '', path: '/404.html', title: `${ui('notFound')} — ${ui('name')}`, description: L(UI.notFound), body, index: false });
}

/* Legacy addresses keep working: a canonical to the new target plus a meta
   refresh, which is all GitHub Pages allows without a server. No noindex —
   paired with a canonical it contradicts itself. */
function redirect(to) {
  return `<!DOCTYPE html>
<html lang="${LANG === 'ua' ? 'uk' : 'en'}">
<head>
<meta charset="utf-8">
<title>${ui('moved')} — ${ui('name')}</title>
<link rel="canonical" href="${SITE}${to}">
<meta http-equiv="refresh" content="0; url=${to}">
</head>
<body><p>${ui('movedTo')} <a href="${to}">${to}</a>.</p></body>
</html>
`;
}

/* ---------------- emit ---------------- */

const written = [];

function build(lang) {
  LANG = lang;
  const prefix = lang === 'ua' ? 'ua/' : '';
  const out = (path, html) => { write(prefix + path, html); written.push(prefix + path); };

  out('index.html', homePage());
  out('photo/index.html', practicePage({ here: '/photo/', discipline: 'photography' }));
  out('video/index.html', practicePage({ here: '/video/', discipline: 'video', extra: catalogueBlock() }));
  out('design/index.html', practicePage({ here: '/design/', discipline: 'design' }));
  out('street/index.html', streetPage());
  out('aboutme/index.html', infoPage());
  out('enquiries/index.html', enquiriesPage());
  out('rates/index.html', ratesPage());
  out('privacy/index.html', privacyPage());
  out('tembrava/license/index.html', tembravaLicencePage());
  out('404.html', notFound());
  projects.forEach((p, i) => out(`${workPath(p).slice(1)}index.html`, projectPage(p, i)));

  const LEGACY = {
    'photo/reportage/index.html': '/work/reportage/',
    'photo/culture-art/index.html': '/work/culture-and-art/',
    'photo/backstage/index.html': '/work/backstage/',
    'photo/portraits/index.html': '/work/portraits/',
    'photo/vechirky/index.html': '/work/reportage/',
    'photo/fotosesii/index.html': '/work/portraits/',
    'photo/baksteydzh/index.html': '/work/backstage/',
    'photo/mystetski-podii/index.html': '/work/culture-and-art/',
    'photo/koncerty-ta-vystavy/index.html': '/work/culture-and-art/',
    'photo/publichni-zahody/index.html': '/work/reportage/',
    'photo/art-events/index.html': '/work/culture-and-art/',
    'photo/concerts-theatre/index.html': '/work/culture-and-art/',
    'work/wordmusic-autumn/index.html': '/work/culture-and-art/',
    'work/wordmusic-winter/index.html': '/work/culture-and-art/',
    'work/wordmusic-roads/index.html': '/work/culture-and-art/',
    'work/wordmusic-christmas/index.html': '/work/culture-and-art/',
    'photo/parties/index.html': '/work/reportage/',
    'photo/photo-sessions/index.html': '/work/portraits/',
    'photo/public-events/index.html': '/work/reportage/',
    'work/dyvochyv/index.html': '/work/reels/',
    // The street series was briefly a project at /work/street/ before Street
    // became its own section and the series took its name (2026-10-02).
    'work/street/index.html': '/street/after-five/',
    /* Two addresses were transliterated Ukrainian, which an English reader can
       neither read nor recognise. The pages now answer to their translated
       names; the old addresses stay as redirects, because a link already given
       out is not mine to break. */
    'work/istoriya-ukrayini-2020/index.html': '/work/history-of-ukraine-2020/',
    'work/istorichna-shevchenkiana/index.html': '/work/historical-shevchenkiana/',
    'video/reels/index.html': '/video/',
    'video/short-form/index.html': '/video/',
    'video/interviewandvlogs/index.html': '/video/',
    'video/interviews/index.html': '/video/',
    'video/vlogs/index.html': '/video/',
    'video/music/index.html': '/video/',
    'video/documentary/index.html': '/video/',
    'design/covers/index.html': '/design/',
    'contacts/index.html': '/enquiries/',
    'terms/index.html': '/rates/',
    'info/index.html': ABOUT_PATH,
  };
  for (const [from, to] of Object.entries(LEGACY)) out(from, redirect(other(lang, to)));
}

LANGS.forEach(build);

const licenceDownload = new URL('../tembrava/license/LICENSE.txt', import.meta.url);
mkdirSync(dirname(fileURLToPath(licenceDownload)), { recursive: true });
copyFileSync(new URL('../data/tembrava-license.txt', import.meta.url), licenceDownload);
written.push('tembrava/license/LICENSE.txt');

/* A sitemap with both locales. On the staging host robots.txt closes the
   whole site and every page carries noindex; on the live host it opens and
   points at the sitemap. Both come out of the same switch, so the two can
   never disagree. */
const PUBLIC = ['/', '/photo/', '/video/', '/design/', ABOUT_PATH, '/enquiries/', '/rates/', '/privacy/', '/tembrava/license/',
  '/street/', ...projects.map(workPath)];
const today = new Date().toISOString().slice(0, 10);
// Keep existing dates: a rebuild is not a content update. Record the pages
// changed by this release explicitly, including both language variants.
const previousSitemap = new URL('../sitemap.xml', import.meta.url);
const previousDates = new Map(existsSync(previousSitemap)
  ? [...readFileSync(previousSitemap, 'utf8').matchAll(/<url>\s*<loc>([^<]+)<\/loc>[\s\S]*?<lastmod>([^<]+)<\/lastmod>\s*<\/url>/g)].map(m => [m[1], m[2]])
  : []);
const PAGE_UPDATED = { '/': '2026-10-02', [ABOUT_PATH]: '2026-10-02', '/photo/': '2026-10-02', '/street/': '2026-10-11', '/street/a-place-to-pause/': '2026-10-11', '/street/after-five/': '2026-10-02', '/tembrava/license/': '2026-10-02' };
const lastmod = (lang, path) => PAGE_UPDATED[path] || previousDates.get(SITE + other(lang, path)) || today;
const urls = PUBLIC.map((path) => LANGS.map((lang) => `  <url>
    <loc>${SITE}${other(lang, path)}</loc>
${LANGS.map((alt) => `    <xhtml:link rel="alternate" hreflang="${alt === 'ua' ? 'uk' : 'en'}" href="${SITE}${other(alt, path)}"/>`).join('\n')}
    <xhtml:link rel="alternate" hreflang="x-default" href="${SITE}${path}"/>
    <lastmod>${lastmod(lang, path)}</lastmod>
  </url>`).join('\n')).join('\n');
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urls}
</urlset>
`);
written.push('sitemap.xml');

write('robots.txt', LIVE
  ? `User-agent: *
Allow: /

Sitemap: ${SITE}/sitemap.xml
`
  : `User-agent: *
Disallow: /
`);
written.push('robots.txt');

write('CNAME', `${HOST}\n`);
written.push('CNAME');

console.log(`wrote ${written.length} files (${written.filter((f) => f.startsWith('ua/')).length} Ukrainian)`);
