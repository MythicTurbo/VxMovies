/* VxMovies watch party: watch the same film or episode together on different devices (Fire TV,
 * phones, PCs). Play, pause, skips and opening the next episode stay in sync for everyone.
 *
 * There is no VxMovies server: party messages go through a free public MQTT relay, on a topic named
 * after the 6-digit party code. Only the code, which page is open and the play/pause/time state are
 * sent, never names or logins. build_skin.py appends this file to skin.js, so both apps load it.
 *
 * Open the panel with window.__vxParty.open() (the TV menu, the PC right-click menu, or the party
 * button the player gets). */
(function () {
  'use strict';
  if (window.top !== window || window.__vxParty || !/(^|\.)cinejoy\.pk$/i.test(location.hostname)) return;

  var BROKERS = ['wss://broker.hivemq.com:8884/mqtt', 'wss://broker.emqx.io:8084/mqtt'];
  var PREFIX = 'vxmovies/party/v1/';
  var me = Math.random().toString(36).slice(2, 10);
  var party = null; // { code, host }
  try { party = JSON.parse(sessionStorage.getItem('vx_party') || 'null'); } catch (e) {}

  /* ---------- a tiny MQTT 3.1.1 client over WebSocket (QoS 0 only) ---------- */

  var enc = new TextEncoder(), dec = new TextDecoder();
  var ws = null, live = false, broker = 0, backoff = 1000, pinger = null, buf = new Uint8Array(0), outbox = [];

  function str(s) { var b = enc.encode(s); return [b.length >> 8, b.length & 255].concat(Array.from(b)); }

  function packet(type, body) {
    var len = body.length, head = [type];
    do { var d = len % 128; len = Math.floor(len / 128); head.push(len > 0 ? d | 128 : d); } while (len > 0);
    return new Uint8Array(head.concat(body));
  }

  function topic() { return PREFIX + party.code; }

  function connect() {
    if (!party || ws) return;
    var sock;
    try { sock = new WebSocket(BROKERS[broker % BROKERS.length], 'mqtt'); } catch (e) { return retry(); }
    ws = sock;
    sock.binaryType = 'arraybuffer';
    sock.onopen = function () {
      // CONNECT: protocol "MQTT" level 4, clean session, 60 s keep-alive.
      sock.send(packet(0x10, [0, 4, 77, 81, 84, 84, 4, 2, 0, 60].concat(str('vx' + me + Math.random().toString(36).slice(2, 6)))));
    };
    sock.onmessage = function (e) {
      var b = new Uint8Array(e.data), n = new Uint8Array(buf.length + b.length);
      n.set(buf); n.set(b, buf.length); buf = n;
      read();
    };
    sock.onclose = sock.onerror = function () {
      if (ws !== sock) return;
      ws = null; live = false; buf = new Uint8Array(0);
      clearInterval(pinger);
      retry();
    };
  }

  function retry() {
    if (!party) return;
    broker++; // try the other relay next
    setTimeout(connect, backoff);
    backoff = Math.min(backoff * 2, 15000);
  }

  function read() {
    while (buf.length >= 2) {
      var len = 0, mul = 1, i = 1, byte;
      do {
        if (i >= buf.length) return;
        byte = buf[i++]; len += (byte & 127) * mul; mul *= 128;
      } while (byte & 128);
      if (buf.length < i + len) return;
      var type = buf[0] >> 4, flags = buf[0] & 15, body = buf.slice(i, i + len);
      buf = buf.slice(i + len);
      if (type === 2 && body[1] === 0) opened();
      else if (type === 3) {
        var tl = (body[0] << 8) | body[1], off = 2 + tl + (((flags >> 1) & 3) ? 2 : 0);
        try { got(JSON.parse(dec.decode(body.slice(off)))); } catch (e) {}
      }
    }
  }

  function opened() {
    live = true; backoff = 1000;
    ws.send(packet(0x82, [0, 1].concat(str(topic()), [0]))); // SUBSCRIBE, QoS 0
    clearInterval(pinger);
    pinger = setInterval(function () { if (ws && live) ws.send(new Uint8Array([0xc0, 0])); }, 30000);
    var q = outbox; outbox = [];
    q.forEach(send);
    send({ t: 'hello' });
  }

  function send(m) {
    if (!party) return;
    m.from = me;
    var data = packet(0x30, str(topic()).concat(Array.from(enc.encode(JSON.stringify(m)))));
    if (ws && live) ws.send(data); else if (m.t !== 'tick' && m.t !== 'here') outbox.push(m);
  }

  /* ---------- keeping the players together ---------- */

  var quietUntil = 0;     // our own changes to the video, which shouldn't be sent back out
  var pending = null;     // a state to apply once the next page's video is ready
  var members = {};       // other people, by id: when we last heard from them
  var lastPath = location.pathname;
  var seekTimer = null;
  var pageAt = 0;         // when the page last changed: the site's own autoplay isn't anyone's choice
  var settleTimer = null;

  function video() {
    var vs = document.querySelectorAll('video'), best = null, area = 0;
    for (var i = 0; i < vs.length; i++) {
      var r = vs[i].getBoundingClientRect();
      if (r.width * r.height > area) { area = r.width * r.height; best = vs[i]; }
    }
    return best;
  }

  function watching() { return /^\/watch\//.test(location.pathname); }

  function stateOf(v) { return { url: location.pathname, time: v ? v.currentTime : 0, playing: v ? !v.paused : false }; }

  function quiet(ms) { quietUntil = Math.max(quietUntil, Date.now() + (ms || 2500)); }

  function clock(s) {
    s = Math.max(0, Math.floor(s || 0));
    var h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60;
    return (h ? h + ':' + (m < 10 ? '0' : '') : '') + m + ':' + (x < 10 ? '0' : '') + x;
  }

  // Someone else's play, pause or skip, applied here.
  function apply(m) {
    var v = video();
    if (!v || v.readyState < 1) { pending = m; return; }
    pending = null;
    quiet();
    if (typeof m.time === 'number') {
      var target = m.time + (m.playing ? 0.4 : 0);
      if (Math.abs(v.currentTime - target) > 1.5) v.currentTime = target;
    }
    if (m.playing && v.paused) { var p = v.play(); if (p && p.catch) p.catch(function () {}); }
    else if (m.playing === false && !v.paused) v.pause();
  }

  // Opens the page the party is on, the way the site's own links do (no reload).
  function go(url, then) {
    pending = then || null;
    lastPath = url; // arriving here because of the party: don't announce it back
    pageAt = Date.now();
    var a = document.createElement('a');
    a.href = url;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  function got(m) {
    if (!m || m.from === me || !party) return;
    var fresh = !members[m.from];
    members[m.from] = Date.now();
    if (m.t === 'bye') { delete members[m.from]; toast('Someone left the party'); return badge(); }
    if (m.t === 'hello') {
      if (fresh) toast('Someone joined the party');
      // Whoever started the party tells newcomers what's on.
      if (party.host) {
        var v = watching() ? video() : null;
        send(v ? (function (s) { s.t = 'state'; return s; })(stateOf(v)) : { t: 'state' });
      } else send({ t: 'here' });
      return badge();
    }
    if (fresh) badge();
    if (m.t === 'here') return;
    if (!m.url) return; // the host isn't watching anything yet
    if (m.url !== location.pathname) {
      // Ticks don't pull anyone along (you can browse while the party watches); everything else does.
      if (m.t === 'tick') return;
      if (m.t === 'open') toast('The party is opening something new');
      go(m.url, m.t === 'open' ? null : m);
      return;
    }
    if (m.t === 'tick') {
      // Every few seconds from the host: nudge anyone who has drifted.
      var v2 = video();
      if (!v2 || v2.readyState < 1 || Date.now() < quietUntil) return;
      var drift = Math.abs(v2.currentTime - (m.time + (m.playing ? 0.3 : 0)));
      if (drift > 2.5 || m.playing === v2.paused) apply(m);
      return;
    }
    if (m.t === 'play') toast('Party: playing');
    else if (m.t === 'pause') toast('Party: paused at ' + clock(m.time));
    else if (m.t === 'seek') toast('Party: skipped to ' + clock(m.time));
    if (m.t !== 'open') apply(m);
  }

  // Our own play, pause and skips, sent to everyone.
  ['play', 'pause', 'seeked'].forEach(function (type) {
    document.addEventListener(type, function (e) {
      if (!party || !e.target || e.target.tagName !== 'VIDEO' || e.target !== video() || Date.now() < quietUntil) return;
      if (Date.now() - pageAt < 5000) return; // the player starting up by itself
      var s = stateOf(e.target);
      if (type === 'seeked') {
        // Holding a skip key fires many: send where it ends up.
        clearTimeout(seekTimer);
        seekTimer = setTimeout(function () { var x = stateOf(video()); x.t = 'seek'; send(x); }, 350);
        return;
      }
      s.t = type;
      send(s);
    }, true);
  });

  setInterval(function () {
    if (!party) return;
    // Opening a film or episode (including the player's own Next Episode) takes the party along.
    if (location.pathname !== lastPath) {
      lastPath = location.pathname;
      pageAt = Date.now();
      if (watching()) {
        send({ t: 'open', url: lastPath });
        // Once the player has settled, tell everyone exactly where it is.
        clearTimeout(settleTimer);
        var here = lastPath;
        settleTimer = setTimeout(function () {
          var v = video();
          if (party && v && location.pathname === here) { var s = stateOf(v); s.t = 'state'; send(s); }
        }, 5500);
      }
    }
    if (pending) apply(pending);
    partyButton();
  }, 600);

  setInterval(function () {
    if (!party) return;
    if (party.host) {
      var v = watching() ? video() : null;
      if (v) { var s = stateOf(v); s.t = 'tick'; send(s); } else send({ t: 'here' });
    } else send({ t: 'here' });
    // Forget anyone not heard from in a while.
    var now = Date.now(), changed = false;
    Object.keys(members).forEach(function (k) { if (now - members[k] > 45000) { delete members[k]; changed = true; } });
    if (changed) badge();
  }, 4000);

  /* ---------- starting, joining and leaving ---------- */

  function save() { try { if (party) sessionStorage.setItem('vx_party', JSON.stringify(party)); else sessionStorage.removeItem('vx_party'); } catch (e) {} }

  function start() {
    var n = new Uint32Array(1);
    crypto.getRandomValues(n);
    party = { code: String(100000 + n[0] % 900000), host: true };
    members = {};
    save(); connect(); badge(true);
    toast('Party started: code ' + pretty(party.code));
  }

  function join(code) {
    code = String(code || '').replace(/\D/g, '');
    if (code.length !== 6) return false;
    party = { code: code, host: false };
    members = {};
    save(); connect(); badge(true);
    toast('Joined party ' + pretty(code) + '. Waiting for the others...');
    return true;
  }

  function leave() {
    if (!party) return;
    try { if (ws && live) send({ t: 'bye' }); } catch (e) {}
    var sock = ws;
    party = null; ws = null; live = false; members = {}; pending = null; outbox = [];
    clearInterval(pinger);
    save();
    setTimeout(function () { try { sock && sock.close(); } catch (e) {} }, 300);
    badge();
    toast('You left the party');
  }

  function pretty(code) { return code.slice(0, 3) + ' ' + code.slice(3); }

  /* ---------- looks ---------- */

  var css = document.createElement('style');
  css.textContent =
    '.vxp-back{position:fixed;inset:0;z-index:2147483100;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center}' +
    '.vxp{width:min(440px,calc(100vw - 28px));padding:24px;border-radius:22px;background:#141419;border:1px solid rgba(255,255,255,.08);' +
    'box-shadow:0 24px 70px rgba(0,0,0,.6);color:#fff;font-family:inherit;text-align:left}' +
    '.vxp h2{margin:0;font-size:22px;font-weight:800;display:flex;align-items:center;gap:10px}' +
    '.vxp h2 svg{color:#ff3d2e;flex:none}' +
    '.vxp p{margin:8px 0 0;font-size:14px;line-height:1.45;color:rgba(255,255,255,.65)}' +
    '.vxp .code{margin:16px 0 4px;font-size:44px;font-weight:800;letter-spacing:.08em;color:#fff;font-variant-numeric:tabular-nums}' +
    '.vxp .who{font-size:13px;color:#ff6b5e;font-weight:600}' +
    '.vxp .row{display:flex;gap:10px;margin-top:18px;align-items:center}' +
    '.vxp button,.vxp input{font:inherit;font-size:15px;font-weight:600;border-radius:999px;padding:11px 20px;border:0;line-height:1.2}' +
    '.vxp button{cursor:pointer;background:rgba(255,255,255,.1);color:#fff}' +
    '.vxp button.main{background:#ff3d2e;color:#fff}' +
    '.vxp input{flex:1;min-width:0;background:rgba(255,255,255,.08);color:#fff;letter-spacing:.12em;text-align:center;outline:none}' +
    '.vxp input:focus{box-shadow:0 0 0 2px #ff3d2e}' +
    '.vxp .or{margin:18px 0 0;font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:rgba(255,255,255,.4)}' +
    '.vxp .err{color:#ff6b5e;font-size:13px;min-height:18px;margin-top:6px}' +
    '.vxp-badge{position:fixed;z-index:2147483050;top:10px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:8px;' +
    'padding:6px 14px 6px 10px;border-radius:999px;background:rgba(18,18,24,.88);border:1px solid rgba(255,255,255,.1);color:#fff;' +
    'font:600 13px/1.2 system-ui,sans-serif;cursor:pointer;transition:opacity .3s}' +
    '.vxp-badge i{width:8px;height:8px;border-radius:50%;background:#ff3d2e;box-shadow:0 0 0 3px rgba(255,61,46,.25)}' +
    '.vxp-badge.small{opacity:.55}' +
    '.vxp-toast{position:fixed;z-index:2147483060;top:52px;left:50%;transform:translateX(-50%);padding:9px 16px;border-radius:12px;' +
    'background:rgba(18,18,24,.94);color:#fff;font:500 14px/1.3 system-ui,sans-serif;pointer-events:none;opacity:0;transition:opacity .25s}' +
    '.vxp-toast.in{opacity:1}';

  var ICON = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" ' +
    'stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/>' +
    '<path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>';

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  function ensureCss() { if (!css.isConnected) (document.head || document.documentElement).appendChild(css); }

  var toastEl = null, toastTimer = null;
  function toast(text) {
    if (!document.body) return;
    ensureCss();
    if (!toastEl) { toastEl = el('div', 'vxp-toast'); document.body.appendChild(toastEl); }
    toastEl.textContent = text;
    toastEl.classList.add('in');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('in'); }, 2800);
  }

  var badgeEl = null, badgeTimer = null;
  function badge(loud) {
    if (!document.body) return;
    if (!party) { if (badgeEl) { badgeEl.remove(); badgeEl = null; } return; }
    ensureCss();
    if (!badgeEl) {
      badgeEl = el('div', 'vxp-badge');
      badgeEl.addEventListener('click', open);
      document.body.appendChild(badgeEl);
    }
    var n = Object.keys(members).length + 1;
    badgeEl.textContent = '';
    badgeEl.appendChild(el('i'));
    badgeEl.appendChild(document.createTextNode('Party ' + pretty(party.code) + '  ·  ' + n + ' watching'));
    // Fades back after a few seconds, so it doesn't sit over the film.
    badgeEl.classList.remove('small');
    clearTimeout(badgeTimer);
    badgeTimer = setTimeout(function () { badgeEl && badgeEl.classList.add('small'); }, loud ? 8000 : 5000);
  }

  var panel = null;
  function close() {
    if (!panel) return;
    panel.remove(); panel = null;
    document.removeEventListener('keydown', onKey, true);
  }
  function onKey(e) { if (e.key === 'Escape') { e.stopPropagation(); close(); } }

  function open() {
    close();
    ensureCss();
    panel = el('div', 'vxp-back');
    var box = el('div', 'vxp');
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', 'Watch party');
    panel.appendChild(box);
    panel.addEventListener('click', function (e) { if (e.target === panel) close(); });
    var h = el('h2');
    h.innerHTML = ICON;
    h.appendChild(document.createTextNode('Watch party'));
    box.appendChild(h);

    if (party) {
      box.appendChild(el('div', 'code', pretty(party.code)));
      var n = Object.keys(members).length + 1;
      box.appendChild(el('div', 'who', n === 1 ? 'Just you so far' : n + ' watching'));
      box.appendChild(el('p', null, 'Friends open Watch party in VxMovies and enter this code. ' +
        'Play, pause, skips and the next episode stay in sync for everyone.'));
      var row = el('div', 'row');
      var done = el('button', 'main', 'Done');
      var bye = el('button', null, 'Leave party');
      done.type = bye.type = 'button';
      done.addEventListener('click', close);
      bye.addEventListener('click', function () { leave(); close(); });
      row.appendChild(done); row.appendChild(bye);
      box.appendChild(row);
    } else {
      box.appendChild(el('p', null, 'Watch together on different devices: Firestick, phone or PC. ' +
        'Play, pause, skips and the next episode stay in sync for everyone.'));
      var row1 = el('div', 'row');
      var go1 = el('button', 'main', 'Start a party');
      go1.type = 'button';
      go1.addEventListener('click', function () { start(); open(); });
      row1.appendChild(go1);
      box.appendChild(row1);
      box.appendChild(el('div', 'or', 'Or join one'));
      var row2 = el('div', 'row');
      var input = el('input');
      input.type = 'text';
      input.inputMode = 'numeric';
      input.maxLength = 7;
      input.placeholder = '6-digit code';
      input.setAttribute('aria-label', 'Party code');
      var go2 = el('button', null, 'Join');
      go2.type = 'button';
      var err = el('div', 'err');
      function tryJoin() {
        if (join(input.value)) close();
        else err.textContent = 'Enter the 6-digit code from the person who started the party.';
      }
      go2.addEventListener('click', tryJoin);
      input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); tryJoin(); } });
      row2.appendChild(input); row2.appendChild(go2);
      box.appendChild(row2);
      box.appendChild(err);
    }
    document.body.appendChild(panel);
    document.addEventListener('keydown', onKey, true);
  }

  // A party button in the player's top bar, next to Cast.
  function partyButton() {
    if (!watching() || document.querySelector('.vxp-btn')) return;
    var cast = document.querySelector('button[aria-label="Cast to Device"]');
    if (!cast || !cast.parentElement) return;
    var b = document.createElement('button');
    b.type = 'button';
    b.className = cast.className + ' vxp-btn';
    b.setAttribute('aria-label', 'Watch party');
    b.title = 'Watch party';
    b.innerHTML = ICON;
    b.addEventListener('click', function (e) { e.stopPropagation(); open(); });
    cast.parentElement.insertBefore(b, cast);
  }
  setInterval(function () { if (!party) partyButton(); }, 1500);

  window.__vxParty = { open: open, leave: leave, start: start, join: join };

  // Still in a party after a page reload: carry on.
  if (party) {
    var resume = function () { connect(); badge(true); };
    if (document.body) resume(); else document.addEventListener('DOMContentLoaded', resume);
  }
})();
