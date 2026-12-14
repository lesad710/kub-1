/* КУБ-1 · интерфейс сайта: интерактивная схема, симулятор, BOM, таблицы. */
(function () {
  'use strict';
  const K = window.KUB, S = window.KUB_SHEETS, KIT = window.KUB_KIT;
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const BASE_W = 1500, BASE_H = 1060;
  const pad2 = (n) => String(n).padStart(2, '0');
  const fmt1 = (v) => (Math.round(v * 10) / 10).toFixed(1).replace('.', ',');
  const fmt2 = (v) => (Math.round(v * 100) / 100).toFixed(2).replace('.', ',');

  const GROUPS = {
    implied: { label: 'Управление', color: '#475569' },
    imm: { label: 'Загрузка', color: '#12875f' },
    mem: { label: 'Память / АЛУ', color: '#1f4fd8' },
    jump: { label: 'Переходы', color: '#c2410c' }
  };

  const PROG_COMMENTS = {
    blink: ['A ← 1', 'LED ← 1', 'A ← 0', 'LED ← 0', 'повтор с адреса 0'],
    button: ['A ← IN', 'LED ← A', 'повтор с адреса 0'],
    carry: ['C ← 0', 'A ← 1', 'RAM[0] ← 1', 'A ← 1+1+0 = 0, C ← 1', 'LED ← 0 (сумма)', 'A ← C = 1', 'LED ← 1 (перенос)', 'стоп до RST'],
    adder4: [
      'C ← 0', 'A ← RAM[0] (x0)', 'A ← x0 + y0 + C; C ← перенос', 'RAM[0] ← s0',
      'A ← RAM[1] (x1)', 'A ← x1 + y1 + C; C ← перенос', 'RAM[1] ← s1',
      'A ← RAM[2] (x2)', 'A ← x2 + y2 + C; C ← перенос', 'RAM[2] ← s2',
      'A ← RAM[3] (x3)', 'A ← x3 + y3 + C; C ← перенос', 'RAM[3] ← s3',
      'A ← C (старший перенос)', 'LED ← A', 'стоп до RST'
    ]
  };

  /* ------------------------------------------------------------------ */
  /*  Состояние приложения                                               */
  /* ------------------------------------------------------------------ */
  const st = K.makeState('blink');
  let activeSheet = 'overview';
  let fitScale = 1;
  let view = { scale: 1, x: 0, y: 0 };
  let autoTimer = null;
  let autoHz = 4;
  let suppressClick = false;
  let toastTimer = null;
  let romDirty = false;

  /* ------------------------------------------------------------------ */
  /*  Мелкие утилиты                                                     */
  /* ------------------------------------------------------------------ */
  function showToast(text, ms) {
    const el = $('#toast');
    if (!el) return;
    el.textContent = text;
    el.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('is-visible'), ms || 2600);
  }
  function escHtml(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function currentProgram() { return K.PROGRAM_BY_ID[st.programId] || K.PROGRAMS[0]; }
  function sheetNum(id) { return S.INFO[id] ? S.INFO[id].num : 1; }

  /* ------------------------------------------------------------------ */
  /*  Общие цифры и статические таблицы                                  */
  /* ------------------------------------------------------------------ */
  function fillStats() {
    const c = K.COUNTS.totals;
    const bom = K.computeBOM('blink');
    $$('[data-stat="gates"]').forEach(el => { el.textContent = String(c.gates); });
    $$('[data-stat="fets"]').forEach(el => { el.textContent = String(c.fet); });
    $$('[data-stat="res"]').forEach(el => { el.textContent = String(c.res); });
    $$('[data-stat="peak"]').forEach(el => { el.textContent = fmt2(bom.summary.peakCurrentmA / 1000); });
  }

  function buildTabs() {
    const tabs = $('#sheetTabs');
    tabs.innerHTML = S.SHEETS.map(sh =>
      `<button class="sch-tab" type="button" role="tab" data-sheet-id="${sh.id}" aria-selected="false"><span>${pad2(sh.num)}</span>${escHtml(sh.short)}</button>`
    ).join('');
    tabs.addEventListener('click', (e) => {
      const b = e.target.closest('[data-sheet-id]');
      if (b) openSheet(b.dataset.sheetId, { fit: true });
    });
  }

  const MODULE_SHORT = {
    clock: 'Такт и HLT', pc: 'Счётчик команд', rom: 'ПЗУ 16×8', ir: 'Регистр команд',
    control: 'Устройство управления', datapath: 'АЛУ · A · C · OUT', ram: 'ОЗУ и порты'
  };
  function buildModuleCards() {
    const host = $('#moduleCards');
    const maxG = Math.max.apply(null, K.COUNTS.modules.map(m => m.gates));
    host.innerHTML = K.COUNTS.modules.map(m =>
      `<button class="module-card" type="button" data-sheet-id="${m.sheet}" title="Открыть лист ${pad2(sheetNum(m.sheet))}">
        <span class="module-card__top"><span>${pad2(sheetNum(m.sheet))}</span><b>${m.gates} вент.</b></span>
        <span class="module-card__name">${escHtml(MODULE_SHORT[m.id] || m.name)}</span>
        <span class="module-card__bar"><i style="width:${Math.round(m.gates / maxG * 100)}%"></i></span>
        <span class="module-card__meta">${m.fet} МОП · ${m.res} R</span>
      </button>`
    ).join('');
    host.addEventListener('click', (e) => {
      const b = e.target.closest('[data-sheet-id]');
      if (!b) return;
      openSheet(b.dataset.sheetId, { fit: true });
      $('#canvasWrap').scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  }

  function buildGateTable() {
    const order = ['NOT', 'NAND2', 'NAND3', 'NAND4', 'NOR2', 'AND2', 'AND3', 'AND4', 'OR2', 'OR3', 'OR4', 'XOR2', 'MUX2', 'DLATCHR', 'DFFR'];
    $('#gateTableBody').innerHTML = order.map(k => {
      const g = K.GATE_TYPES[k];
      return `<tr><td>${g.label}</td><td>${escHtml(g.impl)}</td><td>${g.gates}</td><td>${g.fet}</td><td>${g.res}</td></tr>`;
    }).join('');
  }

  function buildModuleTable() {
    $('#moduleTableBody').innerHTML = K.COUNTS.modules.map(m =>
      `<tr>
        <td><button class="sheet-link" type="button" data-open-sheet="${m.sheet}">${escHtml(MODULE_SHORT[m.id] || m.name)}</button></td>
        <td>${pad2(sheetNum(m.sheet))}</td>
        <td>${m.gates}</td>
        <td>${m.fet}</td>
        <td>${m.res}</td>
      </tr>`
    ).join('');
    $('#moduleTableBody').addEventListener('click', (e) => {
      const b = e.target.closest('[data-open-sheet]');
      if (b) {
        openSheet(b.dataset.openSheet, { fit: true });
        $('#schematic').scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  }

  function buildIsaTable() {
    const opGroup = {
      0: ['Флаги', '#1f4fd8'], 1: ['Загрузка', '#12875f'], 2: ['Загрузка', '#12875f'], 3: ['Память', '#b45309'],
      4: ['АЛУ', '#7c3aed'], 5: ['АЛУ', '#7c3aed'], 6: ['АЛУ', '#7c3aed'], 7: ['АЛУ', '#7c3aed'], 8: ['АЛУ', '#7c3aed'],
      9: ['Флаги', '#1f4fd8'], 10: ['Ввод-вывод', '#b45309'], 11: ['Ввод-вывод', '#b45309'],
      12: ['Переходы', '#c2410c'], 13: ['Переходы', '#c2410c'], 14: ['Переходы', '#c2410c'], 15: ['Управление', '#475569']
    };
    $('#isaTableBody').innerHTML = K.ISA.map(o => {
      const grp = opGroup[o.op];
      return `<tr style="--gc:${grp[1]}">
        <td><span class="code-hex">0x${K.hex(o.op, 1)}</span><span class="code-bin">${K.bin(o.op, 4)}</span></td>
        <td><span class="mnem">${escHtml(o.fmt)}</span></td>
        <td>${escHtml(o.args)}</td>
        <td>${escHtml(o.desc)}</td>
        <td><span class="group-pill" style="--gc:${grp[1]}">${grp[0]}</span></td>
      </tr>`;
    }).join('');
  }

  function buildProgramCards() {
    const host = $('#progCards');
    host.innerHTML = K.VISIBLE_PROGRAMS.map(p => {
      const last = p.rom.reduce((acc, b, i) => (b !== 0 ? i : acc), 0);
      const lines = [];
      for (let i = 0; i <= last; i++) {
        const b = p.rom[i];
        const comments = PROG_COMMENTS[p.id] || [];
        const cmt = comments[i] ? `<span class="c-cmt">  ; ${escHtml(comments[i])}</span>` : '';
        lines.push(`<span class="c-addr">${K.hex(i, 1)}</span>  <span class="c-hex">${K.hex(b, 2)}</span>  <span class="c-mnem">${escHtml(K.disasm(b).padEnd(9, ' '))}</span>${cmt}`);
      }
      const diodes = K.romDiodes(p.rom).total;
      const note = p.id === 'adder4'
        ? `ПЗУ: ${diodes} диодов · ОЗУ: X и Y предустановлены`
        : `ПЗУ: ${diodes} диодов · ${last + 1} слов${last + 1 === 1 ? 'о' : ''}`;
      return `<article class="prog-card">
        <div class="prog-card__head"><h3>${escHtml(p.name)}</h3><span>${escHtml(p.tag)}</span></div>
        <p class="prog-card__brief">${escHtml(p.brief)}</p>
        <pre class="prog-code">${lines.join('\n')}</pre>
        <div class="prog-card__foot">
          <small>${escHtml(note)}</small>
          <button class="link-btn" type="button" data-load-program="${p.id}">Открыть в пульте →</button>
        </div>
      </article>`;
    }).join('');
    host.addEventListener('click', (e) => {
      const b = e.target.closest('[data-load-program]');
      if (!b) return;
      selectProgram(b.dataset.loadProgram);
      $('#simulator').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  function buildFileList() {
    $('#svgFileList').innerHTML = S.SHEETS.map(sh => {
      const num = pad2(sh.num);
      return `<li><a href="schematics/kub-1-sheet-${num}-${sh.id}.svg" download><span>${num} · ${escHtml(sh.title)}</span><b>↓</b></a></li>`;
    }).join('');
  }

  /* ------------------------------------------------------------------ */
  /*  Интерактивная схема                                                */
  /* ------------------------------------------------------------------ */
  function sheetCtx() {
    return { state: st, rom: st.rom, programId: st.programId, nv: K.netValues(st) };
  }

  function applyTransform() {
    const stage = $('#canvasStage');
    stage.style.transform = 'translate(' + view.x + 'px,' + view.y + 'px) scale(' + view.scale + ')';
  }

  function fitView() {
    const wrap = $('#canvasWrap');
    const w = wrap.clientWidth, h = wrap.clientHeight;
    if (!w || !h) return;
    fitScale = Math.min(w / BASE_W, h / BASE_H) * 0.965;
    view.scale = fitScale;
    view.x = (w - BASE_W * fitScale) / 2;
    view.y = (h - BASE_H * fitScale) / 2;
    applyTransform();
  }

  function zoomAt(cx, cy, factor) {
    const wrap = $('#canvasWrap');
    const next = Math.max(fitScale * 0.65, Math.min(4.2, view.scale * factor));
    const k = next / view.scale;
    view.x = cx - (cx - view.x) * k;
    view.y = cy - (cy - view.y) * k;
    view.scale = next;
    applyTransform();
  }
  function zoomCenter(factor) {
    const wrap = $('#canvasWrap');
    zoomAt(wrap.clientWidth / 2, wrap.clientHeight / 2, factor);
  }

  function liveText(key) {
    const nv = K.netValues(st);
    const pc = st.pc & 15, ir = st.ir & 255;
    switch (key) {
      case 'pc': return 'PC = ' + K.hex(pc, 1);
      case 'ir': return 'IR ' + K.hex(ir, 2) + ' · ' + K.disasm(ir);
      case 'romText': { const w = st.rom[pc] & 255; return '→ ' + K.hex(w, 2) + ' · ' + K.disasm(w); }
      case 'tbit': return 'T = ' + st.t;
      case 'phaseShort': return st.halted ? 'останов' : (st.t === 0 ? 'выборка' : 'исполнение');
      case 'phaseFull': return K.phaseTitle(st).replace(' · ', ' · ');
      case 'hlt': return 'HLT = ' + nv.HLT;
      case 'clkState': return 'CLK_CPU: ' + (nv.HLT ? 'строб снят' : 'строб открыт');
      case 'aBig': return 'A = ' + st.a;
      case 'cBig': return 'C = ' + st.c;
      case 'aluF': return 'F = ' + nv.ALU_F;
      case 'carryOut': return 'CARRY = ' + nv.CARRY;
      case 'out': return 'OUT = ' + st.out;
      case 'in': return 'IN = ' + st.in;
      default: return null;
    }
  }

  function applyLive() {
    const host = $('#schematicHost');
    if (!host) return;
    const nv = K.netValues(st);
    $$('[data-net]', host).forEach(el => {
      const v = nv[el.getAttribute('data-net')];
      el.classList.toggle('is-hi', v === 1);
      el.classList.toggle('is-lo', v === 0);
    });
    $$('[data-live]', host).forEach(el => {
      const key = el.getAttribute('data-live');
      if (key === 'ramBit') return;
      const txt = liveText(key);
      if (txt != null) el.textContent = txt;
    });
    // мини-ОЗУ на обзорном листе
    $$('[data-ram-cell]', host).forEach(rect => {
      const i = parseInt(rect.getAttribute('data-ram-cell'), 10);
      const v = st.ram[i] & 1;
      rect.setAttribute('fill', v ? '#3a2b0c' : '#0d2232');
      rect.setAttribute('stroke', v ? '#ffb000' : '#45697f');
      if (rect.nextElementSibling && rect.nextElementSibling.getAttribute('data-live') === 'ramBit') {
        rect.nextElementSibling.textContent = String(v);
        rect.nextElementSibling.setAttribute('class', v ? 'xlive' : 'lbl-dim');
      }
    });
    $$('[data-led]', host).forEach(el => {
      el.classList.toggle('on', st.out === 1);
    });
  }

  function updateSheetSide() {
    const sh = S.INFO[activeSheet] || S.SHEETS[0];
    const idx = S.SHEETS.indexOf(sh);
    const side = $('#sheetSide');
    side.innerHTML = `
      <div class="sheet-side__eyebrow"><span>Лист ${pad2(sh.num)} / ${pad2(S.SHEETS.length)}</span><span>${escHtml(sh.ref || '')}</span></div>
      <h3>${escHtml(sh.title)}</h3>
      <p class="sheet-side__desc">${escHtml(sh.desc || '')}</p>
      <ol class="sheet-notes">${(sh.notes || []).map(n => `<li>${escHtml(n)}</li>`).join('')}</ol>
      <div class="sheet-side__foot">
        <span>${escHtml(sh.subtitle || '')}</span>
        <span><button class="link-btn" type="button" id="downloadSheetBtn" style="color:var(--yellow);border-color:rgba(255,207,63,.4)">SVG листа ↓</button> · <a href="downloads/kub-1-schematic.pdf" download>PDF ↓</a></span>
      </div>`;
    const dl = $('#downloadSheetBtn');
    if (dl) dl.addEventListener('click', downloadActiveSheetSvg);
  }

  function updateTabsActive() {
    $$('#sheetTabs [data-sheet-id]').forEach(b => {
      const on = b.dataset.sheetId === activeSheet;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
      if (on) {
        const strip = $('#sheetTabs');
        const target = b.offsetLeft - Math.max(0, (strip.clientWidth - b.offsetWidth) / 2);
        strip.scrollTo({ left: Math.max(0, target), behavior: 'smooth' });
      }
    });
    $$('#moduleCards [data-sheet-id]').forEach(b => b.classList.toggle('is-active', b.dataset.sheetId === activeSheet));
  }

  function renderActiveSheet(opts) {
    opts = opts || {};
    const host = $('#schematicHost');
    host.innerHTML = S.renderSheet(activeSheet, sheetCtx());
    const loading = $('#canvasLoading');
    if (loading) loading.classList.add('is-hidden');
    applyLive();
    updateTabsActive();
    updateSheetSide();
    if (opts.fit) fitView(); else applyTransform();
  }

  function openSheet(id, opts) {
    if (!S.INFO[id]) return;
    opts = opts || {};
    const changed = activeSheet !== id;
    activeSheet = id;
    renderActiveSheet({ fit: opts.fit === true || changed });
  }

  function downloadActiveSheetSvg() {
    const sh = S.INFO[activeSheet];
    const svg = S.renderSheet(activeSheet, { state: st, rom: st.rom, nv: K.netValues(st), programId: st.programId });
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'kub-1-sheet-' + pad2(sh.num) + '-' + sh.id + '.svg';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    showToast('Лист «' + sh.title + '» сохранён в SVG');
  }

  function toggleExpanded(force) {
    const wrap = $('#canvasWrap');
    const on = typeof force === 'boolean' ? force : !wrap.classList.contains('is-expanded');
    wrap.classList.toggle('is-expanded', on);
    document.body.classList.toggle('has-expanded', on);
    $('#zoomFull').textContent = on ? '✕' : '⛶';
    setTimeout(fitView, 40);
  }

  function initSchematic() {
    const wrap = $('#canvasWrap'), host = $('#schematicHost');
    // перетаскивание и масштаб
    let drag = null, moved = false;
    wrap.addEventListener('pointerdown', (e) => {
      if (e.target.closest('.canvas-zoom')) return;
      if (e.button != null && e.button !== 0) return;
      drag = { id: e.pointerId, sx: e.clientX, sy: e.clientY, ox: view.x, oy: view.y };
      moved = false;
    });
    wrap.addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
      if (!moved && Math.abs(dx) + Math.abs(dy) > 5) {
        moved = true;
        wrap.classList.add('is-dragging');
        // захват указателя включаем только после начала перетаскивания,
        // чтобы обычный клик по блоку доходил до своей цели
        try { wrap.setPointerCapture(e.pointerId); } catch (err) {}
      }
      if (!moved) return;
      view.x = drag.ox + dx; view.y = drag.oy + dy;
      applyTransform();
    });
    const endDrag = (e) => {
      if (!drag) return;
      if (moved) {
        suppressClick = true;
        setTimeout(() => { suppressClick = false; }, 80);
        try { wrap.releasePointerCapture(e.pointerId); } catch (err) {}
      }
      drag = null; wrap.classList.remove('is-dragging');
    };
    wrap.addEventListener('pointerup', endDrag);
    wrap.addEventListener('pointercancel', endDrag);
    wrap.addEventListener('wheel', (e) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      e.preventDefault();
      const r = wrap.getBoundingClientRect();
      zoomAt(e.clientX - r.left, e.clientY - r.top, e.deltaY < 0 ? 1.14 : 1 / 1.14);
    }, { passive: false });
    host.addEventListener('click', (e) => {
      if (suppressClick) return;
      const hit = e.target.closest('[data-sheet]');
      if (hit) openSheet(hit.getAttribute('data-sheet'), { fit: true });
    });
    $('#zoomIn').addEventListener('click', () => zoomCenter(1.22));
    $('#zoomOut').addEventListener('click', () => zoomCenter(1 / 1.22));
    $('#zoomFit').addEventListener('click', fitView);
    $('#zoomFull').addEventListener('click', () => toggleExpanded());
    // двойной клик по фону — вписать
    wrap.addEventListener('dblclick', (e) => { if (e.target === wrap || e.target.closest('.canvas-stage')) fitView(); });
    let rzTimer = null;
    window.addEventListener('resize', () => { clearTimeout(rzTimer); rzTimer = setTimeout(() => { if ($('#canvasWrap').classList.contains('is-expanded')) return; fitView(); }, 140); });
  }

  /* ------------------------------------------------------------------ */
  /*  Симулятор                                                          */
  /* ------------------------------------------------------------------ */
  function stopAuto() {
    if (autoTimer) { clearInterval(autoTimer); autoTimer = null; }
    updateAutoButtons();
  }
  function updateAutoButtons() {
    const on = !!autoTimer;
    const a = $('#simAutoBtn'), b = $('#schAutoBtn');
    if (a) a.textContent = on ? 'Пауза' : 'Пуск';
    if (b) { b.textContent = on ? 'Пауза' : 'Пуск'; b.classList.toggle('is-active', on); }
  }
  function startAuto() {
    if (autoTimer) return;
    if (st.halted) { showToast('HLT: тактирование остановлено. Нажмите «Сброс».'); return; }
    autoTimer = setInterval(() => {
      const r = K.step(st);
      if (r.blocked || r.halted) {
        stopAuto();
        if (r.halted) showToast('HLT: процессор остановлен. Для продолжения — «Сброс».', 3600);
      }
      updateAll();
    }, 1000 / autoHz);
    updateAutoButtons();
  }
  function toggleAuto() { if (autoTimer) stopAuto(); else startAuto(); }

  function doStep() {
    const r = K.step(st);
    if (r.blocked) { showToast('HLT: тактирование остановлено. Нажмите «Сброс».'); updateAll(); return; }
    if (r.halted) {
      stopAuto();
      showToast('HLT: процессор остановлен. Для продолжения — «Сброс».', 3600);
    }
    updateAll();
  }

  function doReset(silent) {
    stopAuto();
    K.resetState(st);
    romDirty = false;
    renderActiveSheet({ fit: false });
    updateAll();
    if (!silent) showToast('Сброс: PC = 0, T = 0 · ПЗУ и ОЗУ сценария восстановлены');
  }

  function updateProgramInfo() {
    const p = currentProgram();
    $$('#progTabs .prog-tab').forEach(b => {
      const on = b.dataset.program === p.id;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    $('#progBrief').textContent = p.brief;
  }

  function selectProgram(id) {
    if (!K.PROGRAM_BY_ID[id]) return;
    stopAuto();
    K.loadProgram(st, id);
    romDirty = false;
    if ($('#bomProgram') && Array.from($('#bomProgram').options).some(o => o.value === id)) {
      $('#bomProgram').value = id;
      renderBOM(id);
    }
    renderActiveSheet({ fit: false });
    updateAll();
  }

  function buildProgramTabs() {
    const host = $('#progTabs');
    host.innerHTML = K.VISIBLE_PROGRAMS.map(p =>
      `<button class="prog-tab" type="button" role="tab" data-program="${p.id}" aria-selected="false"><b>${escHtml(p.name)}</b><small>${escHtml(p.tag)}</small></button>`
    ).join('');
    host.addEventListener('click', (e) => {
      const b = e.target.closest('[data-program]');
      if (b) selectProgram(b.dataset.program);
    });
  }

  function buildRamGrid() {
    const host = $('#ramGrid');
    host.innerHTML = Array.from({ length: 8 }, (_, i) =>
      `<button class="ram-bit" type="button" data-ram="${i}" title="RAM[${i}] — переключить бит">0</button>`
    ).join('');
    host.addEventListener('click', (e) => {
      const b = e.target.closest('[data-ram]');
      if (!b) return;
      if (autoTimer) stopAuto();
      const i = parseInt(b.dataset.ram, 10);
      st.ram[i] = (st.ram[i] & 1) ^ 1;
      updateAll();
    });
  }

  function buildRomEditor() {
    const host = $('#romEditor');
    let html = '';
    for (let row = 0; row < 16; row++) {
      html += `<div class="rom-row" data-rom-row="${row}">
        <span class="rom-row__addr">${K.hex(row, 1)}</span>`;
      for (let col = 0; col < 8; col++) {
        const bit = 7 - col;
        html += `<button class="rom-bit" type="button" data-row="${row}" data-bit="${bit}" aria-label="Слово ${row}, бит ${bit}">0</button>`;
      }
      html += `<span class="rom-row__hex" data-rom-hex="${row}">00</span><span class="rom-row__asm" data-rom-asm="${row}">CLC</span></div>`;
    }
    host.innerHTML = html;
    host.addEventListener('click', (e) => {
      const b = e.target.closest('[data-row][data-bit]');
      if (!b) return;
      if (autoTimer) stopAuto();
      const row = parseInt(b.dataset.row, 10), bit = parseInt(b.dataset.bit, 10);
      st.rom[row] = (st.rom[row] & 0xFF) ^ (1 << bit);
      romDirty = true;
      renderActiveSheet({ fit: false });
      updateAll();
    });
  }

  function updateRomEditor() {
    $$('#romEditor .rom-bit').forEach(b => {
      const row = parseInt(b.dataset.row, 10), bit = parseInt(b.dataset.bit, 10);
      const v = (st.rom[row] >> bit) & 1;
      b.textContent = String(v);
      b.classList.toggle('is-1', v === 1);
    });
    const curRow = K.currentSourceLine(st);
    for (let row = 0; row < 16; row++) {
      const r = $('#romEditor [data-rom-row="' + row + '"]');
      if (r) r.classList.toggle('is-active', row === curRow);
      const hx = $('#romEditor [data-rom-hex="' + row + '"]');
      const as = $('#romEditor [data-rom-asm="' + row + '"]');
      if (hx) hx.textContent = K.hex(st.rom[row] & 255, 2);
      if (as) as.textContent = K.disasm(st.rom[row] & 255);
    }
    const p = currentProgram();
    $('#romBadge').textContent = romDirty ? 'ПЗУ изменено вручную' : 'программа «' + p.name + '»';
    const note = $('#romDirtyNote');
    note.textContent = romDirty ? 'ПЗУ отличается от исходной программы — «Вернуть» восстановит' : 'ПЗУ совпадает с программой';
    note.classList.toggle('is-dirty', romDirty);
  }

  function updateListing() {
    const curRow = K.currentSourceLine(st);
    const rows = [];
    for (let i = 0; i < 16; i++) {
      const byte = st.rom[i] & 255;
      let cls = '';
      if (i === curRow && st.halted) cls = 'is-halted';
      else if (i === curRow) cls = 'is-active';
      rows.push(`<tr class="${cls}"><td>${K.hex(i, 1)}</td><td>${K.hex(byte, 2)}</td><td class="mnem">${escHtml(K.disasm(byte))}</td><td>${K.bin(byte, 8)}</td></tr>`);
    }
    $('#listingBody').innerHTML = rows.join('');
    $('#listingBadge').textContent = '16 слов' + (romDirty ? ' · изменено' : '');
  }

  function updateStatePanel() {
    const pc = st.pc & 15, ir = st.ir & 255;
    const phase = $('#phaseBanner');
    phase.classList.toggle('is-exec', !st.halted && st.t === 1);
    phase.classList.toggle('is-halt', st.halted);
    $('#phaseTitle').textContent = K.phaseTitle(st);
    $('#cycleCount').textContent = 'циклов: ' + st.cycles;
    $('#regPc').textContent = '0x' + K.hex(pc, 1);
    $('#regPcBin').textContent = K.bin(pc, 4);
    $('#regIr').textContent = '0x' + K.hex(ir, 2);
    $('#regIrBin').textContent = K.bin(ir, 8).replace(/(....)(....)/, '$1 $2');
    $('#regA').textContent = String(st.a);
    $('#regC').textContent = String(st.c);
    const src = K.currentSourceLine(st);
    const fetchMode = st.t === 0 && !st.halted;
    const shown = fetchMode ? (st.rom[src] & 255) : ir;
    $('#curIns').textContent = K.disasm(shown);
    $('#curAddr').textContent = 'адрес ' + src + ' · ' + (st.halted ? 'останов' : (fetchMode ? 'выборка' : 'исполнение'));
    $('#eventLine').textContent = st.lastEvent;
    $('#inValue').textContent = String(st.in);
    $('#inToggle').classList.toggle('is-on', st.in === 1);
    $('#inToggle').setAttribute('aria-pressed', st.in === 1 ? 'true' : 'false');
    $('#outValue').textContent = String(st.out);
    $('#ledBig').classList.toggle('is-on', st.out === 1);
    $$('#ramGrid .ram-bit').forEach(b => {
      const i = parseInt(b.dataset.ram, 10);
      const v = st.ram[i] & 1;
      b.textContent = String(v);
      b.classList.toggle('is-1', v === 1);
    });
  }

  function updateHero() {
    const short = (st.halted ? 'останов' : (st.t === 0 ? 'выборка' : 'исполнение'));
    $$('[data-hero-live="phase"]').forEach(el => { el.textContent = 'T=' + st.t + ' · ' + short; });
    $$('[data-hero-live="phaseShort"]').forEach(el => { el.textContent = 'T=' + st.t + ' · ' + short; });
    $$('[data-hero-live="pc"]').forEach(el => { el.textContent = '0x' + K.hex(st.pc & 15, 1); });
    $$('[data-hero-live="ir"]').forEach(el => { el.textContent = K.hex(st.ir, 2) + ' · ' + K.disasm(st.ir); });
    $$('[data-hero-live="ac"]').forEach(el => { el.textContent = st.a + ' / ' + st.c; });
    $$('[data-hero-live="out"]').forEach(el => { el.textContent = String(st.out); });
    $$('[data-led="hero"]').forEach(el => el.classList.toggle('is-on', st.out === 1));
  }

  function drawScope() {
    const host = $('#scopeHost');
    if (!host) return;
    const W = 760, H = 236, x0 = 58, x1 = 742, top = 14, bottom = 214;
    const maxSamples = 60;
    const samples = st.history.slice(-maxSamples);
    const n = samples.length;
    const colW = (x1 - x0) / Math.max(1, n - 1);
    const sigs = [
      { key: 't', label: 'T', color: '#ffb000' },
      { key: 'a', label: 'A', color: '#5ec8e5' },
      { key: 'c', label: 'C', color: '#ff7a45' },
      { key: 'out', label: 'OUT', color: '#38c793' },
      { key: 'halted', label: 'HLT', color: '#ff6b5e' }
    ];
    const rowH = (bottom - top) / sigs.length;
    let out = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Осциллограмма сигналов T, A, C, OUT, HLT">`;
    out += `<rect x="0" y="0" width="${W}" height="${H}" fill="#07131c"/>`;
    // вертикальная сетка по колонкам (каждый такт)
    const gridEvery = n > 16 ? 4 : 1;
    for (let i = 0; i < n; i += gridEvery) {
      const x = x0 + i * colW;
      out += `<line x1="${x}" y1="${top}" x2="${x}" y2="${bottom}" stroke="#173549" stroke-width="1"/>`;
    }
    for (let r = 0; r <= sigs.length; r++) {
      const y = top + r * rowH;
      out += `<line x1="${x0}" y1="${y}" x2="${x1}" y2="${y}" stroke="#12293a" stroke-width="1"/>`;
    }
    let firstCycle = Math.max(0, st.cycles - (n - 1));
    sigs.forEach((sig, r) => {
      const cy = top + (r + 0.5) * rowH;
      const hi = cy - rowH * 0.3, lo = cy + rowH * 0.3;
      out += `<text x="14" y="${cy + 4}" fill="${sig.color}" font-family="JetBrains Mono, monospace" font-size="12" font-weight="700">${sig.label}</text>`;
      let d = '';
      let prev = samples[0][sig.key] ? 1 : 0;
      d += `M ${x0} ${prev ? hi : lo}`;
      for (let i = 0; i < n; i++) {
        const v = samples[i][sig.key] ? 1 : 0;
        const xa = x0 + i * colW;
        if (i > 0 && v !== prev) d += ` L ${xa} ${prev ? hi : lo} L ${xa} ${v ? hi : lo}`;
        const xb = i === n - 1 ? x1 : xa + colW;
        d += ` L ${xb} ${v ? hi : lo}`;
        prev = v;
      }
      out += `<path d="${d}" fill="none" stroke="${sig.color}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>`;
      const lastV = samples[n - 1][sig.key] ? 1 : 0;
      out += `<circle cx="${x1}" cy="${lastV ? hi : lo}" r="3.4" fill="${sig.color}"/>`;
    });
    out += `<text x="${x0}" y="${H - 5}" fill="#54758b" font-family="JetBrains Mono, monospace" font-size="9.5">такты ${firstCycle}…${st.cycles} · ${n} отсчётов · окно до ${maxSamples} фронтов</text>`;
    out += `</svg>`;
    host.innerHTML = out;
    $('#scopeBadge').textContent = st.cycles + ' тактов';
  }

  function updateAll() {
    applyLive();
    updateHero();
    updateProgramInfo();
    updateStatePanel();
    updateListing();
    updateRomEditor();
    drawScope();
    updateAutoButtons();
  }

  function initSimulator() {
    buildProgramTabs();
    buildRamGrid();
    buildRomEditor();
    $('#simStepBtn').addEventListener('click', doStep);
    $('#schStepBtn').addEventListener('click', doStep);
    $('#simAutoBtn').addEventListener('click', toggleAuto);
    $('#schAutoBtn').addEventListener('click', toggleAuto);
    $('#simResetBtn').addEventListener('click', () => doReset(false));
    $('#schResetBtn').addEventListener('click', () => doReset(false));
    $('#romReloadBtn').addEventListener('click', () => doReset(false));
    $('#inToggle').addEventListener('click', () => {
      st.in = (st.in & 1) ^ 1;
      updateAll();
    });
    $('#simSpeed').addEventListener('input', (e) => {
      autoHz = Math.max(0.5, Math.min(20, parseFloat(e.target.value) || 4));
      $('#simSpeedOut').textContent = fmt1(autoHz) + ' Гц';
      if (autoTimer) { stopAuto(); startAuto(); }
    });
    $('#simSpeedOut').textContent = fmt1(autoHz) + ' Гц';
  }

  /* ------------------------------------------------------------------ */
  /*  BOM                                                                */
  /* ------------------------------------------------------------------ */
  function buildBomSelect() {
    const sel = $('#bomProgram');
    const ids = K.VISIBLE_PROGRAMS.map(p => [p.id, p.name + ' · ' + p.tag]);
    K.PROGRAMS.filter(p => p.hidden).forEach(p => ids.push([p.id, p.name + ' · служебная для железа']));
    sel.innerHTML = ids.map(x => `<option value="${x[0]}">${escHtml(x[1])}</option>`).join('');
    sel.value = 'blink';
    sel.addEventListener('change', () => renderBOM(sel.value));
  }

  function renderBOM(programId) {
    const id = K.PROGRAM_BY_ID[programId] ? programId : 'blink';
    const bom = K.computeBOM(id);
    const s = bom.summary;
    $('#bomSummary').innerHTML = [
      ['Вентилей', s.gates, ''], ['2N7000 всего', s.fets + 1, 'accent'], ['Резисторов 4,7к', s.resistors, ''],
      ['Диодов 1N4148', s.diodes, 'accent'], ['100 нФ', s.decoupling, ''], ['Пик тока', fmt2(s.peakCurrentmA / 1000) + ' А', '']
    ].map(x => `<span class="bom-chip ${x[2] ? 'bom-chip--' + x[2] : ''}"><b>${x[1]}</b>${x[0]}</span>`).join('');
    const rows = [];
    let lastGroup = null;
    bom.rows.forEach(r => {
      const changed = r.group === 'ПЗУ' && /Диод/.test(r.name) ? ' is-changed' : '';
      rows.push(`<tr class="${changed}"><td>${escHtml(r.group)}</td><td>${escHtml(r.name)}</td><td>${escHtml(r.pkg)}</td><td>${r.qty}</td><td>${escHtml(r.note)}</td></tr>`);
    });
    $('#bomTableBody').innerHTML = rows.join('');
    const sel = $('#bomProgram');
    if (sel && sel.value !== id) sel.value = id;
  }

  function downloadBomCsv() {
    const id = $('#bomProgram').value || 'blink';
    const bom = K.computeBOM(id);
    const csvEsc = (v) => {
      const t = String(v);
      return /[";\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
    };
    const lines = [];
    lines.push(['Группа', 'Позиция', 'Корпус', 'Кол-во', 'Примечание'].map(csvEsc).join(';'));
    bom.rows.forEach(r => lines.push([r.group, r.name, r.pkg, r.qty, r.note].map(csvEsc).join(';')));
    lines.push('');
    lines.push(['ИТОГО', 'Вентилей NAND-экв.', '', bom.summary.gates, '2N7000 в логике: ' + bom.summary.fets + ' + 1 драйвер LED'].map(csvEsc).join(';'));
    lines.push(['ИТОГО', 'Пиковый ток, А', '', fmt2(bom.summary.peakCurrentmA / 1000), 'при +5 В'].map(csvEsc).join(';'));
    const blob = new Blob(['\uFEFF' + lines.join('\r\n') + '\r\n'], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'kub-1-bom-' + id + '.csv';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    showToast('BOM для «' + bom.program.name + '» сохранён в CSV');
  }

  /* ------------------------------------------------------------------ */
  /*  Полный список покупок                                              */
  /* ------------------------------------------------------------------ */
  const SHOP_KEY = 'kub1-shopping-checked-v1';
  let shopChecked = new Set();
  function loadShopChecked() {
    try {
      const raw = window.localStorage.getItem(SHOP_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      shopChecked = new Set(Array.isArray(arr) ? arr : []);
    } catch (e) { shopChecked = new Set(); }
  }
  function saveShopChecked() {
    try { window.localStorage.setItem(SHOP_KEY, JSON.stringify(Array.from(shopChecked))); } catch (e) {}
  }
  function updateShopProgress() {
    const data = K.shoppingList();
    const done = data.groups.reduce((acc, g) => acc + g.items.filter(it => shopChecked.has(it.id)).length, 0);
    const el = $('#shopBoughtCount');
    if (el) el.textContent = String(done);
    const meter = $('#shopMeter');
    if (meter) meter.style.width = Math.round(done / data.positions * 100) + '%';
  }
  function renderShoppingList() {
    const host = $('#shopTableBody');
    if (!host) return;
    const data = K.shoppingList();
    const sum = $('#shopSummary');
    if (sum) {
      sum.innerHTML = [
        ['43', 'позиции в списке', 'dark'], ['29', 'обязательных', 'dark'], ['1 100', '2N7000 с запасом', 'accent'],
        ['670', 'резисторов', ''], ['100', 'диодов 1N4148', ''], ['163', 'конденсатора', '']
      ].map(x => `<span class="bom-chip ${x[2] ? 'bom-chip--' + x[2] : ''}"><b>${x[0]}</b>${x[1]}</span>`).join('');
    }
    let html = '';
    data.groups.forEach(gr => {
      html += `<tr class="shop-group"><td colspan="5"><div class="shop-group__title">${escHtml(gr.title)}<span>${gr.items.length} поз.</span></div><div class="shop-group__note">${escHtml(gr.note)}</div></td></tr>`;
      gr.items.forEach(it => {
        const checked = shopChecked.has(it.id);
        html += `<tr class="shop-item${checked ? ' is-bought' : ''}" data-shop-row="${it.id}">
          <td class="shop-check-cell"><input class="shop-check" type="checkbox" data-shop-id="${it.id}" ${checked ? 'checked' : ''} aria-label="Куплено: ${escHtml(it.name)}"></td>
          <td><div class="shop-item__name">${escHtml(it.name)}<span class="shop-badge ${it.must ? 'shop-badge--must' : ''}">${it.must ? 'обязательно' : 'опционально'}</span></div><span class="shop-item__spec">${escHtml(it.spec)}</span></td>
          <td>${escHtml(it.need)}</td>
          <td>${escHtml(it.buy)}</td>
          <td>${escHtml(it.use)}</td>
        </tr>`;
      });
    });
    host.innerHTML = html;
    const total = $('#shopTotalCount');
    if (total) total.textContent = String(data.positions);
    updateShopProgress();
  }
  function initShopping() {
    loadShopChecked();
    renderShoppingList();
    const host = $('#shopTableBody');
    if (host) {
      host.addEventListener('change', (e) => {
        const cb = e.target.closest('.shop-check');
        if (!cb) return;
        const id = cb.getAttribute('data-shop-id');
        if (cb.checked) shopChecked.add(id); else shopChecked.delete(id);
        saveShopChecked();
        const row = host.querySelector('[data-shop-row="' + id + '"]');
        if (row) row.classList.toggle('is-bought', cb.checked);
        updateShopProgress();
      });
    }
    const reset = $('#shopResetBtn');
    if (reset) reset.addEventListener('click', () => {
      shopChecked.clear();
      saveShopChecked();
      $$('#shopTableBody .shop-check').forEach(cb => { cb.checked = false; });
      $$('#shopTableBody .shop-item').forEach(r => r.classList.remove('is-bought'));
      updateShopProgress();
      showToast('Галочки в списке покупок сброшены');
    });
  }

  /* ------------------------------------------------------------------ */
  /*  Навигация, клавиатура, запуск                                      */
  /* ------------------------------------------------------------------ */
  function initNav() {
    const links = $$('.nav a[data-nav]');
    const sections = ['schematic', 'simulator', 'isa', 'build', 'files'].map(id => document.getElementById(id));
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((entries) => {
        entries.forEach(ent => {
          if (!ent.isIntersecting) return;
          const id = ent.target.id;
          links.forEach(a => a.classList.toggle('is-active', a.dataset.nav === id));
        });
      }, { rootMargin: '-35% 0px -58% 0px', threshold: 0 });
      sections.forEach(sec => { if (sec) io.observe(sec); });
    }
  }

  function initKeyboard() {
    document.addEventListener('keydown', (e) => {
      const t = e.target;
      if (e.key === 'Escape' && $('#canvasWrap').classList.contains('is-expanded')) { toggleExpanded(false); return; }
      const inField = t && t.closest && t.closest('input, select, textarea, [contenteditable="true"], .rom-bit, .ram-bit, .prog-tab');
      if (inField) return;
      if (e.code === 'Space') {
        e.preventDefault();
        if (e.shiftKey) toggleAuto(); else doStep();
      } else if ((e.key === 'r' || e.key === 'R' || e.key === 'к' || e.key === 'К') && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        doReset(false);
      }
    });
  }

  function init() {
    fillStats();
    buildTabs();
    buildModuleCards();
    buildGateTable();
    buildModuleTable();
    buildIsaTable();
    buildProgramCards();
    buildFileList();
    buildBomSelect();
    initShopping();
    initSchematic();
    initSimulator();
    initNav();
    initKeyboard();
    $('#bomCsvBtn').addEventListener('click', downloadBomCsv);
    // прямые ссылки из руководства: ?sheet=rom и ?program=adder4
    const params = new URLSearchParams(window.location.search);
    const qProgram = params.get('program');
    const qSheet = params.get('sheet');
    if (qProgram && K.PROGRAM_BY_ID[qProgram] && !K.PROGRAM_BY_ID[qProgram].hidden) {
      K.loadProgram(st, qProgram);
      romDirty = false;
    }
    if (qSheet && S.INFO[qSheet]) activeSheet = qSheet;
    renderBOM(st.programId || 'blink');
    renderActiveSheet({ fit: true });
    updateAll();
    // если страница открыта с #simulator и т.п. — размеры уже доступны; пересчитаем fit после шрифтов
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => { if (!dragActiveFlag()) fitView(); });
    }
    window.addEventListener('load', () => { setTimeout(fitView, 60); });
  }
  function dragActiveFlag() { return $('#canvasWrap').classList.contains('is-dragging'); }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
