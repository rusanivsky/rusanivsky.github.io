(function () {
'use strict';
var root = document.documentElement;
var mobile = matchMedia('(max-width: 60.99rem)').matches;
if (location.search.indexOf('grid') > -1) root.setAttribute('data-grid', '');
document.addEventListener('keydown', function (e) {
if (e.key !== 'g' && e.key !== 'G') return;
if (e.metaKey || e.ctrlKey || e.altKey) return;
var el = document.activeElement;
if (el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return;
root.toggleAttribute('data-grid');
});
var THEME_KEY = 'kr-theme';
var LIGHT = '#f8f8f8';
var DARK = '#141412';
var colorPreference = matchMedia('(prefers-color-scheme: dark)');
var lastEffectiveTheme;
var refreshGlow = function () {};
function storedTheme() {
try {
var value = localStorage.getItem(THEME_KEY);
return value === 'light' || value === 'dark' ? value : 'auto';
} catch (e) { return 'auto'; }
}
function effectiveTheme(mode) {
if (mode === 'light' || mode === 'dark') return mode;
return colorPreference.matches ? 'dark' : 'light';
}
function updateThemeColor(mode) {
var meta = document.querySelector('meta[name="theme-color"]');
if (meta) meta.setAttribute('content', effectiveTheme(mode) === 'dark' ? DARK : LIGHT);
}
function paintTheme(mode) {
var nextEffectiveTheme = effectiveTheme(mode);
root.setAttribute('data-theme', mode);
updateThemeColor(mode);
if (lastEffectiveTheme && lastEffectiveTheme !== nextEffectiveTheme) refreshGlow();
lastEffectiveTheme = nextEffectiveTheme;
document.querySelectorAll('.theme-modes [data-theme-mode]').forEach(function (button) {
button.setAttribute('aria-pressed', String(button.dataset.themeMode === mode));
});
}
paintTheme(storedTheme());
colorPreference.addEventListener('change', function () {
if (root.getAttribute('data-theme') === 'auto') paintTheme('auto');
});
document.addEventListener('click', function (event) {
var button = event.target.closest('.theme-modes [data-theme-mode]');
if (!button) return;
var mode = button.dataset.themeMode;
try {
if (mode === 'auto') localStorage.removeItem(THEME_KEY);
else localStorage.setItem(THEME_KEY, mode);
} catch (e) { }
if (document.startViewTransition &&
!matchMedia('(prefers-reduced-motion: reduce)').matches &&
effectiveTheme(mode) !== lastEffectiveTheme) {
document.startViewTransition(function () { paintTheme(mode); });
} else {
paintTheme(mode);
}
});
var glowHosts = [];
if (root.classList.contains('sub') && document.querySelector('main')) glowHosts.push(document.querySelector('main'));
if (mobile && document.querySelector('main.home')) glowHosts.push(document.querySelector('main.home'));
if (!mobile && document.getElementById('stage')) glowHosts.push(document.getElementById('stage'));
if (glowHosts.length && window.HTMLCanvasElement) {
var glowRefreshers = [];
refreshGlow = function () { glowRefreshers.forEach(function (refresh) { refresh(); }); };
var hex = function (v) {
v = v.trim().replace('#', '');
if (v.length === 3) v = v.replace(/./g, '$&$&');
return [0, 2, 4].map(function (i) { return parseInt(v.substr(i, 2), 16); });
};
var bakeGlow = function (host) {
var glowCanvas = document.createElement('canvas');
glowCanvas.className = 'glow';
glowCanvas.setAttribute('aria-hidden', 'true');
var footCanvas = null;
if (host.tagName === 'MAIN' && mobile) {
footCanvas = document.createElement('canvas');
footCanvas.className = 'glow glow-foot';
footCanvas.setAttribute('aria-hidden', 'true');
}
var glowKey = '';
var glowJob = 0;
var bakedClass = host.classList.contains('stage') ? 'stage-glow-baked' :
host.classList.contains('home') ? 'home-glow-baked' : 'glow-baked';
var refresh = function () {
root.classList.remove(bakedClass);
if (footCanvas) root.classList.remove('glow-foot-baked');
if (window.cancelIdleCallback) window.cancelIdleCallback(glowJob);
else clearTimeout(glowJob);
glowJob = window.requestIdleCallback ?
requestIdleCallback(drawGlow) : setTimeout(drawGlow, 200);
};
glowRefreshers.push(refresh);
var drawGlow = function () {
var box = glowCanvas.getBoundingClientRect();
var dpr = Math.min(window.devicePixelRatio || 1, host.tagName === 'MAIN' && mobile ? 2 : 3);
var side = Math.round(box.width * dpr);
var cs = getComputedStyle(host);
var off = parseFloat(cs.getPropertyValue('--glow-off')) || 0;
var offPx = /vw/.test(cs.getPropertyValue('--glow-off')) ? off * document.documentElement.clientWidth / 100 : off;
var rise = parseFloat(cs.getPropertyValue('--glow-rise')) || 0;
var risePx = /vw/.test(cs.getPropertyValue('--glow-rise')) ? rise * document.documentElement.clientWidth / 100 : rise;
var core = (parseFloat(cs.getPropertyValue('--glow-core')) || 0) / 100;
var tint = hex(getComputedStyle(root).getPropertyValue('--head-tint'));
var paper = hex(cs.getPropertyValue('--glow-base'));
var key = [side, offPx, risePx, core, tint, paper].join();
if (!side || (key === glowKey && root.classList.contains(bakedClass))) return;
glowKey = key;
glowCanvas.width = glowCanvas.height = side;
var ctx = glowCanvas.getContext('2d');
var img = ctx.createImageData(side, side);
var px = img.data;
var cx = side + offPx * dpr;
var R = side;
var dr = tint[0] - paper[0], dg = tint[1] - paper[1], db = tint[2] - paper[2];
var seed = 2463534242;
for (var y = 0, i = 0; y < side; y++) {
var dy = y + 0.5 + risePx * dpr;
for (var x = 0; x < side; x++, i += 4) {
var dx = cx - x - 0.5;
var t = (Math.sqrt(dx * dx + dy * dy) / R - core) / (1 - core);
var w = t <= 0 ? 1 : t >= 1 ? 0 : (1 + Math.cos(Math.PI * t)) / 2;
seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
var n1 = (seed >>> 0) / 4294967296;
seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
var n = n1 + (seed >>> 0) / 4294967296 - 1;
px[i] = paper[0] + dr * w + n;
px[i + 1] = paper[1] + dg * w + n;
px[i + 2] = paper[2] + db * w + n;
px[i + 3] = 255;
}
}
ctx.putImageData(img, 0, 0);
if (footCanvas) {
for (var j = 0; j < px.length; j += 4) {
px[j + 3] = Math.max(0, Math.min(255,
Math.round((px[j] - paper[0]) / dr * 255)));
px[j] = tint[0];
px[j + 1] = tint[1];
px[j + 2] = tint[2];
}
footCanvas.width = footCanvas.height = side;
footCanvas.getContext('2d').putImageData(img, 0, 0);
root.classList.add('glow-foot-baked');
}
root.classList.add(bakedClass);
};
host.insertBefore(glowCanvas, host.firstChild);
if (footCanvas) host.appendChild(footCanvas);
var glowLater = window.requestIdleCallback || function (f) { return setTimeout(f, 200); };
glowLater(drawGlow);
var glowResize = 0;
window.addEventListener('resize', function () {
clearTimeout(glowResize);
glowResize = setTimeout(drawGlow, 250);
});
};
glowHosts.forEach(bakeGlow);
}
var locks = 0;
function lockScroll() { if (++locks === 1) root.classList.add('no-scroll'); }
function unlockScroll() { if (locks > 0 && --locks === 0) root.classList.remove('no-scroll'); }
var drawer = document.getElementById('drawer');
if (drawer) {
var opener = document.getElementById('menu-open');
var closer = document.getElementById('menu-close');
var closing = false;
var reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
function openDrawer() {
if (closing) return;
drawer.hidden = false;
drawer.scrollTop = 0;
drawer.offsetHeight;
drawer.classList.add('open');
if (opener) opener.setAttribute('aria-expanded', 'true');
lockScroll();
var first = drawer.querySelector('a, button');
if (first) first.focus();
}
function closeDrawer() {
if (drawer.hidden || closing) return;
drawer.classList.remove('open');
if (opener) opener.setAttribute('aria-expanded', 'false');
unlockScroll();
if (reducedMotion) {
drawer.hidden = true;
if (opener) opener.focus();
return;
}
closing = true;
var onEnd = function (event) {
if (event && (!event.target.classList.contains('sheet') || event.propertyName !== 'transform')) return;
drawer.removeEventListener('transitionend', onEnd);
clearTimeout(timer);
if (!drawer.classList.contains('open')) {
drawer.hidden = true;
}
closing = false;
if (opener) opener.focus();
};
var timer = setTimeout(onEnd, 520);
drawer.addEventListener('transitionend', onEnd);
}
if (opener) opener.addEventListener('click', openDrawer);
if (closer) closer.addEventListener('click', closeDrawer);
drawer.addEventListener('click', function (e) {
if (e.target === drawer || e.target.closest('a')) closeDrawer();
});
drawer.addEventListener('keydown', function (e) {
if (e.key === 'Escape') closeDrawer();
});
}
var bar = document.querySelector('.bar');
if (bar) {
var BAR_TOP = 320, BAR_HIDE = 64, BAR_SHOW = 24;
var barMobile = window.matchMedia('(max-width: 60.99rem)');
var lastY = Math.max(0, window.scrollY);
var direction = 0;
var travel = 0;
var barFrame = 0;
var barShown = true;
var pageScrolled = null;
var showBar = function (show) {
if (show === barShown) return;
barShown = show;
bar.classList.toggle('is-hidden', !show);
bar.inert = !show;
};
var updateBar = function () {
barFrame = 0;
var y = window.scrollY;
var maxY = document.documentElement.scrollHeight - window.innerHeight;
if (y > maxY) y = maxY;
if (y < 0) y = 0;
var delta = y - lastY;
var scrolled = y > 8;
if (scrolled !== pageScrolled) { pageScrolled = scrolled; root.classList.toggle('scrolled', scrolled); }
var menuIsOpen = drawer && !drawer.hidden;
if (!barMobile.matches || y <= BAR_TOP || menuIsOpen || bar.contains(document.activeElement)) {
showBar(true);
direction = 0; travel = 0;
} else if (delta) {
var next = delta > 0 ? 1 : -1;
if (next !== direction) { direction = next; travel = 0; }
travel += Math.abs(delta);
if (direction > 0 && travel >= BAR_HIDE) showBar(false);
else if (direction < 0 && travel >= BAR_SHOW) showBar(true);
}
lastY = y;
};
window.addEventListener('scroll', function () {
if (!barFrame) barFrame = requestAnimationFrame(updateBar);
}, { passive: true });
window.addEventListener('pageshow', function () { lastY = Math.max(0, window.scrollY); showBar(true); updateBar(); });
bar.addEventListener('focusin', function () { showBar(true); });
updateBar();
}
var stage = document.getElementById('stage');
if (stage) {
var collageDesktop = matchMedia('(min-width: 61rem)');
var collageExpanded = matchMedia('(min-width: 80rem)');
var collageReduced = matchMedia('(prefers-reduced-motion: reduce)');
var collageConnection = navigator.connection;
var motionToggle = document.getElementById('collage-motion-toggle');
var collagePaused = false;
function syncCollage() {
var allowed = collageDesktop.matches && !collageReduced.matches &&
!(collageConnection && collageConnection.saveData);
if (motionToggle) motionToggle.hidden = !allowed;
stage.querySelectorAll('[data-preview]').forEach(function (host) {
var v = host.querySelector('video');
if (!allowed || (host.getAttribute('data-preview-min-width') === '80rem' && !collageExpanded.matches)) {
if (v) { v.pause(); v.removeAttribute('src'); v.load(); v.remove(); }
return;
}
if (!v && !document.hidden && !collagePaused) {
v = document.createElement('video');
v.className = 'stage-preview';
v.muted = true; v.loop = true; v.playsInline = true; v.autoplay = true;
v.setAttribute('muted', ''); v.setAttribute('playsinline', '');
v.setAttribute('aria-hidden', 'true');
v.preload = 'auto';
v.addEventListener('playing', function () { this.classList.add('on'); });
v.addEventListener('error', function () { this.classList.remove('on'); });
v.src = host.getAttribute('data-preview');
host.appendChild(v);
}
if (!v) return;
if (document.hidden || collagePaused) v.pause();
else {
var played = v.play();
if (played && played.catch) played.catch(function () { v.classList.remove('on'); });
}
});
}
if (motionToggle) motionToggle.addEventListener('click', function () {
collagePaused = !collagePaused;
motionToggle.setAttribute('aria-pressed', String(collagePaused));
motionToggle.textContent = motionToggle.getAttribute(collagePaused ? 'data-resume' : 'data-pause');
syncCollage();
});
collageDesktop.addEventListener('change', syncCollage);
collageExpanded.addEventListener('change', syncCollage);
collageReduced.addEventListener('change', syncCollage);
if (collageConnection && collageConnection.addEventListener) collageConnection.addEventListener('change', syncCollage);
document.addEventListener('visibilitychange', syncCollage);
window.addEventListener('pagehide', function () {
stage.querySelectorAll('video').forEach(function (v) { v.pause(); });
});
window.addEventListener('pageshow', syncCollage);
syncCollage();
}
if (window.KRGallery) {
document.querySelectorAll('[data-gallery]').forEach(function (gallery) {
var cells = Array.prototype.slice.call(gallery.children).filter(function (el) {
return el.matches('a.cell[data-lb]');
});
if (!cells.length) return;
var lastWidth = 0, frame = 0;
function dimensions() {
return cells.map(function (cell, index) {
var im = cell.querySelector('img');
return { n: index,
w: Number(im.getAttribute('width')) || im.naturalWidth || 3,
h: Number(im.getAttribute('height')) || im.naturalHeight || 2 };
});
}
function layout(force) {
var width = gallery.clientWidth;
if (!width || (!force && Math.abs(width - lastWidth) < 0.5)) return;
var gap = parseFloat(getComputedStyle(gallery).getPropertyValue('--gallery-gap')) || 10;
var heroes = [];
cells.forEach(function (cell, i) { if (cell.hasAttribute('data-gallery-hero')) heroes.push(i); });
var result = window.KRGallery.compose(dimensions(), width, gap, { mode: 'series', heroIds: heroes });
result.tiles.forEach(function (tile) {
var cell = cells[tile.n];
cell.style.left = tile.x + 'px'; cell.style.top = tile.y + 'px';
cell.style.width = tile.w + 'px'; cell.style.height = tile.h + 'px';
var im = cell.querySelector('img');
if (im.hasAttribute('srcset')) im.sizes = Math.ceil(tile.w) + 'px';
});
gallery.style.height = result.height + 'px';
gallery.classList.add('is-packed');
lastWidth = width;
}
layout(true);
function resized() {
cancelAnimationFrame(frame);
frame = requestAnimationFrame(function () { layout(false); });
}
if ('ResizeObserver' in window) new ResizeObserver(resized).observe(gallery);
else window.addEventListener('resize', resized);
cells.forEach(function (cell) {
var im = cell.querySelector('img');
if (!Number(im.getAttribute('width')) || !Number(im.getAttribute('height'))) {
im.addEventListener('load', function () { layout(true); });
}
});
});
}
var YT_HOST = 'https://www.youtube-nocookie.com';
var ytApi = null;
function loadYtApi() {
if (ytApi) return ytApi;
ytApi = new Promise(function (resolve, reject) {
if (window.YT && window.YT.Player) { resolve(window.YT); return; }
var prev = window.onYouTubeIframeAPIReady;
window.onYouTubeIframeAPIReady = function () {
if (prev) try { prev(); } catch (e) { }
resolve(window.YT);
};
var s = document.createElement('script');
s.src = 'https://www.youtube.com/iframe_api';
s.async = true;
s.onerror = function () { ytApi = null; reject(); };
document.head.appendChild(s);
});
return ytApi;
}
var armed = [];
function externalChanged() {
var any = armed.some(function (a) { return a.playing; }) ||
!!document.querySelector('.player iframe.vm-frame');
if (window.krVideoExternal) window.krVideoExternal(any);
}
function quietOthers(except) {
armed.forEach(function (a) {
if (a.wrap !== except && a.player && a.player.pauseVideo) {
try { a.player.pauseVideo(); } catch (e) { }
}
});
document.querySelectorAll('.player video.cf-video').forEach(function (v) {
if (v.closest('.player') !== except) v.pause();
});
var removed = false;
document.querySelectorAll('.player iframe.vm-frame').forEach(function (f) {
var p = f.closest('.player');
if (p === except) return;
f.remove();
removed = true;
if (p) { var b = p.querySelector('.player-btn'); if (b) b.hidden = false; }
});
if (removed) externalChanged();
}
function arm(wrap, playNow) {
if (wrap.dataset.armed) {
if (playNow) wrap.dataset.want = '1';
return;
}
wrap.dataset.armed = '1';
if (playNow) wrap.dataset.want = '1';
var btn = wrap.querySelector('.player-btn');
loadYtApi().then(function (YT) {
var slot = document.createElement('div');
slot.className = 'yt-slot';
wrap.insertBefore(slot, wrap.firstChild);
var entry = { wrap: wrap, player: null };
armed.push(entry);
entry.player = new YT.Player(slot, {
host: YT_HOST,
videoId: btn.dataset.videoId,
width: '100%',
height: '100%',
playerVars: { playsinline: 1, rel: 0 },
events: {
onReady: function (ev) {
var f = ev.target.getIframe && ev.target.getIframe();
if (f) f.title = btn.getAttribute('aria-label') || 'Video';
wrap.classList.add('armed');
btn.hidden = true;
if (wrap.dataset.want) { quietOthers(wrap); ev.target.playVideo(); }
},
onStateChange: function (ev) {
var was = entry.playing;
entry.playing = ev.data === 1 || ev.data === 3;
if (entry.playing && !was) {
wrap.classList.add('playing');
quietOthers(wrap);
}
if (entry.playing !== was) externalChanged();
},
onError: function () {
if (entry.playing) { entry.playing = false; externalChanged(); }
},
},
});
}).catch(function () {
delete wrap.dataset.armed;
if (wrap.dataset.want) plainFrame(wrap, btn, 'yt', btn.dataset.videoId);
});
}
function plainFrame(wrap, btn, platform, id) {
var src = platform === 'vm'
? 'https://player.vimeo.com/video/' + id + '?autoplay=1&playsinline=1'
: YT_HOST + '/embed/' + id + '?autoplay=1&rel=0&playsinline=1';
var frame = document.createElement('iframe');
frame.className = 'vm-frame';
frame.src = src;
frame.title = btn.getAttribute('aria-label') || 'Video';
frame.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; picture-in-picture; fullscreen';
frame.setAttribute('allowfullscreen', '');
quietOthers(wrap);
wrap.appendChild(frame);
btn.hidden = true;
externalChanged();
}
var serverPlayers = [];
var videoHover = matchMedia('(min-width: 61rem) and (hover: hover) and (pointer: fine)');
var videoUa = document.documentElement.lang === 'uk';
var videoWords = videoUa
? { play: 'Відтворити', pause: 'Пауза', unmute: 'Увімкнути звук', mute: 'Вимкнути звук', loading: 'Завантаження…', blocked: 'Натисніть відтворення', error: 'Не вдалося завантажити відео' }
: { play: 'Play', pause: 'Pause', unmute: 'Unmute', mute: 'Mute', loading: 'Loading…', blocked: 'Press play', error: 'Video could not load' };
var soundWanted = false;
var externalPlaying = false;
var chosen = null;
var bar = document.querySelectorAll('.bar')[0];
var coveredTop = function () {
return bar && getComputedStyle(bar).display !== 'none' ? Math.round(bar.getBoundingClientRect().bottom) : 0;
};
function elect() {
var live = serverPlayers.filter(function (p) {
return p.state.visible && !document.hidden &&
(p.state.manualPlay || (videoHover.matches && p.state.hovered));
});
var pick = null;
if (!externalPlaying) {
if (chosen && live.indexOf(chosen) >= 0) pick = chosen;
else if (live.length === 1) pick = live[0];
else if (live.length > 1) {
var top = coveredTop();
var mid = (top + (window.innerHeight || 0)) / 2;
var best = Infinity;
live.forEach(function (p) {
var r = p.frame.getBoundingClientRect();
var d = Math.abs((r.top + r.bottom) / 2 - mid);
if (d < best) { best = d; pick = p; }
});
}
}
serverPlayers.forEach(function (p) { p.focus(p === pick); });
}
window.krVideoExternal = function (playing) {
externalPlaying = !!playing;
elect();
};
document.querySelectorAll('.server-player').forEach(function (shell) {
var v = shell.querySelector('video.cf-video');
var frame = shell.querySelector('.player');
var toggle = shell.querySelector('.video-toggle');
var sound = shell.querySelector('.video-sound');
var status = shell.querySelector('.video-status');
var state = { visible: false, hovered: false, manualPlay: false, manualPause: false, pending: false, retryVisible: false, focus: false, soundRefused: false };
var self;
v.controls = false;
v.muted = true;
shell.classList.add('enhanced');
shell.dataset.ready = 'false';
function loaded() {
if (!v.getAttribute('src')) { v.src = v.dataset.src; v.preload = 'metadata'; }
}
function sync() {
shell.dataset.playing = String(!v.paused);
shell.dataset.muted = String(v.muted);
toggle.setAttribute('aria-label', (v.paused ? videoWords.play : videoWords.pause) + ' — ' + v.title);
sound.setAttribute('aria-label', (v.muted ? videoWords.unmute : videoWords.mute) + ' — ' + v.title);
toggle.title = v.paused ? videoWords.play : videoWords.pause;
sound.title = v.muted ? videoWords.unmute : videoWords.mute;
}
function start(manual) {
if (document.hidden || (!manual && (!state.visible || !state.focus || state.manualPause || v.ended || v.error)) || state.pending || !v.paused) return;
loaded();
v.preload = 'auto';
if (!manual) v.muted = !soundWanted || state.soundRefused;
state.pending = true;
status.textContent = videoWords.loading;
var promise = v.play();
if (promise && promise.then) promise.then(function () {
state.pending = false;
state.retryVisible = false;
if (document.hidden || !state.visible || state.manualPause || !state.focus) v.pause();
}).catch(function (error) {
state.pending = false;
if (error.name === 'NotAllowedError' && !v.muted) { state.soundRefused = true; v.muted = true; sync(); start(manual); return; }
var retry = state.retryVisible;
state.retryVisible = false;
if (error.name !== 'AbortError' && state.visible) status.textContent = v.error ? videoWords.error : videoWords.blocked;
sync();
if (error.name === 'AbortError' && retry) start(false);
});
else state.pending = false;
}
function visibility(visible) {
state.visible = visible;
if (!visible || document.hidden) {
state.hovered = false; state.manualPlay = false; state.retryVisible = false;
v.pause(); status.textContent = '';
if (chosen === self) chosen = null;
}
elect();
}
function focus(on) {
state.focus = on;
if (on) start(false);
else if (!v.paused) { v.pause(); status.textContent = ''; }
}
function togglePlayback() {
if (!v.paused || state.pending) {
state.manualPause = true;
state.manualPlay = false;
if (chosen === self) chosen = null;
v.pause();
status.textContent = '';
} else {
state.manualPause = false;
state.manualPlay = true;
if (v.error) { v.load(); }
if (v.ended) v.currentTime = 0;
chosen = self;
quietOthers(frame);
externalPlaying = false;
elect();
start(true);
}
sync();
}
toggle.addEventListener('click', togglePlayback);
v.addEventListener('click', togglePlayback);
shell.addEventListener('pointerenter', function (e) {
if (!videoHover.matches || e.pointerType === 'touch') return;
state.hovered = true;
state.retryVisible = state.pending && state.visible && !document.hidden;
elect();
});
shell.addEventListener('pointerleave', function () {
if (!videoHover.matches) return;
state.hovered = false; state.manualPlay = false; state.retryVisible = false;
if (chosen === self) chosen = null;
elect();
});
sound.addEventListener('click', function () {
v.muted = !v.muted;
soundWanted = !v.muted;
state.soundRefused = false;
if (!v.muted) quietOthers(frame);
sync();
});
v.addEventListener('playing', function () {
if (!state.visible || document.hidden || state.manualPause || !state.focus) { v.pause(); return; }
if (!v.muted) quietOthers(frame);
frame.classList.add('playing');
shell.dataset.ready = 'true';
status.textContent = '';
sync();
});
v.addEventListener('play', sync);
v.addEventListener('pause', sync);
v.addEventListener('volumechange', sync);
v.addEventListener('waiting', function () { if (!v.paused) status.textContent = videoWords.loading; });
v.addEventListener('error', function () {
shell.dataset.ready = 'false'; frame.classList.remove('playing');
status.textContent = videoWords.error; sync();
});
v.addEventListener('ended', function () { state.manualPause = true; status.textContent = ''; sync(); });
self = { frame: frame, load: loaded, visibility: visibility, focus: focus, state: state };
serverPlayers.push(self);
sync();
});
if (serverPlayers.length) {
if ('IntersectionObserver' in window) {
var visibleVideo = new IntersectionObserver(function (entries) {
entries.forEach(function (entry) {
var p = serverPlayers.find(function (p) { return p.frame === entry.target; });
p.visibility(entry.isIntersecting && entry.intersectionRatio > 0.5);
});
}, { threshold: [0, 0.5, 0.5 + Number.EPSILON], rootMargin: '-' + coveredTop() + 'px 0px 0px 0px' });
serverPlayers.forEach(function (p) { visibleVideo.observe(p.frame); });
} else {
var checkVideos = function () {
serverPlayers.forEach(function (p) {
var r = p.frame.getBoundingClientRect();
var visibleHeight = Math.max(0, Math.min(r.bottom, window.innerHeight) - Math.max(r.top, coveredTop()));
var visibleWidth = Math.max(0, Math.min(r.right, window.innerWidth) - Math.max(r.left, 0));
p.visibility(r.width > 0 && r.height > 0 && visibleHeight * visibleWidth / (r.width * r.height) > 0.5);
});
};
window.addEventListener('scroll', checkVideos, { passive: true });
window.addEventListener('resize', checkVideos);
checkVideos();
}
var electFrame = 0;
if (window.addEventListener) window.addEventListener('scroll', function () {
if (electFrame) return;
electFrame = requestAnimationFrame(function () { electFrame = 0; elect(); });
}, { passive: true });
document.addEventListener('visibilitychange', function () {
serverPlayers.forEach(function (p) { p.visibility(p.state.visible); });
});
videoHover.addEventListener('change', function () {
chosen = null;
serverPlayers.forEach(function (p) {
p.state.hovered = false; p.state.manualPlay = false; p.state.retryVisible = false;
});
elect();
});
}
var ytWraps = Array.prototype.map.call(
document.querySelectorAll('button.player-btn[data-platform="yt"]'),
function (b) { return b.closest('.player'); });
if (ytWraps.length) {
var startArming = function () {
if (!('IntersectionObserver' in window)) { ytWraps.forEach(function (w) { arm(w); }); return; }
var near = new IntersectionObserver(function (entries) {
entries.forEach(function (e) {
if (!e.isIntersecting) return;
near.unobserve(e.target);
arm(e.target);
});
}, { rootMargin: '600px 0px' });
ytWraps.forEach(function (w) { near.observe(w); });
};
if (document.readyState === 'complete') startArming();
else window.addEventListener('load', startArming, { once: true });
}
var embedWraps = Array.prototype.map.call(document.querySelectorAll('button.player-btn'),
function (b) { return b.closest('.player'); });
if (embedWraps.length && 'IntersectionObserver' in window) {
var embedSeen = new IntersectionObserver(function (entries) {
entries.forEach(function (e) {
if (e.isIntersecting && e.intersectionRatio > 0.5) return;
var wrap = e.target;
armed.forEach(function (a) {
if (a.wrap === wrap && a.playing && a.player && a.player.pauseVideo) {
try { a.player.pauseVideo(); } catch (err) { }
}
});
var f = wrap.querySelector('iframe.vm-frame');
if (f) {
f.remove();
var b = wrap.querySelector('.player-btn');
if (b) b.hidden = false;
externalChanged();
}
});
}, { threshold: [0, 0.5, 0.5 + Number.EPSILON], rootMargin: '-' + coveredTop() + 'px 0px 0px 0px' });
embedWraps.forEach(function (w) { embedSeen.observe(w); });
}
document.addEventListener('click', function (e) {
var btn = e.target.closest('button.player-btn');
if (!btn) return;
var wrap = btn.closest('.player');
if (btn.dataset.platform === 'yt') { quietOthers(wrap); arm(wrap, true); }
else plainFrame(wrap, btn, btn.dataset.platform, btn.dataset.videoId);
});
var brief = document.getElementById('brief');
if (brief && brief.dataset.mailto) {
var state = document.getElementById('brief-state');
function briefData() {
var data = {};
var fields = brief.querySelectorAll('input[name], select[name], textarea[name]');
for (var i = 0; i < fields.length; i++) {
var f = fields[i];
var value = (f.value || '').trim();
if (value) data[f.name] = value;
}
return data;
}
function briefSubject(data) {
return brief.dataset.subject + (data.Discipline ? ' — ' + data.Discipline : '');
}
function toMail(data) {
var lines = [];
var fields = brief.querySelectorAll('input[name], select[name], textarea[name]');
for (var i = 0; i < fields.length; i++) {
var f = fields[i];
var value = (f.value || '').trim();
if (!value || f.name === 'company') continue;
var label = brief.querySelector('label[for="' + f.id + '"]');
lines.push((label ? label.textContent.trim() : f.name) + ': ' + value);
}
window.location.href = 'mailto:' + brief.dataset.mailto
+ '?subject=' + encodeURIComponent(briefSubject(data))
+ '&body=' + encodeURIComponent(lines.join('\n'));
}
function say(text) { if (state) state.textContent = text || ''; }
brief.addEventListener('submit', function (e) {
e.preventDefault();
var data = briefData();
var endpoint = brief.dataset.endpoint;
if (!endpoint) { toMail(data); return; }
data.page = location.href;
var button = brief.querySelector('button[type="submit"]');
if (button) button.disabled = true;
say(brief.dataset.sending);
fetch(endpoint, {
method: 'POST',
headers: { 'Content-Type': 'text/plain;charset=utf-8' },
body: JSON.stringify(data),
}).then(function (r) {
return r.ok ? r.text() : Promise.reject(new Error(r.status));
}).then(function (text) {
var answer;
try { answer = JSON.parse(text); } catch (err) { throw new Error(text); }
if (!answer || answer.ok !== true) throw new Error(text);
brief.reset();
say(brief.dataset.sent);
}).catch(function () {
say(brief.dataset.fallback);
toMail(data);
}).then(function () {
if (button) button.disabled = false;
});
});
}
var lb = document.getElementById('lb');
if (lb) {
var lbImg = lb.querySelector('img');
var lbCount = document.getElementById('lb-count');
var lbCap = document.getElementById('lb-cap');
var group = [];
var at = 0;
var opener2 = null;
function render() {
var item = group[at];
var widestUrl = '';
if (item.srcset) {
var widest = 0;
item.srcset.split(',').forEach(function (c) {
var bits = c.trim().split(/\s+/);
var w = parseInt((bits[1] || ''), 10);
if (w > widest) { widest = w; widestUrl = bits[0]; }
});
lbImg.srcset = item.srcset;
lbImg.sizes = widest ? widest + 'px' : '100vw';
}
else { lbImg.removeAttribute('srcset'); lbImg.removeAttribute('sizes'); }
lbImg.src = widestUrl || item.src;
lbImg.alt = item.alt;
if (item.w && item.h) { lbImg.width = item.w; lbImg.height = item.h; }
if (lbCount) lbCount.textContent = (at + 1) + ' / ' + group.length;
if (lbCap) lbCap.textContent = item.alt || '';
}
var lbMotion = !matchMedia('(prefers-reduced-motion: reduce)').matches && !!lbImg.animate;
var LB_MS = 460;
function thumbOf(el) { return el && el.querySelector && el.querySelector('img'); }
function onScreen(r) { return r.width > 0 && r.bottom > 0 && r.top < innerHeight; }
function flyer(src, r) {
var c = document.createElement('img');
c.className = 'lb-flyer';
c.src = src;
c.alt = '';
c.style.cssText = 'position:fixed;left:' + r.left + 'px;top:' + r.top + 'px;width:' + r.width + 'px;height:' + r.height + 'px;z-index:70;transform-origin:0 0;pointer-events:none;object-fit:contain';
document.body.appendChild(c);
return c;
}
var flight = null;
function land() {
if (!flight) return;
flight.anim.cancel();
flight.el.remove();
flight = null;
lbImg.style.visibility = '';
}
function between(a, b) {
return 'translate(' + (a.left - b.left) + 'px,' + (a.top - b.top) + 'px) scale(' + (a.width / b.width) + ',' + (a.height / b.height) + ')';
}
var anchors = [];
function landing(item) {
var box = lbImg.parentElement;
var b = box.getBoundingClientRect(), cs = getComputedStyle(box);
var l = b.left + parseFloat(cs.paddingLeft), t = b.top + parseFloat(cs.paddingTop);
var aw = b.width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
var ah = b.height - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
if (!(item.w > 0 && item.h > 0 && aw > 0 && ah > 0)) return null;
var k = Math.min(aw / item.w, ah / item.h);
var w = item.w * k, h = item.h * k;
return { left: l + (aw - w) / 2, top: t + (ah - h) / 2, width: w, height: h };
}
function open(items, index, source, links) {
land();
group = items;
anchors = links || [];
at = index;
opener2 = source;
var thumb = thumbOf(source);
var from = thumb && thumb.getBoundingClientRect();
lb.hidden = false;
lockScroll();
render();
lb.querySelector('.lb-close').focus();
if (!lbMotion || !from || !onScreen(from) || !thumb.currentSrc) return;
var to = landing(group[at]);
if (!to) return;
var c = flyer(thumb.currentSrc, to);
lbImg.style.visibility = 'hidden';
lb.animate([{ backgroundColor: 'transparent' }, { backgroundColor: getComputedStyle(lb).backgroundColor }],
{ duration: LB_MS * 0.7, easing: 'ease-out' });
var fly = c.animate([{ transform: between(from, to) }, { transform: 'none' }],
{ duration: LB_MS, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
var mine = flight = { anim: fly, el: c };
var landed = new Promise(function (r) { fly.onfinish = r; });
var loaded = lbImg.complete ? null : new Promise(function (r) {
lbImg.addEventListener('load', r, { once: true });
lbImg.addEventListener('error', r, { once: true });
setTimeout(r, 1500);
});
Promise.all([landed, loaded]).then(function () {
if (flight !== mine) return;
flight = null;
lbImg.style.visibility = '';
c.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160 }).onfinish = function () { c.remove(); };
});
}
function close() {
land();
var from = lbMotion && !lb.hidden && lbImg.currentSrc ? lbImg.getBoundingClientRect() : null;
var src = lbImg.currentSrc;
lb.hidden = true;
unlockScroll();
var shown = anchors[at];
var target = shown || opener2;
if (target) {
var tr = target.getBoundingClientRect();
target.focus(onScreen(tr) ? { preventScroll: true } : undefined);
if (!onScreen(target.getBoundingClientRect()) && target.scrollIntoView) target.scrollIntoView({ block: 'nearest' });
}
var thumb = thumbOf(target);
var to = thumb && thumb.getBoundingClientRect();
if (!from || !from.width || !to || !onScreen(to)) return;
var c = flyer(src, to);
var anim = c.animate([{ transform: between(from, to) }, { transform: 'none', opacity: 1 }, { opacity: 0 }],
{ duration: LB_MS * 0.85, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
anim.onfinish = anim.oncancel = function () { c.remove(); };
}
function step(d) {
at = (at + d + group.length) % group.length;
render();
}
document.addEventListener('click', function (e) {
var trigger = e.target.closest('[data-lb]');
if (trigger) {
e.preventDefault();
var scope = trigger.closest('[data-lb-group]') || document;
var all = Array.prototype.slice.call(scope.querySelectorAll('[data-lb]'))
.filter(function (el) { return el.closest('[data-lb-group]') === scope; });
var items = all.map(function (el) {
var im = el.querySelector('img');
var aw = parseInt(im.getAttribute('width'), 10) || im.naturalWidth || 0;
var ah = parseInt(im.getAttribute('height'), 10) || im.naturalHeight || 0;
return {
src: im.getAttribute('src') || im.src,
srcset: im.getAttribute('srcset') || '',
alt: im.alt, w: aw, h: ah,
};
});
open(items, all.indexOf(trigger), trigger, all);
return;
}
if (e.target.closest('.lb-close')) close();
if (e.target.closest('[data-lb-prev]')) step(-1);
if (e.target.closest('[data-lb-next]')) step(1);
var stage = e.target.closest('.lb-stage');
if (stage && !lb.hidden && !magnified()) {
var b = stage.getBoundingClientRect();
var back = e.clientX < b.left + b.width / 2;
lb.setAttribute('data-side', back ? 'prev' : 'next');
step(back ? -1 : 1);
}
});
lb.addEventListener('pointermove', function (e) {
if (e.pointerType !== 'mouse') return;
var stage = lb.querySelector('.lb-stage');
var b = stage.getBoundingClientRect();
lb.setAttribute('data-side', e.clientX < b.left + b.width / 2 ? 'prev' : 'next');
});
document.addEventListener('keydown', function (e) {
if (lb.hidden) return;
if (e.key === 'Escape') close();
else if (e.key === 'ArrowLeft') step(-1);
else if (e.key === 'ArrowRight') step(1);
else if (e.key === 'Tab') {
var f = lb.querySelectorAll('button');
var first = f[0], last = f[f.length - 1];
if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
}
});
var x0 = null, pinched = false;
function magnified() {
var v = window.visualViewport;
return !!v && v.scale > 1.01;
}
lb.addEventListener('touchstart', function (e) {
if (e.touches.length > 1) { pinched = true; x0 = null; return; }
if (pinched) return;
x0 = e.changedTouches[0].clientX;
}, { passive: true });
lb.addEventListener('touchend', function (e) {
if (pinched) {
if (e.touches.length === 0) { pinched = false; x0 = null; }
return;
}
if (x0 === null) return;
var dx = e.changedTouches[0].clientX - x0;
if (Math.abs(dx) > 45 && !magnified()) step(dx < 0 ? 1 : -1);
x0 = null;
}, { passive: true });
}
var VT_KEY = 'kr-vt';
function vtName(el, name) { if (el) el.style.viewTransitionName = name; }
function vtClear() {
document.querySelectorAll('[style*="view-transition-name"]').forEach(function (el) {
el.style.viewTransitionName = '';
});
}
function vtLead() {
return document.querySelector('main.project .seq img, main.project .seq video, main.project .seq .player');
}
var vtIncoming = false;
try { vtIncoming = sessionStorage.getItem(VT_KEY) === location.pathname; sessionStorage.removeItem(VT_KEY); } catch (e) {}
window.addEventListener('pageswap', function (e) {
if (!e.viewTransition || !e.activation || !e.activation.entry) return;
var to = new URL(e.activation.entry.url);
if (to.origin !== location.origin) return;
var path = to.pathname;
var links = Array.prototype.filter.call(document.querySelectorAll('a.row, a.work, a.mosaic'), function (a) {
return a.pathname === path && a.getClientRects().length;
});
if (!links.length) return;
var card = links.find(function (a) { return !a.classList.contains('mosaic'); });
vtName(card && card.querySelector('.row-title, .work-title'), 'kr-title');
var wall = !mobile && links.find(function (a) { return a.classList.contains('mosaic') && a.closest('.slide.on'); });
vtName(wall || (card && card.querySelector('.row-preview img, .work-cover img')), 'kr-lead');
try { sessionStorage.setItem(VT_KEY, path); } catch (err) {}
});
window.addEventListener('pagereveal', function (e) {
vtClear();
if (!e.viewTransition || !vtIncoming) return;
vtName(document.querySelector('main.project .project-title'), 'kr-title');
vtName(vtLead(), 'kr-lead');
e.viewTransition.finished.then(vtClear, vtClear);
});
window.addEventListener('pageshow', function (e) { if (e.persisted) vtClear(); });
if (root.classList.contains('fx') && !root.classList.contains('fx-ready')) {
var PACE = 1.6;
function sec(x) { return x / PACE; }
function ms(x) { return Math.round(x / PACE); }
var DONE = ms(1300);
function mark(el, cls, delay) {
el.classList.add(cls);
el.style.setProperty('--d', delay + 's');
}
function settle(el, delay) {
setTimeout(function () {
el.classList.remove('rv', 'rv-fade', 'rv-rule', 'rv-in');
el.style.removeProperty('--d');
}, delay * 1000 + DONE);
}
function arrive(el) {
el.classList.add('rv-in');
settle(el, parseFloat(el.style.getPropertyValue('--d')) || 0);
}
function split(el, cls) {
var tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
var nodes = [];
while (tw.nextNode()) {
var n = tw.currentNode;
if (n.textContent.trim() && !n.parentNode.closest('.sr')) nodes.push(n);
}
nodes.forEach(function (n) {
var frag = document.createDocumentFragment();
n.textContent.split(/(\s+)/).forEach(function (tok) {
if (!tok) return;
if (/^\s+$/.test(tok)) { frag.appendChild(document.createTextNode(tok)); return; }
var w = document.createElement('span');
w.className = cls;
w.textContent = tok;
frag.appendChild(w);
});
n.parentNode.replaceChild(frag, n);
});
return el.querySelectorAll('.' + cls);
}
function wrap(h) {
split(h, 'w');
h.classList.add('lf');
}
function lines(h, base) {
var ws = h.querySelectorAll('.w');
var tops = Array.prototype.map.call(ws, function (w) { return w.getBoundingClientRect().top; });
var line = -1, top = null, k = 0, delays = [];
tops.forEach(function (t) {
if (top === null || t - top > 3) { line++; top = t; k = 0; }
delays.push(base + sec(line * 0.14 + k++ * 0.022));
});
ws.forEach(function (w, i) { w.style.transitionDelay = delays[i] + 's'; });
return base + sec((line + 1) * 0.14);
}
var stay = root.classList.contains('fx-stay');
var heads = stay ? [] : document.querySelectorAll(
'main .eyebrow, main .t-title, main .t-display, main .standfirst, main .page-intro, main .project-dek'
);
var splashEl = document.querySelector('.splash');
var waiting = root.classList.contains('splash-on') && !root.classList.contains('splash-off');
var chrome = stay ? [] : Array.prototype.slice.call(document.querySelectorAll(
(waiting ? '' : '.rail .wordmark, ') + '.rail-nav a, .rail-foot > *'
));
var tiles = stay ? [] : document.querySelectorAll('.slide.on .tile');
var rules = stay ? [] : Array.prototype.slice.call(document.querySelectorAll('.rail-nav + .rail-nav, .index'));
var blocks = [];
var skip = 'script, style, canvas.glow, .stage, .splash, [hidden]';
var headSel = '.eyebrow, .t-title, .t-display, .standfirst, .page-intro, .project-dek';
function collect(el) {
Array.prototype.forEach.call(el.children, function (c) {
if (c.matches(skip) || c.matches(headSel)) return;
if (c.querySelector(headSel) ||
(c.children.length && c.getBoundingClientRect().height > innerHeight * 0.8)) {
collect(c);
return;
}
blocks.push(c);
});
}
var main = document.getElementById('main');
if (main) collect(main);
if (stay) blocks = blocks.filter(function (b) { return b.getBoundingClientRect().top >= innerHeight; });
if (vtIncoming) {
var landing = vtLead();
if (landing) blocks = blocks.filter(function (b) { return !b.contains(landing); });
}
root.classList.add('fx-mark');
blocks.forEach(function (b) { mark(b, 'rv', 0); });
chrome.forEach(function (el, i) { mark(el, 'rv', sec(0.1 + i * 0.045)); });
tiles.forEach(function (el) { mark(el, 'rv-fade', 0); });
rules.forEach(function (el) {
if (el.classList.contains('rv')) return;
var next = el.querySelector('.rv');
var d = next ? parseFloat(next.style.getPropertyValue('--d')) || 0 : sec(0.3);
mark(el, 'rv-rule', d);
});
if (mobile) heads.forEach(function (h) { mark(h, 'rv', 0); });
else heads.forEach(wrap);
void root.offsetHeight;
root.classList.remove('fx-mark');
root.classList.add('fx-ready');
function start() {
var t = sec(0.05);
if (!mobile) heads.forEach(function (h) { t = lines(h, t) - sec(0.05); });
requestAnimationFrame(function () {
if (!mobile) heads.forEach(function (h) { h.classList.add('lf-in'); });
chrome.forEach(arrive);
rules.forEach(function (el) { if (!el.classList.contains('rv')) arrive(el); });
});
var imgs = Array.prototype.map.call(tiles, function (x) { return x.querySelector('img'); });
var ready = Promise.all(imgs.map(function (im) {
return !im || im.complete ? null : new Promise(function (r) {
im.addEventListener('load', r, { once: true });
im.addEventListener('error', r, { once: true });
});
}));
Promise.race([ready, new Promise(function (r) { setTimeout(r, 2500); })]).then(function () {
tiles.forEach(function (el, i) {
el.style.setProperty('--d', sec(0.15 + i * 0.14) + 's');
arrive(el);
});
});
var batch = 0, batchAt = 0;
var io = new IntersectionObserver(function (entries) {
var now = Date.now();
if (now - batchAt > 120) batch = 0;
batchAt = now;
var visible = entries.filter(function (e) { return e.isIntersecting; });
if (mobile) visible.sort(function (a, b) {
return a.boundingClientRect.top - b.boundingClientRect.top ||
a.boundingClientRect.left - b.boundingClientRect.left;
});
visible.forEach(function (e) {
if (!e.isIntersecting) return;
io.unobserve(e.target);
e.target.style.setProperty('--d', sec(Math.min(batch++ * 0.09, 0.72)) + 's');
arrive(e.target);
});
}, mobile
? { threshold: 0.01, rootMargin: '0px 0px 4% 0px' }
: { threshold: 0.12, rootMargin: '0px 0px -4% 0px' });
var flow = mobile ? blocks.concat(Array.prototype.slice.call(heads)) : blocks;
setTimeout(function () { flow.forEach(function (el) { io.observe(el); }); }, mobile ? ms(160) : 0);
}
var EXPO = 'cubic-bezier(0.16, 1, 0.3, 1)';
function clearSplash() {
root.className = root.className.replace(/ ?splash-(on|off|clear)/g, '');
if (splashEl) splashEl.classList.remove('splash-clear');
}
function center(r) { return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }
window.krSplashExit = function () {
window.krSplashExit = null;
var nm = splashEl && splashEl.querySelector('.splash-name');
var role = splashEl && splashEl.querySelector('.splash-role');
var target = Array.prototype.find.call(
document.querySelectorAll('.rail .wordmark, .bar .wordmark'),
function (el) { return el.getClientRects().length > 0; }
);
var from = nm && nm.animate ? split(nm, 'fw') : [];
var label = target && target.textContent;
var to = target ? split(target, 'tw') : [];
if (!from.length || from.length !== to.length) {
if (target) target.textContent = label;
root.className += ' splash-off';
setTimeout(clearSplash, 260);
start();
return;
}
var FLY = ms(1150);
target.style.opacity = '0';
Array.prototype.forEach.call(from, function (w, i) {
var a = w.getBoundingClientRect(), b = to[i].getBoundingClientRect();
var ca = center(a), cb = center(b);
w.animate(
[{ transform: 'none' },
{ transform: 'translate(' + (cb.x - ca.x) + 'px,' + (cb.y - ca.y) + 'px) scale(' + (b.width / a.width) + ')' }],
{ duration: FLY, easing: EXPO, fill: 'forwards' }
);
});
if (role) {
role.animate(
[{ opacity: getComputedStyle(role).opacity, transform: 'none' }, { opacity: 0, transform: 'translateY(-0.6em)' }],
{ duration: ms(380), easing: 'ease-out', fill: 'forwards' }
);
}
splashEl.classList.add('splash-clear');
if (!mobile) setTimeout(start, ms(260));
setTimeout(function () {
target.textContent = label;
target.style.opacity = '';
nm.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms(160), easing: 'linear', fill: 'forwards' });
setTimeout(function () {
clearSplash();
if (mobile) start();
}, ms(180));
}, FLY);
};
if (!waiting) {
window.krSplashExit = null;
var fonts = document.fonts ? document.fonts.ready : Promise.resolve();
Promise.race([fonts, new Promise(function (r) { setTimeout(r, 600); })]).then(function () {
requestAnimationFrame(start);
});
}
}
})();
