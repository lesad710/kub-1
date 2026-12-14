/* КУБ-1 · SVG-инструментарий для принципиальных схем (лист 1500×1060, А3-альбом). */
(function (global) {
  'use strict';

  const W = 1500, H = 1060;
  const C = {
    bg: '#0a1822',
    panel: '#0e2231',
    panel2: '#102b3d',
    ink: '#d7e3ea',
    inkDim: '#8eacbf',
    inkFaint: '#43657c',
    amber: '#ffb000',
    blue: '#4f93c4',
    orange: '#ff5a2a',
    yellow: '#ffcf3f',
    cyan: '#5ec8e5',
    violet: '#b79cff',
    green: '#38c793',
    red: '#ff6b5e',
    gridMinor: '#102b3d',
    gridMajor: '#163a52',
    frame: '#7897a9',
    wire: '#d5e2ea',
    body: '#0d2232'
  };

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function n(v) { return Math.round(v * 100) / 100; }
  function pts(a) { return a.map(function (p) { return n(p[0]) + ',' + n(p[1]); }).join(' '); }
  function pathFrom(points) {
    return points.map(function (p, i) { return (i === 0 ? 'M' : 'L') + n(p[0]) + ' ' + n(p[1]); }).join(' ');
  }

  const SVG_STYLE = [
    '.kub-svg{background:#0a1822;color:#d7e3ea;font-family:"JetBrains Mono","DejaVu Sans Mono",monospace;}',
    '.kub-svg text{user-select:none;}',
    '.kub-svg .wire{fill:none;stroke:#d5e2ea;stroke-width:2.1;stroke-linecap:round;stroke-linejoin:round;}',
    '.kub-svg .wire.bus{stroke-width:3.2;}',
    '.kub-svg .wire.thin{stroke-width:1.5;}',
    '.kub-svg .wire.clock{stroke:#86a9bf;stroke-dasharray:7 5;stroke-width:2.2;}',
    '.kub-svg .wire.ghost{stroke:#3f6279;stroke-width:1.4;}',
    '.kub-svg .wire.amber{stroke:#ffb000;}',
    '.kub-svg .wire.orange{stroke:#ff7a45;}',
    '.kub-svg .junc{fill:#d5e2ea;}',
    '.kub-svg .flag{fill:#0f2838;stroke:#547a92;stroke-width:1.2;}',
    '.kub-svg .flag-text{fill:#dceaf3;font-family:"JetBrains Mono","DejaVu Sans Mono",monospace;font-weight:500;}',
    '.kub-svg .gate-body{fill:#0d2232;stroke:#d5e2ea;stroke-width:2.2;stroke-linejoin:round;stroke-linecap:round;}',
    '.kub-svg .gate-body.accent{stroke:#ffb000;}',
    '.kub-svg .gate-bubble{fill:#0a1822;stroke:#d5e2ea;stroke-width:2.2;}',
    '.kub-svg .gate-label{fill:#eef5fa;font-family:"JetBrains Mono","DejaVu Sans Mono",monospace;font-weight:700;}',
    '.kub-svg .gate-sub{fill:#8eacbf;font-family:"JetBrains Mono","DejaVu Sans Mono",monospace;font-weight:500;}',
    '.kub-svg .pin-name{fill:#8eacbf;font-family:"JetBrains Mono","DejaVu Sans Mono",monospace;font-weight:500;}',
    '.kub-svg .dff-body{fill:#112c3f;stroke:#d5e2ea;stroke-width:2.2;}',
    '.kub-svg .dff-inner{fill:none;stroke:#43657c;stroke-width:1.2;}',
    '.kub-svg .dff-label{fill:#eef5fa;font-family:"JetBrains Mono","DejaVu Sans Mono",monospace;font-weight:700;}',
    '.kub-svg .block-body{fill:#0f2636;stroke:#d5e2ea;stroke-width:2.2;}',
    '.kub-svg .block-head{fill:#132f43;}',
    '.kub-svg .block-title{fill:#f2f7fb;font-family:"Unbounded","JetBrains Mono",sans-serif;font-weight:700;}',
    '.kub-svg .block-sub{fill:#8eacbf;font-family:"JetBrains Mono","DejaVu Sans Mono",monospace;font-weight:500;}',
    '.kub-svg .block-pin{fill:#8eacbf;font-family:"JetBrains Mono","DejaVu Sans Mono",monospace;font-weight:500;}',
    '.kub-svg .live{fill:#ffb000;font-family:"JetBrains Mono","DejaVu Sans Mono",monospace;font-weight:700;}',
    '.kub-svg .live-dim{fill:#8eacbf;font-family:"JetBrains Mono","DejaVu Sans Mono",monospace;font-weight:500;}',
    '.kub-svg .lbl{fill:#d7e3ea;font-family:"JetBrains Mono","DejaVu Sans Mono",monospace;}',
    '.kub-svg .lbl-dim{fill:#8eacbf;font-family:"JetBrains Mono","DejaVu Sans Mono",monospace;}',
    '.kub-svg .lbl-amber{fill:#ffb000;font-family:"JetBrains Mono","DejaVu Sans Mono",monospace;}',
    '.kub-svg .lbl-orange{fill:#ff8c5a;font-family:"JetBrains Mono","DejaVu Sans Mono",monospace;}',
    '.kub-svg .lbl-green{fill:#5fd6aa;font-family:"JetBrains Mono","DejaVu Sans Mono",monospace;}',
    '.kub-svg .lbl-italic{fill:#8eacbf;font-family:"Onest","JetBrains Mono",sans-serif;font-style:italic;}',
    '.kub-svg .sheet-title{fill:#f2f7fb;font-family:"Unbounded","JetBrains Mono",sans-serif;font-weight:800;}',
    '.kub-svg .sheet-brand{fill:#ffb000;font-family:"Unbounded","JetBrains Mono",sans-serif;font-weight:900;}',
    '.kub-svg .frame-line{fill:none;stroke:#7897a9;stroke-width:1.4;}',
    '.kub-svg .frame-line.thick{stroke-width:2.2;stroke:#a9c1d0;}',
    '.kub-svg .zone{fill:#6f90a5;font-family:"JetBrains Mono","DejaVu Sans Mono",monospace;font-weight:500;}',
    '.kub-svg .panel-box{fill:#0c1f2d;stroke:#2a4d63;stroke-width:1.4;}',
    '.kub-svg .panel-title{fill:#ffcf3f;font-family:"JetBrains Mono","DejaVu Sans Mono",monospace;font-weight:700;letter-spacing:1px;}',
    '.kub-svg .callout{fill:#ff5a2a;stroke:#0a1822;stroke-width:2;}',
    '.kub-svg .callout-text{fill:#0a1822;font-family:"JetBrains Mono","DejaVu Sans Mono",monospace;font-weight:700;}',
    '.kub-svg .diode-body{fill:#0d2232;stroke:#d5e2ea;stroke-width:1.8;stroke-linejoin:round;}',
    '.kub-svg .xlive{fill:#ffb000;font-family:"Unbounded","JetBrains Mono",sans-serif;font-weight:700;}',
    '.kub-svg .live-dot{fill:#243f52;stroke:#7897a9;stroke-width:1.4;}',
    '.kub-svg .live-dot.on{fill:#ffb000;stroke:#ffcf3f;}',
    '.kub-svg .component{fill:none;stroke:#d5e2ea;stroke-width:2.2;stroke-linejoin:round;stroke-linecap:round;}',
    '.kub-svg .component-fill{fill:#0d2232;stroke:#d5e2ea;stroke-width:2.2;stroke-linejoin:round;stroke-linecap:round;}',
    '.kub-svg .res-zig{fill:none;stroke:#d5e2ea;stroke-width:2;stroke-linejoin:round;}'
  ].join('\n');

  class Sheet {
    constructor(meta) {
      this.meta = meta;
      this.parts = [];
      this.hit = [];
    }
    raw(s) { this.parts.push(s); return this; }
    text(x, y, str, opts) {
      opts = opts || {};
      const cls = opts.cls || 'lbl';
      const size = opts.size || 14;
      const attrs = [
        'x="' + n(x) + '"', 'y="' + n(y) + '"', 'class="' + cls + '"', 'font-size="' + size + '"'
      ];
      if (opts.anchor) attrs.push('text-anchor="' + opts.anchor + '"');
      if (opts.weight) attrs.push('font-weight="' + opts.weight + '"');
      if (opts.fill) attrs.push('fill="' + opts.fill + '"');
      if (opts.opacity != null) attrs.push('opacity="' + opts.opacity + '"');
      if (opts.ls) attrs.push('letter-spacing="' + opts.ls + '"');
      if (opts.rotate) attrs.push('transform="rotate(' + opts.rotate + ' ' + n(x) + ' ' + n(y) + ')"');
      if (opts.live) attrs.push('data-live="' + opts.live + '"');
      this.parts.push('<text ' + attrs.join(' ') + '>' + esc(str) + '</text>');
      return this;
    }
    wire(points, net, opts) {
      opts = opts || {};
      if (typeof points[0] === 'number') points = [[points[0], points[1]], [points[2], points[3]]];
      let cls = 'wire';
      if (opts.cls) cls += ' ' + opts.cls;
      let attrs = 'd="' + pathFrom(points) + '" class="' + cls + '"';
      if (net) attrs += ' data-net="' + esc(net) + '"';
      if (opts.attrs) attrs += ' ' + opts.attrs;
      this.parts.push('<path ' + attrs + '/>');
      return this;
    }
    poly(points, cls, opts) {
      opts = opts || {};
      this.parts.push('<polyline points="' + pts(points) + '" class="' + (cls || 'wire') + '"' + (opts.attrs ? ' ' + opts.attrs : '') + '/>');
      return this;
    }
    dot(x, y, net, r) {
      this.parts.push('<circle cx="' + n(x) + '" cy="' + n(y) + '" r="' + (r || 4) + '" class="junc"' + (net ? ' data-net="' + esc(net) + '"' : '') + '/>');
      return this;
    }
    flag(x, y, text, opts) {
      opts = opts || {};
      const size = opts.size || 14;
      const chW = size * 0.615;
      const w = Math.ceil(String(text).length * chW + 18);
      const h = size + 11;
      let left = x;
      if (opts.align === 'right') left = x - w;
      else if (opts.align === 'center') left = x - w / 2;
      const top = y - h / 2;
      const ch = 6;
      const d = 'M' + n(left + ch) + ' ' + n(top) + ' H' + n(left + w) + ' V' + n(top + h) + ' H' + n(left) + ' V' + n(top + ch) + ' Z';
      let attrs = 'd="' + d + '" class="flag"';
      if (opts.net) attrs += ' data-net="' + esc(opts.net) + '"';
      this.parts.push('<path ' + attrs + '/>');
      this.text(left + w / 2, top + h * 0.5 + size * 0.34, text, { cls: 'flag-text', size: size, anchor: 'middle', fill: opts.fill });
      return { x: left, y: top, w: w, h: h, left: left, right: left + w, cx: left + w / 2, cy: y };
    }
    /* Ярлык-выноска: флажок с «хвостом» к точке (x,y). tail: 'left'|'right'|'up'|'down' */
    tag(x, y, text, opts) {
      opts = opts || {};
      const f = this.flag(x, y, text, opts);
      return f;
    }
    callout(x, y, num) {
      this.parts.push('<circle cx="' + n(x) + '" cy="' + n(y) + '" r="12" class="callout"/><text x="' + n(x) + '" y="' + n(y + 4.5) + '" text-anchor="middle" font-size="13" class="callout-text">' + num + '</text>');
      return this;
    }
    panel(x, y, w, h, title, opts) {
      opts = opts || {};
      this.parts.push('<rect x="' + n(x) + '" y="' + n(y) + '" width="' + n(w) + '" height="' + n(h) + '" rx="4" class="panel-box"' + (opts.opacity ? ' opacity="' + opts.opacity + '"' : '') + '/>');
      if (title) this.text(x + 14, y + 24, title, { cls: 'panel-title', size: 13, ls: 0.8 });
      return this;
    }
    gnd(x, y, opts) {
      opts = opts || {};
      const len = opts.len || 26;
      this.wire([[x, y], [x, y + 10]], null, { cls: 'thin' });
      this.wire([[x - len / 2, y + 10], [x + len / 2, y + 10]], null, { cls: 'thin' });
      this.wire([[x - len / 2 + 5, y + 16], [x + len / 2 - 5, y + 16]], null, { cls: 'thin' });
      this.wire([[x - len / 2 + 11, y + 22], [x + len / 2 - 11, y + 22]], null, { cls: 'thin' });
      if (opts.label !== false) this.text(x, y + 38, opts.label || 'GND', { cls: 'lbl-dim', size: 11, anchor: 'middle' });
      return this;
    }
    vcc(x, y, label) {
      this.wire([[x, y], [x, y - 10]], null, { cls: 'thin' });
      this.wire([[x - 14, y - 10], [x + 14, y - 10]], null, { cls: 'thin' });
      this.text(x, y - 16, label || '+5 В', { cls: 'lbl-dim', size: 11, anchor: 'middle' });
      return this;
    }
    /* Резистор вертикальный/горизонтальный; (x,y) — первый вывод, (x2,y2) — второй */
    resistor(x1, y1, x2, y2, opts) {
      opts = opts || {};
      const horiz = Math.abs(x2 - x1) > Math.abs(y2 - y1);
      const len = horiz ? Math.abs(x2 - x1) : Math.abs(y2 - y1);
      const zl = Math.min(52, len * 0.55);
      const mid = len / 2;
      const s = horiz ? Math.sign(x2 - x1) : Math.sign(y2 - y1);
      const lead = (len - zl) / 2;
      const zz = 5;
      const segs = 6;
      const ptsArr = [];
      if (horiz) {
        ptsArr.push([x1, y1]);
        for (let i = 0; i <= segs; i++) {
          ptsArr.push([x1 + s * (lead + zl * i / segs), y1 + (i === 0 || i === segs ? 0 : (i % 2 ? -zz : zz))]);
        }
        ptsArr.push([x2, y2]);
      } else {
        ptsArr.push([x1, y1]);
        for (let i = 0; i <= segs; i++) {
          ptsArr.push([x1 + (i === 0 || i === segs ? 0 : (i % 2 ? zz : -zz)), y1 + s * (lead + zl * i / segs)]);
        }
        ptsArr.push([x2, y2]);
      }
      this.poly(ptsArr, 'res-zig');
      if (opts.value) {
        const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
        if (horiz) this.text(mx, my - 14, opts.value, { cls: 'lbl-dim', size: 11.5, anchor: 'middle' });
        else this.text(mx + 12, my + 4, opts.value, { cls: 'lbl-dim', size: 11.5 });
      }
      return this;
    }
    /* Диод: анод (x1,y1) → катод (x2,y2); ориентация вертикальная или горизонтальная */
    diode(x1, y1, x2, y2, opts) {
      opts = opts || {};
      const horiz = Math.abs(x2 - x1) > Math.abs(y2 - y1);
      const d = opts.size || 9;
      if (horiz) {
        const dir = Math.sign(x2 - x1);
        const mx = (x1 + x2) / 2;
        this.wire([[x1, y1], [mx - dir * d, y1]], null, { cls: 'thin' });
        this.parts.push('<path d="M' + n(mx - dir * d) + ' ' + n(y1 - d) + ' L' + n(mx - dir * d) + ' ' + n(y1 + d) + ' L' + n(mx + dir * d) + ' ' + n(y1) + ' Z" class="diode-body"/>');
        this.wire([[mx + dir * d, y1 - d], [mx + dir * d, y1 + d]], null, { cls: 'thin' });
        this.wire([[mx + dir * d, y1], [x2, y2]], null, { cls: 'thin' });
      } else {
        // вертикально: анод сверху или снизу?
        const dir = Math.sign(y2 - y1); // +1 — анод сверху, катод снизу (проводит вниз)
        const my = (y1 + y2) / 2;
        this.wire([[x1, y1], [x1, my - dir * d]], null, { cls: 'thin' });
        this.parts.push('<path d="M' + n(x1 - d) + ' ' + n(my - dir * d) + ' L' + n(x1 + d) + ' ' + n(my - dir * d) + ' L' + n(x1) + ' ' + n(my + dir * d) + ' Z" class="diode-body"/>');
        this.wire([[x1 - d, my + dir * d], [x1 + d, my + dir * d]], null, { cls: 'thin' });
        this.wire([[x1, my + dir * d], [x2, y2]], null, { cls: 'thin' });
      }
      return this;
    }
    /* Логический вентиль. (x,y) — левый верхний угол корпуса. */
    gate(type, x, y, opts) {
      opts = opts || {};
      const T = type;
      const stroke = opts.accent ? ' gate-body accent' : ' gate-body';
      let res = null;
      if (T === 'NOT' || T === 'BUF') {
        const w = 46, h = 34, cy = y + 17;
        this.parts.push('<path d="M' + n(x) + ' ' + n(y) + ' L' + n(x + 34) + ' ' + n(cy) + ' L' + n(x) + ' ' + n(y + h) + ' Z" class="' + stroke.trim() + '"/>');
        if (T === 'NOT') this.parts.push('<circle cx="' + n(x + 39) + '" cy="' + n(cy) + '" r="5" class="gate-bubble"/>');
        res = { w: T === 'NOT' ? 46 : 36, h: h, ins: [{ x: x, y: cy }], out: { x: x + (T === 'NOT' ? 44 : 34), y: cy }, cx: x + 20, cy: cy };
      } else if (T === 'AND2' || T === 'AND3' || T === 'AND4' || T === 'NAND2' || T === 'NAND3' || T === 'NAND4' || T === 'AND4C') {
        const compact = T === 'AND4C';
        const isNand = T.charAt(0) === 'N';
        const k = compact ? 4 : parseInt(T.slice(-1), 10);
        const h = compact ? 40 : (k === 2 ? 54 : k === 3 ? 68 : 84);
        const bw = compact ? 58 : (k === 2 ? 58 : k === 3 ? 60 : 62);
        const inYs = compact ? [5, 15, 26, 36] : (k === 2 ? [14, 40] : k === 3 ? [11, 34, 57] : [12, 32, 52, 72]);
        const cy = h / 2;
        const r = bw / 2;
        const d = 'M' + n(x) + ' ' + n(y) + ' H' + n(x + bw - r) + ' C' + n(x + bw - r * 0.35) + ' ' + n(y) + ' ' + n(x + bw) + ' ' + n(y + cy - r * 0.62) + ' ' + n(x + bw) + ' ' + n(y + cy) + ' C' + n(x + bw) + ' ' + n(y + cy + r * 0.62) + ' ' + n(x + bw - r * 0.35) + ' ' + n(y + h) + ' ' + n(x + bw - r) + ' ' + n(y + h) + ' H' + n(x) + ' Z';
        this.parts.push('<path d="' + d + '" class="' + stroke.trim() + '"/>');
        let outX = x + bw;
        if (isNand) {
          this.parts.push('<circle cx="' + n(x + bw + 5) + '" cy="' + n(y + cy) + '" r="5" class="gate-bubble"/>');
          outX = x + bw + 10;
        }
        res = {
          w: isNand ? bw + 10 : bw, h: h, cx: x + bw / 2, cy: y + cy,
          ins: inYs.map(function (iy) { return { x: x, y: y + iy }; }),
          out: { x: outX, y: y + cy }
        };
      } else if (T === 'OR2' || T === 'OR3' || T === 'OR4' || T === 'XOR2' || T === 'NOR2') {
        const isXor = T === 'XOR2';
        const isNor = T === 'NOR2';
        const k = T === 'OR3' ? 3 : T === 'OR4' ? 4 : 2;
        const h = k === 2 ? 54 : k === 3 ? 68 : 84;
        const bw = k === 2 ? 58 : k === 3 ? 60 : 62;
        const inYs = k === 2 ? [14, 40] : k === 3 ? [11, 34, 57] : [12, 32, 52, 72];
        const cy = h / 2;
        const ox = isXor ? 6 : 0; // сдвиг корпуса для XOR (доп. дуга слева)
        const d = 'M' + n(x + ox) + ' ' + n(y) + ' Q' + n(x + ox + 22) + ' ' + n(y + cy) + ' ' + n(x + ox) + ' ' + n(y + h) + ' Q' + n(x + ox + 38) + ' ' + n(y + h) + ' ' + n(x + ox + bw) + ' ' + n(y + cy) + ' Q' + n(x + ox + 38) + ' ' + n(y) + ' ' + n(x + ox) + ' ' + n(y) + ' Z';
        if (isXor) {
          this.parts.push('<path d="M' + n(x) + ' ' + n(y) + ' Q' + n(x + 22) + ' ' + n(y + cy) + ' ' + n(x) + ' ' + n(y + h) + '" class="' + stroke.trim() + '"/>');
        }
        this.parts.push('<path d="' + d + '" class="' + stroke.trim() + '"/>');
        let outX = x + ox + bw;
        if (isNor) {
          this.parts.push('<circle cx="' + n(outX + 5) + '" cy="' + n(y + cy) + '" r="5" class="gate-bubble"/>');
          outX += 10;
        }
        res = {
          w: ox + bw + (isNor ? 10 : 0), h: h, cx: x + ox + bw / 2, cy: y + cy,
          ins: inYs.map(function (iy) { return { x: x + (isXor ? 3 : 0), y: y + iy }; }),
          out: { x: outX, y: y + cy }
        };
      } else if (T === 'MUX2') {
        const w = 64, h = 64, cy = y + 32;
        // трапеция: входы слева, выход справа
        const d = 'M' + n(x) + ' ' + n(y) + ' L' + n(x + w) + ' ' + n(y + 13) + ' L' + n(x + w) + ' ' + n(y + 51) + ' L' + n(x) + ' ' + n(y + h) + ' Z';
        this.parts.push('<path d="' + d + '" class="' + stroke.trim() + '"/>');
        this.text(x + w / 2 + 3, y + 37, 'MUX', { cls: 'gate-label', size: 11, anchor: 'middle', fill: opts.accent ? C.amber : C.ink });
        this.text(x + 8, y + 18, '0', { cls: 'gate-sub', size: 9, opacity: 0.75 });
        this.text(x + 8, y + 56, '1', { cls: 'gate-sub', size: 9, opacity: 0.75 });
        this.wire([[x + w / 2, y + h], [x + w / 2, y + h]], null, { cls: 'thin' });
        res = {
          w: w, h: h, cx: x + w / 2, cy: cy,
          in0: { x: x, y: y + 16 }, in1: { x: x, y: y + 48 },
          sel: { x: x + w / 2, y: y + h }, out: { x: x + w, y: cy }
        };
      } else if (T === 'DFFR') {
        const w = 94, h = 92;
        this.parts.push('<rect x="' + n(x) + '" y="' + n(y) + '" width="' + w + '" height="' + h + '" rx="2" class="dff-body"/>');
        this.parts.push('<rect x="' + n(x + 8) + '" y="' + n(y + 20) + '" width="' + (w - 16) + '" height="' + (h - 30) + '" class="dff-inner"/>');
        this.text(x + w / 2, y + 15, 'DFFR', { cls: 'dff-label', size: 11.5, anchor: 'middle', fill: opts.accent ? C.amber : C.ink });
        // динамический вход
        this.parts.push('<path d="M' + n(x) + ' ' + n(y + 47) + ' L' + n(x + 11) + ' ' + n(y + 54) + ' L' + n(x) + ' ' + n(y + 61) + '" fill="none" stroke="#d5e2ea" stroke-width="1.8"/>');
        // подписи выводов
        this.text(x + 9, y + 24, 'D', { cls: 'pin-name', size: 11 });
        this.text(x + 14, y + 58, 'C', { cls: 'pin-name', size: 11 });
        this.text(x + w / 2 + 8, y + h - 8, 'R', { cls: 'pin-name', size: 11 });
        this.text(x + w - 8, y + 27, 'Q', { cls: 'pin-name', size: 11, anchor: 'end' });
        this.text(x + w - 8, y + 68, 'Q̄', { cls: 'pin-name', size: 11, anchor: 'end' });
        this.parts.push('<circle cx="' + n(x + w + 4) + '" cy="' + n(y + 64) + '" r="4" class="gate-bubble"/>');
        res = {
          w: w, h: h, cx: x + w / 2, cy: y + h / 2,
          D: { x: x, y: y + 22 }, CLK: { x: x, y: y + 54 }, R: { x: x + w / 2, y: y + h },
          Q: { x: x + w, y: y + 24 }, QN: { x: x + w + 8, y: y + 64 }
        };
      } else if (T === 'DLATCHR') {
        const w = 90, h = 74;
        this.parts.push('<rect x="' + n(x) + '" y="' + n(y) + '" width="' + w + '" height="' + h + '" rx="2" class="dff-body"/>');
        this.parts.push('<rect x="' + n(x + 8) + '" y="' + n(y + 18) + '" width="' + (w - 16) + '" height="' + (h - 28) + '" class="dff-inner"/>');
        this.text(x + w / 2, y + 14, 'DLATCHR', { cls: 'dff-label', size: 10.5, anchor: 'middle', fill: opts.accent ? C.amber : C.ink });
        this.text(x + 9, y + 26, 'D', { cls: 'pin-name', size: 11 });
        this.text(x + 9, y + 52, 'E', { cls: 'pin-name', size: 11 });
        this.text(x + w - 8, y + 28, 'Q', { cls: 'pin-name', size: 11, anchor: 'end' });
        this.text(x + w - 8, y + 62, 'Q̄', { cls: 'pin-name', size: 11, anchor: 'end' });
        this.parts.push('<circle cx="' + n(x + w + 4) + '" cy="' + n(y + 60) + '" r="4" class="gate-bubble"/>');
        res = {
          w: w, h: h, cx: x + w / 2, cy: y + h / 2,
          D: { x: x, y: y + 22 }, EN: { x: x, y: y + 48 },
          Q: { x: x + w, y: y + 24 }, QN: { x: x + w + 8, y: y + 60 }
        };
      } else {
        throw new Error('Unknown gate type: ' + T);
      }
      if (opts.attrs) {
        // reserved for future use
      }
      return res;
    }
    /* Иерархический блок для общей схемы. pins: [{side:'left'|'right'|'top'|'bottom', name, y|x, net, live?}] */
    block(x, y, w, h, opts) {
      opts = opts || {};
      const accent = opts.accent || C.amber;
      this.parts.push('<rect x="' + n(x) + '" y="' + n(y) + '" width="' + n(w) + '" height="' + n(h) + '" rx="3" class="block-body"/>');
      const preHeadH = opts.headH || (opts.sub ? 48 : 38);
      this.parts.push('<rect x="' + n(x + 1) + '" y="' + n(y + 1) + '" width="' + n(w - 2) + '" height="' + n(preHeadH) + '" rx="2" class="block-head"/>');
      this.parts.push('<rect x="' + n(x) + '" y="' + n(y) + '" width="5" height="' + n(h) + '" fill="' + accent + '"/>');
      const headH = opts.headH || (opts.sub ? 48 : 38);
      this.text(x + 18, y + (opts.sub ? 21 : headH * 0.5 + 5.5), opts.title || '', { cls: 'block-title', size: opts.titleSize || 16.5 });
      if (opts.sub) this.text(x + 18, y + 39, opts.sub, { cls: 'block-sub', size: 11.5 });
      const pins = opts.pins || [];
      const out = { pins: {}, x: x, y: y, w: w, h: h };
      const self = this;
      pins.forEach(function (p) {
        let px, py;
        if (p.side === 'left') { px = x; py = y + p.y; }
        else if (p.side === 'right') { px = x + w; py = y + p.y; }
        else if (p.side === 'top') { px = x + p.x; py = y; }
        else { px = x + p.x; py = y + h; }
        out.pins[p.name] = { x: px, y: py };
        // stub
        const stub = p.stub == null ? 12 : p.stub;
        let ex = px, ey = py;
        if (p.side === 'left') ex = px - stub;
        else if (p.side === 'right') ex = px + stub;
        else if (p.side === 'top') ey = py - stub;
        else ey = py + stub;
        if (p.net && stub > 0) self.wire([[ex, ey], [px, py]], p.net);
        // pin label inside
        const size = 11.5;
        if (p.side === 'left') self.text(px + 12, py + 4, p.name, { cls: 'block-pin', size: size });
        else if (p.side === 'right') self.text(px - 12, py + 4, p.name, { cls: 'block-pin', size: size, anchor: 'end' });
        else if (p.side === 'top') self.text(px, py - 4, p.name, { cls: 'block-pin', size: size, anchor: 'middle' });
        else self.text(px, py + 15, p.name, { cls: 'block-pin', size: size, anchor: 'middle' });
      });
      // register clickable block
      if (opts.sheet) {
        this.hit.push({ x: x, y: y, w: w, h: h, sheet: opts.sheet });
        // invisible hotspot stored separately; render() adds it on top
      }
      return out;
    }
    /* Подпись-выноска с подсветкой (например, формула) */
    badge(x, y, text, opts) {
      opts = opts || {};
      const size = opts.size || 12;
      const w = opts.w || Math.ceil(text.length * size * 0.62 + 16);
      this.parts.push('<rect x="' + n(x - w / 2) + '" y="' + n(y - 11) + '" width="' + w + '" height="22" rx="11" fill="#132f43" stroke="#547a92" stroke-width="1"/>');
      this.text(x, y + 4, text, { cls: opts.cls || 'lbl', size: size, anchor: 'middle' });
      return this;
    }
    drawFrame() {
      // фон и сетка
      this.raw('<rect x="0" y="0" width="' + W + '" height="' + H + '" fill="' + C.bg + '"/>');
      let g = '';
      for (let x = 0; x <= W; x += 25) {
        g += '<line x1="' + x + '" y1="0" x2="' + x + '" y2="' + H + '" stroke="' + (x % 100 === 0 ? C.gridMajor : C.gridMinor) + '" stroke-width="' + (x % 100 === 0 ? 1.1 : 0.7) + '"/>';
      }
      for (let y = 0; y <= H; y += 25) {
        g += '<line x1="0" y1="' + y + '" x2="' + W + '" y2="' + y + '" stroke="' + (y % 100 === 0 ? C.gridMajor : C.gridMinor) + '" stroke-width="' + (y % 100 === 0 ? 1.1 : 0.7) + '"/>';
      }
      this.raw(g);
      // рамка
      this.raw('<rect x="20" y="20" width="' + (W - 40) + '" height="' + (H - 40) + '" class="frame-line thick"/>');
      this.raw('<rect x="30" y="30" width="' + (W - 60) + '" height="' + (H - 60) + '" class="frame-line"/>');
      // зоны по горизонтали A..H, по вертикали 1..5 (до титульного блока)
      const letters = 'ABCDEFGH';
      const innerW = W - 60;
      for (let i = 0; i < 8; i++) {
        const cx = 30 + innerW * (i + 0.5) / 8;
        this.text(cx, 25.5, letters[i], { cls: 'zone', size: 10, anchor: 'middle' }).text(cx, H - 19.5, letters[i], { cls: 'zone', size: 10, anchor: 'middle' });
      }
      for (let i = 0; i < 5; i++) {
        const cy = 30 + 900 * (i + 0.5) / 5;
        this.text(25, cy + 3.5, String(i + 1), { cls: 'zone', size: 10, anchor: 'middle' }).text(W - 25, cy + 3.5, String(i + 1), { cls: 'zone', size: 10, anchor: 'middle' });
      }
      // титульный блок
      const tbY = 944, tbH = 86, tbX = 30, tbW = W - 60;
      this.raw('<rect x="' + tbX + '" y="' + tbY + '" width="' + tbW + '" height="' + tbH + '" fill="#0b1d2a" stroke="#7897a9" stroke-width="1.6"/>');
      const cols = [tbX, tbX + 170, tbX + 720, tbX + 1010, tbX + tbW];
      for (let i = 1; i < cols.length - 1; i++) this.raw('<line x1="' + cols[i] + '" y1="' + tbY + '" x2="' + cols[i] + '" y2="' + (tbY + tbH) + '" stroke="#7897a9" stroke-width="1.2"/>');
      // бренд
      this.raw('<rect x="' + (tbX + 14) + '" y="' + (tbY + 14) + '" width="46" height="46" fill="#ffb000"/>');
      this.text(tbX + 37, tbY + 48, '1', { cls: 'sheet-brand', size: 30, anchor: 'middle', fill: '#0a1822' });
      this.text(tbX + 70, tbY + 42, 'КУБ-1', { cls: 'sheet-brand', size: 23, fill: '#f2f7fb' });
      this.text(tbX + 70, tbY + 62, '1-битный компьютер', { cls: 'lbl-dim', size: 11 });
      // название листа
      this.text(cols[1] + 18, tbY + 34, this.meta.title || '', { cls: 'sheet-title', size: this.meta.titleSize || 20, fill: '#f2f7fb' });
      this.text(cols[1] + 18, tbY + 56, this.meta.subtitle || '', { cls: 'lbl-dim', size: 12 });
      this.text(cols[1] + 18, tbY + 74, this.meta.ref || '', { cls: 'lbl-amber', size: 10.5, opacity: 0.9 });
      // мета
      this.text(cols[2] + 16, tbY + 26, 'ЛИСТ ' + String(this.meta.num).padStart(2, '0') + ' / ' + String(this.meta.total || 10).padStart(2, '0'), { cls: 'lbl-amber', size: 14 });
      this.text(cols[2] + 16, tbY + 46, this.meta.footer || 'ЛОГИЧЕСКИЕ ВЕНТИЛИ · 5 В', { cls: 'lbl-dim', size: 11 });
      this.text(cols[2] + 16, tbY + 63, 'Обозначения: ANSI / IEEE', { cls: 'lbl-dim', size: 11 });
      this.text(cols[2] + 16, tbY + 79, 'Проверено симулятором КУБ-1', { cls: 'lbl-green', size: 10.5 });
      // легенда
      const lx = cols[3] + 16, ly = tbY + 18;
      this.text(lx, ly, 'УРОВНИ В СИМУЛЯТОРЕ', { cls: 'lbl-dim', size: 10, ls: 0.8 });
      this.raw('<line x1="' + lx + '" y1="' + (ly + 15) + '" x2="' + (lx + 28) + '" y2="' + (ly + 15) + '" stroke="#ffb000" stroke-width="3"/>');
      this.text(lx + 36, ly + 19, '1 — высокий', { cls: 'lbl', size: 11 });
      this.raw('<line x1="' + (lx + 150) + '" y1="' + (ly + 15) + '" x2="' + (lx + 178) + '" y2="' + (ly + 15) + '" stroke="#4f93c4" stroke-width="3"/>');
      this.text(lx + 186, ly + 19, '0 — низкий', { cls: 'lbl', size: 11 });
      this.raw('<line x1="' + lx + '" y1="' + (ly + 35) + '" x2="' + (lx + 28) + '" y2="' + (ly + 35) + '" stroke="#86a9bf" stroke-width="2.2" stroke-dasharray="7 5"/>');
      this.text(lx + 36, ly + 39, 'тактирование', { cls: 'lbl', size: 11 });
      this.raw('<circle cx="' + (lx + 162) + '" cy="' + (ly + 35) + '" r="4" fill="none" stroke="#d5e2ea" stroke-width="1.6"/>');
      this.text(lx + 174, ly + 39, 'инверсия (Q̄)', { cls: 'lbl-dim', size: 11 });
      this.raw('<circle cx="' + (lx + 6) + '" cy="' + (ly + 55) + '" r="4" fill="#d5e2ea"/>');
      this.text(lx + 16, ly + 59, 'соединение', { cls: 'lbl-dim', size: 11 });
      this.raw('<line x1="' + (lx + 150) + '" y1="' + (ly + 55) + '" x2="' + (lx + 178) + '" y2="' + (ly + 55) + '" stroke="#3f6279" stroke-width="1.6"/>');
      this.text(lx + 186, ly + 59, 'внутри листа', { cls: 'lbl-dim', size: 11 });
      return this;
    }
    render(extraCls) {
      const self = this;
      const content = this.parts;
      this.parts = [];
      self.drawFrame();
      this.parts = this.parts.concat(content);
      let hits = '';
      this.hit.forEach(function (h) {
        hits += '<rect x="' + h.x + '" y="' + h.y + '" width="' + h.w + '" height="' + h.h + '" fill="transparent" class="block-hit" data-sheet="' + h.sheet + '" style="cursor:pointer"/>';
      });
      return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '" class="kub-svg ' + (extraCls || '') + '" role="img" aria-label="' + esc(this.meta.title + ' — ' + this.meta.subtitle) + '">'
        + '<style>' + SVG_STYLE + '</style>'
        + self.parts.join('') + hits + '</svg>';
    }
  }

  /* Утилита: ломаная с прямыми углами по списку опорных точек */
  function orth(points) { return points; }

  global.KUB_KIT = {
    W: W, H: H, C: C, Sheet: Sheet, esc: esc, n: n, pts: pts, orth: orth, SVG_STYLE: SVG_STYLE
  };
})(typeof window !== 'undefined' ? window : globalThis);
