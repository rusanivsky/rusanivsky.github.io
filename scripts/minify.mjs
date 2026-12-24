/*
  Strips what a browser never reads — comments, indentation, blank lines —
  from the stylesheet and the scripts. The sources stay as they are, comments
  and all; the build writes the light copies to /min/ and the pages link those.

  Nothing is renamed or rewritten, so there is no dependency to install and
  the output can still be read. Line breaks are kept in scripts: removing one
  can change what a statement means. Whatever the reader below cannot be sure
  of stops the build instead of being guessed.
*/

const quoted = (s, i) => {
  const q = s[i];
  let j = i + 1;
  while (j < s.length && s[j] !== q) {
    if (s[j] === '\n') throw new Error(`minify: unterminated string at ${i}`);
    j += s[j] === '\\' ? 2 : 1;
  }
  if (j >= s.length) throw new Error(`minify: unterminated string at ${i}`);
  return j + 1;
};

const commentEnd = (s, i) => {
  const end = s.indexOf('*/', i + 2);
  if (end < 0) throw new Error(`minify: unterminated comment at ${i}`);
  return end + 2;
};

const regexEnd = (s, i) => {
  let j = i + 1;
  let inClass = false;
  while (j < s.length && (inClass || s[j] !== '/')) {
    if (s[j] === '\n') break;
    if (s[j] === '\\') j++;
    else if (s[j] === '[') inClass = true;
    else if (s[j] === ']') inClass = false;
    j++;
  }
  if (s[j] !== '/') throw new Error(`minify: unterminated regular expression at ${i}`);
  return j + 1;
};

/* Words an expression follows, so a slash after one opens a regular
   expression — unless the word is a property name, as in `range.in / 2`. */
const EXPRESSION_AFTER = /(?:^|[^\w$.])(?:return|typeof|case|in|of|delete|void|throw|new|else|do|instanceof|yield|await)$/;
const CONDITION = /(?:^|[^\w$.])(?:if|while|for|with)$/;

export function minifyJs(s) {
  let out = '';
  let i = 0;
  // For every open bracket: does it hold the condition of an if, while or for?
  // After such a bracket closes a statement begins; after any other, a value ended.
  const brackets = [];
  let conditionClosed = false;
  // And for every open brace: a block, an object, or — a function body, a
  // label — something only a full parser can tell.
  const braces = [];
  let braceClosed = 'block';

  const braceKind = () => {
    const code = out.trimEnd();
    if (!code || /[;{}]$/.test(code) || /(?:^|[^\w$.])(?:else|do|try|finally)$/.test(code)) return 'block';
    if (code.endsWith(')')) return conditionClosed ? 'block' : 'unsure';
    return /(?::|=>|[\w$])$/.test(code) && !EXPRESSION_AFTER.test(code) ? 'unsure' : 'object';
  };

  const startsRegex = () => {
    const code = out.trimEnd();
    if (!code || EXPRESSION_AFTER.test(code)) return true;
    if (/(?:\+\+|--)$/.test(code)) return false;
    if (code.endsWith(')')) return conditionClosed;
    if (code.endsWith('}')) {
      if (braceClosed === 'unsure') throw new Error(`minify: a slash after } at ${i} can be read two ways, put the value in a variable`);
      return braceClosed === 'block';
    }
    return /[(,=:[!&|?{;+\-*%~^<>]$/.test(code);
  };
  const lineBreak = () => {
    out = out.replace(/[ \t]+$/, '');
    if (out && !out.endsWith('\n')) out += '\n';
  };

  while (i < s.length) {
    const c = s[i];
    if (c === '`') throw new Error('minify: template literals are not supported');
    if (c === '"' || c === "'") {
      const end = quoted(s, i);
      out += s.slice(i, end);
      i = end;
    } else if (c === '/' && s[i + 1] === '/') {
      while (i < s.length && s[i] !== '\n') i++;
    } else if (c === '/' && s[i + 1] === '*') {
      const end = commentEnd(s, i);
      if (s.slice(i, end).includes('\n')) lineBreak();
      else if (/[\w$+\-/]$/.test(out)) out += ' ';   // two words or two signs must not become one
      i = end;
    } else if (c === '/' && startsRegex()) {
      const end = regexEnd(s, i);
      out += s.slice(i, end);
      i = end;
    } else if (c === '\n') {
      lineBreak();
      i++;
    } else if (c === ' ' || c === '\t' || c === '\r') {
      if (out && !/\s$/.test(out)) out += ' ';
      i++;
    } else {
      if (c === '(') brackets.push(CONDITION.test(out.trimEnd()));
      if (c === ')') conditionClosed = brackets.pop() ?? false;
      if (c === '{') braces.push(braceKind());
      if (c === '}') braceClosed = braces.pop() ?? 'unsure';
      out += c;
      i++;
    }
  }
  return out.trim() + '\n';
}

export function minifyCss(s) {
  let out = '';
  let i = 0;
  let afterComment = false;

  // A comment separates two tokens without being a space: between `.a` and
  // `.b` it leaves one compound selector, between `0` and `auto` two values.
  // So it leaves nothing behind, and a space only where the neighbours would
  // otherwise grow together.
  const wouldMerge = (next) =>
    /[\w\-%\u0080-\uffff@#]$/.test(out) && /[\w\-(%\u0080-\uffff]/.test(next)
    || /\d$/.test(out) && next === '.'
    || /[+\-/]$/.test(out) && /[\w.+\-*/]/.test(next);

  while (i < s.length) {
    const c = s[i];
    if (c === '/' && s[i + 1] === '*') {
      i = commentEnd(s, i);
      afterComment = true;
      continue;
    }
    if (/\s/.test(c)) {
      if (out && !/[\s{};,]$/.test(out)) out += ' ';
      afterComment = false;
      i++;
      continue;
    }
    if (afterComment && wouldMerge(c)) out += ' ';
    afterComment = false;
    if (c === '"' || c === "'") {
      const end = quoted(s, i);
      out += s.slice(i, end);
      i = end;
    } else if (c === '(' && /(?:^|[^\w-])url$/i.test(out) && !/^\(\s*["']/.test(s.slice(i, i + 40))) {
      // An address without quotes: nothing inside it is a comment.
      const end = s.indexOf(')', i);
      if (end < 0) throw new Error(`minify: unterminated url( at ${i}`);
      out += s.slice(i, end + 1);
      i = end + 1;
    } else {
      // The space before these is never significant; a colon is left alone,
      // because `a :hover` and `a:hover` are different selectors.
      if (c === '{' || c === '}' || c === ';' || c === ',') out = out.replace(/\s$/, '');
      if (c === '}') out = out.replace(/[;\s]+$/, '');
      out += c;
      i++;
    }
  }
  return out.trim() + '\n';
}
