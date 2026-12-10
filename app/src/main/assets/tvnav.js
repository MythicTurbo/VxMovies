// VxMovies TV remote navigation: the arrow keys move a red highlight between the things you can
// press (buttons, links, posters, fields) and Select presses the highlighted one. The app calls
// window.__vxNav.move(dir, repeating), .select(), .back() and .show(on).
(function () {
  if (window.top !== window || window.__vxNav) return;

  // Firestick speed: the site's own "reduce motion" setting turns off its blur effects, animations
  // and snowfall, and trailers stop playing behind the home page. Set once, before the site starts;
  // if it's switched back on in the site's settings later, that choice stays.
  if (/(^|\.)cinejoy\.pk$/i.test(location.hostname)) {
    try {
      if (!localStorage.getItem('vx_tv_fast')) {
        var saved = JSON.parse(localStorage.getItem('cinejoy_settings') || '{}') || {};
        saved.reduceMotion = true;
        saved.trailersEnabled = false;
        localStorage.setItem('cinejoy_settings', JSON.stringify(saved));
        localStorage.setItem('vx_tv_fast', '1');
      }
    } catch (e) {}

    // The Fire TV says it has a touch screen, so the site's player runs in touch mode: it ignores
    // the mouse, shows its controls only on a tap and hides them 2.5 s later whatever you press, and a
    // show that starts by itself keeps them up for good. Say it's a mouse instead: then the controls
    // come up with a nudge, stay while the remote is busy and fade a few seconds after it stops.
    // (The player then uses its computer layout: one row of buttons along the bottom.)
    try {
      var media = window.matchMedia.bind(window);
      window.matchMedia = function (q) {
        var m = media(q), fake = null;
        if (/\((any-)?pointer:\s*coarse\)|\((any-)?hover:\s*none\)/i.test(q)) fake = false;
        else if (/\((any-)?pointer:\s*fine\)|\((any-)?hover:\s*hover\)/i.test(q)) fake = true;
        if (fake !== null) Object.defineProperty(m, 'matches', { get: function () { return fake; } });
        return m;
      };
    } catch (e) {}
  }

  var SELECTOR = [
    'a[href]', 'button', 'input:not([type=hidden])', 'select', 'textarea', 'summary', 'iframe', 'video',
    '[role=button]', '[role=link]', '[role=tab]', '[role=menuitem]', '[role=option]', '[role=checkbox]',
    '[role=switch]', '[role=slider]', '[tabindex]:not([tabindex="-1"])', '[contenteditable=""]',
    '[contenteditable=true]', '[onclick]', '[class*="cursor-pointer"]'
  ].join(',');
  var TYPED = /^(INPUT|TEXTAREA|SELECT|IFRAME|VIDEO)$/;

  var cur = null;
  var on = true;
  var lastKey = 0;
  var IDLE = 4000; // after this long without a key, the player goes back to watching mode
  var fixedCache = new WeakMap();
  var lastUrl = location.href;

  function css() {
    if (document.getElementById('vx-nav') || !document.documentElement) return;
    var s = document.createElement('style');
    s.id = 'vx-nav';
    // ':root body' and the doubled class beat the site's own button styles.
    s.textContent =
      // The highlight: a thick red ring with a small gap, and a soft red glow. Drawn once per move.
      ':root body .vx-focus.vx-focus{outline:3px solid #ff3d2e!important;outline-offset:3px!important;' +
      'box-shadow:0 0 24px 6px rgba(255,61,46,.45)!important}' +
      ':root body .vx-ring.vx-ring{outline-offset:2px!important}' +
      ':root body .vx-soft.vx-soft{border-radius:10px!important}' +
      // Buttons grow a little; posters and tiles lift with the ring on the picture only.
      ':root body .vx-press.vx-press{scale:1.06!important;transition:scale .18s cubic-bezier(.2,.8,.3,1)!important}' +
      ':root body .vx-lift.vx-lift{transform:scale(1.07)!important;transition:transform .18s cubic-bezier(.2,.8,.3,1)!important;' +
      'z-index:5;position:relative}' +
      // On the TV: no bottom tab bar or back-to-top button (the VxMovies menu and Back do those jobs),
      // and none of the site's own focus boxes next to the red highlight.
      'html[data-vx-tv] .mobile-nav-bar,html[data-vx-tv] .scroll-to-top-btn{display:none!important}' +
      // The app already fills the TV, so the player's Fullscreen button does nothing useful there.
      'html[data-vx-tv] .player-root button[aria-label="Fullscreen"],html[data-vx-tv] .player-root button[aria-label="Exit Fullscreen"]{display:none!important}' +
      'html[data-vx-tv] :focus:not(.vx-focus),html[data-vx-tv] :focus-visible:not(.vx-focus){outline:none!important}';
    (document.head || document.documentElement).appendChild(s);
  }

  function visible(el, r) {
    r = r || el.getBoundingClientRect();
    if (r.width < 6 || r.height < 6) return null;
    var st = getComputedStyle(el);
    if (st.visibility === 'hidden') return null;
    // The player's seek bar is an invisible slider under the bar the site draws: it counts as there
    // whenever the controls are showing.
    if (isBar(el)) return onScreen(el) ? r : null;
    if (st.pointerEvents === 'none' || parseFloat(st.opacity) < 0.05) return null;
    if (el.disabled || el.getAttribute('aria-hidden') === 'true' || el.closest('[inert],.vx-hidden')) return null;
    return r;
  }

  // Fixed or sticky things (top bar, bottom tab bar) are only reached when nothing else lies that way,
  // otherwise the tab bar would catch every Down press before the rows below it.
  function isFixed(el) {
    if (fixedCache.has(el)) return fixedCache.get(el);
    var f = false;
    for (var p = el; p && p !== document.body; p = p.parentElement) {
      var pos = getComputedStyle(p).position;
      if (pos === 'fixed' || pos === 'sticky') { f = true; break; }
    }
    fixedCache.set(el, f);
    return f;
  }

  function scope() {
    var dialogs = document.querySelectorAll('[role=dialog],[aria-modal=true],dialog[open]');
    for (var i = dialogs.length - 1; i >= 0; i--) {
      var d = dialogs[i], r = d.getBoundingClientRect();
      if (r.width > 40 && r.height > 40 && getComputedStyle(d).visibility !== 'hidden' && d.querySelector(SELECTOR)) return d;
    }
    // The site's preview card, shown while a mouse rests on a poster: Resume, More Info, Add to list.
    var card = previewCard();
    if (card) return card;
    return layer() || document;
  }

  function previewCard() {
    var c = document.querySelector('.preview[role=group]');
    return c && visible(c) && c.querySelector(SELECTOR) ? c : null;
  }

  // Pop-ups the site doesn't mark as dialogs, like the sign-in box: a fixed layer covering the whole
  // screen, on top in the middle of it. (Not the player, which fills the screen too.)
  function layer() {
    var top = document.elementFromPoint(innerWidth / 2, innerHeight / 2);
    for (var p = top; p && p !== document.body && p !== document.documentElement; p = p.parentElement) {
      if (getComputedStyle(p).position !== 'fixed') continue;
      var r = p.getBoundingClientRect();
      if (r.width >= innerWidth * 0.9 && r.height >= innerHeight * 0.9 && !p.querySelector('video') && p.querySelector(SELECTOR)) return p;
      return null;
    }
    return null;
  }

  // The watch page: a video filling most of the screen.
  function player() {
    var vids = document.querySelectorAll('video');
    for (var i = 0; i < vids.length; i++) {
      var r = vids[i].getBoundingClientRect();
      if (r.width * r.height > 0.6 * innerWidth * innerHeight) return vids[i];
    }
    return null;
  }

  // Players hide their buttons when the mouse stops; a little mouse movement brings them back.
  // The Fire TV counts as a touch screen, and there the site's player ignores the mouse: its controls
  // come up on a tap instead (a single tap, shown about 0.3 s later, once it knows it isn't a double
  // tap). So when they're away, tap the middle of the player. Returns true if it tapped.
  var lastTap = 0;
  function controlsUp() {
    var bs = document.querySelectorAll('.player-root button[aria-label]');
    for (var i = 0; i < bs.length; i++) if (/^(play|pause)$/i.test(bs[i].getAttribute('aria-label')) && visible(bs[i])) return true;
    return false;
  }
  function wake(video) {
    var root = video.closest('[class*="player"]') || video.parentElement || document.body;
    ['pointermove', 'mousemove'].forEach(function (t) {
      root.dispatchEvent(new MouseEvent(t, { bubbles: true, clientX: innerWidth / 2, clientY: innerHeight / 2 }));
    });
    var now = Date.now();
    if (!matchMedia('(pointer: coarse)').matches || now - lastTap < 700 || controlsUp()) return false;
    var layer = [].filter.call(root.querySelectorAll('div'), function (d) { return d.__click && d.__pointerdown; })[0];
    if (!layer) return false;
    lastTap = now;
    layer.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: innerWidth / 2, clientY: innerHeight / 2 }));
    return true;
  }

  function candidates() {
    var root = scope(), list = [], els = root.querySelectorAll(SELECTOR), video = player();
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      // Only what's within a couple of screens of here: far-off rows can't be the next stop, and
      // skipping them keeps each press quick on long pages.
      var box = el.getBoundingClientRect();
      if (box.bottom < -2 * innerHeight || box.top > 3 * innerHeight) continue;
      if (box.width < 6 || box.height < 6) continue;
      // Drag handles (like the reorder grips in the player's server list) need a mouse.
      if (/^(reorder|drag)\b/i.test(el.getAttribute('aria-label') || '')) continue;
      // In the player, the picture itself and the volume aren't stops; the seek bar is (Left and Right scrub it).
      if (video && (el === video || (!isBar(el) && /progress|seek|volume/i.test(String(el.className) + ' ' + (el.getAttribute('aria-label') || ''))))) continue;
      // Clickable boxes with nothing in them (no words, label or picture) aren't worth stopping on.
      if (!/^(A|BUTTON|INPUT|SELECT|TEXTAREA|IFRAME|VIDEO)$/.test(el.tagName) && !el.textContent.trim() &&
          !el.getAttribute('aria-label') && !el.getAttribute('title') && !el.querySelector('img,svg,video,picture')) continue;
      // A clickable picture with no words, like a film's title logo over the banner: Play and Info
      // beside it do the same job, so it isn't a stop.
      if (!/^(A|BUTTON)$/.test(el.tagName) && !el.getAttribute('role') && !el.textContent.trim() &&
          !el.getAttribute('aria-label') && el.children.length === 1 && el.children[0].tagName === 'IMG') continue;
      // The floating back-to-top button: Back does that on the remote.
      if (el.classList.contains('scroll-to-top-btn')) continue;
      var r = visible(el, box);
      if (!r) continue;
      list.push({ el: el, r: r });
    }
    // A clickable box (not a real link or button) that holds other clickable things is just a wrapper,
    // like the banner around the Play button: skip it so the highlight reaches what's inside.
    var all = list.map(function (c) { return c.el; });
    list = list.filter(function (c) {
      if (/^(A|BUTTON)$/.test(c.el.tagName)) return true;
      for (var i = 0; i < all.length; i++) if (all[i] !== c.el && c.el.contains(all[i])) return false;
      return true;
    });
    // A clickable thing inside another of nearly the same size is the same target: keep the outer one.
    return list.filter(function (c) {
      // (The seek bar sits inside the site's clickable track, but it's the one that's a stop.)
      if (isBar(c.el)) return true;
      for (var p = c.el.parentElement; p; p = p.parentElement) {
        if (p.matches && p.matches(SELECTOR)) {
          var pr = p.getBoundingClientRect();
          if (c.r.width * c.r.height > 0.8 * pr.width * pr.height) return false;
          break;
        }
      }
      return true;
    });
  }

  // Square links around rounded posters or tiles borrow the picture's corners for the outline.
  function round(el) {
    if (getComputedStyle(el).borderTopLeftRadius !== '0px') return;
    var inner = el.querySelector('img,picture,video,div');
    var r = inner && getComputedStyle(inner).borderTopLeftRadius;
    if (!r || r === '0px') return;
    var a = el.getBoundingClientRect(), b = inner.getBoundingClientRect();
    if (b.width * b.height > 0.6 * a.width * a.height) { el.style.borderRadius = r; el.dataset.vxRound = '1'; }
  }

  // A card whose rounded picture sits above its title: the ring goes on the picture.
  function poster(el) {
    var a = el.getBoundingClientRect();
    var kids = el.querySelectorAll('div,picture,img');
    for (var i = 0; i < kids.length && i < 12; i++) {
      var k = kids[i], b = k.getBoundingClientRect();
      if (b.width < a.width * 0.6 || b.height > a.height * 0.97 || b.height < a.height * 0.5) continue;
      if (getComputedStyle(k).borderTopLeftRadius === '0px') continue;
      return k;
    }
    return null;
  }

  function unmark(el) {
    el.classList.remove('vx-focus', 'vx-lift', 'vx-soft', 'vx-press');
    if (el.__vxRing) { el.__vxRing.classList.remove('vx-focus', 'vx-ring'); el.__vxRing = null; }
    if (el.dataset.vxRound) { el.style.borderRadius = ''; delete el.dataset.vxRound; }
  }

  // ---------- gliding ----------
  // The browser's smooth scroll starts from a standstill every time, so quick presses made the page
  // stop and lurch on each one. A glide is a spring instead: press again and it just moves its
  // destination, keeping its speed, then settles without bouncing.
  var glides = [], glideFrame = 0, glideTime = 0;

  function scroller(el, axis) {
    for (var p = el.parentElement; p && p !== document.body && p !== document.documentElement; p = p.parentElement) {
      var st = getComputedStyle(p), ov = axis === 'x' ? st.overflowX : st.overflowY;
      if ((ov === 'auto' || ov === 'scroll') &&
          (axis === 'x' ? p.scrollWidth > p.clientWidth + 1 : p.scrollHeight > p.clientHeight + 1)) return p;
    }
    return null; // the page itself
  }

  function scrollPos(sc, axis) {
    return sc ? (axis === 'x' ? sc.scrollLeft : sc.scrollTop) : (axis === 'x' ? scrollX : scrollY);
  }

  function setScroll(sc, axis, v) {
    if (sc) { if (axis === 'x') sc.scrollLeft = v; else sc.scrollTop = v; }
    else if (axis === 'x') scrollTo(v, scrollY);
    else scrollTo(scrollX, v);
  }

  function glideTo(sc, axis, to, instant) {
    var d = document.scrollingElement || document.documentElement;
    var max = sc ? (axis === 'x' ? sc.scrollWidth - sc.clientWidth : sc.scrollHeight - sc.clientHeight)
                 : (axis === 'x' ? d.scrollWidth - innerWidth : d.scrollHeight - innerHeight);
    to = Math.max(0, Math.min(max, to));
    var g = null;
    for (var i = 0; i < glides.length; i++) if (glides[i].sc === sc && glides[i].axis === axis) g = glides[i];
    if (instant) {
      if (g) glides.splice(glides.indexOf(g), 1);
      setScroll(sc, axis, Math.round(to));
      return;
    }
    if (!g) { g = { sc: sc, axis: axis, pos: scrollPos(sc, axis), v: 0 }; glides.push(g); }
    g.to = to;
    if (!glideFrame) { glideTime = performance.now(); glideFrame = requestAnimationFrame(glideStep); }
  }

  // Where a glide on this scroller is heading (or where it is now, if it's still).
  function glideTarget(sc, axis) {
    for (var i = 0; i < glides.length; i++) if (glides[i].sc === sc && glides[i].axis === axis) return glides[i].to;
    return scrollPos(sc, axis);
  }

  function glideStep(now) {
    var dt = Math.min(64, Math.max(1, now - glideTime)) / 1000;
    glideTime = now;
    var w = 20; // stiffness: settles in about a quarter of a second
    for (var i = glides.length - 1; i >= 0; i--) {
      var g = glides[i];
      // Something else moved it (a finger, the mouse wheel, the site): let go.
      if (Math.abs(scrollPos(g.sc, g.axis) - Math.round(g.pos)) > 2) { glides.splice(i, 1); continue; }
      // A critically damped spring, in small steps so a slow frame can't overshoot.
      for (var t = dt; t > 0; t -= 0.008) {
        var h = Math.min(0.008, t);
        g.v += (w * w * (g.to - g.pos) - 2 * w * g.v) * h;
        g.pos += g.v * h;
      }
      if (Math.abs(g.to - g.pos) < 0.6 && Math.abs(g.v) < 20) { g.pos = g.to; glides.splice(i, 1); }
      setScroll(g.sc, g.axis, Math.round(g.pos));
    }
    glideFrame = glides.length ? requestAnimationFrame(glideStep) : 0;
  }

  function stopGlides() {
    glides = [];
    if (glideFrame) { cancelAnimationFrame(glideFrame); glideFrame = 0; }
  }

  // Brings el into view: centred along the way it moved, just enough the other way.
  function pinned(el) {
    for (var p = el; p && p !== document.body; p = p.parentElement) if (getComputedStyle(p).position === 'fixed') return true;
    return false;
  }

  function reveal(el, horizontal, instant) {
    var stuck = pinned(el);
    ['x', 'y'].forEach(function (axis) {
      var sc = scroller(el, axis), r = el.getBoundingClientRect();
      if (!sc && stuck) return; // on a bar pinned to the screen: the page needn't move
      var box = sc ? sc.getBoundingClientRect() : null;
      var lo = axis === 'x' ? (box ? box.left + sc.clientLeft : 0) : (box ? box.top + sc.clientTop : 0);
      var size = axis === 'x' ? (sc ? sc.clientWidth : innerWidth) : (sc ? sc.clientHeight : innerHeight);
      var a = axis === 'x' ? r.left : r.top, b = axis === 'x' ? r.right : r.bottom;
      var now = scrollPos(sc, axis), delta = 0;
      if ((axis === 'x') === horizontal) delta = (a + b) / 2 - (lo + size / 2);
      else if (b - a > size || a < lo) delta = a - lo;
      else if (b > lo + size) delta = b - (lo + size);
      if (Math.abs(delta) >= 1 || glides.some(function (g) { return g.sc === sc && g.axis === axis; })) glideTo(sc, axis, now + delta, instant);
    });
  }

  function mark(el, dir, repeating) {
    if (cur && cur !== el) unmark(cur);
    cur = el;
    css();
    var ring = poster(el);
    if (ring) { el.__vxRing = ring; ring.classList.add('vx-focus', 'vx-ring'); el.classList.add('vx-lift'); }
    else {
      round(el);
      el.classList.add('vx-focus');
      if (getComputedStyle(el).borderTopLeftRadius === '0px') el.classList.add('vx-soft');
      // Buttons and small things grow a little; wide rows and fields stay put.
      var w = el.getBoundingClientRect().width;
      if (w < innerWidth * 0.4 && !TYPED.test(el.tagName)) el.classList.add('vx-press');
    }
    try { el.focus({ preventScroll: true }); } catch (e) {}
    // Held down or tapped quickly, the glide just follows: the page keeps sliding instead of jumping.
    reveal(el, dir === 'left' || dir === 'right', false);
  }

  function alive() {
    if (location.href !== lastUrl) { lastUrl = location.href; drop(); }
    // A pop-up opened over the highlight: start again inside it.
    var sc = cur && scope();
    if (cur && sc !== document && !sc.contains(cur)) drop();
    return cur && cur.isConnected && visible(cur) ? cur : null;
  }

  function drop() {
    if (cur) unmark(cur);
    cur = null;
  }

  // Where the highlight starts: a Play or Watch button on screen if there is one, else the middle.
  var lastPress = null; // the last thing OK pressed outside a panel: Back presses it again to shut one it opened
  var BACKISH = '.menu-back-btn,[class*="back-btn"],[aria-label="back" i],[aria-label="go back" i]';

  function start(list) {
    var cx = innerWidth / 2, cy = innerHeight * 0.45, best = null, bd = Infinity, popup = scope() !== document;
    list.forEach(function (c) {
      var r = c.r;
      // Fixed bars are only a last resort, except in a pop-up, where everything is fixed.
      if (r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth || (!popup && isFixed(c.el))) return;
      var label = (c.el.getAttribute('aria-label') || c.el.textContent || '').trim();
      var play = label.length < 30 && /^(play|watch(?! party)|resume|continue)\b/i.test(label);
      // In a pop-up with a box to fill in (like the account number), start there.
      var field = popup && /^(INPUT|TEXTAREA)$/.test(c.el.tagName) && !!c.el.placeholder && !/search/i.test(c.el.placeholder);
      var d = Math.hypot(r.left + r.width / 2 - cx, r.top + r.height / 2 - cy) - (play || field ? 100000 : 0);
      if (popup && !play && !field) {
        // Panels (like the player's Settings) read from the top: start on the option that's ticked,
        // else the first thing, never the panel's own back or close button.
        d = r.top * 4 + r.left;
        if (c.el.matches('.selected,[aria-checked=true],[aria-selected=true]')) d -= 90000;
        if (c.el.matches(BACKISH) || /^(close|cancel)$/i.test(label)) d += 50000;
      }
      if (d < bd) { bd = d; best = c.el; }
    });
    if (!best && list.length) best = list[0].el;
    return best;
  }

  function pick(list, dir) {
    var a = cur.getBoundingClientRect();
    var acx = a.left + a.width / 2, acy = a.top + a.height / 2;
    var horizontal = dir === 'left' || dir === 'right';
    var best = { normal: null, fixed: null }, score = { normal: Infinity, fixed: Infinity };
    list.forEach(function (c) {
      var el = c.el, r = c.r;
      if (el === cur || el.contains(cur) || cur.contains(el)) return;
      // The seek bar is reached with Up and Down only (on it, Left and Right scrub).
      if (horizontal && isBar(el)) return;
      var cx = r.left + r.width / 2, cy = r.top + r.height / 2, gap, off;
      // The seek bar runs right across the screen: it's as near as its nearest end, not its middle.
      if (isBar(el)) cx = Math.max(r.left, Math.min(r.right, acx));
      if (dir === 'right') { if (cx <= acx + 1 || r.right <= a.right) return; gap = r.left - a.right; }
      else if (dir === 'left') { if (cx >= acx - 1 || r.left >= a.left) return; gap = a.left - r.right; }
      else if (dir === 'down') { if (cy <= acy + 1 || r.bottom <= a.bottom) return; gap = r.top - a.bottom; }
      else { if (cy >= acy - 1 || r.top >= a.top) return; gap = a.top - r.bottom; }
      gap = Math.max(gap, 0);
      // How far off the line of travel it is (0 when the two overlap side-on).
      if (horizontal) off = Math.max(0, Math.max(r.top, a.top) - Math.min(r.bottom, a.bottom)) || 0;
      else off = Math.max(0, Math.max(r.left, a.left) - Math.min(r.right, a.right)) || 0;
      if (horizontal && r.bottom > a.top && r.top < a.bottom) off = 0;
      if (!horizontal && r.right > a.left && r.left < a.right) off = 0;
      // Left and right stay in the same row; they don't drop into the row below.
      if (horizontal && off > Math.max(a.height, r.height) * 0.5) return;
      var s = gap + off * (horizontal ? 4 : 1.5) + (horizontal ? Math.abs(cy - acy) * 0.2 : Math.abs(cx - acx) * 0.15);
      var kind = isFixed(el) && !isFixed(cur) ? 'fixed' : 'normal';
      if (s < score[kind]) { score[kind] = s; best[kind] = el; }
    });
    return best.normal || best.fixed;
  }

  // Near the end of an episode the player offers "Next Episode": highlight it, so one press of the
  // middle button plays the next one.
  function nextEpisode() {
    var bs = document.querySelectorAll('button,a,[role=button]');
    for (var i = 0; i < bs.length; i++) {
      var b = bs[i], t = (b.getAttribute('aria-label') || b.textContent || '').trim();
      if (t.length < 30 && /^(play )?next episode$/i.test(t) && visible(b)) return b;
    }
    return null;
  }
  setInterval(function () {
    if (!on || !player()) return;
    var n = nextEpisode();
    if (n && cur !== n) mark(n, 'down', true);
  }, 1000);

  // The site puts its controls away when the mouse leaves the player. A TV has no mouse, so a show
  // that starts playing by itself kept them on screen until a key was pressed. Once it's playing and
  // the remote has been still for a few seconds, tell the player the mouse has gone.
  var lastLeave = 0;
  setInterval(function () {
    var v = on && player();
    if (!v || v.paused || v.ended || scrub || scope() !== document) return;
    var now = Date.now();
    if (now - lastKey < IDLE || now - lastLeave < IDLE) return;
    if (nextEpisode() || !controlsUp()) return; // offering the next episode, or the controls are already away
    lastLeave = now;
    drop();
    var root = v.closest('.player-root') || v.closest('[class*="player"]') || v.parentElement;
    root.dispatchEvent(new MouseEvent('mouseleave', { clientX: innerWidth / 2, clientY: innerHeight / 2 }));
  }, 500);

  /* ---------- the player, TV style (like Netflix, Prime Video and Disney+) ----------
   * Watching: OK pauses and brings up the controls with Play/Pause picked. Left and Right scrub along
   * the seek bar, showing the new time above it, and the jump happens a moment after you let go (or
   * on OK); holding goes faster. Up and Down bring up the controls with the seek bar picked. Back while
   * scrubbing puts the marker back. (Paused, the site shows the title and episode itself.) */
  function seekBar() {
    var b = document.querySelector('[aria-label="Seek Video"]');
    if (!b) return null;
    var r = b.getBoundingClientRect();
    return r.width > 40 ? b : null;
  }
  // Not faded out along with the rest of the player's controls.
  function onScreen(el) {
    for (var p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      var st = getComputedStyle(p);
      if (st.visibility === 'hidden' || st.display === 'none' || parseFloat(st.opacity) < 0.1) return false;
    }
    return true;
  }
  function isBar(el) { return !!el && !!el.getAttribute && el.getAttribute('aria-label') === 'Seek Video'; }

  function playButton() {
    return candidates().filter(function (c) {
      return /^(play|pause)$/i.test((c.el.getAttribute('aria-label') || c.el.textContent || '').trim());
    }).map(function (c) { return c.el; })[0] || null;
  }

  function clockOf(s) {
    s = Math.max(0, Math.floor(s || 0));
    var h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60;
    return (h ? h + ':' + (m < 10 ? '0' : '') : '') + m + ':' + (x < 10 ? '0' : '') + x;
  }

  function playerCss() {
    if (document.getElementById('vx-tvp')) return;
    var s = document.createElement('style');
    s.id = 'vx-tvp';
    s.textContent =
      // The seek bar picked: no box around it, a knob on it instead (drawn below).
      ':root body .vx-focus.vx-focus[aria-label="Seek Video"]{outline:none!important;box-shadow:none!important;scale:1!important}' +
      '#vx-knob{position:fixed;z-index:2147483000;width:18px;height:18px;margin:-9px 0 0 -9px;border-radius:50%;background:#ff3d2e;' +
      'border:3px solid #fff;box-shadow:0 0 18px 4px rgba(255,61,46,.6);pointer-events:none;transition:left .12s ease-out}' +
      '#vx-tip{position:fixed;z-index:2147483000;transform:translate(-50%,-100%);padding:6px 14px;border-radius:10px;' +
      'background:rgba(16,16,20,.92);border:1px solid rgba(255,255,255,.14);color:#fff;font:700 22px/1.2 system-ui,sans-serif;' +
      'text-align:center;pointer-events:none;white-space:nowrap;font-variant-numeric:tabular-nums;transition:left .12s ease-out}' +
      '#vx-tip small{display:block;font-size:13px;font-weight:600;color:#ff8a7f;margin-top:1px}';
    (document.head || document.documentElement).appendChild(s);
  }

  var scrub = null; // { video, to, since, last, timer }
  var knob = null, tip = null;

  function scrubBy(video, dir, repeating) {
    var now = Date.now();
    if (!scrub || scrub.video !== video) scrub = { video: video, to: video.currentTime, since: now, last: 0 };
    if (!repeating) scrub.since = now;
    // Held down: one step every 180 ms, getting bigger the longer it's held.
    if (repeating && now - scrub.last < 180) return;
    scrub.last = now;
    var held = now - scrub.since, step = held < 1200 ? 10 : held < 3500 ? 30 : 60;
    var end = isFinite(video.duration) ? Math.max(0, video.duration - 1) : scrub.to + step;
    scrub.to = Math.max(0, Math.min(end, scrub.to + (dir === 'left' ? -step : step)));
    paintBar();
    clearTimeout(scrub.timer);
    scrub.timer = setTimeout(commit, 900);
  }

  function commit() {
    if (!scrub) return;
    clearTimeout(scrub.timer);
    var s = scrub;
    scrub = null;
    try { s.video.currentTime = s.to; } catch (e) {}
    lastKey = Date.now();
    paintBar();
  }

  function cancelScrub() {
    if (!scrub) return;
    clearTimeout(scrub.timer);
    scrub = null;
    paintBar();
  }

  // The knob on the seek bar (where you are, or where you're scrubbing to) and the time above it.
  function paintBar() {
    var bar = seekBar(), video = player();
    var show = on && video && isFinite(video.duration) && video.duration > 0 && (scrub || (bar && isBar(cur) && alive() && onScreen(bar)));
    if (!show) {
      if (knob) { knob.remove(); knob = null; }
      if (tip) { tip.remove(); tip = null; }
      return;
    }
    playerCss();
    if (scrub) wake(video);
    // No bar on screen (yet): just the time, low in the middle.
    if (!bar) {
      if (knob) { knob.remove(); knob = null; }
      return drawTip(video, innerWidth / 2, innerHeight - 70);
    }
    if (scrub && !isBar(cur)) mark(bar, 'right', true);
    var r = bar.getBoundingClientRect(), at = scrub ? scrub.to : video.currentTime;
    var x = r.left + r.width * Math.max(0, Math.min(1, at / video.duration)), y = r.top + r.height / 2;
    if (!knob) { knob = document.createElement('div'); knob.id = 'vx-knob'; document.body.appendChild(knob); }
    knob.style.left = x + 'px';
    knob.style.top = y + 'px';
    drawTip(video, x, r.top - 8);
  }

  // The time being scrubbed to, with how far that is from now.
  function drawTip(video, x, y) {
    if (!scrub) { if (tip) { tip.remove(); tip = null; } return; }
    if (!tip) { tip = document.createElement('div'); tip.id = 'vx-tip'; document.body.appendChild(tip); }
    var d = scrub.to - video.currentTime;
    tip.textContent = clockOf(scrub.to);
    var small = document.createElement('small');
    small.textContent = (d < 0 ? '-' : '+') + clockOf(Math.abs(d));
    tip.appendChild(small);
    tip.style.left = Math.max(70, Math.min(innerWidth - 70, x)) + 'px';
    tip.style.top = y + 'px';
  }
  setInterval(paintBar, 250);

  // Very early in a page there may be no <html> yet: then do this once there is.
  function setup() { css(); document.documentElement.toggleAttribute('data-vx-tv', on); }
  if (document.documentElement) setup(); else document.addEventListener('readystatechange', setup, { once: true });

  window.__vxNav = {
    move: function (dir, repeating) {
      if (!on) return 'off';
      var now = Date.now(), idle = now - lastKey > IDLE;
      lastKey = now;
      var video = player();
      // A panel open over the player (Settings, Subtitles, Episodes...): the arrows move inside it.
      if (video && scope() !== document) { wake(video); video = null; }
      if (video) {
        var bar = seekBar(), sideways = dir === 'left' || dir === 'right';
        // Watching, or on the seek bar: Left and Right scrub.
        if (sideways && (scrub || isBar(alive()) || (idle || !alive()))) {
          // The site takes its controls away when they fade and rebuilds them a moment after a
          // touch, so the bar may not be there yet: paintBar() picks it once it is.
          wake(video);
          if (bar && !isBar(cur)) mark(bar, dir, true);
          scrubBy(video, dir, repeating);
          return 'ok';
        }
        if (scrub) commit();
        // Down from the seek bar: Play/Pause, at the start of the buttons row, as the big apps do.
        // Only when it is in that row: on the TV layout it sits big in the middle, above the bar,
        // and Down goes to the row of buttons under the bar instead.
        if (dir === 'down' && isBar(alive()) && !idle) {
          var pp = playButton();
          if (pp && pp.getBoundingClientRect().top >= cur.getBoundingClientRect().bottom - 2) { wake(video); mark(pp, dir, false); paintBar(); return 'ok'; }
        }
        // Watching: any other press brings up the controls, with the seek bar picked
        // (or Play/Pause, coming back from the paused screen).
        if (idle || !alive()) {
          drop();
          // A moment for the site to put its controls back (longer after a tap).
          var tapped = wake(video);
          setTimeout(function () {
            var first = seekBar() || playButton();
            if (first) { mark(first, dir, false); paintBar(); }
          }, tapped ? 420 : 90);
          return 'ok';
        }
        wake(video);
      }
      var list = candidates();
      if (!alive()) {
        var first = start(list);
        if (first) { mark(first, 'down', false); return 'ok'; }
        if (dir === 'up' || dir === 'down') glideTo(null, 'y', glideTarget(null, 'y') + (dir === 'up' ? -1 : 1) * innerHeight * 0.6, false);
        return 'scrolled';
      }
      var next = pick(list, dir);
      if (next) { mark(next, dir, repeating); return 'ok'; }
      if (dir === 'up' || dir === 'down') {
        glideTo(null, 'y', glideTarget(null, 'y') + (dir === 'up' ? -1 : 1) * innerHeight * 0.6, false);
        return 'scrolled';
      }
      return 'edge';
    },

    // Presses the highlighted thing. Fields, players and frames get a real tap from the app (so the
    // keyboard opens and players react): for those this returns where to tap, as fractions of the view.
    select: function () {
      var idle = Date.now() - lastKey > IDLE;
      lastKey = Date.now();
      var video = player();
      // A panel open over the player: OK presses what's highlighted in it.
      if (video && scope() !== document) { wake(video); video = null; }
      if (video) {
        // Scrubbing: OK jumps there now.
        if (scrub) { commit(); return 'done'; }
        var n = nextEpisode();
        if (n) { drop(); n.click(); return 'done'; }
      }
      // Watching (or on the seek bar): OK pauses or plays, and the controls come up on Play/Pause.
      if (video && (idle || !alive() || isBar(cur))) {
        drop();
        var tapped = wake(video);
        setTimeout(function () { wake(video); var p = playButton(); if (p) mark(p, 'down', false); }, tapped ? 420 : 120);
        return 'toggle';
      }
      if (video) wake(video);
      var el = alive();
      if (!el) { var s = start(candidates()); if (s) mark(s, 'down', false); return 'none'; }
      var r = el.getBoundingClientRect();
      if (TYPED.test(el.tagName) || el.isContentEditable) {
        return ((r.left + r.width / 2) / innerWidth).toFixed(4) + ',' + ((r.top + r.height / 2) / innerHeight).toFixed(4);
      }
      if (scope() === document) lastPress = el; // pressed outside any panel: it may open one
      el.click();
      return 'done';
    },

    // Back: close an open pop-up, or put the player's controls away, before leaving the page.
    back: function () {
      if (!on) return 'no';
      // Scrubbing: Back puts the marker back where you were.
      if (scrub) { cancelScrub(); lastKey = Date.now(); return 'handled'; }
      var pop = scope();
      // The preview card closes when the mouse moves off it, which the app does.
      if (pop !== document && pop === previewCard()) { drop(); return 'unhover'; }
      if (pop !== document) {
        // A panel inside a panel (Settings, then Subtitles): Back goes up one level first.
        var up = [].filter.call(pop.querySelectorAll(BACKISH), visible)[0];
        if (up) { drop(); up.click(); return 'handled'; }
        ['keydown', 'keyup'].forEach(function (t) {
          document.dispatchEvent(new KeyboardEvent(t, { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true }));
        });
        drop();
        // Not every pop-up closes on Escape: then press its own close button.
        setTimeout(function () {
          if (!pop.isConnected || scope() !== pop) return;
          var x = pop.querySelector('[aria-label*="close" i],[aria-label*="dismiss" i],[title*="close" i]') ||
            [].filter.call(pop.querySelectorAll('button,[role=button]'), function (b) {
              return visible(b) && /^(close|done|cancel)$/i.test((b.textContent || '').trim());
            })[0];
          // No close button either (the player's Settings): press what opened it again.
          if (!x && lastPress && lastPress.isConnected && !pop.contains(lastPress)) x = lastPress;
          if (x) x.click();
        }, 150);
        return 'handled';
      }
      if (player() && alive() && Date.now() - lastKey < IDLE) { drop(); lastKey = 0; return 'handled'; }
      // Down the page: Back goes to the top first, with the highlight on the first thing there.
      if (!player() && scrollY > innerHeight * 0.8) {
        drop();
        stopGlides();
        scrollTo(0, 0);
        setTimeout(function () { var s = start(candidates()); if (s) mark(s, 'down', true); }, 60);
        return 'handled';
      }
      return 'no';
    },

    show: function (state) {
      on = state;
      document.documentElement.toggleAttribute('data-vx-tv', on);
      if (!on) drop();
    }
  };
})();
