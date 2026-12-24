// Light copies of the site-wide stylesheet and script, and the page shell that
// links them (contract v2: page speed). Acceptance criteria AC-1…AC-3 and
// AC-5…AC-7, written from the contract independently of scripts/minify.mjs.
// AC-4 lives in tests/wordmusic-case.test.mjs and tests/wordmusic-case-font.py.
import test, { before, describe } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { Script, runInNewContext } from 'node:vm';
import { minifyCss, minifyJs } from '../scripts/minify.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = path => readFileSync(resolve(root, path), 'utf8');
const version = path => createHash('sha1').update(readFileSync(resolve(root, path))).digest('hex').slice(0, 8);
const decode = s => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const attrs = tag => Object.fromEntries([...tag.matchAll(/([\w:-]+)(?:="([^"]*)")?/g)].map(m => [m[1], decode(m[2] ?? '')]));
const tags = (html, name) => [...html.matchAll(new RegExp(`<${name}\\b[^>]*>`, 'g'))].map(m => attrs(m[0].slice(name.length + 1)));
const build = () => execFileSync(process.execPath, ['scripts/build.mjs'], { cwd: root, env: { ...process.env, SITE_ENV: 'live' }, stdio: 'pipe' });

const COPIES = [
  { source: 'styles/site.css', light: 'min/site.css', minify: minifyCss },
  { source: 'scripts/site.js', light: 'min/site.js', minify: minifyJs },
];

// ---------- pages ----------

function htmlFiles(dir = root, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.') || ['node_modules', 'media'].includes(entry.name)) continue;
    const path = resolve(dir, entry.name);
    if (entry.isDirectory()) htmlFiles(path, out);
    else if (entry.name.endsWith('.html')) out.push(relative(root, path));
  }
  return out.sort();
}
// The page shell is recognised by its skip link, not by the assets under test.
const isShell = html => tags(html, 'a').some(a => a.class === 'skip' && a.href === '#main');
let shellCache;
function shellPages() {
  if (shellCache) return shellCache;
  const pages = [];
  for (const path of htmlFiles()) {
    const html = read(path);
    if (isShell(html)) { pages.push({ path, html }); continue; }
    // Whatever is not a shell page is a redirect, a brand sheet or a private page.
    assert.ok(/http-equiv="refresh"/.test(html) || /^(?:brand|r)\//.test(path), `${path}: neither a shell page nor a known exception`);
  }
  const en = pages.map(p => p.path).filter(p => !p.startsWith('ua/'));
  const ua = pages.map(p => p.path).filter(p => p.startsWith('ua/')).map(p => p.slice(3));
  assert.deepEqual(ua, en, 'every shell page exists in both languages');
  for (const path of ['index.html', '404.html', 'photo/index.html', 'work/wordmusic-design/index.html']) {
    assert.ok(en.includes(path), `${path} is a shell page`);
  }
  return (shellCache = pages);
}

// ---------- CSS: a small reference reader ----------
// Reads a stylesheet into nested [prelude, children] / declaration lists of
// tokens. Comments vanish without leaving a space, as CSS Syntax has it.
// Whitespace is dropped only where the grammar ignores it, so two sheets read
// the same exactly when they mean the same.

const CSS_TOKEN = new RegExp([
  /(?<comment>\/\*[\s\S]*?\*\/)/,
  /(?<string>"(?:[^"\\\n]|\\[\s\S])*"|'(?:[^'\\\n]|\\[\s\S])*')/,
  /(?<url>url\(\s*(?!\s|["'])(?:[^)\\]|\\[\s\S])*\))/,
  /(?<space>\s+)/,
  /(?<word>[@#]?(?:[\w%-]|\.(?=\d)|[^\x00-\x7f]|\\[0-9a-fA-F]{1,6}\s?|\\[^\n])+)/,
  /(?<mark>[\s\S])/,
].map(r => r.source).join('|'), 'gu');

function readCss(css) {
  const tokens = [];
  for (const m of css.matchAll(CSS_TOKEN)) {
    const [type] = Object.entries(m.groups).find(([, v]) => v !== undefined);
    if (type === 'comment') continue;
    assert.ok(!(type === 'mark' && /["']/.test(m[0])), `unterminated string at ${m.index}`);
    assert.ok(!css.startsWith('/*', m.index), `unterminated comment at ${m.index}`);
    if (type !== 'space') tokens.push(m[0]);
    else if (tokens.at(-1) !== ' ') tokens.push(' ');
  }
  const loose = (list, marks) => list.filter((t, i) => t !== ' '
    || !(i === 0 || i === list.length - 1 || marks.includes(list[i - 1]) || marks.includes(list[i + 1])));
  const inside = list => list.filter((t, i) => t !== ' ' || (list[i - 1] !== '(' && list[i + 1] !== ')'));
  const prelude = list => inside(loose(list, list.find(t => t !== ' ')?.startsWith('@')
    ? [',', ':', '<', '>', '=']
    : [',', '>', '~', '+', '=', '[']));
  // Two parts of a value stay two tokens with or without a space between them;
  // the space itself has a meaning only around + and -, and before a bracket.
  const value = list => inside(loose(list, [',', '/', '*', '!']))
    .filter((t, i, all) => t !== ' ' || [all[i - 1], all[i + 1]].some(x => x === '+' || x === '-') || all[i + 1] === '(');
  const declaration = list => {
    const trimmed = loose(list, []);
    if (trimmed[0].startsWith('@')) return prelude(trimmed);
    const colon = trimmed.indexOf(':');
    assert.ok(colon > 0, `not a declaration: ${trimmed.join('')}`);
    return [...loose(trimmed.slice(0, colon), []), ':', ...value(trimmed.slice(colon + 1))];
  };
  let i = 0;
  const block = depth => {
    const out = [];
    let run = [];
    const flush = () => { if (run.some(t => t !== ' ')) out.push(declaration(run)); run = []; };
    for (; i < tokens.length; i += 1) {
      const t = tokens[i];
      if (t === '{') {
        const head = prelude(run);
        run = [];
        i += 1;
        out.push([head, block(depth + 1)]);
      } else if (t === '}') {
        assert.ok(depth > 0, 'unexpected }');
        flush();
        return out;
      } else if (t === ';') flush();
      else run.push(t);
    }
    assert.equal(depth, 0, 'missing }');
    flush();
    return out;
  };
  return block(0);
}

const sameCss = (source, message) => {
  const light = minifyCss(source);
  assert.deepEqual(readCss(light), readCss(source), `${message}\n  source: ${source}\n  light:  ${light}`);
  assert.equal(minifyCss(light), light, `minifying twice equals minifying once\n  source: ${source}\n  light:  ${light}`);
};

test('the reference reader tells apart what the browser tells apart', () => {
  const differ = [
    ['a :hover{color:red}', 'a:hover{color:red}'],
    ['.a .b{color:red}', '.a.b{color:red}'],
    [':is(.a) .b{color:red}', ':is(.a).b{color:red}'],
    ['a{width:calc(1px + 2px)}', 'a{width:calc(1px+2px)}'],
    ['a{width:calc((1px) - (2px))}', 'a{width:calc((1px)-(2px))}'],
    ['a{margin:0 -1px}', 'a{margin:0-1px}'],
    ['a{margin:0/**/auto}', 'a{margin:0auto}'],
    ['@media (a) and (b){a{color:red}}', '@media (a)and (b){a{color:red}}'],
    ['@media (a) and (b){a{color:red}}', '@media (a) and(b){a{color:red}}'],
    ['a{content:"a  b"}', 'a{content:"a b"}'],
    ['@media print{a :hover{color:red}}', '@media print{a:hover{color:red}}'],
  ];
  for (const [a, b] of differ) assert.notDeepEqual(readCss(a), readCss(b), `${a} ≠ ${b}`);
  assert.deepEqual(readCss('a , b {\n  color : red ;\n  margin : 0 auto ;\n}\n'), readCss('a,b{color:red;margin:0 auto}'));
  assert.deepEqual(readCss('a{margin:0/**/auto}'), readCss('a{margin:0 auto}'));
  assert.deepEqual(readCss('.a/**/.b{top:0}'), readCss('.a.b{top:0}'));
  assert.deepEqual(readCss('@media (min-width: 61rem) { a > b { top: 0 } }'), readCss('@media (min-width:61rem){a>b{top:0}}'));
  assert.throws(() => readCss('a{color:red'));
  assert.throws(() => readCss('a{color:red}}'));
  assert.throws(() => readCss('a{color:red} /* open'));
});

// ---------- AC-3: the stylesheet minifier ----------

const CSS_CASES = {
  'strings are opaque': [
    String.raw`.a::before{content:"/* kept */"}`,
    String.raw`.a::before{content:"a  b ;  } .x { color : red"}`,
    String.raw`.a::after{content:'//  "quoted"  \'  /*'} .b{color:red}`,
    String.raw`.a::after{content:"\\"} /* gone */ .b::after{content:"\201C "}`,
    String.raw`.a{quotes:"« " " »" '„' '“'}`,
    `.a{grid-template-areas:\n  "head  head"\n  "side main"\n}`,
  ],
  'url() is opaque': [
    '.a{background:url(//cdn.example.com/a.png) no-repeat 50% 50%}',
    '.a{background:url(https://example.com/*/b*/c.png)} .b{color:red}',
    `.a{background:url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1 1'><path d='M0 0 L 1 1'/></svg>") 0 0 / 100% auto}`,
    '.a{mask:url( "/x  y.svg" ) center / contain no-repeat , linear-gradient( #000 , #000 )}',
    '@font-face { font-family : "A B" ; src : url("/f/a.woff2") format("woff2") , local( "A  B" ) ; unicode-range : U+0-FF , U+2000-206F }',
  ],
  'comments go, whatever is written in them': [
    `/* don't "close */ .a { color : red } /* it's } fine { */ .b { color : blue }`,
    '/**/.a{color:red}/***/ .b{color:red}/* ** // */.c{color:red}/* /* */.d{color:red}',
    '/*/ .x { color: red } /* */ .a { color: blue }',
    '.a { /* color: red; */ top: 0; /* last; */ } /* tail */',
    '.a { color: red; /* one */ /* two */ }\n\n/* =====\n   Section\n   ===== */\n\n.b { top: 0 }',
    '.a, /* the other */ .b { color : /* why */ red }',
    '@media /* wide */ (min-width: 61rem) /* only */ { .a { top: 0 } }',
  ],
  'a comment is not a space, nor the lack of one': [
    '.a{margin:0 /* top */ auto}',
    '.a{margin:0/* top */auto}',
    '.a{margin:1px/**/2px}',
    '.a/* compound */.b{color:red}',
    '.a /* descendant */ .b{color:red}',
    '.a/* descendant */ .b{color:red}',
    'a/* state of a */:hover{color:red}',
    'a /* any hovered child */:hover{color:red}',
  ],
  'descendant selectors': [
    'a :hover{color:red}', 'a:hover{color:red}', 'a ::before{color:red}', 'a::before{color:red}',
    '.a .b{color:red}', '.a.b{color:red}', '.a\n.b{color:red}', '.a #b{color:red}', '.a *{color:red}', '* .a{color:red}',
    '.a [data-x]{color:red}', '.a[data-x]{color:red}', '[data-x] .b{color:red}', '[data-x] [data-y]{color:red}',
    ':is(.a, .b) .c{color:red}', ':is( .a , .b ).c{color:red}', '.a:not(.b) .c{color:red}', '.a:not(.b) :focus-visible{color:red}',
    '.a > .b + .c ~ .d{color:red}', '.a >.b+ .c~.d{color:red}', '.a:nth-child(-n + 14) , .a:nth-child( 2n + 1 ){color:red}',
    'html[data-theme="dark"] :where(a , button) span{color:red}', String.raw`a[href$=".pdf" i]{color:red}`,
    String.raw`.md\:grid .a\ b{color:red}`, String.raw`.\31 23 .b{color:red}`,
    // The colon of a selector inside a block is not the colon of a declaration.
    '@media (min-width: 61rem) { a :hover { color: red } .a :is(b, i) { top : 0 } }',
    '@supports (display: grid) { @media print { .a :focus-within, .b:focus-within { top: 0 } } }',
    '.card { color : red; a :hover { top : 0 } &:hover { top : 0 } & :hover { top : 0 } & > .b { top : 0 } }',
  ],
  'space inside math functions': [
    '.a{width:calc(100% - 2rem)}', '.a{width:calc( 100%  -  2rem )}', '.a{width:calc(100%\n    - 2rem\n    + 1px)}',
    '.a{width:calc((100% - 1rem) / 2 + 3px)}', '.a{width:calc(1px + (2px - 3px) - 4px)}', '.a{width:calc(-1 * var(--x) + -2px)}',
    '.a{width:calc(var(--a) - var(--b))}', '.a{width:calc(var(--a) + 1px)}', '.a{width:calc(1px /* one */ + /* two */ 2px)}',
    '.a{font-size:clamp(1rem , .5rem + 2vw , 3rem)}', '.a{width:min(100% , 20rem + 2vw)}', '.a{--w : calc( (100cqw - 2 * var(--gap)) / 3 )}',
  ],
  'conditions of at-rules': [
    '@media (min-width: 61rem) and (max-width: 90rem) { .a { top: 0 } }',
    '@media screen and (min-width: 61rem) , print and (orientation: landscape) { .a { top: 0 } }',
    '@media not all and (hover: hover) { .a { top: 0 } }',
    '@media (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference) { .a { top: 0 } }',
    '@media (61rem <= width < 90rem) { .a { top: 0 } }',
    '@media (min-width: calc(60rem + 1px)) { .a { top: 0 } }',
    '@supports not (display: grid) { .a { top: 0 } }',
    '@supports (width: 1cqw) or (not (display: grid)) { .a { top: 0 } }',
    '@supports selector(:has(a)) and (display: grid) { .a { top: 0 } }',
    '@container card (min-width: 20rem) and (max-width: 30rem) { .a { top: 0 } }',
    '@import url("/a.css") screen and (min-width: 1px);\n.a { top: 0 }',
  ],
  'values made of several parts': [
    '.a{margin:0 -1rem 0 +1rem}', '.a{margin:0 auto!important;top:0 !important;left:0 ! important}',
    '.a{transform:translate( -50% , -50% ) scale( 1.1 ) rotate( -1deg )}', '.a{margin:var(--a) var(--b) -1px}',
    '.a{font:600 1rem / 1.5 "A B" , serif}', '.a{grid-area:1 / 2 / span 3 / -1}', '.a{color:rgb(0 0 0 / 40%)}',
    '.a{transition:opacity .2s ease , transform .3s cubic-bezier( .2 , 0 , 0 , 1 ) -.1s}',
    '.a{grid-template-columns:[full-start] minmax( 1rem , 1fr ) [main-start] repeat( 12 , 1fr ) [main-end]}',
    '.a{color:#fff;;top:0;}', '.a{color:red;;}', '.a{color:red; /* top: 0 */ ;}', '.a{}', '@keyframes k { from , 50% { top : 0 } to { top : -1px } }',
  ],
};

for (const [name, cases] of Object.entries(CSS_CASES)) {
  test(`AC-3 CSS: ${name}`, async t => {
    for (const source of cases) await t.test(source.replace(/\s+/g, ' ').slice(0, 90), () => { sameCss(source, name); });
  });
}

test('AC-3 CSS: Windows line ends and tabs are whitespace like any other', () => {
  const source = '.a\t.b,\r\n.c {\r\n\tmargin: 0\t-1px;\r\n\twidth: calc(1px\r\n\t\t+ 2px);\r\n}\r\n';
  sameCss(source, 'CRLF and tabs');
});

// ---------- AC-3: the script minifier ----------
// Every fixture runs twice, as written and minified, and must return the
// expected value both times.

const JS_CASES = {
  'strings are opaque': [
    [String.raw`return ['https://example.com/a', "/* kept */", 'a  //  b', "it's", 'say "/*"'];`,
      ['https://example.com/a', '/* kept */', 'a  //  b', "it's", 'say "/*"']],
    [String.raw`var a = 'it\'s // here'; var b = "\\"; // "gone"
      return [a, b, '\\' /* ' */, "\"/*"];`, ["it's // here", '\\', '\\', '"/*']],
    ["var a = 'one\\\n  two'; return a;", 'one  two'],
    ["return 'a `tick` b' + \"`\";", 'a `tick` b`'],
  ],
  'comments go, whatever is written in them': [
    [`// don't
      /* it's "open */ var a = 1; // /* not a block
      var b = 2; /* // not a line */ var c = 3; // */
      /**/ var d = 4; /***/ /* /* */ var e = 5; /*/ var e = 6; /* */
      // a \`template\` in a comment is only text
      return [a, b, c, d, e]; // the end`, [1, 2, 3, 4, 5]],
    ['return/* one */1', 1],
    ['var/**/a=typeof/**/1;return a/**/in/**/{number:1}', true],
    ['var a = 8; return a /* by */ / /* two */ 2 // half\n', 4],
    ['var a = 8, b = 2; return a/**// b/**/;', 4],
    ['var u = "x"; return { url: u, // the address\n  n: 1 /* one */ , };', { url: 'x', n: 1 }],
  ],
  'regular expressions are opaque': [
    [String.raw`return ['a/*b'.replace(/[/*]+/g, '-'), 'http://x'.split(/:\/\//), /[^/]*\/\*/.test('a/*')];`, ['a-b', ['http', 'x'], true]],
    [String.raw`var s = "it's  \"q\""; return [s.replace(/['"]/g, ''), s.replace(/  /, '_'), /\\/.test('\\'), /[\]/]  /.source];`,
      ['its  q', 'it\'s_"q"', true, '[\\]/]  ']],
    [String.raw`var f = function (s) { return /\/\/.*$/.test(s) }; return [f('a // b'), f('a')];`, [true, false]],
    [String.raw`var f = s => /a  b/.test(s); return [f('a  b'), !/a  b/.test('a b'), [/x  y/][0].source, true && /p  q/.source, false || /r  s/.source];`,
      [true, true, 'x  y', 'p  q', 'r  s']],
    [String.raw`var o = { re: /a  \/\/ b/ }, r = true ? /c  d/ : /e  f/; return [o.re.source, r.source, typeof /g  h/];`,
      ['a  \\/\\/ b', 'c  d', 'object']],
    [String.raw`switch ('a  b') { case /a  b/.exec('a  b')[0]: return 'hit'; default: return 'miss' }`, 'hit'],
    [`var n = 0; if (true) /a  b/.test('a  b') && (n = 1); return n;`, 1],
    [`var n = 0; { n = 1 }
      /a  b/.test('a  b') && (n = 2);
      return n;`, 2],
    ['return "a`b".split(/`/);', ['a', 'b']],
  ],
  'division is not a regular expression': [
    ['var a = 12, b = 3, c = 2; return [a / b / c, (a + b) / c, [a][0] / b / 2];', [2, 7.5, 2]],
    ['var i = 4, half = i++ / 2;\nreturn [half, i];', [2, 5]],
    ["var i = 4, half = i++ / 2; // it's half\nreturn [half, 'a  b'];", [2, 'a  b']],
    ["var i = 4, half = i-- / 2; /* it's half */ return [half, 'a  b'];", [2, 'a  b']],
    ["var o = { in: 4 }, half = o.in / 2; // it's half\nreturn [half, 'a  b'];", [2, 'a  b']],
    [`var w = 90, h = 3; var r = w / h; // "ratio"
      var q = (w) / h; /* 'q' */ return [r, q];`, [30, 30]],
    ['var o = { return: 8, in: 4, g: 2 }; return [o.return / 2 / 1, o.in / o.g / 1];', [4, 2]],
    ['var o = { a: 4 }; return { a: 4 }.a / 2 + (function () { return 6 })() / 3 / 1;', 4],
    ['var a = 6; return a / /3/.source;', 2],
  ],
  'signs that must not run together': [
    ['var a = 1, b = 2; return [a + +b, a - -b, a+ +b, a - - b];', [3, 3, 3, 3]],
    ['var a = 1, b = 2; var c = a + ++b, d = a - --b, e = a++ + b, f = a-- - b; return [c, d, e, f, a, b];', [4, -1, 3, 0, 1, 2]],
    ['var n = 3, out = []; while (n --> 0) out.push(n); return out;', [2, 1, 0]],
    ['var m = 2; return [1 < ! --m, 5 .toFixed(1), 5..toFixed(1), 1 - .5];', [false, '5.0', '5.0', 0.5]],
  ],
  'words that must not run together': [
    [`var ціна = 5, $a = 1, _b = 2;
      function сума (x) { return ціна + x }
      return [typeof ціна, сума(1), $a in { 1: 1 }, void $a === void _b, new Array(2) instanceof Array];`, ['number', 6, true, true, true]],
    [`var o = { get x () { return 1 }, async y () { return await 2 }, z: async () => 1 };
      var n = 0;
      for (const v of [1, 2]) n += v; for (const k in { 3: 1 }) n += +k;
      if (n === 6) n = 7; else if (n) n = 8; else n = 9;
      do n++; while (n < 9)
      return [o.x, n, delete o.x, 'x' in o, o.y instanceof Function];`, [1, 9, true, false, true]],
    ["var a = { b: { c: 1 } }; var { b: { c: d } } = a; let [ e , ...f ] = [1, 2, 3]; return [a ?.b ?.c, d, e, f, null ?? 'n'];", [1, 1, 1, [2, 3], 'n']],
    ['class A { static n = 1; #p = 2; static of (x) { return new this() } get p () { return this.#p } }\nreturn [A.n, A.of(1).p];', [1, 2]],
  ],
  'line ends that end a statement': [
    [`const a = 1
      const b = 2
      let c = a
      ++c
      const d = b
      /* a comment */
      const e = [c, d]
      return e`, [2, 2]],
    [`function f () {
        return
        1
      }
      function g () { return /* over
        two lines */ 1 }
      return [f() === undefined, g() === undefined]`, [true, true]],
    [`var f = function () { return 1 }
      var g = () => 2
      var o = { a: 1 }
      var p = [1, 2]
      var q = 'x'
      var r = /x/
      var s = f()
      return [g(), o.a, p.length, q, r.source, s]`, [2, 1, 2, 'x', 'x', 1]],
    [`out: for (const i of [1, 2]) {
        for (;;) {
          if (i) break
          out
        }
        continue
        out
      }
      return 'done'`, 'done'],
    ['var a = 1 // one\nvar b = 2 /* two */\nvar c = 3\r\nvar d = 4\r\n// five\r\nreturn [a, b, c, d]', [1, 2, 3, 4]],
    ['var a = 1 /* first\n   second */ var b = 2; return a + b', 3],
    [`var list = [3, 1, 2]
        .map(x => x * 2) // doubled
        // sorted
        .sort((a, b) => a - b)
      return list`, [2, 4, 6]],
  ],
};

const run = code => {
  const value = runInNewContext(`(function(){${code}\n})()`);
  return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
};
for (const [name, cases] of Object.entries(JS_CASES)) {
  test(`AC-3 JS: ${name}`, async t => {
    for (const [body, expected] of cases) {
      await t.test(body.replace(/\s+/g, ' ').slice(0, 90), () => {
        assert.deepEqual(run(body), expected, 'the fixture itself is right');
        // `return` needs a function around it for the minifier as well.
        const source = `var result = (function () {\n${body}\n})();`;
        const light = minifyJs(source);
        let value;
        try {
          value = runInNewContext(`${light}\n;result`);
        } catch (error) {
          assert.fail(`light copy does not run: ${error.message}\n  source: ${source}\n  light:  ${light}`);
        }
        assert.deepEqual(JSON.parse(JSON.stringify(value)), expected, `same result\n  source: ${source}\n  light:  ${light}`);
        assert.equal(minifyJs(light), light, `minifying twice equals minifying once\n  source: ${source}\n  light:  ${light}`);
      });
    }
  });
}

test('AC-3 JS: the strict-mode directive stays the first statement', () => {
  const source = "/* head */\n// head\n'use strict'; // on\nvar result = (function () { return this === undefined })();";
  assert.equal(runInNewContext(`${minifyJs(source)}\n;result`), true);
});

test('AC-3 JS: template literals and unterminated comments are refused, not mangled', () => {
  for (const source of [
    'var a = `x`;', 'var a = 1; var b = tag`x  ${ a } // y`;', 'var r = /`/, a = `x`;', "var s = '`' + `x`;",
    '/* never closed', 'var a = 1; /* never closed *', 'var a = 1; /*/', "var a = '*/'; /* open\nvar b = 2;",
  ]) assert.throws(() => minifyJs(source), `refused: ${source}`);
});

test('AC-3: minifying the site-wide sources twice equals minifying them once', () => {
  for (const c of COPIES) {
    const once = c.minify(read(c.source));
    assert.equal(c.minify(once), once, c.source);
  }
});

// Everything below reads what the live build wrote; the fixtures above do not
// depend on it.
describe('the live build', () => {
  let sourcesBefore;
  let sourcesAfter;
  before(() => {
    sourcesBefore = COPIES.map(c => read(c.source));
    const lightBefore = COPIES.map(c => read(c.light));
    try {
      // A leftover copy must never survive a build.
      for (const c of COPIES) writeFileSync(resolve(root, c.light), '/* stale */');
      build();
    } catch (error) {
      COPIES.forEach((c, i) => writeFileSync(resolve(root, c.light), lightBefore[i]));
      throw error;
    }
    sourcesAfter = COPIES.map(c => read(c.source));
  });

  // ---------- AC-1, AC-3: the two files the build writes ----------

  test('AC-1: the live build writes both light copies from their sources and leaves the sources alone', () => {
    COPIES.forEach((c, i) => {
      assert.equal(sourcesAfter[i], sourcesBefore[i], `${c.source}: not modified by the build`);
      assert.match(sourcesAfter[i], /\/\*[\s\S]*?\*\//, `${c.source}: keeps its comments`);
      assert.equal(read(c.light), c.minify(sourcesAfter[i]), `${c.light}: written from ${c.source}`);
    });
  });

  test('AC-3: the light copies are smaller than the sources', () => {
    for (const c of COPIES) {
      const [light, source] = [c.light, c.source].map(p => Buffer.byteLength(read(p)));
      assert.ok(light > 0 && light < source, `${c.light}: ${light} < ${source} bytes`);
    }
  });

  test('AC-3: min/site.css is valid, has no comments and says exactly what styles/site.css says', () => {
    const light = read('min/site.css');
    const outsideStrings = light.replace(/"(?:[^"\\\n]|\\[\s\S])*"|'(?:[^'\\\n]|\\[\s\S])*'|url\([^"')]*\)/g, '""');
    assert.ok(!outsideStrings.includes('/*'), 'no comments');
    const source = readCss(read('styles/site.css'));
    assert.ok(source.length > 100, 'the reader sees the whole stylesheet');
    assert.deepEqual(readCss(light), source);
  });

  // The copy lives in another folder: an address counted from the stylesheet has
  // to lead to the same file from there.
  test('AC-3: every url() of min/site.css leads where it leads from styles/site.css', () => {
    const addresses = path => [...read(path).replace(/\/\*[\s\S]*?\*\//g, '')
      .matchAll(/url\(\s*(?:"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)'|([^"')\s]+))\s*\)/g)]
      .map(m => m[1] ?? m[2] ?? m[3]).map(u => new URL(u, `https://rusanivsky.com/${path}`).href);
    const light = addresses('min/site.css');
    assert.ok(light.length, 'the stylesheet loads files');
    assert.deepEqual(light, addresses('styles/site.css'));
    for (const url of light.filter(u => u.startsWith('https://rusanivsky.com/'))) {
      const file = decodeURIComponent(new URL(url).pathname).slice(1);
      assert.ok(existsSync(resolve(root, file)), `${file} exists`);
    }
  });

  test('AC-3: min/site.js is valid, has no comments and parses to the same program as scripts/site.js', () => {
    assert.doesNotThrow(() => new Script(read('min/site.js'), { filename: 'min/site.js' }));
    // Node carries the acorn parser; asking for it needs a flag, hence the child process.
    const parse = `
      const { parse } = require('internal/deps/acorn/acorn/dist/acorn');
      const { readFileSync } = require('fs');
      const seen = process.argv.slice(1).map(file => {
        const comments = [];
        const tree = parse(readFileSync(file, 'utf8'), { ecmaVersion: 'latest', sourceType: 'script', onComment: comments });
        const text = JSON.stringify(tree, (key, value) => key === 'start' || key === 'end' ? undefined : typeof value === 'bigint' ? String(value) : value);
        return { comments: comments.length, size: text.length, tree: require('crypto').createHash('sha1').update(text).digest('hex') };
      });
      console.log(JSON.stringify(seen));`;
    const [source, light] = JSON.parse(execFileSync(process.execPath,
      ['--expose-internals', '-e', parse, resolve(root, 'scripts/site.js'), resolve(root, 'min/site.js')], { encoding: 'utf8' }));
    assert.ok(source.comments > 0 && source.size > 10000, 'the parser sees the whole script');
    assert.equal(light.comments, 0, 'no comments');
    assert.equal(light.tree, source.tree, 'the same syntax tree');
  });

  // ---------- AC-2: what the pages link ----------

  test('AC-2: every shell page links the light copies by content hash, and none links the sources', () => {
    const css = `/min/site.css?v=${version('min/site.css')}`;
    const js = `/min/site.js?v=${version('min/site.js')}`;
    const layout = `/scripts/gallery-layout.js?v=${version('scripts/gallery-layout.js')}`;
    for (const { path, html } of shellPages()) {
      const sheets = tags(html, 'link').filter(a => a.rel === 'stylesheet').map(a => a.href);
      const scripts = tags(html, 'script').map(a => a.src).filter(Boolean);
      assert.deepEqual(sheets.filter(h => h.includes('/site.css')), [css], `${path}: one site-wide stylesheet`);
      assert.deepEqual(scripts.filter(s => s.includes('/site.js')), [js], `${path}: one site script`);
      assert.equal(scripts.filter(s => s === layout).length, 1, `${path}: gallery layout by its own hash`);
      assert.ok(scripts.indexOf(js) > scripts.indexOf(layout), `${path}: site.js after gallery-layout.js`);
      assert.doesNotMatch(html, /\/styles\/site\.css|\/scripts\/site\.js/, `${path}: no link to the sources`);
    }
  });

  test('AC-2: the other assets stay where they were', () => {
    const only = (file, name, attribute, expected) => {
      const url = `/${file}?v=${version(file)}`;
      for (const { path, html } of shellPages()) {
        const found = tags(html, name).map(a => a[attribute]).filter(u => u?.includes(file.split('/').pop()));
        assert.deepEqual(found, expected(path.replace(/^ua\//, '')) ? [url] : [], `${path}: ${file}`);
      }
    };
    only('styles/wordmusic-case.css', 'link', 'href', p => p === 'work/wordmusic-design/index.html');
    only('scripts/design-masonry.js', 'script', 'src', p => p === 'design/index.html');
    only('scripts/gallery-layout.js', 'script', 'src', () => true);
    only('scripts/google-analytics.js', 'script', 'src', () => true);
  });

  // ---------- AC-5: covers ----------

  test('AC-5: only the first cover of a projects list is loaded eagerly', () => {
    for (const prefix of ['', 'ua/']) for (const section of ['photo', 'video', 'design', 'street']) {
      const path = `${prefix}${section}/index.html`;
      const html = read(path);
      const covers = [...html.matchAll(/<span\b([^>]*)>([\s\S]*?)<\/span>/g)]
        .filter(m => (attrs(m[1]).class || '').split(/\s+/).includes('work-cover'))
        .flatMap(m => tags(m[2], 'img'));
      assert.equal(covers.length, (html.match(/\bwork-cover\b/g) || []).length, `${path}: every cover read`);
      assert.ok(covers.length >= 2, `${path}: a list of projects`);
      covers.forEach((image, i) => {
        assert.equal(image.loading, i === 0 ? 'eager' : 'lazy', `${path}: cover ${i + 1} (${image.src})`);
        if (i === 0) assert.equal(image.fetchpriority, 'high', `${path}: first cover asked for first`);
        else assert.notEqual(image.fetchpriority, 'high', `${path}: cover ${i + 1} waits`);
      });
    }
  });

  // ---------- AC-6: speculation rules ----------

  // Reads a document rule the way the browser does: would this link be fetched?
  function matchesRule(where, link, page) {
    const list = v => (Array.isArray(v) ? v : [v]);
    const [[key, value], ...rest] = Object.entries(where);
    assert.equal(rest.length, 0, 'one predicate per object');
    if (key === 'and') return value.every(w => matchesRule(w, link, page));
    if (key === 'or') return value.some(w => matchesRule(w, link, page));
    if (key === 'not') return !matchesRule(value, link, page);
    if (key === 'href_matches') return list(value).some(p => new URLPattern(p, page).test(new URL(link.href, page).href));
    if (key === 'selector_matches') {
      return list(value).flatMap(s => s.split(',')).some(selector => {
        const parts = selector.trim().match(/^a?((?:\[[\w-]+(?:="?[\w-]+"?)?\])+)$/);
        assert.ok(parts, `selector understood by this test: ${selector}`);
        return [...parts[1].matchAll(/\[([\w-]+)(?:="?([\w-]+)"?)?\]/g)].every(([, name, v]) => name in link && (v === undefined || link[name] === v));
      });
    }
    return assert.fail(`unknown predicate ${key}`);
  }

  test('AC-6: every shell page has one valid prefetch rule for its own documents only', () => {
    for (const { path, html } of shellPages()) {
      const blocks = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)].filter(m => attrs(m[1]).type === 'speculationrules');
      assert.equal(blocks.length, 1, `${path}: exactly one <script type="speculationrules">`);
      let rules;
      assert.doesNotThrow(() => { rules = JSON.parse(blocks[0][2]); }, `${path}: valid JSON`);
      assert.ok(!('prerender' in rules), `${path}: no prerender`);
      assert.ok(Array.isArray(rules.prefetch) && rules.prefetch.length, `${path}: a prefetch list`);
      for (const rule of rules.prefetch) assert.equal(rule.eagerness, 'moderate', `${path}: moderate eagerness`);
      const page = `https://rusanivsky.com/${path.replace(/index\.html$/, '')}`;
      const fetched = link => rules.prefetch.some(rule => matchesRule(rule.where, link, page));
      for (const link of [{ href: '/photo/' }, { href: '/ua/work/portraits/' }, { href: '/' }]) {
        assert.ok(fetched(link), `${path}: ${link.href} is prefetched`);
      }
      for (const link of [
        { href: '/media/photo/a.webp' }, { href: '/media/video/a/b.mp4?v=1' }, { href: '/r/c928bffa/' }, { href: '/r/c928bffa/index.html' },
        { href: '/photo/', download: '' }, { href: '/tembrava/license/', download: 'eula.html' }, { href: '/photo/', target: '_blank' },
        { href: 'https://example.com/photo/' },
      ]) assert.ok(!fetched(link), `${path}: ${JSON.stringify(link)} is not prefetched`);
    }
  });

  // ---------- AC-7: landmarks, robots, titles ----------

  test('AC-7: the mobile bar is a <header>', () => {
    for (const { path, html } of shellPages()) {
      assert.equal(tags(html, 'header').filter(a => a.class === 'bar').length, 1, `${path}: one <header class="bar">`);
      assert.equal(tags(html, 'div').filter(a => a.class === 'bar').length, 0, `${path}: no <div class="bar">`);
    }
  });

  test('AC-7: in a live build only the two not-found pages are kept out of search', () => {
    for (const { path, html } of shellPages()) {
      const robots = tags(html, 'meta').filter(a => a.name?.toLowerCase() === 'robots').map(a => a.content);
      assert.deepEqual(robots, /^(?:ua\/)?404\.html$/.test(path) ? ['noindex'] : [], `${path}: robots meta`);
    }
  });

  test('AC-7: indexable pages of one language have distinct titles', () => {
    for (const ua of [false, true]) {
      const seen = new Map();
      for (const { path, html } of shellPages()) {
        if (path.startsWith('ua/') !== ua || path.endsWith('404.html')) continue;
        const titles = [...html.split('</head>')[0].matchAll(/<title>([^<]*)<\/title>/g)].map(m => decode(m[1]).trim());
        assert.equal(titles.length, 1, `${path}: one <title>`);
        assert.ok(titles[0], `${path}: title is not empty`);
        assert.ok(!seen.has(titles[0]), `${path} and ${seen.get(titles[0])} share the title "${titles[0]}"`);
        seen.set(titles[0], path);
      }
    }
  });
});
