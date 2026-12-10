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
    if (document.getElementById('vx-nav')) return;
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
      'html[data-vx-tv] :focus:not(.vx-focus),html[data-vx-tv] :focus-visible:not(.vx-focus){outline:none!important}';
    (document.head || document.documentElement).appendChild(s);
  }

  function visible(el, r) {
    r = r || el.getBoundingClientRect();
    if (r.width < 6 || r.height < 6) return null;
    var st = getComputedStyle(el);
    if (st.visibility === 'hidden' || st.pointerEvents === 'none' || parseFloat(st.opacity) < 0.05) return null;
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
    return document;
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
  function wake(video) {
    var root = video.closest('[class*="player"]') || video.parentElement || document.body;
    ['pointermove', 'mousemove'].forEach(function (t) {
      root.dispatchEvent(new MouseEvent(t, { bubbles: true, clientX: innerWidth / 2, clientY: innerHeight / 2 }));
    });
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
      // In the player, the picture itself and the seek bar aren't stops: left and right skip instead.
      if (video && (el === video || /progress|seek|volume/i.test(String(el.className) + ' ' + (el.getAttribute('aria-label') || '')))) continue;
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
    var horizontal = dir === 'left' || dir === 'right';
    el.scrollIntoView({
      behavior: repeating ? 'auto' : 'smooth',
      block: horizontal ? 'nearest' : 'center',
      inline: horizontal ? 'center' : 'nearest'
    });
  }

  function alive() {
    if (location.href !== lastUrl) { lastUrl = location.href; drop(); }
    return cur && cur.isConnected && visible(cur) ? cur : null;
  }

  function drop() {
    if (cur) unmark(cur);
    cur = null;
  }

  // Where the highlight starts: a Play or Watch button on screen if there is one, else the middle.
  function start(list) {
    var cx = innerWidth / 2, cy = innerHeight * 0.45, best = null, bd = Infinity;
    list.forEach(function (c) {
      var r = c.r;
      if (r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth || isFixed(c.el)) return;
      var label = (c.el.getAttribute('aria-label') || c.el.textContent || '').trim();
      var play = label.length < 30 && /^(play|watch|resume|continue)\b/i.test(label);
      var d = Math.hypot(r.left + r.width / 2 - cx, r.top + r.height / 2 - cy) - (play ? 100000 : 0);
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
      var cx = r.left + r.width / 2, cy = r.top + r.height / 2, gap, off;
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

  css();
  document.documentElement.setAttribute('data-vx-tv', '');

  window.__vxNav = {
    move: function (dir, repeating) {
      if (!on) return 'off';
      var now = Date.now(), idle = now - lastKey > IDLE;
      lastKey = now;
      var video = player();
      if (video) {
        // Watching: left/right skip, up/down bring up the controls with Play/Pause highlighted.
        if (idle || !alive()) {
          drop();
          if (dir === 'left' || dir === 'right') return dir === 'left' ? 'seek-' : 'seek+';
          wake(video);
          var pp = candidates().filter(function (c) {
            return /^(play|pause)$/i.test((c.el.getAttribute('aria-label') || c.el.textContent || '').trim());
          })[0];
          if (pp) { mark(pp.el, dir, false); return 'ok'; }
        }
        wake(video);
      }
      var list = candidates();
      if (!alive()) {
        var first = start(list);
        if (first) { mark(first, 'down', false); return 'ok'; }
        scrollBy({ top: (dir === 'up' ? -1 : dir === 'down' ? 1 : 0) * innerHeight * 0.6, behavior: 'smooth' });
        return 'scrolled';
      }
      var next = pick(list, dir);
      if (next) { mark(next, dir, repeating); return 'ok'; }
      if (dir === 'up' || dir === 'down') {
        scrollBy({ top: (dir === 'up' ? -1 : 1) * innerHeight * 0.6, behavior: repeating ? 'auto' : 'smooth' });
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
      if (video) {
        var n = nextEpisode();
        if (n) { drop(); n.click(); return 'done'; }
      }
      if (video && (idle || !alive())) { drop(); return 'toggle'; }
      if (video) wake(video);
      var el = alive();
      if (!el) { var s = start(candidates()); if (s) mark(s, 'down', false); return 'none'; }
      var r = el.getBoundingClientRect();
      if (TYPED.test(el.tagName) || el.isContentEditable) {
        return ((r.left + r.width / 2) / innerWidth).toFixed(4) + ',' + ((r.top + r.height / 2) / innerHeight).toFixed(4);
      }
      el.click();
      return 'done';
    },

    // Back: close an open pop-up, or put the player's controls away, before leaving the page.
    back: function () {
      if (!on) return 'no';
      if (scope() !== document) {
        ['keydown', 'keyup'].forEach(function (t) {
          document.dispatchEvent(new KeyboardEvent(t, { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true }));
        });
        drop();
        return 'handled';
      }
      if (player() && alive() && Date.now() - lastKey < IDLE) { drop(); lastKey = 0; return 'handled'; }
      // Down the page: Back goes to the top first, with the highlight on the first thing there.
      if (!player() && scrollY > innerHeight * 0.8) {
        drop();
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
