/* VxMovies skin: runs on every cinejoy page inside the VxMovies apps (Fire TV, phone and Windows).
 * - Swaps the site's logo and wordmark for VxMovies ones and renames "Cinejoy" to "VxMovies".
 * - Recolours the site's theme (its --theme-* variables and any green in its stylesheets) to the
 *   VxMovies palette: near-black neutrals with a red accent. Works for every theme the site offers,
 *   because it transforms colours instead of hard-coding them.
 * Built into skin.js by build_skin.py, which fills in the two logo images. */
(function () {
  'use strict';
  if (window.__vxSkin || !/(^|\.)cinejoy\.pk$/i.test(location.hostname)) return; // site pages only, not player frames
  window.__vxSkin = true;

  var LOGO = '__LOGO__';
  var WORD = '__WORD__';
  var NAME = 'VxMovies';
  var BG = '#0b0b0f';

  /* ---------- colour transform ---------- */

  function toHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    var mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, h = 0, s = 0, d = mx - mn;
    if (d) {
      s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
      h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
      h *= 60;
    }
    return [h, s, l];
  }

  function toRgb(h, s, l) {
    function f(n) {
      var k = (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
      return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
    }
    return [f(0), f(8), f(4)];
  }

  // Greens become VxMovies red, the site's purple/blue greys become neutral greys,
  // and near-black tints become a clean near-black.
  function remap(r, g, b) {
    var hsl = toHsl(r, g, b), h = hsl[0], s = hsl[1], l = hsl[2];
    if (l < 0.11 && s > 0.15) return toRgb(240, 0.12, Math.max(l, 0.035));
    if (h >= 65 && h <= 175 && s >= 0.25) return toRgb(4, Math.max(0.78, Math.min(1, s)), Math.min(l, 0.7));
    // The site's purple accents become red too; its muted purple-greys become neutral greys.
    if (h >= 195 && h <= 320 && s >= 0.27 && l > 0.2) return toRgb(4, Math.max(0.72, s), Math.min(l, 0.62));
    if (h >= 195 && h <= 320 && s >= 0.06) return toRgb(240, Math.min(s, 0.07), l);
    return null;
  }

  function hex2(n) { return (n < 16 ? '0' : '') + n.toString(16); }

  var COLOR = /#([0-9a-f]{3,8})\b|rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)\s*(?:[,/]\s*([\d.]+%?)\s*)?\)/gi;

  function recolor(value) {
    return value.replace(COLOR, function (m, hx, r, g, b, a, at, whole) {
      var c, alpha = null;
      if (hx) {
        if (whole.charAt(at - 1) === '(') return m; // url(#id), not a colour
        if (hx.length === 3 || hx.length === 4) hx = hx.replace(/./g, '$&$&');
        if (hx.length !== 6 && hx.length !== 8) return m;
        c = [parseInt(hx.slice(0, 2), 16), parseInt(hx.slice(2, 4), 16), parseInt(hx.slice(4, 6), 16)];
        if (hx.length === 8) alpha = hex2(parseInt(hx.slice(6, 8), 16));
        var n = remap(c[0], c[1], c[2]);
        return n ? '#' + hex2(n[0]) + hex2(n[1]) + hex2(n[2]) + (alpha || '') : m;
      }
      var n2 = remap(+r, +g, +b);
      if (!n2) return m;
      return a != null ? 'rgba(' + n2.join(', ') + ', ' + a + ')' : 'rgb(' + n2.join(', ') + ')';
    });
  }

  /* ---------- styles ---------- */

  function styleEl(id) {
    var el = document.getElementById(id);
    if (!el) { el = document.createElement('style'); el.id = id; }
    return el;
  }

  var themeStyle = styleEl('vx-theme');
  var fixStyle = styleEl('vx-fix');
  var baseStyle = styleEl('vx-base');
  baseStyle.textContent =
    'html,body{background-color:' + BG + '}' +
    // Seasonal decorations built into the site: menu-bar lights, snowfall, snow caps, the footer's winter scene.
    '.notice-panel,div:has(>div>.notice-panel),.santa-hat,.lights,.snowfall,.eaves,svg:has(>g.bulb),span.cap>svg,[class*="xmas"],[class*="snow"]{display:none!important}' +
    '.vx-hidden{display:none!important}' +
    // A premium, minimal background in place of the animated liquid swirl: near-black with a faint red light.
    '.liquid-bg canvas{display:none!important}' +
    '.liquid-bg{background:radial-gradient(70% 55% at 12% -8%,rgba(255,61,46,.13),rgba(255,61,46,0) 70%),' +
    'radial-gradient(60% 45% at 100% 0%,rgba(255,255,255,.04),rgba(255,255,255,0) 70%),' +
    'linear-gradient(180deg,#0e0e13 0%,#0b0b0f 45%,#09090c 100%)!important}' +
    // the animated green glow behind the sign-in box is a canvas: turn it red
    '.login-banner{filter:hue-rotate(-105deg) saturate(1.15)}' +
    'img.vx-logo{object-fit:contain}' +
    '@keyframes vx-pulse{0%,100%{transform:scale(1);opacity:1}50%{transform:scale(.9);opacity:.75}}' +
    '.vx-loading{width:96px;height:auto;animation:vx-pulse 1.4s ease-in-out infinite}' +
    '::selection{background:#ff3d2e;color:#fff}' +
    // App feel: no text highlighting or image dragging, except where you type.
    '*{-webkit-user-select:none!important;user-select:none!important;-webkit-touch-callout:none}' +
    'input,textarea,[contenteditable]:not([contenteditable="false"]),[contenteditable]:not([contenteditable="false"]) *' +
    '{-webkit-user-select:text!important;user-select:text!important}' +
    'img,a{-webkit-user-drag:none}' +
    '.scroll-to-top-btn{border-color:#ff3d2e!important}';

  // Keep our styles last in <head> so they win ties with stylesheets the site adds later.
  function keepLast() {
    var head = document.head || document.documentElement;
    [baseStyle, fixStyle, themeStyle].forEach(function (el) {
      if (el.parentNode !== head || head.lastElementChild !== themeStyle) head.appendChild(el);
    });
  }

  // The site's theme lives in --theme-* variables on <html style="...">.
  function applyTheme() {
    var st = document.documentElement.style, out = [];
    for (var i = 0; i < st.length; i++) {
      var p = st[i];
      if (p.indexOf('--theme-') !== 0) continue;
      var v = st.getPropertyValue(p);
      var nv = recolor(v);
      if (nv !== v) out.push(p + ':' + nv + '!important');
    }
    out.push('--theme-root-bg:' + BG + '!important', '--theme-background-main:' + BG + '!important',
      '--theme-type-logo:#ff3d2e!important', '--theme-brand-accent:#ff3d2e!important', '--theme-type-link:#ff5a4d!important', '--theme-type-linkHover:#ff8a7f!important');
    var css = ':root{' + out.join(';') + '}';
    if (themeStyle.textContent !== css) themeStyle.textContent = css;
  }

  // Colours written straight into the site's stylesheets (not through the theme variables).
  var scanned = typeof WeakSet === 'function' ? new WeakSet() : null;
  var fixes = [];

  function scanRules(rules, wrapOpen, wrapClose) {
    for (var i = 0; i < rules.length; i++) {
      var rule = rules[i];
      // Tailwind keeps its utilities in @layer blocks; unlayered overrides beat them, so no wrapper.
      if (rule.cssRules && rule.conditionText == null && !rule.selectorText) {
        scanRules(rule.cssRules, wrapOpen, wrapClose);
        continue;
      }
      if (rule.cssRules && rule.conditionText != null) {
        var at = rule.constructor && rule.constructor.name === 'CSSSupportsRule' ? '@supports ' : '@media ';
        scanRules(rule.cssRules, wrapOpen + at + rule.conditionText + '{', wrapClose + '}');
        continue;
      }
      if (!rule.style || !rule.selectorText) continue;
      var decls = [];
      for (var j = 0; j < rule.style.length; j++) {
        var prop = rule.style[j];
        var val = rule.style.getPropertyValue(prop);
        if (!/#|rgb/i.test(val)) continue;
        var nv = recolor(val);
        if (nv !== val) decls.push(prop + ':' + nv + '!important');
      }
      if (decls.length) fixes.push(wrapOpen + rule.selectorText + '{' + decls.join(';') + '}' + wrapClose);
    }
  }

  function scanSheets() {
    var sheets = document.styleSheets, before = fixes.length;
    for (var i = 0; i < sheets.length; i++) {
      var sh = sheets[i];
      var owner = sh.ownerNode;
      if (owner && owner.id && owner.id.indexOf('vx-') === 0) continue;
      if (scanned ? scanned.has(sh) : sh.__vx) continue;
      var rules;
      try { rules = sh.cssRules; } catch (e) { continue; } // other sites' stylesheets
      if (!rules) continue;
      if (scanned) scanned.add(sh); else sh.__vx = true;
      scanRules(rules, '', '');
    }
    if (fixes.length !== before) fixStyle.textContent = fixes.join('\n');
  }

  /* ---------- logo and name ---------- */

  function logoFor(src) {
    if (!src || src.indexOf('/brand/') < 0) return null;
    return /wordmark/i.test(src) ? WORD : LOGO;
  }

  function fixImg(img) {
    var src = img.getAttribute('src');
    var to = logoFor(src);
    if (to && src !== to) {
      img.setAttribute('src', to);
      img.removeAttribute('srcset');
      img.setAttribute('alt', NAME);
      img.classList.add('vx-logo');
    }
  }

  // Every mention of the site goes: its email addresses are removed, its name and domains become VxMovies.
  var EMAIL_RE = /[\w.+-]+@cinejoy\.[a-z]+/gi;
  var NAME_RE = /cinejoy(?:\.(?:pk|to|com|net|org|app|tv|cc))?/gi;
  var ATTRS = ['title', 'alt', 'aria-label', 'placeholder', 'content'];

  function rename(t) {
    return t.replace(EMAIL_RE, '').replace(NAME_RE, NAME);
  }

  function fixText(node) {
    var t = node.nodeValue;
    if (t && /cinejoy/i.test(t)) node.nodeValue = rename(t);
  }

  function fixAttrs(el) {
    if (el.tagName === 'A') {
      var href = el.getAttribute('href') || '';
      if (/^mailto:.*cinejoy/i.test(href) || /@cinejoy\./i.test(el.textContent)) {
        el.style.setProperty('display', 'none', 'important');
        return;
      }
    }
    for (var i = 0; i < ATTRS.length; i++) {
      var v = el.getAttribute(ATTRS[i]);
      if (v && /cinejoy/i.test(v)) el.setAttribute(ATTRS[i], rename(v));
    }
  }

  function fixLoading(el) {
    if (el.__vx) return;
    el.__vx = true;
    var img = document.createElement('img');
    img.src = LOGO;
    img.alt = NAME;
    img.className = 'vx-loading';
    el.style.display = 'none';
    el.parentNode && el.parentNode.insertBefore(img, el);
  }

  var SKIP = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1, INPUT: 1, NOSCRIPT: 1 };

  function fixTree(root) {
    if (root.nodeType === 3) { fixText(root); return; }
    if (root.nodeType !== 1 || SKIP[root.tagName]) return;
    if (root.tagName === 'IMG') fixImg(root);
    fixAttrs(root);
    var els = root.getElementsByTagName('*');
    for (var e = 0; e < els.length; e++) fixAttrs(els[e]);
    if (root.classList && root.classList.contains('loading-logo')) fixLoading(root);
    var imgs = root.querySelectorAll ? root.querySelectorAll('img[src*="/brand/"]') : [];
    for (var i = 0; i < imgs.length; i++) fixImg(imgs[i]);
    var grounds = root.querySelectorAll ? root.querySelectorAll('svg.ground') : [];
    for (var gi = 0; gi < grounds.length; gi++) {
      var scene = grounds[gi].closest ? grounds[gi].closest('.scene') : null;
      (scene || grounds[gi].parentNode).classList.add('vx-hidden');
    }
    // The site's "Good news!" style announcements: close them (so the site marks them seen) unshown.
    var notices = root.querySelectorAll ? root.querySelectorAll('.notice-panel .notice-close') : [];
    for (var ni = 0; ni < notices.length; ni++) notices[ni].click();
    var loads = root.querySelectorAll ? root.querySelectorAll('.loading-logo') : [];
    for (var k = 0; k < loads.length; k++) fixLoading(loads[k]);
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) { return n.parentNode && SKIP[n.parentNode.tagName] ? 2 : 1; }
    });
    var n;
    while ((n = w.nextNode())) fixText(n);
  }

  function fixHead() {
    if (/cinejoy/i.test(document.title)) document.title = rename(document.title);
    var metas = document.querySelectorAll('meta[content*="inejoy"], meta[content*="INEJOY"]');
    for (var i = 0; i < metas.length; i++) fixAttrs(metas[i]);
    var m = document.querySelector('meta[name="theme-color"]');
    if (m && m.getAttribute('content') !== BG) m.setAttribute('content', BG);
  }

  /* ---------- wiring ---------- */

  var pending = false;
  function soon() {
    if (pending) return;
    pending = true;
    (window.requestAnimationFrame || setTimeout)(function () {
      pending = false;
      scanSheets();
      keepLast();
      fixHead();
    });
  }

  /* ---------- "Continue watching" card when the app opens ---------- */

  // Once per app launch: if you were part-way through something, offer to jump straight back in.
  // Reads the site's own saved progress (Cinejoy::Progress in localStorage).
  function resumeCard() {
    if (window.top !== window || /^\/watch\//.test(location.pathname)) return;
    try { if (sessionStorage.getItem('vx_resume')) return; sessionStorage.setItem('vx_resume', '1'); } catch (e) { return; }
    var items;
    try { items = JSON.parse(localStorage.getItem('Cinejoy::Progress')).state.items; } catch (e) { return; }
    var best = null;
    Object.keys(items || {}).forEach(function (id) {
      var it = items[id], p, url, sub = '', when;
      if (!it) return;
      if (it.type === 'movie' && it.progress) {
        p = it.progress; when = it.updatedAt; url = '/watch/movie/' + id;
      } else if (it.episodes) {
        var ep = null;
        Object.keys(it.episodes).forEach(function (k) {
          var e = it.episodes[k];
          if (e && e.progress && (!ep || (e.updatedAt || 0) > (ep.updatedAt || 0))) ep = e;
        });
        var season = ep && it.seasons && it.seasons[ep.seasonId];
        if (!ep || !season) return;
        p = ep.progress; when = ep.updatedAt || it.updatedAt;
        url = '/watch/tv/' + id + '/' + season.number + '/' + ep.number;
        sub = 'S' + season.number + ' E' + ep.number + (ep.title ? ' · ' + ep.title : '');
      } else return;
      var left = p.duration - p.watched;
      if (!(p.duration > 0) || p.watched < 60 || left < 120 || left < p.duration * 0.03) return; // barely started or done
      if (Date.now() - (when || 0) > 21 * 864e5) return; // a few weeks old: not worth asking
      if (!best || when > best.when) best = { it: it, url: url, sub: sub, when: when, left: left, frac: p.watched / p.duration };
    });
    if (!best) return;

    var mins = Math.round(best.left / 60);
    var leftText = (mins >= 60 ? Math.floor(mins / 60) + 'h ' + (mins % 60) + 'm' : mins + 'm') + ' left';
    var css = document.createElement('style');
    css.textContent =
      '.vx-resume{position:fixed;z-index:2147483000;left:32px;bottom:32px;width:min(470px,calc(100vw - 24px));display:flex;' +
      'gap:16px;padding:14px;border-radius:20px;background:rgba(18,18,24,.94);border:1px solid rgba(255,255,255,.08);' +
      'box-shadow:0 18px 50px rgba(0,0,0,.6);color:#fff;font-family:inherit;opacity:0;transform:translateY(16px);' +
      'transition:opacity .35s ease,transform .45s cubic-bezier(.2,.8,.3,1)}' +
      '.vx-resume.in{opacity:1;transform:none}' +
      '.vx-resume .pic{flex:none;width:150px;aspect-ratio:16/9;border-radius:12px;background:#222 center/cover no-repeat;position:relative;overflow:hidden}' +
      '.vx-resume .pic i{position:absolute;left:0;bottom:0;height:3px;background:#ff3d2e}' +
      '.vx-resume .txt{min-width:0;flex:1;display:flex;flex-direction:column;justify-content:center}' +
      '.vx-resume .k{font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#ff5a4a;font-weight:600}' +
      '.vx-resume .t{font-size:17px;font-weight:700;margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
      '.vx-resume .s{font-size:13px;color:rgba(255,255,255,.6);margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
      '.vx-resume .b{display:flex;gap:8px;margin-top:10px}' +
      '.vx-resume .b a,.vx-resume .b button{font:inherit;font-size:14px;font-weight:600;border-radius:999px;padding:8px 16px;' +
      'border:0;cursor:pointer;text-decoration:none;line-height:1.2}' +
      '.vx-resume .go{background:#fff;color:#0b0b0f}.vx-resume .no{background:rgba(255,255,255,.1);color:#fff}' +
      '@media (max-width:640px){.vx-resume{left:12px;bottom:96px}.vx-resume .pic{width:112px}}';
    document.head.appendChild(css);

    var box = document.createElement('div');
    box.className = 'vx-resume';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', 'Continue watching');
    var pic = document.createElement('div');
    pic.className = 'pic';
    if (best.it.backdrop || best.it.poster) pic.style.backgroundImage = 'url("' + (best.it.backdrop || best.it.poster) + '")';
    var bar = document.createElement('i');
    bar.style.width = Math.round(best.frac * 100) + '%';
    pic.appendChild(bar);
    var txt = document.createElement('div');
    txt.className = 'txt';
    function line(cls, text) { var d = document.createElement('div'); d.className = cls; d.textContent = text; txt.appendChild(d); }
    line('k', 'Continue watching');
    line('t', best.it.title || '');
    line('s', (best.sub ? best.sub + '  ·  ' : '') + leftText);
    var row = document.createElement('div');
    row.className = 'b';
    var go = document.createElement('a');
    go.className = 'go';
    go.href = best.url; // a real link, so the site opens it instantly without reloading
    go.textContent = '▶  Resume';
    var no = document.createElement('button');
    no.className = 'no';
    no.type = 'button';
    no.textContent = 'Not now';
    row.appendChild(go);
    row.appendChild(no);
    txt.appendChild(row);
    box.appendChild(pic);
    box.appendChild(txt);
    document.body.appendChild(box);
    requestAnimationFrame(function () { requestAnimationFrame(function () { box.classList.add('in'); }); });

    var timer;
    function close() {
      clearTimeout(timer);
      document.removeEventListener('keydown', onKey, true);
      box.classList.remove('in');
      setTimeout(function () { box.remove(); css.remove(); }, 450);
    }
    function onKey(e) { if (e.key === 'Escape') close(); }
    go.addEventListener('click', function () { setTimeout(close, 50); });
    no.addEventListener('click', close);
    document.addEventListener('keydown', onKey, true);
    timer = setTimeout(close, 20000);
  }

  function start() {
    keepLast();
    applyTheme();
    scanSheets();
    fixHead();
    if (document.body) fixTree(document.body);

    new MutationObserver(function (muts) {
      var restyle = false;
      for (var i = 0; i < muts.length; i++) {
        var m = muts[i];
        if (m.type === 'attributes') {
          if (m.target.tagName === 'IMG') fixImg(m.target);
          fixAttrs(m.target);
          continue;
        }
        if (m.type === 'characterData') { fixText(m.target); continue; }
        for (var j = 0; j < m.addedNodes.length; j++) {
          var a = m.addedNodes[j];
          if (a.nodeType === 1 && (a.tagName === 'LINK' || a.tagName === 'STYLE')) {
            restyle = true;
            if (a.tagName === 'LINK') a.addEventListener('load', soon);
          } else {
            fixTree(a);
          }
        }
      }
      if (restyle) soon();
    }).observe(document.documentElement, {
      subtree: true, childList: true, characterData: true,
      // Not 'style': players and sliders rewrite inline styles many times a second, and watching
      // those everywhere would slow the page down for nothing.
      attributes: true, attributeFilter: ['src', 'href', 'title', 'alt', 'aria-label', 'placeholder']
    });
    // The theme colours live in <html style>: watch just that one element's style.
    new MutationObserver(applyTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['style'] });

    // Wait for the loading screen to clear before offering to resume.
    setTimeout(resumeCard, 2800);

    // Lazy route styles can finish loading without a DOM change we see; catch up a few times.
    var tries = 0, t = setInterval(function () { soon(); if (++tries > 10) clearInterval(t); }, 1500);
  }

  // Theme first, as early as possible, so the green never flashes.
  if (document.documentElement) {
    keepLast();
    applyTheme();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();

/* The site's own watch party (player settings): its name box puts a random name back ("Couch662") the
 * moment it's emptied, so a name can't be deleted and retyped. The site never hears about the box
 * going empty: it stays clear on screen, and the site takes the new name from the first letter typed. */
(function () {
  'use strict';
  if (window.top !== window || !/(^|\.)cinejoy\.pk$/i.test(location.hostname)) return;
  window.addEventListener('input', function (e) {
    var t = e.target;
    if (t && t.tagName === 'INPUT' && /^wp-nick/.test(t.id || '') && t.value === '') e.stopImmediatePropagation();
  }, true);
})();
