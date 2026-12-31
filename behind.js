(function () {
  function makeDiv(cls, text) {
    var d = document.createElement('div');
    d.className = cls;
    if (text !== undefined) d.textContent = text;
    return d;
  }

  function buildGroup(root, data, side) {
    var group = makeDiv('b-group b-' + side);
    if (!data) return null;

    group.appendChild(makeDiv('b-head', data.head || ''));
    group.appendChild(makeDiv('b-note', data.note || ''));

    var rows = Array.isArray(data.rows) ? data.rows : [];
    for (var i = 0; i < rows.length; i++) {
      var row = rows[i];
      if (!row) continue;
      var rowEl = makeDiv('b-row');
      if (row.over) rowEl.appendChild(makeDiv('b-over', row.over));
      rowEl.appendChild(makeDiv('b-value', row.value === undefined || row.value === null ? '' : String(row.value)));
      rowEl.appendChild(makeDiv('b-label', row.label || ''));
      group.appendChild(rowEl);
    }

    root.appendChild(group);
    return group;
  }

  function addDust(root) {
    var dust = makeDiv('b-dust');
    for (var i = 0; i < 34; i++) {
      var left = 80 + ((i * 311 + 47) % 1760);
      var top = 300 + ((i * 523 + 89) % 700);
      var size = 2 + (i % 4);
      var opacity = 0.018 + ((i % 7) * 0.006);
      var s = makeDiv('b-speck');
      s.style.left = left + 'px';
      s.style.top = top + 'px';
      s.style.width = size + 'px';
      s.style.height = size + 'px';
      s.style.opacity = String(opacity);
      dust.appendChild(s);
    }
    root.appendChild(dust);
  }

  window.Behind = {
    build: function (el, data) {
      this.el = el;
      this.data = data;
      if (!el || !data) return;

      el.innerHTML = '';
      addDust(el);
      el.appendChild(makeDiv('b-title', data.title || ''));
      el.appendChild(makeDiv('b-divider'));

      buildGroup(el, data.measured, 'left');
      buildGroup(el, data.official, 'right');
    },

    draw: function () {
      return;
    }
  };
})();
