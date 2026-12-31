window.Menu = (function () {
  var root = null;
  var n = 0;
  var top = 196;
  var g = 82;
  var extra = 200;
  var bodyHeight = 152;
  var rows = [];
  var words = [];
  var pcts = [];
  var bodies = [];
  var layouts = [];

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

  function parseHex(hex) {
    hex = String(hex).replace('#', '');
    if (hex.length === 3) {
      hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
    }
    return [
      parseInt(hex.slice(0, 2), 16),
      parseInt(hex.slice(2, 4), 16),
      parseInt(hex.slice(4, 6), 16)
    ];
  }

  function mixColor(a, b, w) {
    w = clamp01(w);
    var ca = parseHex(a);
    var cb = parseHex(b);
    var r = Math.round(ca[0] + (cb[0] - ca[0]) * w);
    var gr = Math.round(ca[1] + (cb[1] - ca[1]) * w);
    var bl = Math.round(ca[2] + (cb[2] - ca[2]) * w);
    return 'rgb(' + r + ',' + gr + ',' + bl + ')';
  }

  function makeLayout(selected) {
    var arr = [];
    var y = top;
    for (var i = 0; i < n; i++) {
      arr.push(y);
      var inc = g;
      if (i === selected) inc += extra;
      y += inc;
    }
    return arr;
  }

  function build(el, data) {
    if (!el || !data || !Array.isArray(data.items)) return;

    root = el;
    root.className = 'review-root';
    root.innerHTML = '';
    rows = [];
    words = [];
    pcts = [];
    bodies = [];
    layouts = [];

    n = data.items.length;
    if (n === 0) return;

    var label = document.createElement('div');
    label.className = 'review-label';
    if (typeof data.label === 'string') {
      label.textContent = data.label.replace(/-/g, '\u2011');
    }
    root.appendChild(label);

    var labelBottom = label.offsetTop + label.offsetHeight;
    if (!isFinite(labelBottom)) labelBottom = 130 + 26;
    top = Math.max(196, Math.round(labelBottom + 40));

    var available = 1040 - top;
    if (n > 1) {
      var calc = (available - 68 - extra) / (n - 1);
      if (!isFinite(calc)) calc = 82;
      if (calc > 104) calc = 104;
      if (calc < 0) calc = 0;
      g = Math.floor(calc);
    } else {
      g = 0;
    }

    var list = document.createElement('div');
    list.className = 'review-list';
    root.appendChild(list);

    for (var i = 0; i < n; i++) {
      var item = data.items[i] || {};

      var row = document.createElement('div');
      row.className = 'review-item';
      row.setAttribute('data-item', String(i));
      row.style.top = (top + i * g) + 'px';

      var topRow = document.createElement('div');
      topRow.className = 'review-top';

      var word = document.createElement('div');
      word.className = 'item-word';
      if (typeof item.name === 'string') word.textContent = item.name;

      var pct = document.createElement('div');
      pct.className = 'item-pct';
      var pv = Number(item.pct);
      if (!isFinite(pv)) pv = 0;
      pct.textContent = '[' + Math.round(pv) + '%]';

      var body = document.createElement('div');
      body.className = 'review-body';

      var text = document.createElement('div');
      text.className = 'item-text';
      if (typeof item.text === 'string') text.textContent = item.text;

      var basis = document.createElement('div');
      basis.className = 'item-basis';
      if (typeof item.basis === 'string') basis.textContent = item.basis;

      topRow.appendChild(word);
      topRow.appendChild(pct);
      body.appendChild(text);
      body.appendChild(basis);
      row.appendChild(topRow);
      row.appendChild(body);
      list.appendChild(row);

      word.style.transform = 'none';
      word.style.width = 'auto';
      var natural = word.offsetWidth;
      var visual = Math.max(0, natural * 0.86);
      word.style.width = Math.round(visual) + 'px';
      word.style.transform = 'scaleX(0.86)';
      word.style.transformOrigin = 'left top';

      row.style.width = Math.round(visual + 12 + pct.offsetWidth) + 'px';

      rows.push(row);
      words.push(word);
      pcts.push(pct);
      bodies.push(body);
    }

    for (var s = 0; s < n; s++) {
      layouts.push(makeLayout(s));
    }

    var said = data.said || {};
    var box = document.createElement('div');
    box.className = 'said';

    var over = document.createElement('div');
    over.className = 'said-over';
    if (typeof said.over === 'string') over.textContent = said.over;

    var saidText = document.createElement('div');
    saidText.className = 'said-text';
    var st = said.text;
    if (typeof st === 'string' && st.length) {
      saidText.textContent = '\u201C' + st + '\u201D';
    }

    box.appendChild(over);
    box.appendChild(saidText);
    root.appendChild(box);
  }

  function draw(state) {
    if (!root || n === 0) return;

    var sel = state && state.item ? state.item : { from: 0, to: 0, k: 1 };
    var f = Math.round(Number(sel.from));
    var t = Math.round(Number(sel.to));
    var k = Number(sel.k);

    if (!isFinite(f)) f = 0;
    if (!isFinite(t)) t = f;
    if (!isFinite(k)) k = 0;

    if (f < 0) f = 0;
    if (f >= n) f = n - 1;
    if (t < 0) t = 0;
    if (t >= n) t = n - 1;

    if (f === t) {
      k = 1;
    } else {
      k = clamp01(k);
    }

    var e = easeInOut(k);
    var same = f === t;
    var fromArr = layouts[f] || layouts[0];
    var toArr = layouts[t] || layouts[0];

    for (var i = 0; i < n; i++) {
      var rowTop = same ? fromArr[i] : fromArr[i] + (toArr[i] - fromArr[i]) * e;
      rows[i].style.top = Math.round(rowTop) + 'px';

      var weight = 0;
      var bodyFactor = 0;
      var bodyOpacity = 0;

      if (same) {
        if (i === f) {
          weight = 1;
          bodyFactor = 1;
          bodyOpacity = 1;
        }
      } else {
        if (i === f) {
          weight = 1 - e;
          bodyFactor = 1 - e;
          bodyOpacity = clamp01(1 - k / 0.4);
        } else if (i === t) {
          weight = e;
          bodyFactor = e;
          bodyOpacity = clamp01((k - 0.6) / 0.4);
        }
      }

      words[i].style.color = mixColor('#868686', '#fafafa', weight);
      pcts[i].style.color = mixColor('#868a8e', '#b0b0b0', weight);

      bodies[i].style.maxHeight = Math.round(bodyHeight * clamp01(bodyFactor)) + 'px';
      bodies[i].style.opacity = String(clamp01(bodyOpacity));
    }
  }

  return {
    build: build,
    draw: draw
  };
})();
