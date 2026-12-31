(function () {
  var SVG_NS = 'http://www.w3.org/2000/svg';

  function clamp(v, lo, hi) {
    if (typeof v !== 'number' || isNaN(v)) return lo;
    return v < lo ? lo : v > hi ? hi : v;
  }

  function normSelection(pathState, count) {
    if (!count) return { from: 0, to: 0, k: 1 };
    var from = 0;
    var to = 0;
    var k = 1;
    if (typeof pathState === 'number') {
      from = clamp(Math.round(pathState), 0, count - 1);
      to = from;
    } else if (pathState && typeof pathState === 'object') {
      from = clamp(Math.round(pathState.from || 0), 0, count - 1);
      to = clamp(Math.round(pathState.to || 0), 0, count - 1);
      k = clamp(pathState.k, 0, 1);
    }
    if (k >= 1) k = 1;
    return { from: from, to: to, k: k };
  }

  function weightFor(sel, p) {
    if (sel.from === sel.to) return p === sel.from ? 1 : 0;
    if (p === sel.from) return clamp(1 - sel.k, 0, 1);
    if (p === sel.to) return clamp(sel.k, 0, 1);
    return 0;
  }

  function hexToRgb(hex) {
    var h = hex.replace('#', '');
    if (h.length === 3) {
      h = h.charAt(0) + h.charAt(0) + h.charAt(1) + h.charAt(1) + h.charAt(2) + h.charAt(2);
    }
    return {
      r: parseInt(h.substring(0, 2), 16),
      g: parseInt(h.substring(2, 4), 16),
      b: parseInt(h.substring(4, 6), 16)
    };
  }

  function mixHex(a, b, w) {
    var ca = hexToRgb(a);
    var cb = hexToRgb(b);
    var r = Math.round(ca.r + (cb.r - ca.r) * w);
    var g = Math.round(ca.g + (cb.g - ca.g) * w);
    var bl = Math.round(ca.b + (cb.b - ca.b) * w);
    return 'rgb(' + r + ',' + g + ',' + bl + ')';
  }

  function makeDiv(cls, text) {
    var d = document.createElement('div');
    d.className = cls;
    if (text !== undefined) d.textContent = text;
    return d;
  }

  function svg(tag, attrs) {
    var e = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      for (var k in attrs) {
        if (attrs.hasOwnProperty(k)) e.setAttribute(k, attrs[k]);
      }
    }
    return e;
  }

  function breakMiddle(text) {
    var s = String(text || '');
    var mid = Math.floor(s.length / 2);
    var best = -1;
    var bestDist = 1e9;
    for (var i = 0; i < s.length; i++) {
      if (s.charAt(i) === ' ') {
        var d = Math.abs(i - mid);
        if (d < bestDist) {
          bestDist = d;
          best = i;
        }
      }
    }
    if (best <= 0 || best >= s.length - 1) return s;
    return s.substring(0, best) + '\n' + s.substring(best + 1);
  }

  function rectOverlap(a, b) {
    return !(a.x2 <= b.x1 || a.x1 >= b.x2 || a.y2 <= b.y1 || a.y1 >= b.y2);
  }

  function rectIntersectsCircle(r, cx, cy, rad) {
    var dx = Math.max(r.x1 - cx, 0, cx - r.x2);
    var dy = Math.max(r.y1 - cy, 0, cy - r.y2);
    return Math.sqrt(dx * dx + dy * dy) < rad + 4;
  }

  function distPointRect(px, py, r) {
    var dx = Math.max(r.x1 - px, 0, px - r.x2);
    var dy = Math.max(r.y1 - py, 0, py - r.y2);
    return Math.sqrt(dx * dx + dy * dy);
  }

  function distRectSeg(r, s) {
    var best = 1e9;
    for (var q = 0; q <= 40; q++) {
      var u = q / 40;
      var x = s.x1 + (s.x2 - s.x1) * u;
      var y = s.y1 + (s.y2 - s.y1) * u;
      var d = distPointRect(x, y, r);
      if (d < best) best = d;
      if (best === 0) break;
    }
    return best;
  }

  function pointAlong(segs, dist) {
    if (!segs || !segs.length) return { x: 0, y: 0 };
    var d = dist;
    for (var i = 0; i < segs.length; i++) {
      if (d <= segs[i].len) {
        var u = segs[i].len > 0 ? d / segs[i].len : 0;
        return {
          x: segs[i].x1 + (segs[i].x2 - segs[i].x1) * u,
          y: segs[i].y1 + (segs[i].y2 - segs[i].y1) * u
        };
      }
      d -= segs[i].len;
    }
    var last = segs[segs.length - 1];
    return { x: last.x2, y: last.y2 };
  }

  window.Futures = {
    build: function (el, data) {
      this.el = el;
      this.data = data;
      if (!el || !data) return;
      this._build(data);
    },

    _build: function (data) {
      this.el.innerHTML = '';

      this.mapLeft = 310;
      this.mapTop = 390;
      this.mapW = 880;
      this.mapH = 440;

      this.paths = Array.isArray(data.paths) ? data.paths : [];
      this.nodes = Array.isArray(data.nodes) ? data.nodes : [];
      this.pathCount = this.paths.length;

      this.nodeById = {};
      this.nodeEls = {};

      var title = makeDiv('f-title', data.title || '');
      var note = makeDiv('f-note', data.note || '');
      var same = makeDiv('f-same', data.same || '');
      var split = makeDiv('f-split', data.split || '');
      this.el.appendChild(title);
      this.el.appendChild(note);
      this.el.appendChild(same);
      this.el.appendChild(split);

      var map = svg('svg', { class: 'f-map', width: '1920', height: '1080', viewBox: '0 0 1920 1080' });
      var edgeLayer = svg('g', { class: 'f-edges' });
      var nodeLayer = svg('g', { class: 'f-nodes' });
      var lightLayer = svg('g', { class: 'f-lights' });
      map.appendChild(edgeLayer);
      map.appendChild(nodeLayer);
      map.appendChild(lightLayer);
      this.el.appendChild(map);

      var total = Math.max(this.pathCount, 2);
      var labelNodes = [];
      var i, node;

      for (i = 0; i < this.nodes.length; i++) {
        node = this.nodes[i];
        if (!node || !node.id) continue;
        node.px = this.mapLeft + clamp(node.x, 0, 1) * this.mapW;
        node.py = this.mapTop + clamp(node.y, 0, 1) * this.mapH;
        var runCount = Array.isArray(node.runs) ? node.runs.length : 1;
        if (runCount < 1) runCount = 1;
        node.r = 15 + (total > 1 ? 13 * ((runCount - 1) / (total - 1)) : 0);
        if (node.r < 15) node.r = 15;
        if (node.r > 28) node.r = 28;
        this.nodeById[node.id] = node;
        labelNodes.push(node);

        var g = svg('g', node.kind === 'start' ? null : { 'data-node': node.id });
        var hit = svg('circle', {
          class: 'f-hit',
          cx: node.px,
          cy: node.py,
          r: Math.max(24, node.r + 8)
        });
        var glow = svg('circle', {
          class: 'f-node-glow',
          cx: node.px,
          cy: node.py,
          r: node.r * 1.75
        });
        var core = svg('circle', {
          class: 'f-node-core',
          cx: node.px,
          cy: node.py,
          r: node.r
        });
        g.appendChild(hit);
        g.appendChild(glow);
        g.appendChild(core);
        if (node.kind === 'turn') {
          g.appendChild(svg('circle', {
            class: 'f-turn-ring',
            cx: node.px,
            cy: node.py,
            r: node.r + 8
          }));
        }
        nodeLayer.appendChild(g);
        this.nodeEls[node.id] = { g: g, glow: glow, core: core, node: node };
      }

      var edgeGroups = {};
      this.pathPolys = [];

      for (i = 0; i < this.paths.length; i++) {
        this.pathPolys[i] = [];
        var ids = Array.isArray(this.paths[i].nodes) ? this.paths[i].nodes : [];
        for (var s = 0; s < ids.length - 1; s++) {
          var a = this.nodeById[ids[s]];
          var b = this.nodeById[ids[s + 1]];
          if (!a || !b) continue;
          var key = a.id < b.id ? a.id + '|' + b.id : b.id + '|' + a.id;
          if (!edgeGroups[key]) edgeGroups[key] = [];
          edgeGroups[key].push({
            path: i,
            a: a,
            b: b
          });
        }
      }

      this.edges = [];
      this.allSegs = [];
      for (var keyName in edgeGroups) {
        if (!edgeGroups.hasOwnProperty(keyName)) continue;
        var group = edgeGroups[keyName];
        group.sort(function (u, v) {
          return u.path - v.path;
        });
        var canon = group[0];
        var ca = canon.a.id < canon.b.id ? canon.a : canon.b;
        var cb = canon.a.id < canon.b.id ? canon.b : canon.a;
        var dx = cb.px - ca.px;
        var dy = cb.py - ca.py;
        var lineLen = Math.sqrt(dx * dx + dy * dy) || 1;
        var px = -dy / lineLen;
        var py = dx / lineLen;

        for (var j = 0; j < group.length; j++) {
          var item = group[j];
          var offset = (j - (group.length - 1) / 2) * 7;
          var x1 = item.a.px + px * offset;
          var y1 = item.a.py + py * offset;
          var x2 = item.b.px + px * offset;
          var y2 = item.b.py + py * offset;
          var segLen = Math.sqrt((x2 - x1) * (x2 - x1) + (y2 - y1) * (y2 - y1)) || 1;

          var blue = svg('line', {
            class: 'f-blue-edge',
            x1: x1,
            y1: y1,
            x2: x2,
            y2: y2,
            'stroke-width': '2'
          });
          var red = svg('line', {
            class: 'f-red-edge',
            x1: x1,
            y1: y1,
            x2: x2,
            y2: y2,
            'stroke-width': '4',
            'stroke-opacity': '0'
          });
          edgeLayer.appendChild(blue);
          edgeLayer.appendChild(red);
          this.edges.push({ path: item.path, blue: blue, red: red });
          this.pathPolys[item.path].push({ x1: x1, y1: y1, x2: x2, y2: y2, len: segLen });
          this.allSegs.push({ x1: x1, y1: y1, x2: x2, y2: y2 });
        }
      }

      this.lightA = svg('circle', { class: 'f-light', r: '5', cx: '-99', cy: '-99', opacity: '0' });
      this.lightB = svg('circle', { class: 'f-light', r: '5', cx: '-99', cy: '-99', opacity: '0' });
      lightLayer.appendChild(this.lightA);
      lightLayer.appendChild(this.lightB);

      var labelLayer = makeDiv('f-label-layer');
      this.el.appendChild(labelLayer);
      this.labelEls = {};
      var placed = [];

      for (i = 0; i < labelNodes.length; i++) {
        node = labelNodes[i];
        var label = makeDiv('f-label', '');
        labelLayer.appendChild(label);
        this.labelEls[node.id] = label;

        var oneLine = String(node.label || '');
        var twoLines = breakMiddle(oneLine);
        var variants = [oneLine, oneLine, twoLines, twoLines];
        var belowFlags = [true, false, true, false];

        var chosenText = oneLine;
        var chosenLeft = node.px - 60;
        var chosenTop = node.py + node.r + 10;
        var bestViol = 1e9;
        var bestClear = -1;
        var found = false;

        for (var v = 0; v < variants.length && !found; v++) {
          label.textContent = variants[v];
          var w = label.offsetWidth;
          var h = label.offsetHeight;
          var cx = node.px;
          var top;
          if (belowFlags[v]) {
            top = node.py + node.r + 10;
          } else {
            top = node.py - node.r - 10 - h;
          }
          var rect = {
            x1: cx - w / 2,
            y1: top,
            x2: cx + w / 2,
            y2: top + h
          };

          var viol = 0;
          var clear = 1e9;
          var k;
          if (rect.x1 < 200 || rect.x2 > 1330 || rect.y1 < 335 || rect.y2 > 905) viol += 3;
          for (k = 0; k < this.allSegs.length; k++) {
            var d = distRectSeg(rect, this.allSegs[k]);
            if (d < clear) clear = d;
            if (d < 8) viol += 1;
          }
          for (k = 0; k < labelNodes.length; k++) {
            if (rectIntersectsCircle(rect, labelNodes[k].px, labelNodes[k].py, labelNodes[k].r)) viol += 1;
          }
          for (k = 0; k < placed.length; k++) {
            if (rectOverlap(rect, placed[k])) viol += 1;
          }

          if (viol < bestViol || (viol === bestViol && clear > bestClear)) {
            bestViol = viol;
            bestClear = clear;
            chosenText = variants[v];
            chosenLeft = Math.round(cx - w / 2);
            chosenTop = Math.round(top);
            if (viol === 0) found = true;
          }
        }

        label.textContent = chosenText;
        label.style.left = chosenLeft + 'px';
        label.style.top = chosenTop + 'px';
        var w2 = label.offsetWidth;
        var h2 = label.offsetHeight;
        placed.push({ x1: chosenLeft, y1: chosenTop, x2: chosenLeft + w2, y2: chosenTop + h2 });
      }

      var runs = makeDiv('f-runs');
      this.runItems = [];
      for (i = 0; i < this.paths.length; i++) {
        var runPath = this.paths[i];
        var itemEl = makeDiv('f-run-item');
        itemEl.setAttribute('data-path', String(i));
        var nameEl = makeDiv('f-run-name', runPath.name || '');
        var textEl = makeDiv('f-run-text', runPath.text || '');
        itemEl.appendChild(nameEl);
        itemEl.appendChild(textEl);
        runs.appendChild(itemEl);
        this.runItems.push({ el: itemEl, name: nameEl, text: textEl });
      }
      this.el.appendChild(runs);
      this.runs = runs;

      this.words = makeDiv('f-words');
      this.words.style.opacity = '0';
      this.words.appendChild(makeDiv('f-word-title', ''));
      this.words.appendChild(makeDiv('f-word-list', ''));
      this.el.appendChild(this.words);
      this.lastWordsNode = '';
    },

    _setWords: function (nodeId) {
      if (this.lastWordsNode === nodeId) return;
      this.lastWordsNode = nodeId;
      var node = this.nodeById[nodeId];
      var title = this.words.firstChild;
      var list = this.words.lastChild;
      this.words.classList.remove('f-words-tight');
      if (!node) {
        title.textContent = '';
        list.innerHTML = '';
        return;
      }
      title.textContent = node.label || '';
      list.innerHTML = '';
      var words = Array.isArray(node.words) ? node.words : [];
      for (var i = 0; i < words.length; i++) {
        var w = words[i];
        list.appendChild(makeDiv('f-word-run', 'Run ' + (w.run || (i + 1))));
        list.appendChild(makeDiv('f-word-quote', '“' + (w.text || '') + '”'));
      }
      if (this.words.scrollHeight > 660) {
        this.words.classList.add('f-words-tight');
      }
    },

    draw: function (state) {
      if (!this.el || !this.data || !this.paths) return;

      var t = state && typeof state.t === 'number' ? state.t : 0;
      var sel = normSelection(state ? state.path : 0, this.pathCount);

      var nodeId = state && state.node ? state.node : null;
      var open = nodeId
        ? clamp(typeof state.open === 'number' ? state.open : 1, 0, 1)
        : 0;

      var namesOpacity = nodeId ? clamp(1 - open * 2, 0, 1) : 1;
      var wordsOpacity = nodeId ? clamp((open - 0.5) * 2, 0, 1) : 0;

      if (this.edges) {
        for (var i = 0; i < this.edges.length; i++) {
          var e = this.edges[i];
          var w = weightFor(sel, e.path);
          e.red.setAttribute('stroke-opacity', String(w));
          e.red.setAttribute('stroke-width', String(2 + 2 * w));
        }
      }

      for (var id in this.nodeEls) {
        if (!this.nodeEls.hasOwnProperty(id)) continue;
        var n = this.nodeEls[id].node;
        var selected = 0;
        if (Array.isArray(n.runs)) {
          for (i = 0; i < n.runs.length; i++) {
            selected += weightFor(sel, Number(n.runs[i]) - 1);
          }
        }
        if (selected > 1) selected = 1;
        if (nodeId === id) selected = Math.max(selected, open);

        var core = this.nodeEls[id].core;
        var glow = this.nodeEls[id].glow;
        core.setAttribute('stroke', mixHex('#cfe3ff', '#ffffff', selected));
        core.setAttribute('stroke-width', String(1.6 + 1.4 * selected));
        glow.setAttribute('opacity', String(0.18 + 0.28 * selected));
      }

      var usedLights = 0;
      for (i = 0; i < this.pathCount; i++) {
        var lw = weightFor(sel, i);
        if (lw < 0.02) continue;
        var segs = this.pathPolys[i];
        if (!segs || !segs.length) continue;
        var totalLen = 0;
        for (var j = 0; j < segs.length; j++) totalLen += segs[j].len;
        var phase = (t * 0.12 + i * 0.07) % 1;
        if (phase < 0) phase += 1;
        var pt = pointAlong(segs, phase * totalLen);
        var light = usedLights === 0 ? this.lightA : this.lightB;
        light.setAttribute('cx', pt.x);
        light.setAttribute('cy', pt.y);
        light.setAttribute('opacity', String(lw * 0.92));
        usedLights++;
      }
      if (usedLights < 2) {
        (usedLights === 0 ? this.lightA : this.lightB).setAttribute('opacity', '0');
      }
      if (usedLights < 1) this.lightA.setAttribute('opacity', '0');

      var cursor = 0;
      var baseH = 72;
      var textH = 210;
      for (i = 0; i < this.runItems.length; i++) {
        var item = this.runItems[i];
        var top = cursor;
        item.el.style.top = Math.round(top) + 'px';
        var selectedW = weightFor(sel, i);
        item.name.style.color = mixHex('#8f9498', '#f5f5f5', selectedW);
        item.name.style.opacity = String(namesOpacity);

        var textOp = 0;
        if (sel.from === sel.to) {
          textOp = i === sel.from ? 1 : 0;
        } else if (sel.k < 0.5) {
          textOp = i === sel.from ? clamp(1 - sel.k * 2, 0, 1) : 0;
        } else {
          textOp = i === sel.to ? clamp(sel.k * 2 - 1, 0, 1) : 0;
        }
        textOp *= namesOpacity;
        item.text.style.opacity = String(textOp);
        item.el.style.pointerEvents = namesOpacity > 0.5 ? 'auto' : 'none';

        var roomFactor = 0;
        if (sel.from === sel.to) {
          roomFactor = i === sel.from ? 1 : 0;
        } else if (i === sel.from) {
          roomFactor = 1 - sel.k;
        } else if (i === sel.to) {
          roomFactor = sel.k;
        }
        cursor += baseH + textH * roomFactor;
      }

      this.words.style.opacity = String(wordsOpacity);
      if (nodeId && wordsOpacity > 0.01) {
        this._setWords(nodeId);
      }
    }
  };
})();
