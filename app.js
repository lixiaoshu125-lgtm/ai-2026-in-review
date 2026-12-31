(function () {
  var CONTENT = window.CONTENT || {};
  var doc = document;

  function byId(id) {
    return doc.getElementById(id);
  }

  function clamp01(v) {
    v = Number(v);
    if (!isFinite(v)) return 0;
    if (v < 0) return 0;
    if (v > 1) return 1;
    return v;
  }

  function easeInOut(v) {
    v = clamp01(v);
    if (v < 0.5) return 4 * v * v * v;
    return 1 - Math.pow(-2 * v + 2, 3) / 2;
  }

  function finite(v) {
    v = Number(v);
    return isFinite(v);
  }

  var menuRoot = byId('menu-root');
  var futuresRoot = byId('futures-root');
  var behindRoot = byId('behind-root');
  var canvas = byId('light-canvas');
  var topnav = byId('topnav');
  var scrollSpace = byId('scroll-space');
  var stage = byId('stage');
  var cssRoot = doc.documentElement;

  var scale = 1;
  var currentTime = 0;
  var clockOrigin = 0;
  var filmMode = false;
  var lastClick = null;
  var lastAutoItem = -100;
  var lastAutoPath = -100;
  var prevActive = -1;
  var navEls = [];

  var topbarLast = '';

  function clampByte(v) {
    v = Math.round(Number(v));
    if (!isFinite(v)) return 0;
    if (v < 0) return 0;
    if (v > 255) return 255;
    return v;
  }

  function mixRGB(a, b, t) {
    t = clamp01(t);
    return [
      clampByte(a[0] + (b[0] - a[0]) * t),
      clampByte(a[1] + (b[1] - a[1]) * t),
      clampByte(a[2] + (b[2] - a[2]) * t)
    ];
  }

  function sampleStops(stops, p) {
    p = clamp01(p);
    if (p <= stops[0].pos) return stops[0].c.slice();

    for (var i = 1; i < stops.length; i++) {
      if (p <= stops[i].pos) {
        var a = stops[i - 1];
        var b = stops[i];
        var span = b.pos - a.pos;
        var t = span > 0 ? (p - a.pos) / span : 0;
        return mixRGB(a.c, b.c, t);
      }
    }

    return stops[stops.length - 1].c.slice();
  }

  var topbarStops1 = [
    { pos: 0.000000, c: [28, 28, 28] },
    { pos: 0.300000, c: [14, 16, 18] },
    { pos: 0.722222, c: [4, 5, 7] },
    { pos: 1.000000, c: [5, 7, 22] }
  ];

  var topbarStops2 = [
    { pos: 0.000000, c: [5, 7, 22] },
    { pos: 0.277778, c: [8, 11, 26] },
    { pos: 0.620000, c: [7, 9, 22] },
    { pos: 1.000000, c: [5, 6, 8] }
  ];

  function topbarRGBForY(y) {
    y = Number(y);
    if (!finite(y)) y = 0;
    if (y < 0) y = 0;

    if (y < 1080) return sampleStops(topbarStops1, y / 1080);
    if (y < 2160) return sampleStops(topbarStops2, (y - 1080) / 1080);
    return [5, 6, 8];
  }

  function updateTopbar(y) {
    var c = topbarRGBForY(y);
    var key = c[0] + ',' + c[1] + ',' + c[2];
    if (key === topbarLast) return;
    topbarLast = key;

    cssRoot.style.setProperty('--topbar-color', 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')');
    cssRoot.style.setProperty('--topbar-color-trans', 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',0)');
  }

  function setScaleVars(s) {
    scale = s;
    if (cssRoot) {
      cssRoot.style.setProperty('--scale', String(s));
    }
    if (scrollSpace) {
      scrollSpace.style.width = Math.round(1920 * s) + 'px';
      scrollSpace.style.height = Math.round(3240 * s) + 'px';
    }
    if (stage) {
      stage.style.transform = 'scale(' + s + ')';
    }
  }

  (function () {
    var vw = window.innerWidth || 1920;
    var s = vw / 1920;
    if (!finite(s)) s = 1;
    if (s > 1) s = 1;
    if (s < 0.05) s = 0.05;
    setScaleVars(s);
  })();

  if (topnav) {
    var names = Array.isArray(CONTENT.nav) ? CONTENT.nav : [];
    for (var i = 0; i < names.length; i++) {
      if (typeof names[i] !== 'string') continue;
      var el = doc.createElement('div');
      el.className = 'nav-name';
      el.setAttribute('data-nav', String(i));
      el.textContent = names[i];
      topnav.appendChild(el);
      navEls.push(el);
    }
  }

  function updateNavActive(active) {
    for (var j = 0; j < navEls.length; j++) {
      if (navEls[j].classList && typeof navEls[j].classList.toggle === 'function') {
        navEls[j].classList.toggle('is-active', j === active);
      } else {
        navEls[j].className = 'nav-name' + (j === active ? ' is-active' : '');
      }
    }
  }

  function createSelection(count) {
    var n = Math.max(0, Math.floor(Number(count) || 0));
    var selected = 0;
    var from = 0;
    var to = 0;
    var k = 1;
    var start = 0;
    var dur = 1.2;
    var active = false;
    var pending = null;

    function clampIndex(v) {
      if (n <= 0) return 0;
      v = Math.floor(Number(v));
      if (!finite(v)) return 0;
      if (v < 0) return 0;
      if (v > n - 1) return n - 1;
      return v;
    }

    function begin(target, t) {
      if (n <= 0) return;
      target = clampIndex(target);
      t = Number(t);
      if (!finite(t)) t = currentTime;

      if (!active) {
        if (selected === target) {
          from = selected;
          to = selected;
          k = 1;
          pending = null;
          return;
        }
        from = selected;
        to = target;
        start = t;
        active = true;
        pending = null;
        k = 0;
      } else {
        pending = target;
      }
    }

    function update(t) {
      if (n <= 0 || !active) return;
      t = Number(t);
      if (!finite(t)) t = currentTime;

      while (active) {
        var p = (t - start) / dur;
        if (p < 0) {
          k = 0;
          break;
        }
        if (p >= 1) {
          active = false;
          selected = to;
          from = to;
          k = 1;
          var finish = start + dur;
          if (pending !== null) {
            var nxt = pending;
            pending = null;
            if (selected !== nxt) {
              from = selected;
              to = nxt;
              start = finish;
              active = true;
              k = 0;
            }
            if (!active) break;
            if (t < start) break;
          } else {
            break;
          }
        } else {
          k = p;
          break;
        }
      }
    }

    function setImmediate(value, t) {
      if (n <= 0 || value === undefined || value === null) return;
      var num = Number(value);
      if (!finite(num)) return;

      pending = null;

      if (Math.abs(num - Math.round(num)) < 1e-9) {
        selected = clampIndex(num);
        from = selected;
        to = selected;
        k = 1;
        active = false;
      } else {
        var f = Math.floor(num);
        var c = Math.ceil(num);
        if (f < 0) f = 0;
        if (c > n - 1) c = n - 1;
        if (f > c) f = c;

        if (f === c) {
          selected = f;
          from = selected;
          to = selected;
          k = 1;
          active = false;
        } else {
          var kk = clamp01(num - f);
          selected = c;
          from = f;
          to = c;
          k = kk;
          var now = Number(t);
          if (!finite(now)) now = currentTime;
          start = now - kk * dur;
          active = true;
        }
      }
    }

    function getState() {
      if (n <= 0) return { from: 0, to: 0, k: 1 };
      if (!active) return { from: selected, to: selected, k: 1 };
      return { from: from, to: to, k: k };
    }

    function target() {
      if (n <= 0) return 0;
      if (pending !== null) return pending;
      if (active) return to;
      return selected;
    }

    function busy() {
      return active || pending !== null;
    }

    return {
      n: n,
      begin: begin,
      update: update,
      setImmediate: setImmediate,
      getState: getState,
      target: target,
      busy: busy
    };
  }

  function createNodeManager() {
    var id = null;
    var value = 0;
    var target = null;
    var start = null;
    var pending = null;
    var dur = 0.5;

    function timeOrNow(t) {
      t = Number(t);
      if (!finite(t)) return currentTime;
      return t;
    }

    function isOpen() {
      return target === 1 || (start === null && id !== null && value >= 0.999);
    }

    function update(t) {
      t = timeOrNow(t);
      while (start !== null) {
        var p = (t - start) / dur;
        if (p < 0) {
          value = target === 1 ? 0 : 1;
          break;
        }
        if (p >= 1) {
          var finish = start + dur;
          if (target === 0) {
            id = null;
            value = 0;
          } else {
            value = 1;
          }
          start = null;
          target = null;

          if (pending) {
            var next = pending;
            pending = null;
            id = next;
            value = 0;
            target = 1;
            start = finish;
            if (t < start) break;
          } else {
            break;
          }
        } else {
          value = target === 1 ? p : (1 - p);
          break;
        }
      }
    }

    function request(req, t) {
      t = timeOrNow(t);

      if (req === null || req === undefined || req === '') {
        pending = null;
        if (id !== null) {
          target = 0;
          if (start === null) start = t;
        } else {
          value = 0;
        }
        return;
      }

      req = String(req);

      if (id === req) {
        pending = null;
        if (isOpen()) {
          target = 0;
        } else {
          target = 1;
        }
        start = t;
        return;
      }

      if (id === null) {
        id = req;
        value = 0;
        target = 1;
        start = t;
        pending = null;
        return;
      }

      if (pending === req) return;

      pending = req;
      target = 0;
      if (start === null) start = t;
    }

    function setImmediate(node, openVal) {
      pending = null;
      start = null;
      target = null;
      id = node === undefined || node === null || node === '' ? null : String(node);

      var v = Number(openVal);
      if (!finite(v)) v = id ? 1 : 0;
      if (id === null) v = 0;
      value = clamp01(v);
    }

    function getState() {
      return { id: id, value: value };
    }

    function targetId() {
      if (pending !== null) return pending;
      if (id !== null && target === 0) return null;
      if (id === null) return null;
      return id;
    }

    return {
      update: update,
      request: request,
      setImmediate: setImmediate,
      getState: getState,
      targetId: targetId
    };
  }

  function createScrollManager() {
    var current = 0;
    var targetY = 0;
    var anim = false;
    var from = 0;
    var to = 0;
    var start = 0;
    var pendingY = null;
    var dur = 1.2;

    function maxScrollDesign() {
      var vh = window.innerHeight || 1080;
      var view = Math.max(1080, vh / scale);
      var m = 3240 - view;
      if (!finite(m)) m = 0;
      return Math.max(0, m);
    }

    function clampY(y) {
      y = Number(y);
      if (!finite(y)) y = 0;
      if (y < 0) y = 0;
      var m = maxScrollDesign();
      if (y > m) y = m;
      return y;
    }

    function apply(force) {
      var visual = Math.round(current * scale);
      if (force || Math.abs(window.scrollY - visual) > 1) {
        try {
          window.scrollTo(0, visual);
        } catch (e) {}
      }
    }

    function syncFromUser() {
      if (anim) return;
      var actual = window.scrollY / scale;
      if (finite(actual)) {
        actual = clampY(actual);
        if (Math.abs(actual - current) > 0.5) {
          current = actual;
          targetY = actual;
        }
      }
    }

    function startAnim(toY, t) {
      from = current;
      to = clampY(toY);
      targetY = to;
      start = t;
      pendingY = null;
      anim = true;
    }

    function beginIndex(idx, t) {
      idx = Number(idx);
      if (!finite(idx)) return;
      idx = Math.round(idx);
      if (idx < 0 || idx > 2) return;

      t = Number(t);
      if (!finite(t)) t = currentTime;

      var y = clampY(idx * 1080);
      if (anim) {
        pendingY = y;
        return;
      }

      if (Math.abs(current - y) < 0.5) {
        current = y;
        targetY = y;
        apply(true);
        return;
      }

      startAnim(y, t);
    }

    function update(t) {
      if (!anim) return;
      t = Number(t);
      if (!finite(t)) t = currentTime;

      while (anim) {
        var p = (t - start) / dur;
        if (p < 0) {
          current = from;
          apply();
          break;
        }
        if (p >= 1) {
          current = to;
          targetY = to;
          anim = false;
          apply();
          var finish = start + dur;
          if (pendingY !== null) {
            var nextY = pendingY;
            pendingY = null;
            startAnim(nextY, finish);
            if (t < start) break;
          } else {
            break;
          }
        } else {
          var e = easeInOut(p);
          current = from + (to - from) * e;
          targetY = to;
          apply();
          break;
        }
      }
    }

    function cancel() {
      if (anim) {
        anim = false;
        pendingY = null;
        syncFromUser();
      }
    }

    function setImmediate(y) {
      current = clampY(y);
      targetY = current;
      anim = false;
      pendingY = null;
      apply(true);
    }

    function rescale(oldDesign) {
      oldDesign = Number(oldDesign);
      if (!finite(oldDesign)) oldDesign = 0;
      current = clampY(oldDesign);
      targetY = current;
      anim = false;
      pendingY = null;
      apply(true);
    }

    function targetDesign() {
      if (pendingY !== null) return pendingY;
      if (anim) return to;
      return targetY;
    }

    return {
      current: function () { return current; },
      targetDesign: targetDesign,
      syncFromUser: syncFromUser,
      beginIndex: beginIndex,
      update: update,
      cancel: cancel,
      setImmediate: setImmediate,
      rescale: rescale,
      maxScrollDesign: maxScrollDesign,
      clampY: clampY,
      isAnimating: function () { return anim; }
    };
  }

  var scrollManager = createScrollManager();
  scrollManager.rescale(0);

  var review = CONTENT.review || {};
  var items = Array.isArray(review.items) ? review.items : [];
  var itemSel = createSelection(items.length);

  var futures = CONTENT.futures || {};
  var paths = Array.isArray(futures.paths) ? futures.paths : [];
  var pathSel = createSelection(paths.length);

  var nodeSel = createNodeManager();

  function activeSection() {
    var y = scrollManager.current();
    var idx = Math.floor(y / 1080 + 0.5);
    if (idx < 0) idx = 0;
    if (idx > 2) idx = 2;
    return idx;
  }

  function buildPart(globalName, el, data) {
    var obj = window[globalName];
    if (!obj || typeof obj.build !== 'function') return;
    try {
      obj.build(el, data);
    } catch (e) {}
  }

  function drawPart(globalName, state) {
    var obj = window[globalName];
    if (!obj || typeof obj.draw !== 'function') return;
    try {
      obj.draw(state);
    } catch (e) {}
  }

  function drawAll() {
    var ns = nodeSel.getState();
    var state = {
      t: currentTime,
      item: itemSel.getState(),
      path: pathSel.getState(),
      node: ns.id,
      open: ns.value
    };

    updateTopbar(scrollManager.current());
    drawPart('Menu', state);
    drawPart('Light', state);
    drawPart('Futures', state);
    drawPart('Behind', state);
  }

  function runAuto(t, active) {
    if (itemSel.n > 1 && active === 0 && !itemSel.busy()) {
      if ((lastClick === null || t - lastClick >= 30) && t - lastAutoItem >= 5) {
        itemSel.begin((itemSel.target() + 1) % itemSel.n, t);
        lastAutoItem = t;
      }
    }

    if (pathSel.n > 1 && active === 1 && !pathSel.busy()) {
      if ((lastClick === null || t - lastClick >= 30) && t - lastAutoPath >= 5) {
        pathSel.begin((pathSel.target() + 1) % pathSel.n, t);
        lastAutoPath = t;
      }
    }
  }

  if (!window.SHAPES) {
    window.SHAPES = {};
  }

  buildPart('Menu', menuRoot, review);
  buildPart('Light', canvas, review);
  buildPart('Futures', futuresRoot, futures);
  buildPart('Behind', behindRoot, CONTENT.behind || {});

  updateNavActive(activeSection());
  drawAll();

  window.READY = true;

  function frame() {
    if (!filmMode) {
      currentTime = (performance.now() - clockOrigin) / 1000;
    }

    if (!scrollManager.isAnimating()) {
      scrollManager.syncFromUser();
    }

    scrollManager.update(currentTime);
    itemSel.update(currentTime);
    pathSel.update(currentTime);
    nodeSel.update(currentTime);

    var active = activeSection();
    updateNavActive(active);

    if (prevActive !== active) {
      if (prevActive === 1 && active !== 1) {
        nodeSel.request(null, currentTime);
      }
      prevActive = active;
    }

    if (!filmMode) {
      runAuto(currentTime, active);
    }

    drawAll();
    requestAnimationFrame(frame);
  }

  clockOrigin = performance.now();
  requestAnimationFrame(frame);

  doc.addEventListener('click', function (ev) {
    lastClick = currentTime;

    var target = ev.target;
    var el = null;

    if (target && typeof target.closest === 'function') {
      el = target.closest('[data-nav],[data-item],[data-path],[data-node]');
    } else {
      while (target && target !== doc) {
        if (target.getAttribute &&
            (target.hasAttribute('data-nav') ||
             target.hasAttribute('data-item') ||
             target.hasAttribute('data-path') ||
             target.hasAttribute('data-node'))) {
          el = target;
          break;
        }
        target = target.parentElement;
      }
    }

    if (!el) {
      nodeSel.request(null, currentTime);
      return;
    }

    var navVal = el.getAttribute('data-nav');
    var itemVal = el.getAttribute('data-item');
    var pathVal = el.getAttribute('data-path');
    var nodeVal = el.getAttribute('data-node');

    if (nodeVal === null) {
      nodeSel.request(null, currentTime);
    }

    if (navVal !== null) {
      var idx = Number(navVal);
      if (finite(idx)) scrollManager.beginIndex(idx, currentTime);
      return;
    }

    if (itemVal !== null) {
      var ii = Number(itemVal);
      if (finite(ii)) itemSel.begin(ii, currentTime);
      return;
    }

    if (pathVal !== null) {
      var pp = Number(pathVal);
      if (finite(pp)) pathSel.begin(pp, currentTime);
      return;
    }

    if (nodeVal !== null) {
      nodeSel.request(nodeVal, currentTime);
      return;
    }
  });

  window.addEventListener('wheel', function () {
    scrollManager.cancel();
  }, { passive: true });

  window.addEventListener('touchmove', function () {
    scrollManager.cancel();
  }, { passive: true });

  window.addEventListener('resize', function () {
    var old = scrollManager.current();
    var vw = window.innerWidth || 1920;
    var s = vw / 1920;
    if (!finite(s)) s = 1;
    if (s > 1) s = 1;
    if (s < 0.05) s = 0.05;
    setScaleVars(s);
    scrollManager.rescale(old);
  });

  window.renderAt = function (opts) {
    if (!opts) return;
    filmMode = true;

    if (finite(opts.t)) currentTime = Number(opts.t);
    if (finite(opts.y)) scrollManager.setImmediate(opts.y);

    if (opts.item !== undefined && opts.item !== null) {
      itemSel.setImmediate(opts.item, currentTime);
    }

    if (opts.path !== undefined && opts.path !== null) {
      pathSel.setImmediate(opts.path, currentTime);
    }

    if (opts.node !== undefined || opts.open !== undefined) {
      var ns = nodeSel.getState();
      var nodeId = opts.node !== undefined ? opts.node : ns.id;
      var openVal = opts.open !== undefined ? opts.open : (opts.node !== undefined ? (opts.node ? 1 : 0) : ns.value);
      nodeSel.setImmediate(nodeId, openVal);
    }

    if (!scrollManager.isAnimating()) scrollManager.syncFromUser();
    scrollManager.update(currentTime);
    itemSel.update(currentTime);
    pathSel.update(currentTime);
    nodeSel.update(currentTime);

    var active = activeSection();
    updateNavActive(active);
    drawAll();

    if (!window.READY) window.READY = true;
  };

  window.filmClock = function (ms) {
    if (!finite(ms)) return;
    filmMode = true;
    currentTime = Number(ms) / 1000;

    if (!scrollManager.isAnimating()) scrollManager.syncFromUser();
    scrollManager.update(currentTime);
    itemSel.update(currentTime);
    pathSel.update(currentTime);
    nodeSel.update(currentTime);

    var active = activeSection();
    updateNavActive(active);
    drawAll();

    if (!window.READY) window.READY = true;
  };

  window.getState = function () {
    return {
      y: Math.round(scrollManager.targetDesign()),
      item: Math.round(itemSel.target()),
      path: Math.round(pathSel.target()),
      node: nodeSel.targetId()
    };
  };
})();
