/* КУБ-1 · листы принципиальной схемы. Каждый лист строится из примитивов KUB_KIT. */
(function (global) {
  'use strict';
  const KIT = global.KUB_KIT;
  const C = KIT.C;
  const W = KIT.W, H = KIT.H;
  const K = global.KUB;

  const BITS = { 0: '0', 1: '1' };

  function liveDefaults(ctx) {
    const st = ctx.state;
    const rom = ctx.rom;
    const nv = ctx.nv;
    const pc = st.pc & 15;
    const ir = st.ir & 255;
    const word = rom[pc] & 255;
    const phase = st.halted ? 'HLT · ОСТАНОВ' : (st.t === 0 ? 'T=0 · ВЫБОРКА' : 'T=1 · ИСПОЛНЕНИЕ');
    const phaseShort = st.halted ? 'останов' : (st.t === 0 ? 'выборка' : 'исполнение');
    return {
      phaseFull: phase,
      phaseShort: phaseShort,
      tbit: 'T = ' + st.t,
      hlt: 'HLT = ' + nv.HLT,
      clkState: nv.HLT ? 'строб снят' : 'строб открыт',
      pc: 'PC = ' + K.hex(pc, 1),
      ir: 'IR ' + K.hex(ir, 2) + ' · ' + K.disasm(ir),
      romText: '→ ' + K.hex(word, 2) + ' · ' + K.disasm(word),
      aBig: 'A = ' + st.a,
      cBig: 'C = ' + st.c,
      aluF: 'F = ' + nv.ALU_F,
      carryOut: 'CARRY = ' + nv.CARRY,
      out: 'OUT = ' + st.out,
      in: 'IN = ' + st.in
    };
  }

  /* Перенос длинного текста по словам внутри панели; возвращает y следующей строки */
  function para(s, x, y, text, opts) {
    opts = opts || {};
    const maxChars = opts.chars || 42;
    const lh = opts.lh || 18;
    const cls = opts.cls || 'lbl';
    const size = opts.size || 11.5;
    const words = String(text).split(/\s+/);
    let line = '';
    const lines = [];
    words.forEach(function (w) {
      if ((line + ' ' + w).trim().length > maxChars) { lines.push(line); line = w; }
      else line = (line ? line + ' ' : '') + w;
    });
    if (line) lines.push(line);
    lines.forEach(function (ln, i) { s.text(x, y + i * lh, ln, { cls: cls, size: size }); });
    return y + lines.length * lh;
  }

  /* ================================================================== */
  /*  ЛИСТ 01 · ОБЩАЯ СХЕМА                                             */
  /* ================================================================== */
  function buildOverview(meta, ctx) {
    const s = new KIT.Sheet(meta);
    const L = liveDefaults(ctx);
    const X = { left: 60, col1: 312, mid: 585, col3: 870, ctrl: 1145 };

    /* --- блоки верхнего ряда --- */
    // Такт / сброс
    const clk = s.block(60, 95, 155, 160, {
      title: 'ТАКТ / СБРОС', sub: 'внешние цепи, 5 В', accent: C.orange, sheet: 'clock', titleSize: 14
    });
    s.wire([[78, 190], [92, 190], [92, 174], [108, 174], [108, 206], [124, 206], [124, 190], [142, 190], [142, 174], [158, 174], [158, 206], [176, 206], [176, 190], [198, 190]], null, { cls: 'clock' });
    s.text(82, 236, 'CLK 0…10 Гц · RST', { cls: 'lbl-dim', size: 10.5 });

    // PC
    s.block(312, 95, 188, 186, {
      title: 'PC · СЧЁТЧИК', sub: '4 бита · адреса 0…15', accent: C.cyan, sheet: 'pc', titleSize: 15,
      pins: [
        { side: 'left', name: 'PC_INC', y: 84, net: 'PC_INC', stub: 14 },
        { side: 'left', name: 'PC_LOAD', y: 112, net: 'PC_LOAD', stub: 14 },
        { side: 'left', name: 'OPR[3:0]', y: 140, stub: 0 },
        { side: 'right', name: 'PC[3:0]', y: 92, stub: 0 }
      ]
    });
    s.flag(294, 179, 'PC_INC', { align: 'right', net: 'PC_INC', size: 13 });
    s.flag(294, 207, 'PC_LOAD', { align: 'right', net: 'PC_LOAD', size: 13 });
    s.flag(294, 235, 'OPR[3:0]', { align: 'right', net: null, size: 13 });
    s.text(500 - 2, 263, L.pc, { cls: 'live', size: 15, anchor: 'end', live: 'pc' });

    // ПЗУ
    s.block(585, 95, 210, 186, {
      title: 'ПЗУ 16×8', sub: 'диодная матрица · 16 слов', accent: C.amber, sheet: 'rom', titleSize: 16,
      pins: [
        { side: 'left', name: 'PC[3:0]', y: 92, stub: 0 },
        { side: 'right', name: 'D[7:0]', y: 92, stub: 0 }
      ]
    });
    s.text(585 + 20, 263, L.romText, { cls: 'live', size: 13.5, live: 'romText' });

    // IR
    s.block(870, 95, 200, 186, {
      title: 'IR · КОМАНДА', sub: '8 бит: OP[3:0] + OPR[3:0]', accent: C.amber, sheet: 'ir', titleSize: 15,
      pins: [
        { side: 'left', name: 'D[7:0]', y: 92, stub: 0 },
        { side: 'right', name: 'OP[3:0]', y: 92, stub: 0 }
      ]
    });
    s.text(1070 - 14, 250, L.ir, { cls: 'live', size: 13.5, anchor: 'end', live: 'ir' });

    // УУ
    s.block(1145, 95, 290, 485, {
      title: 'УУ · УПРАВЛЕНИЕ', sub: 'дешифратор 4→16 · комбинационная логика', accent: C.orange, sheet: 'control', titleSize: 15.5,
      pins: [
        { side: 'left', name: 'OP[3:0]', y: 92, stub: 0 },
        { side: 'left', name: 'T', y: 126, net: 'T', stub: 14 },
        { side: 'left', name: 'A', y: 156, net: 'A', stub: 14 },
        { side: 'left', name: 'C', y: 184, net: 'C', stub: 14 }
      ]
    });
    s.flag(1145 - 14 - 4, 95 + 126, 'T', { align: 'right', net: 'T', size: 13 });
    s.flag(1145 - 14 - 4, 95 + 156, 'A', { align: 'right', net: 'A', size: 13 });
    s.flag(1145 - 14 - 4, 95 + 184, 'C', { align: 'right', net: 'C', size: 13 });
    s.wire([[1262, 350], [1422, 350]], null, { cls: 'ghost' });
    s.text(1158, 384, 'ВЫХОДНЫЕ СТРОБЫ (T = 1)', { cls: 'panel-title', size: 11 });
    const strobes1 = ['PC_LOAD', 'S_ALU', 'S_ADD', 'S_OUT', 'RAM_WE', 'HLT'];
    const strobes2 = ['S_IMM', 'S_LDA', 'S_LDC', 'S_IN', 'S_CLC'];
    strobes1.forEach(function (nm, i) { s.text(1158, 412 + i * 24, nm, { cls: 'lbl-amber', size: 12.5 }); });
    strobes2.forEach(function (nm, i) { s.text(1302, 412 + i * 24, nm, { cls: 'lbl-amber', size: 12.5 }); });
    s.wire([[1158, 536], [1422, 536]], null, { cls: 'ghost' });
    s.text(1158, 548, 'в фазе выборки все стробы = 0;', { cls: 'lbl-dim', size: 11 });
    s.text(1158, 565, 'HLT снимает строб CLK_CPU.', { cls: 'lbl-dim', size: 11 });
    // live-дисплей внутри УУ
    s.text(1274, 184, 'ТЕКУЩАЯ ФАЗА', { cls: 'lbl-dim', size: 10, ls: 0.7 });
    s.text(1274, 214, L.tbit, { cls: 'xlive', size: 22, live: 'tbit' });
    s.text(1274, 238, L.phaseShort, { cls: 'lbl-amber', size: 12, live: 'phaseShort' });
    s.wire([[1274, 254], [1422, 254]], null, { cls: 'ghost' });
    s.text(1274, 278, 'КОМАНДА В IR', { cls: 'lbl-dim', size: 10, ls: 0.7 });
    s.text(1274, 302, L.ir, { cls: 'live', size: 12.5, live: 'ir' });
    s.text(1274, 324, 'ПЗУ[PC]: ' + L.romText, { cls: 'lbl-dim', size: 10.5 });

    // --- часовой блок (фаза T) ---
    s.block(60, 300, 155, 250, {
      title: 'ФАЗА T · HLT', sub: 'строб CLK_CPU', accent: C.orange, sheet: 'clock', titleSize: 14.5,
      pins: [{ side: 'right', name: 'T', y: 86, net: 'T', stub: 4 }]
    });
    s.flag(220, 386, 'T', { align: 'left', net: 'T', size: 13 });
    s.text(80, 394, L.tbit, { cls: 'xlive', size: 25, live: 'tbit' });
    s.text(80, 420, L.phaseShort, { cls: 'lbl-amber', size: 13, live: 'phaseShort' });
    s.wire([[78, 438], [197, 438]], null, { cls: 'ghost' });
    s.text(80, 462, L.hlt, { cls: 'lbl', size: 13.5, live: 'hlt' });
    s.text(80, 484, 'CLK_CPU: ' + L.clkState, { cls: 'lbl-green', size: 12, live: 'clkState' });
    s.text(80, 512, '1 такт = 1 фаза', { cls: 'lbl-dim', size: 11 });
    s.text(80, 530, 'команда = 2 такта', { cls: 'lbl-dim', size: 11 });
    // соединения CLK/RST → часовой блок
    s.wire([[98, 255], [98, 300]], 'CLK', { cls: 'clock' });
    s.wire([[166, 255], [166, 300]], 'RST', {});
    s.text(104, 282, 'CLK', { cls: 'lbl-dim', size: 11 });
    s.text(172, 282, 'RST', { cls: 'lbl-dim', size: 11 });

    /* --- тракт данных --- */
    const ram = s.block(312, 365, 188, 235, {
      title: 'ОЗУ 8×1', sub: '8 защёлок · адрес 3 бита', accent: C.green, sheet: 'ram', titleSize: 16,
      pins: [
        { side: 'left', name: 'RAM_WE', y: 92, net: 'RAM_WE', stub: 14 },
        { side: 'left', name: 'D = A', y: 122, net: 'A', stub: 14 },
        { side: 'right', name: 'RAM_Q', y: 112, net: 'RAM_Q', stub: 6 }
      ]
    });
    s.flag(312 - 14 - 4, 365 + 92, 'RAM_WE', { align: 'right', net: 'RAM_WE', size: 13 });
    s.flag(312 - 14 - 4, 365 + 122, 'A', { align: 'right', net: 'A', size: 13 });
    // мини-регистр ОЗУ
    for (let i = 0; i < 8; i++) {
      const bx = 326 + i * 20, by = 520;
      const val = ctx.state.ram[i] & 1;
      s.raw('<rect x="' + bx + '" y="' + by + '" width="17" height="28" rx="2" fill="' + (val ? '#3a2b0c' : '#0d2232') + '" stroke="' + (val ? '#ffb000' : '#45697f') + '" stroke-width="1.4" class="ram-cell" data-ram-cell="' + i + '"/>');
      s.text(bx + 8.5, by + 19, String(val), { cls: val ? 'xlive' : 'lbl-dim', size: 12, anchor: 'middle', live: 'ramBit' });
    }
    s.text(326, 570, 'RAM[0…7] · адрес = OPR[2:0]', { cls: 'lbl-dim', size: 10.5 });

    const alu = s.block(585, 390, 205, 190, {
      title: 'АЛУ · 1 БИТ', sub: 'AND · OR · XOR · NOT · сумматор', accent: C.blue, sheet: 'datapath', titleSize: 15.5,
      pins: [
        { side: 'left', name: 'A', y: 52, net: 'A', stub: 10 },
        { side: 'left', name: 'M', y: 87, net: 'RAM_Q', stub: 10 },
        { side: 'left', name: 'C', y: 146, net: 'C', stub: 10 },
        { side: 'right', name: 'F', y: 60, net: 'ALU_F', stub: 10 },
        { side: 'right', name: 'CARRY', y: 130, net: 'CARRY', stub: 10 }
      ]
    });
    s.flag(585 - 10 - 4, 390 + 52, 'A', { align: 'right', net: 'A', size: 13 });
    s.flag(585 - 10 - 4, 390 + 146, 'C', { align: 'right', net: 'C', size: 13 });
    // RAM_Q: флаг над проводом
    s.wire([[500, 477], [575, 477]], 'RAM_Q', {});
    s.flag(542, 456, 'RAM_Q', { align: 'center', net: 'RAM_Q', size: 13 });
    // ALU → A (F) и → C (CARRY)
    s.wire([[790, 450], [815, 450], [815, 392], [860, 392]], 'ALU_F', {});
    s.text(816, 472, 'F', { cls: 'lbl-amber', size: 12, anchor: 'middle' });
    // Для C вывод CARRY идёт в блок C (внутри — MUX и DFFR)
    s.wire([[790, 520], [812, 520], [812, 528], [860, 528]], 'CARRY', {});
    s.text(812, 508, 'CARRY', { cls: 'lbl-amber', size: 11, anchor: 'middle' });
    s.text(627, 486, L.aluF, { cls: 'live', size: 12.5, live: 'aluF' });
    s.text(627, 506, L.carryOut, { cls: 'live', size: 12.5, live: 'carryOut' });

    // A
    s.block(870, 330, 200, 115, {
      title: 'A · АККУМУЛЯТОР', sub: '1 бит · входной MUX', accent: C.blue, sheet: 'datapath', titleSize: 14,
      pins: [
        { side: 'left', name: 'ALU_F', y: 62, net: 'ALU_F', stub: 2 },
        { side: 'right', name: 'A', y: 62, net: 'A', stub: 12 }
      ]
    });
    s.flag(870 + 200 + 12 + 4, 330 + 62, 'A', { align: 'left', net: 'A', size: 13 });
    s.text(1084, 410, L.aBig, { cls: 'xlive', size: 21, anchor: 'end', live: 'aBig' });
    s.text(886, 434, 'D_A ← ALU_F / #b / RAM / C / IN', { cls: 'lbl-dim', size: 9.5 });

    // C
    s.block(870, 470, 200, 100, {
      title: 'C · ПЕРЕНОС', sub: 'флаг переноса', accent: C.blue, sheet: 'datapath', titleSize: 14.5,
      pins: [
        { side: 'left', name: 'CARRY', y: 58, net: 'CARRY', stub: 2 },
        { side: 'right', name: 'C', y: 58, net: 'C', stub: 12 }
      ]
    });
    s.flag(870 + 200 + 12 + 4, 470 + 58, 'C', { align: 'left', net: 'C', size: 13 });
    s.text(1086, 470 + 88, L.cBig, { cls: 'xlive', size: 21, anchor: 'end', live: 'cBig' });

    // OUT
    s.block(870, 610, 200, 115, {
      title: 'OUT · СВЕТОДИОД', sub: '1 бит · защёлка выхода', accent: C.green, sheet: 'ram', titleSize: 14,
      pins: [
        { side: 'left', name: 'D_OUT', y: 64, net: 'D_OUT', stub: 12 }
      ]
    });
    s.flag(870 - 12 - 4, 610 + 64, 'D_OUT', { align: 'right', net: 'D_OUT', size: 13 });
    s.raw('<circle cx="' + 962 + '" cy="' + 686 + '" r="13" class="live-dot' + (ctx.state.out ? ' on' : '') + '" data-led="out"/>');
    s.text(985, 692, 'LED', { cls: 'lbl-dim', size: 11 });
    s.text(962, 716, L.out, { cls: 'live', size: 12.5, anchor: 'middle', live: 'out' });

    // IN
    s.block(60, 610, 155, 115, {
      title: 'IN · КНОПКА', sub: 'вход 1 бит', accent: C.green, sheet: 'ram', titleSize: 15,
      pins: [{ side: 'right', name: 'IN', y: 64, net: 'IN', stub: 14 }]
    });
    s.flag(60 + 155 + 14 + 4, 610 + 64, 'IN', { align: 'left', net: 'IN', size: 13 });
    // кнопка
    s.wire([[90, 694], [112, 694]], null, { cls: 'thin' });
    s.wire([[150, 694], [176, 694]], null, { cls: 'thin' });
    s.wire([[116, 684], [146, 684]], null, {});
    s.wire([[131, 684], [131, 674]], null, {});
    s.wire([[131, 668], [131, 656]], null, {});
    s.text(80, 716, L.in, { cls: 'live', size: 12.5, live: 'in' });

    /* --- информационные панели внизу --- */
    s.panel(60, 775, 770, 140, 'КАК ЧИТАТЬ ОБЩУЮ СХЕМУ');
    const readLines = [
      '• 1 бит данных: провода A, RAM_Q, ALU_F, C, OUT, IN переносят ровно один разряд.',
      '• Команда идёт 2 такта: T=0 — выборка (IR ← ПЗУ[PC], PC ← PC+1), T=1 — исполнение.',
      '• УУ выдаёт стробы только в фазе T=1; в выборке все они равны 0, регистры хранят значения.',
      '• ПЗУ 16×8 (диодная матрица) и ОЗУ 8×1 разделены: это гарвардская архитектура.',
      '• Нажмите на блок в интерактиве — откроется его схема на вентилях.'
    ];
    readLines.forEach(function (ln, i) { s.text(76, 834 + i * 18, ln, { cls: i === 4 ? 'lbl-amber' : 'lbl', size: 11.6 }); });

    s.panel(860, 775, 575, 140, 'ФОРМАТ КОМАНДЫ · 8 БИТ');
    // битовое поле
    const bx = 876, by = 817;
    s.raw('<rect x="' + bx + '" y="' + by + '" width="158" height="32" rx="3" fill="#132f43" stroke="#ffb000" stroke-width="1.6"/>');
    s.raw('<rect x="' + (bx + 158) + '" y="' + by + '" width="158" height="32" rx="3" fill="#132f43" stroke="#4f93c4" stroke-width="1.6"/>');
    s.text(bx + 79, by + 21, 'OP[3:0] · код', { cls: 'lbl-amber', size: 12.5, anchor: 'middle' });
    s.text(bx + 237, by + 21, 'OPR[3:0] · операнд', { cls: 'lbl', size: 12.5, anchor: 'middle' });
    // примеры
    s.text(1210, 833, '0x74 = 0111 0100', { cls: 'lbl-amber', size: 12.5 });
    s.text(1210, 852, 'OP=0111 (ADC), OPR=0100 ([4])', { cls: 'lbl', size: 11.2 });
    s.text(1210, 871, 'ADC [4]: A ← A + RAM[4] + C', { cls: 'lbl-dim', size: 11.2 });
    s.text(876, 878, 'ПЗУ: 16×8   ·   ОЗУ: 8×1   ·   PC: 4 бита', { cls: 'lbl-dim', size: 11.2 });
    s.text(876, 897, 'HLT останавливает такт до нажатия СБРОС (RST).', { cls: 'lbl-green', size: 11.2 });

    /* --- подсказка справа --- */
    s.panel(1090, 610, 345, 136, 'БЛОК → ЛИСТ СХЕМЫ');
    const legend = [
      ['PC', '03'], ['ПЗУ 16×8', '04'], ['IR', '05'],
      ['УУ', '06'], ['АЛУ · A · C · OUT', '07'], ['ОЗУ · порты', '08']
    ];
    legend.forEach(function (it, i) {
      const col = i % 2, row = Math.floor(i / 2);
      s.text(1104 + col * 168, 658 + row * 24, it[0], { cls: 'lbl', size: 11.2 });
      s.text(1104 + col * 168 + 146, 658 + row * 24, '→ ' + it[1], { cls: 'lbl-amber', size: 11.2, anchor: 'end' });
    });
    s.text(1104, 736, 'Сигналы с одинаковыми именами соединены', { cls: 'lbl-dim', size: 10.2 });

    /* --- шины между блоками --- */
    s.wire([[500, 187], [585, 187]], null, { cls: 'bus' });
    s.flag(542, 165, 'PC[3:0]', { align: 'center', net: null, size: 12.5 });
    s.wire([[795, 187], [870, 187]], null, { cls: 'bus' });
    s.flag(832, 165, 'D[7:0]', { align: 'center', net: null, size: 12.5 });
    s.wire([[1070, 187], [1145, 187]], null, { cls: 'bus' });
    s.flag(1107, 163, 'OP[3:0]', { align: 'center', net: null, size: 12 });

    return s;
  }

  /* ================================================================== */
  /*  ЛИСТ 02 · СИНХРОНИЗАЦИЯ: T, HLT, СТРОБ                            */
  /* ================================================================== */
  function wave(s, points, color, opts) {
    opts = opts || {};
    s.raw('<polyline points="' + points.map(function (p) { return p[0] + ',' + p[1]; }).join(' ') + '" fill="none" stroke="' + color + '" stroke-width="' + (opts.w || 2.4) + '" stroke-linejoin="round" stroke-linecap="round"' + (opts.dash ? ' stroke-dasharray="' + opts.dash + '"' : '') + '/>');
  }

  function buildClock(meta, ctx) {
    const s = new KIT.Sheet(meta);
    const L = liveDefaults(ctx);

    /* --- вход такта и сброс --- */
    s.panel(60, 100, 390, 250, 'ТАКТ И СБРОС · ВНЕШНИЕ ЦЕПИ');
    s.flag(86, 158, 'CLK', { align: 'left', net: 'CLK', size: 14 });
    s.text(86, 190, '0 / 5 В · 0…10 Гц', { cls: 'lbl-dim', size: 11.5 });
    // импульсы такта
    wave(s, [[86, 214], [116, 214], [116, 198], [146, 198], [146, 214], [176, 214], [176, 198], [206, 198], [206, 214], [236, 214]], '#86a9bf', { w: 2.2, dash: '6 4' });
    s.text(246, 211, 'фронт ↑ = запись', { cls: 'lbl-dim', size: 10.5 });
    s.flag(86, 264, 'RST', { align: 'left', net: 'RST', size: 14 });
    const invRst = s.gate('NOT', 260, 247);
    s.wire([[120, 264], [260, 264]], 'RST', {});
    s.wire([[306, 264], [338, 264]], 'RST_N', {});
    s.flag(342, 264, 'RST_N', { align: 'left', net: 'RST_N', size: 13 });
    s.text(86, 296, 'RST = 1 — асинхронный сброс всех DFFR; ОЗУ не сбрасывается.', { cls: 'lbl', size: 11.2 });
    s.text(86, 316, 'Внутри ячеек используются RST_N = ~RST (активный низкий).', { cls: 'lbl-dim', size: 10.8 });
    s.text(86, 336, 'Кнопка СБРОС: к +5 В, 10 кОм на GND, 100 нФ.', { cls: 'lbl-dim', size: 10.8 });
    s.callout(410, 120, 1);

    /* --- HLT и строб --- */
    s.panel(480, 100, 560, 250, 'ФОРМИРОВАНИЕ HLT И СТРОБА CLK_CPU');
    s.flag(506, 178, 'EF', { align: 'left', net: 'EF', size: 13 });
    s.flag(506, 228, 'T', { align: 'left', net: 'T', size: 13 });
    s.text(506, 154, 'EF = (OP = 1111₂)', { cls: 'lbl-dim', size: 10 });
    const hltAnd = s.gate('AND2', 580, 162, {});
    s.wire([[536, 178], [580, 178]], 'EF', {});
    s.wire([[536, 228], [560, 228], [560, 204], [580, 204]], 'T', {});
    s.wire([[642, 189], [760, 189]], 'HLT', {});
    s.flag(700, 168, 'HLT', { align: 'center', net: 'HLT', size: 13 });
    s.text(506, 294, 'HLT = T · EF', { cls: 'lbl-amber', size: 11.5 });
    const hltNot = s.gate('NOT', 760, 172, {});
    s.wire([[806, 189], [828, 189]], 'HLT_N', {});
    s.flag(832, 189, 'HLT_N', { align: 'left', net: 'HLT_N', size: 12.5 });
    const clkAnd = s.gate('AND2', 840, 240, {});
    s.flag(790, 280, 'CLK', { align: 'left', net: 'CLK', size: 12.5 });
    s.wire([[790, 280], [810, 280], [810, 266], [840, 266]], 'CLK', { cls: 'clock' });
    s.wire([[826, 196], [830, 196], [830, 254], [840, 254]], 'HLT_N', {});
    s.wire([[902, 267], [918, 267]], 'CLK_CPU', {});
    s.flag(922, 267, 'CLK_CPU', { align: 'left', net: 'CLK_CPU', size: 12.5 });
    const clkN = s.gate('NOT', 930, 305, {});
    s.wire([[912, 267], [912, 322], [930, 322]], 'CLK_CPU', {});
    s.wire([[976, 322], [986, 322]], 'CLK_CPU_N', {});
    s.flag(990, 322, 'CLK_N', { align: 'left', net: 'CLK_CPU_N', size: 11.5 });
    s.text(506, 328, 'CLK_CPU = CLK · HLT̄', { cls: 'lbl-green', size: 11.5 });
    s.text(680, 325, 'CLK_CPU_N = ~CLK_CPU', { cls: 'lbl-green', size: 11 });
    s.callout(996, 120, 2);

    /* --- T-триггер --- */
    s.panel(1060, 100, 375, 300, 'T-ТРИГГЕР · ФАЗА');
    const tff = s.gate('DFFR', 1120, 168, { accent: true });
    // D ← Q̄ (счётный режим)
    s.wire([[1222, 232], [1258, 232], [1258, 330], [1082, 330], [1082, 190], [1120, 190]], 'T_BAR', {});
    s.text(1188, 348, 'T_BAR = Q̄', { cls: 'lbl-dim', size: 10.5 });
    // Q
    s.wire([[1214, 192], [1232, 192]], 'T', {});
    s.flag(1236, 192, 'T', { align: 'left', net: 'T', size: 14 });
    // clock
    s.wire([[1078, 222], [1120, 222]], 'CLK_CPU', {});
    s.text(1084, 212, 'CLK_CPU', { cls: 'lbl-dim', size: 9.5, anchor: 'middle' });
    // reset
    s.wire([[1167, 260], [1167, 290]], 'RST', {});
    s.flag(1167, 302, 'RST', { align: 'center', net: 'RST', size: 12.5 });
    s.text(1268, 280, 'D = Q̄ → T меняется', { cls: 'lbl-dim', size: 10.5 });
    s.text(1268, 296, 'на каждом фронте ↑', { cls: 'lbl-dim', size: 10.5 });
    s.text(1084, 368, L.tbit, { cls: 'xlive', size: 26, live: 'tbit' });
    s.text(1160, 366, L.phaseShort, { cls: 'lbl-amber', size: 12.5, live: 'phaseShort' });
    s.text(1240, 396, 'сброс → T=0', { cls: 'lbl-dim', size: 10.5 });
    s.callout(1400, 122, 3);

    /* --- таблица фаз --- */
    s.panel(60, 375, 980, 520, 'ВРЕМЕННАЯ ДИАГРАММА · ДВЕ ФАЗЫ НА КОМАНДУ');
    const x0 = 200, xEnd = 970, rows = { clk: 510, t: 585, hlt: 660, strobe: 735, state: 820 };
    const edges = [200, 328, 456, 584, 712, 840];
    // фоновые сектора
    for (let i = 0; i < edges.length - 1; i++) {
      if (i % 2 === 0) s.raw('<rect x="' + edges[i] + '" y="455" width="' + (edges[i + 1] - edges[i]) + '" height="405" fill="#122b3b" opacity="0.45"/>');
      s.wire([[edges[i], 455], [edges[i], 860]], null, { cls: 'ghost' });
    }
    s.wire([[edges[5], 455], [edges[5], 860]], null, { cls: 'ghost' });
    s.wire([[960, 455], [960, 860]], null, { cls: 'ghost' });
    // подписи фаз
    s.text(264, 476, 'ВЫБОРКА', { cls: 'lbl-amber', size: 11.5, anchor: 'middle' });
    s.text(392, 476, 'ИСПОЛНЕНИЕ', { cls: 'lbl-amber', size: 11.5, anchor: 'middle' });
    s.text(520, 476, 'ВЫБОРКА', { cls: 'lbl-amber', size: 11.5, anchor: 'middle' });
    s.text(648, 476, 'ИСПОЛНЕНИЕ', { cls: 'lbl-amber', size: 11.5, anchor: 'middle' });
    s.text(776, 476, 'ВЫБОРКА HLT', { cls: 'lbl-orange', size: 11.5, anchor: 'middle' });
    s.text(920, 476, 'HLT = 1', { cls: 'lbl-orange', size: 11.5, anchor: 'middle' });
    // названия строк
    [['CLK', 'clk'], ['T', 't'], ['HLT', 'hlt'], ['CLK_CPU', 'strobe'], ['СОСТОЯНИЕ', 'state']].forEach(function (it) {
      s.text(80, rows[it[1]] + 4, it[0], { cls: 'lbl', size: 13 });
    });
    // CLK: 6 импульсов (по одному на такт)
    let clkPts = [[edges[0], rows.clk + 18]];
    for (let i = 0; i < 6; i++) {
      const a = edges[i], b = a + 46, c = edges[i + 1] || 968;
      clkPts.push([a, rows.clk + 18], [a, rows.clk - 18], [b, rows.clk - 18], [b, rows.clk + 18], [c, rows.clk + 18]);
    }
    s.raw('<polyline points="' + clkPts.map(p => p[0] + ',' + p[1]).join(' ') + '" fill="none" stroke="#86a9bf" stroke-width="2.2" stroke-dasharray="6 4"/>');
    // T: 0,1,0,1,0,1(stopped)
    s.raw('<polyline points="200,603 328,603 328,567 456,567 456,603 584,603 584,567 712,567 712,603 840,603 840,567 960,567" fill="none" stroke="#ffb000" stroke-width="2.6"/>');
    // HLT
    s.raw('<polyline points="200,680 840,680 840,644 960,644" fill="none" stroke="#ff8c5a" stroke-width="2.6"/>');
    // CLK_CPU: same impulses but low after 840
    let strobePts = [[200, rows.strobe + 18]];
    for (let i = 0; i < 5; i++) {
      const a = edges[i], b = a + 46, c = edges[i + 1];
      strobePts.push([a, rows.strobe + 18], [a, rows.strobe - 18], [b, rows.strobe - 18], [b, rows.strobe + 18], [c, rows.strobe + 18]);
    }
    strobePts.push([840, rows.strobe + 18], [960, rows.strobe + 18]);
    s.raw('<polyline points="' + strobePts.map(p => p[0] + ',' + p[1]).join(' ') + '" fill="none" stroke="#38c793" stroke-width="2.6"/>');
    // команды/состояния
    const stateItems = [
      [264, 'FETCH · IR←ПЗУ[PC]', 'PC++'], [392, 'EXEC · ЛУ / ОЗУ', ''],
      [520, 'FETCH · IR←ПЗУ[PC]', 'PC++'], [648, 'EXEC · ЛУ / ОЗУ', ''],
      [776, 'FETCH · IR←HLT', 'PC++'], [920, 'СТОП', 'до RST']
    ];
    stateItems.forEach(function (it) {
      s.text(it[0], rows.state, it[1], { cls: 'lbl-dim', size: 10, anchor: 'middle' });
      if (it[2]) s.text(it[0], rows.state + 16, it[2], { cls: 'lbl-amber', size: 9.5, anchor: 'middle' });
    });
    // отметки фронтов
    edges.slice(0, 6).forEach(function (e) {
      s.text(e, 858, '↑', { cls: 'lbl-amber', size: 12, anchor: 'middle' });
    });
    s.text(600, 890, 'Каждый фронт ↑ переключает T; HLT=1 блокирует дальнейшие фронты CLK_CPU. RST возвращает T=0.', { cls: 'lbl-dim', size: 10.8, anchor: 'middle' });

    /* --- формулы справа --- */
    s.panel(1060, 425, 375, 470, 'ПРАВИЛА И ЧАСТОТА');
    const formulas = [
      ['T′ = Q̄', 'счётный режим T-триггера', 'amber'],
      ['HLT = T · EF', 'EF = 1 при OP = 1111₂', 'orange'],
      ['CLK_CPU = CLK · HLT̄', 'строб для всех DFFR', 'green'],
      ['CLK_CPU_N = ~CLK_CPU', 'вторая фаза мастер-защёлок', 'green'],
      ['RST = 1', 'Q ← 0 у всех DFFR; ОЗУ хранит данные', 'blue']
    ];
    formulas.forEach(function (f, i) {
      const y = 470 + i * 58;
      s.text(1080, y, f[0], { cls: f[2] === 'amber' ? 'lbl-amber' : f[2] === 'orange' ? 'lbl-orange' : f[2] === 'green' ? 'lbl-green' : 'lbl', size: 15 });
      s.text(1080, y + 18, f[1], { cls: 'lbl-dim', size: 10.5 });
    });
    s.wire([[1080, 762], [1410, 762]], null, { cls: 'ghost' });
    s.text(1080, 790, 'Частота: до 10 Гц на макете', { cls: 'lbl', size: 12 });
    s.text(1080, 810, 'Длительность такта не важна:', { cls: 'lbl-dim', size: 10.8 });
    s.text(1080, 827, 'данные фиксируются по фронту.', { cls: 'lbl-dim', size: 10.8 });
    s.text(1080, 856, 'Для > 1 кГц — буфер такта из 2 NOT.', { cls: 'lbl-dim', size: 10.5 });
    s.callout(1390, 445, 4);

    return s;
  }

  /* ================================================================== */
  /*  ЛИСТ 03 · СЧЁТЧИК КОМАНД PC                                       */
  /* ================================================================== */
  function buildPC(meta, ctx) {
    const s = new KIT.Sheet(meta);
    const rows = [185, 355, 525, 695];
    const mux1X = 540, mux2X = 700, dffX = 900;

    /* заголовки колонок */
    const heads = [
      [80, 'ИНКРЕМЕНТЕР +1'], [556, 'MUX1 · PC_INC'], [712, 'MUX2 · PC_LOAD'],
      [934, 'DFFR ×4'], [1052, 'PC[3:0]']
    ];
    heads.forEach(function (h) { s.text(h[0], 138, h[1], { cls: 'lbl-dim', size: 11, ls: 0.4 }); });
    s.wire([[60, 150], [1094, 150]], null, { cls: 'ghost' });
    s.text(60, 122, '4-битный счётчик команд: +1 в выборке, загрузка OPR[3:0] при переходе', { cls: 'lbl', size: 13 });

    rows.forEach(function (y, i) {
      const rowTop = y;
      const m1 = s.gate('MUX2', mux1X, rowTop + 10);
      const m2 = s.gate('MUX2', mux2X, rowTop + 10);
      const ff = s.gate('DFFR', dffX, rowTop + 20);

      /* инкрементер */
      if (i === 0) {
        s.flag(330, rowTop + 27, 'PC0', { align: 'right', net: 'PC0', size: 13 });
        const nt = s.gate('NOT', 380, rowTop + 10);
        s.wire([[330, rowTop + 27], [nt.ins[0].x, nt.ins[0].y]], 'PC0', {});
        s.wire([[nt.out.x, nt.out.y], [470, nt.out.y], [470, m1.in1.y], [mux1X, m1.in1.y]], 'INC0', {});
        s.text(438, rowTop + 19, 'INC0', { cls: 'lbl-dim', size: 10 });
      } else {
        // XOR для INCi
        const xg = s.gate('XOR2', 340, rowTop + 8);
        // вход 0: PCi
        s.flag(292, xg.ins[0].y, 'PC' + i, { align: 'right', net: 'PC' + i, size: 13 });
        s.wire([[292, xg.ins[0].y], [xg.ins[0].x, xg.ins[0].y]], 'PC' + i, {});
        if (i === 1) {
          // вход 1: PC0
          s.flag(292, xg.ins[1].y, 'PC0', { align: 'right', net: 'PC0', size: 13 });
          s.wire([[292, xg.ins[1].y], [xg.ins[1].x, xg.ins[1].y]], 'PC0', {});
        } else {
          // AND для переноса: PC_C2 = PC1 & PC0 (i=2), PC_C3 = PC2 & PC_C2 (i=3)
          const ag = s.gate('AND2', 160, rowTop + 82);
          const aName = i === 2 ? 'PC_C2' : 'PC_C3';
          const inA = i === 2 ? 'PC1' : 'PC2';
          const inB = i === 2 ? 'PC0' : 'PC_C2';
          s.flag(130, ag.ins[0].y, inA, { align: 'right', net: inA, size: 13 });
          s.flag(130, ag.ins[1].y, inB, { align: 'right', net: inB, size: 13 });
          s.wire([[130, ag.ins[0].y], [ag.ins[0].x, ag.ins[0].y]], inA, {});
          s.wire([[130, ag.ins[1].y], [ag.ins[1].x, ag.ins[1].y]], inB, {});
          s.wire([[ag.out.x, ag.out.y], [300, ag.out.y], [300, xg.ins[1].y], [xg.ins[1].x, xg.ins[1].y]], aName, {});
          s.dot(300, ag.out.y, aName);
          s.text(232, rowTop + 106, aName, { cls: 'lbl-dim', size: 10 });
        }
        s.wire([[xg.out.x, xg.out.y], [470, xg.out.y], [470, m1.in1.y], [mux1X, m1.in1.y]], 'INC' + i, {});
        s.text(442, rowTop + 27, 'INC' + i, { cls: 'lbl-dim', size: 10 });
      }

      /* MUX1: in0 = PCi (обратная связь), in1 = INCi */
      s.wire([[504, m1.in0.y], [mux1X, m1.in0.y]], 'PC' + i, {});
      s.wire([[m1.out.x, m1.out.y], [628, m1.out.y], [628, m2.in0.y], [mux2X, m2.in0.y]], 'PC_M' + i, {});
      s.text(636, m1.out.y - 6, 'PC_M' + i, { cls: 'lbl-dim', size: 9.5 });

      /* выбор MUX1 */
      const fInc = s.flag(mux1X + 32, rowTop + 98, 'PC_INC', { align: 'center', net: 'PC_INC', size: 13 });
      s.wire([[m1.sel.x, m1.sel.y], [m1.sel.x, rowTop + 85.5]], 'PC_INC', {});

      /* MUX2: in1 = OPRi */
      s.flag(mux2X - 36, m2.in1.y, 'OPR' + i, { align: 'right', net: 'OPR' + i, size: 13 });
      s.wire([[mux2X - 36, m2.in1.y], [mux2X, m2.in1.y]], 'OPR' + i, {});
      const fLoad = s.flag(mux2X + 32, rowTop + 98, 'PC_LOAD', { align: 'center', net: 'PC_LOAD', size: 13 });
      s.wire([[m2.sel.x, m2.sel.y], [m2.sel.x, rowTop + 85.5]], 'PC_LOAD', {});

      /* DFFR */
      s.wire([[m2.out.x, m2.out.y], [ff.D.x, ff.D.y]], 'D_PC' + i, {});
      s.text(806, rowTop + 36, 'D_PC' + i, { cls: 'lbl-dim', size: 9.5 });
      s.flag(dffX - 14, ff.CLK.y, 'CLK_CPU', { align: 'right', net: 'CLK_CPU', size: 12 });
      s.wire([[dffX - 14, ff.CLK.y], [ff.CLK.x, ff.CLK.y]], 'CLK_CPU', {});
      s.wire([[ff.R.x, ff.R.y], [ff.R.x, rowTop + 122]], 'RST', {});
      s.flag(ff.R.x, rowTop + 133, 'RST', { align: 'center', net: 'RST', size: 12.5 });

      /* выход и обратная связь */
      s.wire([[ff.Q.x, ff.Q.y], [1034, ff.Q.y]], 'PC' + i, {});
      s.flag(1038, rowTop + 44, 'PC' + i, { align: 'left', net: 'PC' + i, size: 14 });
      s.wire([[1012, rowTop + 44], [1012, rowTop + 162], [504, rowTop + 162], [504, m1.in0.y], [mux1X, m1.in0.y]], 'PC' + i, {});
      s.dot(1012, rowTop + 44, 'PC' + i);
      s.dot(504, m1.in0.y, 'PC' + i);
      s.text(720, rowTop + 176, 'обратная связь PC' + i + ' → MUX1', { cls: 'lbl-dim', size: 9.5, anchor: 'middle' });
    });

    /* пояснительная панель справа */
    s.panel(1120, 100, 315, 820, 'PC · КАК ЭТО РАБОТАЕТ');
    let ty = 148;
    ty = para(s, 1140, ty, 'Счётчик хранит адрес следующей команды. В фазе выборки (T=0) он увеличивается на 1, в фазе исполнения при переходе — загружает операнд OPR[3:0].', { chars: 39, lh: 19, size: 12 });
    ty += 14;
    s.text(1140, ty, 'ИНКРЕМЕНТЕР', { cls: 'panel-title', size: 11 }); ty += 22;
    ty = para(s, 1140, ty, 'INC0 = ~PC0', { cls: 'lbl-amber', size: 12.5, lh: 20, chars: 40 });
    ty = para(s, 1140, ty, 'INC1 = PC1 ⊕ PC0', { cls: 'lbl-amber', size: 12.5, lh: 20, chars: 40 });
    ty = para(s, 1140, ty, 'PC_C2 = PC1 · PC0', { cls: 'lbl', size: 12, lh: 19, chars: 40 });
    ty = para(s, 1140, ty, 'INC2 = PC2 ⊕ PC_C2', { cls: 'lbl-amber', size: 12.5, lh: 20, chars: 40 });
    ty = para(s, 1140, ty, 'PC_C3 = PC2 · PC_C2', { cls: 'lbl', size: 12, lh: 19, chars: 40 });
    ty = para(s, 1140, ty, 'INC3 = PC3 ⊕ PC_C3', { cls: 'lbl-amber', size: 12.5, lh: 20, chars: 40 });
    ty += 12;
    s.wire([[1140, ty], [1415, ty]], null, { cls: 'ghost' }); ty += 26;
    s.text(1140, ty, 'УПРАВЛЕНИЕ', { cls: 'panel-title', size: 11 }); ty += 22;
    ty = para(s, 1140, ty, 'MUX1 (sel = PC_INC): PC_INC=1 → INCi, иначе PCi (хранение).', { chars: 39, lh: 18, size: 11.5 });
    ty += 6;
    ty = para(s, 1140, ty, 'MUX2 (sel = PC_LOAD): PC_LOAD=1 → OPRi, иначе выход MUX1.', { chars: 39, lh: 18, size: 11.5 });
    ty += 6;
    ty = para(s, 1140, ty, 'PC_INC = T_BAR (фаза выборки). PC_LOAD формируется на листе 06: JMP + JZ·~A + JC·C, затем & T.', { chars: 39, lh: 18, size: 11.5 });
    ty += 6;
    ty = para(s, 1140, ty, 'Обе записи происходят по фронту CLK_CPU. RST=1 асинхронно обнуляет все 4 DFFR.', { chars: 39, lh: 18, size: 11.5 });
    ty += 14;
    s.wire([[1140, ty], [1415, ty]], null, { cls: 'ghost' }); ty += 26;
    s.text(1140, ty, 'СОСТАВ УЗЛА', { cls: 'panel-title', size: 11 }); ty += 24;
    s.text(1140, ty, '4 × DFFR (по 22 МОП)', { cls: 'lbl-dim', size: 11.5 }); ty += 19;
    s.text(1140, ty, '8 × MUX2 · 3 × XOR2', { cls: 'lbl-dim', size: 11.5 }); ty += 19;
    s.text(1140, ty, '2 × AND2 · 1 × NOT', { cls: 'lbl-dim', size: 11.5 }); ty += 19;
    ty += 8;
    const mc = K.COUNTS.modules.filter(function (m) { return m.id === 'pc'; })[0];
    s.text(1140, ty, 'Итого: ' + mc.gates + ' вентилей NAND-экв.', { cls: 'lbl-green', size: 12 });
    s.text(1140, ty + 20, '≈ ' + mc.fet + ' МОП-транзисторов 2N7000', { cls: 'lbl-dim', size: 11 });
    s.text(1140, 898, 'PC = 0…15 → 16 адресов ПЗУ', { cls: 'lbl-amber', size: 11.5 });

    s.callout(90, 166, 1);
    s.callout(556, 166, 2);
    s.callout(994, 166, 3);
    s.callout(1400, 892, 4);

    return s;
  }

  /* ================================================================== */
  /*  ЛИСТ 04 · ПЗУ 16×8 (ДИОДНАЯ МАТРИЦА)                              */
  /* ================================================================== */
  function buildROM(meta, ctx) {
    const s = new KIT.Sheet(meta);
    const rom = ctx.rom;
    const diodeInfo = K.romDiodes(rom);
    const prog = K.PROGRAM_BY_ID[ctx.state.programId] || K.PROGRAMS[0];

    /* --- дешифратор 4→16 --- */
    s.text(60, 72, 'ДЕШИФРАТОР 4→16 · 16 × AND4', { cls: 'lbl-dim', size: 11.5, ls: 0.5 });
    const T0 = 70, pair = 90;
    const railX = []; // railX[bit][val]
    for (let b = 0; b < 4; b++) {
      const t = T0 + pair * b, c = t + 44;
      railX[b] = { 1: t, 0: c };
      // NOT: вход — прямой рельс, выход — инверсный
      s.gate('NOT', t, 84);
      s.wire([[t, 101], [t, 892]], 'PC' + b, {});
      s.wire([[c, 101], [c, 892]], 'PC' + b + '_N', {});
      s.flag(t, 134, 'PC' + b, { align: 'center', net: 'PC' + b, size: 11.5 });
      s.flag(c, 158, '~PC' + b, { align: 'center', net: 'PC' + b + '_N', size: 11.5 });
    }

    // 16 строк AND4
    const gateX = 414;
    const rowStart = 184, rowStep = 44;
    for (let k = 0; k < 16; k++) {
      const top = rowStart + k * rowStep;
      const g = s.gate('AND4C', gateX, top);
      const yw = top + 20;
      // входы: сверху вниз PC3, PC2, PC1, PC0
      for (let idx = 0; idx < 4; idx++) {
        const b = 3 - idx;
        const val = (k >> b) & 1;
        const rx = railX[b][val];
        const gy = g.ins[idx].y;
        s.wire([[rx, gy], [gateX, gy]], val ? 'PC' + b : 'PC' + b + '_N', {});
        s.dot(rx, gy, val ? 'PC' + b : 'PC' + b + '_N', 3.4);
      }
      // выход → строка слова
      s.wire([[g.out.x, g.out.y], [1134, g.out.y]], 'W' + k, {});
      s.text(486, g.out.y - 5, 'W' + k, { cls: 'lbl-dim', size: 10 });
    }

    /* --- диодная матрица --- */
    s.text(540, 110, 'ДИОДНАЯ МАТРИЦА 16×8', { cls: 'lbl-dim', size: 11.5, ls: 0.5 });
    s.text(540, 128, '1 бит = диод 1N4148 (анод на Wk, катод на Db)', { cls: 'lbl-dim', size: 10 });
    const col0 = 540, colStep = 80;
    const colX = [];
    for (let col = 0; col < 8; col++) {
      const bit = 7 - col;
      const x = col0 + colStep * col;
      colX[col] = x;
      s.flag(x, 153, 'D' + bit, { align: 'center', net: 'D' + bit, size: 12 });
      s.wire([[x, 165], [x, 864]], 'D' + bit, {});
      // разрядный резистор 100 кОм на GND
      s.resistor(x, 864, x, 892, {});
      s.gnd(x, 892, { label: false });
    }
    s.text(60, 930, 'GND · разрядка столбцов 100 кОм · строки W0…W15 слева направо, столбцы D7…D0 — от старшего к младшему', { cls: 'lbl-dim', size: 10.2 });

    for (let k = 0; k < 16; k++) {
      const yw = rowStart + k * rowStep + 20;
      for (let col = 0; col < 8; col++) {
        const bit = 7 - col;
        if (!((rom[k] >> bit) & 1)) continue;
        const x = colX[col];
        const xb = x + 18;
        // отвод от строки слова вверх через диод к столбцу
        s.dot(xb, yw, 'W' + k, 3.8);
        s.dot(x, yw - 26, 'D' + bit, 3.8);
        s.wire([[xb, yw - 26], [x, yw - 26]], 'D' + bit, {});
        s.raw('<line x1="' + xb + '" y1="' + yw + '" x2="' + xb + '" y2="' + (yw - 4) + '" stroke="#d5e2ea" stroke-width="2"/>');
        s.parts.push('<path d="M' + (xb - 7) + ' ' + (yw - 4) + ' L' + (xb + 7) + ' ' + (yw - 4) + ' L' + xb + ' ' + (yw - 22) + ' Z" class="diode-body"/>');
        s.raw('<line x1="' + (xb - 7) + '" y1="' + (yw - 22) + '" x2="' + (xb + 7) + '" y2="' + (yw - 22) + '" stroke="#d5e2ea" stroke-width="2"/>');
        s.raw('<line x1="' + xb + '" y1="' + (yw - 22) + '" x2="' + xb + '" y2="' + (yw - 26) + '" stroke="#d5e2ea" stroke-width="2"/>');
      }
    }

    /* --- пояснения --- */
    s.panel(1160, 100, 275, 360, 'ПЗУ · ПРАВИЛА');
    let ty = 136;
    ty = para(s, 1174, ty, 'Единичный бит — диод 1N4148 от строки Wk к столбцу Db. Ноль — диода нет.', { chars: 38, lh: 15.5, size: 10.3 });
    ty += 5;
    ty = para(s, 1174, ty, 'Программа «' + prog.name + '»: ' + diodeInfo.total + ' диодов.', { cls: 'lbl-amber', size: 10.8, lh: 16, chars: 38 });
    ty += 5;
    const rules = [
      '• Столбцы D7…D0 на GND через 100 кОм. Не 10 кОм!',
      '• Высокий уровень ≈ 4,1 В: 5 В − 0,7 В диода − малое падение на 4,7 кОм.',
      '• Строка Wk = 1 при PC = k. Дешифратор: 4×NOT + 16×AND4.',
      '• Смена программы — перепайка диодов по таблице ниже (или перемычки).',
      '• Прототип: можно подавать D7…D0 вручную, но адресация от PC не работает.'
    ];
    rules.forEach(function (r) { ty = para(s, 1174, ty, r, { chars: 38, lh: 15.2, size: 10.2 }) + 4; });
    s.text(1174, 446, '4×NOT + 16×AND4 + 8×100 кОм + ' + diodeInfo.total + '×1N4148', { cls: 'lbl-green', size: 9.8 });

    s.panel(1160, 478, 275, 432, 'ТАБЛИЦА ПРОГРАММЫ');
    s.text(1176, 520, 'АДР', { cls: 'lbl-dim', size: 10 });
    s.text(1212, 520, 'КОД', { cls: 'lbl-dim', size: 10 });
    s.text(1254, 520, 'КОМАНДА', { cls: 'lbl-dim', size: 10 });
    s.wire([[1174, 528], [1420, 528]], null, { cls: 'ghost' });
    for (let k = 0; k < 16; k++) {
      const ry = 552 + k * 21.3;
      const byte = rom[k] & 0xFF;
      const active = (k === (ctx.state.pc & 15));
      s.text(1176, ry, K.hex(k, 1), { cls: active ? 'lbl-amber' : 'lbl-dim', size: 12 });
      s.text(1212, ry, K.hex(byte, 2), { cls: 'lbl', size: 12 });
      s.text(1254, ry, K.disasm(byte), { cls: k < 16 ? 'lbl' : 'lbl-dim', size: 11.5 });
    }

    s.callout(500, 100, 1);
    s.callout(1138, 153, 2);
    s.callout(1146, 900, 3);

    return s;
  }

  /* ================================================================== */
  /*  ЛИСТ 05 · РЕГИСТР КОМАНД IR (8 БИТ)                                */
  /* ================================================================== */
  function buildIR(meta, ctx) {
    const s = new KIT.Sheet(meta);
    const L = liveDefaults(ctx);

    function drawSlice(ox, sy, bit) {
      const mux = s.gate('MUX2', ox + 190, sy + 8);
      const ff = s.gate('DFFR', ox + 390, sy);
      // входы MUX: IRi (обратная связь) и Di (из ПЗУ)
      s.flag(ox + 160, mux.in0.y, 'IR' + bit, { align: 'right', net: 'IR' + bit, size: 13 });
      s.wire([[ox + 160, mux.in0.y], [mux.in0.x, mux.in0.y]], 'IR' + bit, {});
      s.flag(ox + 160, mux.in1.y, 'D' + bit, { align: 'right', net: 'D' + bit, size: 13 });
      s.wire([[ox + 160, mux.in1.y], [mux.in1.x, mux.in1.y]], 'D' + bit, {});
      // выбор MUX
      s.wire([[mux.sel.x, mux.sel.y], [mux.sel.x, sy + 86]], 'IR_LOAD', {});
      s.flag(ox + 224, sy + 92, 'IR_LOAD', { align: 'center', net: 'IR_LOAD', size: 13 });
      // MUX → DFFR
      s.wire([[mux.out.x, mux.out.y], [ox + 302, mux.out.y], [ox + 302, ff.D.y], [ff.D.x, ff.D.y]], 'D_IR' + bit, {});
      s.text(ox + 310, sy + 35, 'D_IR' + bit, { cls: 'lbl-dim', size: 9.5 });
      // CLK
      s.flag(ox + 376, ff.CLK.y, 'CLK_CPU', { align: 'right', net: 'CLK_CPU', size: 12 });
      s.wire([[ox + 376, ff.CLK.y], [ff.CLK.x, ff.CLK.y]], 'CLK_CPU', {});
      // RST
      s.wire([[ff.R.x, ff.R.y], [ff.R.x, sy + 96]], 'RST', {});
      s.flag(ff.R.x, sy + 108, 'RST', { align: 'center', net: 'RST', size: 12.5 });
      // выход
      s.wire([[ff.Q.x, ff.Q.y], [ox + 520, ff.Q.y]], 'IR' + bit, {});
      s.flag(ox + 524, sy + 24, 'IR' + bit, { align: 'left', net: 'IR' + bit, size: 14 });
      // QN — не используется
      s.text(ox + 516, ff.QN.y + 4, 'Q̄ не исп.', { cls: 'lbl-dim', size: 9 });
    }

    // левая колонка: биты 0..3 (операнд)
    s.panel(60, 100, 660, 640, 'МЛАДШИЕ БИТЫ · ОПЕРАНД OPR[3:0]');
    for (let i = 0; i < 4; i++) drawSlice(80, 150 + i * 150, i);
    // правая колонка: биты 4..7 (код операции)
    s.panel(740, 100, 700, 640, 'СТАРШИЕ БИТЫ · КОД ОПЕРАЦИИ OP[3:0]');
    for (let i = 0; i < 4; i++) drawSlice(770, 150 + i * 150, i + 4);

    // нижняя панель: формат команды
    s.panel(60, 760, 660, 168, 'ФОРМАТ КОМАНДЫ · IR[7:0]');
    const boxX = 86, boxY = 802, bw = 58, bh = 46;
    for (let col = 0; col < 8; col++) {
      const bit = 7 - col;
      const x = boxX + col * bw;
      const isOp = bit >= 4;
      s.raw('<rect x="' + x + '" y="' + boxY + '" width="' + bw + '" height="' + bh + '" fill="' + (isOp ? '#2a2410' : '#102b3d') + '" stroke="' + (isOp ? '#ffb000' : '#5ec8e5') + '" stroke-width="1.5"/>');
      s.text(x + bw / 2, boxY - 8, 'IR' + bit, { cls: 'lbl-dim', size: 10.5, anchor: 'middle' });
      s.text(x + bw / 2, boxY + 29, 'D' + bit, { cls: isOp ? 'lbl-amber' : 'lbl', size: 12, anchor: 'middle' });
    }
    s.text(boxX, boxY + 68, 'OP[3:0] = IR[7:4]  →  устройство управления (лист 06)', { cls: 'lbl-amber', size: 12 });
    s.text(boxX, boxY + 89, 'OPR[3:0] = IR[3:0] →  адрес ОЗУ 0…7 и цель переходов 0…15', { cls: 'lbl', size: 12 });
    s.text(boxX, boxY + 110, 'Для LDA #b используется только OPR0; для LDC/OUT/IN операнд не нужен.', { cls: 'lbl-dim', size: 10.8 });

    // нижняя панель: правила
    s.panel(740, 760, 700, 168, 'IR · КАК ЭТО РАБОТАЕТ');
    const txts = [
      '• В фазе выборки (T=0) IR_LOAD=1: на фронте IR ← D[7:0] из ПЗУ, а PC увеличивается.',
      '• В исполнении (T=1) IR_LOAD=0: MUX выбирает обратную связь IRi — регистр хранит команду.',
      '• OP[3:0] = IR[7:4], OPR[3:0] = IR[3:0] — это те же выходы Q, без отдельной защёлки.',
      '• RST=1 асинхронно обнуляет все 8 DFFR (IR=00 → CLC).'
    ];
    txts.forEach(function (t, i) { s.text(758, 806 + i * 25, t, { cls: i === 3 ? 'lbl-green' : 'lbl', size: 11.8 }); });
    s.text(758, 910, L.ir, { cls: 'live', size: 13, live: 'ir' });
    s.flag(1140, 906, 'OP[3:0]', { align: 'left', net: null, size: 11.5 });
    s.flag(1280, 906, 'OPR[3:0]', { align: 'left', net: null, size: 11.5 });

    s.callout(694, 122, 1);
    s.callout(1414, 122, 2);

    return s;
  }

  /* ================================================================== */
  /*  ЛИСТ 06 · УСТРОЙСТВО УПРАВЛЕНИЯ                                    */
  /* ================================================================== */
  function buildControl(meta, ctx) {
    const s = new KIT.Sheet(meta);
    const MNEM = ['CLC', 'LDA #', 'LDA', 'STA', 'AND', 'OR', 'XOR', 'ADC', 'NOT', 'LDC', 'OUT', 'IN', 'JMP', 'JZ', 'JC', 'HLT'];

    function inTag(pin, text, net, opts) {
      opts = opts || {};
      const x = pin.x - 8;
      s.text(x, pin.y + 4.5, text, { cls: opts.cls || 'lbl-amber', size: opts.size || 12, anchor: 'end' });
      s.wire([[x, pin.y], [pin.x, pin.y]], net, {});
    }

    /* --- дешифратор 4→16 (без T) --- */
    s.text(60, 78, 'ДЕШИФРАТОР КОМАНД 4→16 · E_k = (OP = k), без T', { cls: 'lbl-dim', size: 11.5, ls: 0.3 });
    const T0 = 70, pair = 80;
    const railX = [];
    for (let b = 0; b < 4; b++) {
      const t = T0 + pair * b, c = t + 44;
      railX[b] = { 1: t, 0: c };
      s.gate('NOT', t, 92);
      s.wire([[t, 109], [t, 892]], 'OP' + b, {});
      s.wire([[c, 109], [c, 892]], 'OP' + b + '_N', {});
      s.flag(t, 141, 'OP' + b, { align: 'center', net: 'OP' + b, size: 11.5 });
      s.flag(c, 165, '~OP' + b, { align: 'center', net: 'OP' + b + '_N', size: 11.5 });
    }
    const gateX = 396, rowStart = 190, rowStep = 44;
    for (let k = 0; k < 16; k++) {
      const top = rowStart + k * rowStep;
      const g = s.gate('AND4C', gateX, top);
      for (let idx = 0; idx < 4; idx++) {
        const b = 3 - idx;
        const val = (k >> b) & 1;
        const rx = railX[b][val];
        s.wire([[rx, g.ins[idx].y], [gateX, g.ins[idx].y]], val ? 'OP' + b : 'OP' + b + '_N', {});
        s.dot(rx, g.ins[idx].y, val ? 'OP' + b : 'OP' + b + '_N', 3.2);
      }
      const eName = 'E' + k.toString(16).toUpperCase();
      s.wire([[g.out.x, g.out.y], [466, g.out.y]], eName, {});
      s.flag(470, g.out.y, eName, { align: 'left', net: eName, size: 12.5 });
      s.text(520, g.out.y + 4.5, MNEM[k], { cls: 'lbl-amber', size: 12 });
    }
    s.text(60, 922, 'Выходы E_k не зависят от фазы T: стробы справа дополнительно умножаются на T.', { cls: 'lbl-dim', size: 10.5 });

    /* --- панель стробов --- */
    s.panel(620, 100, 820, 540, 'СТРОБЫ ИСПОЛНЕНИЯ · активны только при T = 1');

    // ALU_OPS = OR4(E4..E7) | E8
    const or4 = s.gate('OR4', 700, 174);
    ['E4', 'E5', 'E6', 'E7'].forEach(function (nm, i) { inTag(or4.ins[i], nm, nm); });
    s.text(704, 162, 'E4…E7', { cls: 'lbl-dim', size: 9.5 });
    const or2 = s.gate('OR2', 820, 189);
    s.wire([[or4.out.x, or4.out.y], [790, or4.out.y], [790, or2.ins[0].y], [or2.ins[0].x, or2.ins[0].y]], 'ALU_OPS', {});
    inTag(or2.ins[1], 'E8', 'E8');
    s.text(806, 284, 'ALU_OPS', { cls: 'lbl-dim', size: 10 });
    const sAlu = s.gate('AND2', 930, 189, { accent: true });
    s.wire([[or2.out.x, or2.out.y], [902, or2.out.y], [902, sAlu.ins[0].y], [sAlu.ins[0].x, sAlu.ins[0].y]], 'ALU_OPS', {});
    inTag(sAlu.ins[1], 'T', 'T');
    s.wire([[sAlu.out.x, sAlu.out.y], [1002, sAlu.out.y]], 'S_ALU', {});
    s.flag(1006, sAlu.out.y, 'S_ALU', { align: 'left', net: 'S_ALU', size: 13 });
    s.text(1010, sAlu.out.y + 22, 'S_ALU = T · (E4+E5+E6+E7+E8)', { cls: 'lbl-dim', size: 10.2 });

    // одиночные стробы: 2 колонки × 4
    const singles1 = [['S_IMM', 'E1'], ['S_LDC', 'E9'], ['S_IN', 'EB'], ['S_CLC', 'E0']];
    const singles2 = [['S_LDA', 'E2'], ['S_OUT', 'EA'], ['S_ADD', 'E7'], ['RAM_WE', 'E3']];
    const rowYs = [328, 396, 464, 532];
    singles1.forEach(function (it, i) {
      const top = rowYs[i];
      const g = s.gate('AND2', 700, top);
      inTag(g.ins[0], 'T', 'T');
      inTag(g.ins[1], it[1], it[1]);
      s.wire([[g.out.x, g.out.y], [770, g.out.y]], it[0], {});
      s.flag(774, g.out.y, it[0], { align: 'left', net: it[0], size: 13 });
    });
    singles2.forEach(function (it, i) {
      const top = rowYs[i];
      const g = s.gate('AND2', 990, top);
      inTag(g.ins[0], 'T', 'T');
      inTag(g.ins[1], it[1], it[1]);
      s.wire([[g.out.x, g.out.y], [1060, g.out.y]], it[0], {});
      s.flag(1064, g.out.y, it[0], { align: 'left', net: it[0], size: 13 });
    });

    // памятка внутри панели
    s.panel(1160, 318, 262, 302, 'КАК ЧИТАТЬ СТРОБЫ');
    const fm = [
      ['S_ALU', 'T · (E4+E5+E6+E7+E8)', 'amber'],
      ['S_ADD', 'T · E7 — запись A и C (ADC)', 'amber'],
      ['S_CLC', 'T · E0 — сброс C в 0', ''],
      ['S_IMM', 'T · E1 — A ← OPR0 (LDA #)', ''],
      ['S_LDA / S_LDC / S_IN', 'T · E2 / E9 / EB', ''],
      ['S_OUT / RAM_WE', 'T · EA / T · E3', ''],
      ['HLT', 'T · EF — на листе 02', 'orange'],
      ['PC_INC, IR_LOAD', 'T_BAR (фазы выборки)', 'green']
    ];
    let fy = 354;
    fm.forEach(function (it) {
      s.text(1176, fy, it[0], { cls: it[2] === 'amber' ? 'lbl-amber' : it[2] === 'orange' ? 'lbl-orange' : it[2] === 'green' ? 'lbl-green' : 'lbl', size: 12 });
      s.text(1176, fy + 16, it[1], { cls: 'lbl-dim', size: 10.3 });
      fy += 32;
    });

    /* --- панель переходов --- */
    s.panel(620, 662, 820, 260, 'ПЕРЕХОДЫ · PC_LOAD = T · (EC + ED·~A + EE·C)');
    // BR_JZ = ED & NOT_A
    const gJz = s.gate('AND2', 720, 712);
    inTag(gJz.ins[0], 'ED', 'ED');
    inTag(gJz.ins[1], 'NOT_A', 'NOT_A');
    s.wire([[gJz.out.x, gJz.out.y], [920, gJz.out.y], [920, 774], [1000, 774]], 'BR_JZ', {});
    s.text(840, 726, 'BR_JZ', { cls: 'lbl-amber', size: 11 });
    // BR_JC = EE & C
    const gJc = s.gate('AND2', 720, 792);
    inTag(gJc.ins[0], 'EE', 'EE');
    inTag(gJc.ins[1], 'C', 'C');
    s.wire([[gJc.out.x, gJc.out.y], [904, gJc.out.y], [904, 820], [1000, 820]], 'BR_JC', {});
    s.text(820, 806, 'BR_JC', { cls: 'lbl-amber', size: 11 });
    // BR_RAW = EC | BR_JZ | BR_JC
    const or3 = s.gate('OR3', 1000, 763);
    inTag(or3.ins[1], 'EC', 'EC');
    s.text(1000, 752, 'OR3 → BR_RAW', { cls: 'lbl-dim', size: 9.5 });
    s.wire([[or3.out.x, or3.out.y], [1072, or3.out.y], [1072, 780], [1140, 780]], 'BR_RAW', {});
    s.text(1076, 768, 'BR_RAW', { cls: 'lbl-dim', size: 9.5 });
    const gLoad = s.gate('AND2', 1140, 754, { accent: true });
    inTag(gLoad.ins[1], 'T', 'T');
    s.wire([[gLoad.out.x, gLoad.out.y], [1212, gLoad.out.y]], 'PC_LOAD', {});
    s.flag(1216, gLoad.out.y, 'PC_LOAD', { align: 'left', net: 'PC_LOAD', size: 13 });
    s.text(1304, 780, 'если PC_LOAD = 1,', { cls: 'lbl-dim', size: 10.2 });
    s.text(1304, 797, 'на фронте PC ← OPR', { cls: 'lbl-dim', size: 10.2 });
    s.text(1304, 814, '(лист 03).', { cls: 'lbl-dim', size: 10.2 });
    s.wire([[640, 850], [1430, 850]], null, { cls: 'ghost' });
    s.text(640, 878, 'JMP: безусловный  •  JZ: если A = 0  •  JC: если C = 1.  Все три используют OPR[3:0] как адрес перехода.', { cls: 'lbl', size: 11.5 });
    s.text(640, 900, 'Если переход не выбран, PC_LOAD = 0 и счётчик команд хранит значение (лист 03).', { cls: 'lbl-dim', size: 10.8 });

    s.callout(556, 80, 1);
    s.callout(1418, 122, 2);
    s.callout(1418, 684, 3);

    return s;
  }

  /* ================================================================== */
  /*  ЛИСТ 07 · АЛУ, АККУМУЛЯТОР A, ПЕРЕНОС C, ВЫХОД OUT                 */
  /* ================================================================== */
  function buildDatapath(meta, ctx) {
    const s = new KIT.Sheet(meta);
    const L = liveDefaults(ctx);
    const mc = K.COUNTS.modules.filter(function (m) { return m.id === 'datapath'; })[0];

    function inTag(pin, text, net, opts) {
      opts = opts || {};
      const x = pin.x - 8;
      s.text(x, pin.y + 4.5, text, { cls: opts.cls || 'lbl', size: opts.size || 12, anchor: 'end' });
      s.wire([[x, pin.y], [pin.x, pin.y]], net, {});
    }
    function inTagC(pin, text, net) { inTag(pin, text, net, { cls: 'lbl-amber' }); }
    function selTag(pin, text, net) {
      s.wire([[pin.x, pin.y], [pin.x, pin.y + 8]], net, {});
      s.text(pin.x, pin.y + 21, text, { cls: 'lbl-amber', size: 12, anchor: 'middle' });
    }
    function outTag(pin, text, net, dx, cls) {
      dx = dx == null ? 10 : dx;
      s.wire([[pin.x, pin.y], [pin.x + dx, pin.y]], net, {});
      s.text(pin.x + dx + 4, pin.y + 4.5, text, { cls: cls || 'lbl', size: 12 });
    }

    /* ================= АЛУ ================= */
    s.panel(60, 90, 820, 470, 'АЛУ · 1 БИТ · КОМБИНАЦИОННАЯ ЛОГИКА');
    // функции
    const gP = s.gate('XOR2', 160, 150);
    inTag(gP.ins[0], 'A', 'A'); inTag(gP.ins[1], 'M', 'RAM_Q');
    outTag(gP.out, 'P = A⊕M', 'P');
    const gAnd = s.gate('AND2', 160, 232);
    inTag(gAnd.ins[0], 'A', 'A'); inTag(gAnd.ins[1], 'M', 'RAM_Q');
    outTag(gAnd.out, 'AND_VAL', 'AND_VAL');
    const gOr = s.gate('OR2', 160, 314);
    inTag(gOr.ins[0], 'A', 'A'); inTag(gOr.ins[1], 'M', 'RAM_Q');
    outTag(gOr.out, 'OR_VAL', 'OR_VAL');
    const gNot = s.gate('NOT', 160, 414);
    inTag(gNot.ins[0], 'A', 'A');
    s.wire([[gNot.out.x, gNot.out.y], [224, gNot.out.y]], 'NOT_A', {});
    s.flag(228, gNot.out.y, 'NOT_A', { align: 'left', net: 'NOT_A', size: 13 });

    const gSum = s.gate('XOR2', 360, 150);
    inTag(gSum.ins[0], 'P', 'P'); inTag(gSum.ins[1], 'C', 'C');
    outTag(gSum.out, 'SUM = P⊕C', 'SUM');
    const gPC = s.gate('AND2', 360, 252);
    inTag(gPC.ins[0], 'P', 'P'); inTag(gPC.ins[1], 'C', 'C');
    outTag(gPC.out, 'P·C', 'P_AND_C');
    const gCarry = s.gate('OR2', 540, 238);
    // верхний вход: P·C, нижний: AND_VAL
    s.wire([[gPC.out.x, gPC.out.y], [478, gPC.out.y], [478, gCarry.ins[0].y], [gCarry.ins[0].x, gCarry.ins[0].y]], 'P_AND_C', {});
    inTag(gCarry.ins[1], 'AND_VAL', 'AND_VAL');
    s.wire([[gCarry.out.x, gCarry.out.y], [600, gCarry.out.y]], 'CARRY', {});
    s.flag(604, gCarry.out.y, 'CARRY', { align: 'left', net: 'CARRY', size: 13 });

    // мультиплексоры выбора функции
    const fHi = s.gate('MUX2', 620, 158);
    inTag(fHi.in0, 'P', 'P'); inTag(fHi.in1, 'SUM', 'SUM'); selTag(fHi.sel, 'OP0', 'OP0');
    outTag(fHi.out, 'F_HI', 'F_HI');
    const fLo = s.gate('MUX2', 620, 352);
    inTag(fLo.in0, 'AND_VAL', 'AND_VAL'); inTag(fLo.in1, 'OR_VAL', 'OR_VAL'); selTag(fLo.sel, 'OP0', 'OP0');
    outTag(fLo.out, 'F_LO', 'F_LO');
    const f4 = s.gate('MUX2', 736, 244);
    inTag(f4.in0, 'F_LO', 'F_LO'); inTag(f4.in1, 'F_HI', 'F_HI'); selTag(f4.sel, 'OP1', 'OP1');
    outTag(f4.out, 'F4', 'F4');
    const aluMux = s.gate('MUX2', 736, 424, { accent: true });
    inTag(aluMux.in0, 'F4', 'F4');
    inTag(aluMux.in1, 'NOT_A', 'NOT_A'); selTag(aluMux.sel, 'E8', 'E8');
    s.wire([[aluMux.out.x, aluMux.out.y], [808, aluMux.out.y]], 'ALU_F', {});
    s.flag(812, aluMux.out.y, 'ALU_F', { align: 'left', net: 'ALU_F', size: 13 });
    s.text(80, 518, 'F_LO: OP0=0 → AND_VAL, OP0=1 → OR_VAL.   F_HI: OP0=0 → P (XOR), OP0=1 → SUM (ADC).', { cls: 'lbl', size: 10.4 });
    s.text(80, 537, 'F4: OP1=0 → F_LO, OP1=1 → F_HI.   E8=1 → NOT_A (команда NOT); при E8=0 выбирается F4.', { cls: 'lbl', size: 10.4 });
    s.callout(844, 112, 1);

    /* ================= A · аккумулятор ================= */
    s.panel(60, 575, 820, 350, 'A · АККУМУЛЯТОР · ЦЕПОЧКА ИЗ 5 МУЛЬТИПЛЕКСОРОВ');
    const chain = [
      { in0: 'A', in1: 'ALU_F', sel: 'S_ALU' },
      { in0: 'A_M1', in1: 'OPR0', sel: 'S_IMM' },
      { in0: 'A_M2', in1: 'M', sel: 'S_LDA', netIn1: 'RAM_Q' },
      { in0: 'A_M3', in1: 'C', sel: 'S_LDC' },
      { in0: 'A_M4', in1: 'IN', sel: 'S_IN' }
    ];
    const muxY = 652, muxX0 = 92, muxStep = 122;
    const muxes = [];
    chain.forEach(function (cfg, i) {
      const mx = muxX0 + i * muxStep;
      const m = s.gate('MUX2', mx, muxY, i === 0 ? { accent: true } : {});
      muxes.push(m);
      if (i === 0) {
        inTag(m.in0, cfg.in0, 'A');
        inTag(m.in1, cfg.in1, 'ALU_F');
      } else {
        // in0 приходит проводом от предыдущего MUX
        const prev = muxes[i - 1];
        s.wire([[prev.out.x, prev.out.y], [prev.out.x + 22, prev.out.y], [prev.out.x + 22, m.in0.y], [m.in0.x, m.in0.y]], 'A_M' + i, {});
        inTag(m.in1, cfg.in1, cfg.netIn1 || cfg.in1);
      }
      selTag(m.sel, cfg.sel, cfg.sel);
    });
    s.wire([[muxes[4].out.x, muxes[4].out.y], [730, muxes[4].out.y]], 'D_A', {});
    s.text(680, muxes[4].out.y - 8, 'D_A', { cls: 'lbl-dim', size: 10 });
    const ffA = s.gate('DFFR', 730, 662, { accent: true });
    inTagC(ffA.CLK, 'CLK_CPU', 'CLK_CPU');
    s.wire([[ffA.R.x, ffA.R.y], [ffA.R.x, 764]], 'RST', {});
    s.flag(ffA.R.x, 776, 'RST', { align: 'center', net: 'RST', size: 12.5 });
    s.wire([[ffA.Q.x, ffA.Q.y], [834, ffA.Q.y]], 'A', {});
    s.flag(838, ffA.Q.y, 'A', { align: 'left', net: 'A', size: 14 });
    s.text(96, 632, L.aBig, { cls: 'xlive', size: 17, live: 'aBig' });
    s.wire([[80, 800], [868, 800]], null, { cls: 'ghost' });
    const aNotes = [
      'M1: S_ALU=1 → ALU_F, иначе A (хранение).   M2: S_IMM=1 → OPR0 (LDA #).   M3: S_LDA=1 → RAM_Q (LDA [a]).',
      'M4: S_LDC=1 → C.   M5: S_IN=1 → IN.   Если все S_* = 0 (выборка, STA, OUT, переходы), выбирается A — аккумулятор хранит значение.',
      'В любой команде активен максимум один S_*, поэтому приоритет между источниками не нужен. Запись A происходит по фронту CLK_CPU.'
    ];
    let ay = 826;
    aNotes.forEach(function (t) { ay = para(s, 80, ay, t, { chars: 108, lh: 19.5, size: 11.2 }) + 2; });
    s.callout(864, 594, 2);

    /* ================= C · перенос ================= */
    s.panel(900, 90, 540, 250, 'C · ПЕРЕНОС');
    const cMux = s.gate('MUX2', 980, 148);
    inTag(cMux.in0, 'CARRY', 'CARRY'); inTag(cMux.in1, 'C', 'C'); selTag(cMux.sel, 'S_ADD', 'S_ADD');
    outTag(cMux.out, 'C_MUX', 'C_MUX');
    const gClrNot = s.gate('NOT', 1170, 256);
    inTagC(gClrNot.ins[0], 'S_CLC', 'S_CLC');
    outTag(gClrNot.out, 'S_CLC_N', 'S_CLC_N', 10);
    const gCAnd = s.gate('AND2', 1170, 160);
    inTag(gCAnd.ins[0], 'C_MUX', 'C_MUX');
    inTag(gCAnd.ins[1], 'S_CLC_N', 'S_CLC_N');
    s.wire([[gCAnd.out.x, gCAnd.out.y], [1260, gCAnd.out.y], [1260, 191], [1296, 191]], 'D_C', {});
    s.text(1232, 181, 'D_C', { cls: 'lbl-dim', size: 9.5 });
    const ffC = s.gate('DFFR', 1296, 169, { accent: true });
    inTagC(ffC.CLK, 'CLK_CPU', 'CLK_CPU');
    s.wire([[ffC.R.x, ffC.R.y], [ffC.R.x, 270]], 'RST', {});
    s.flag(ffC.R.x, 282, 'RST', { align: 'center', net: 'RST', size: 12.5 });
    s.wire([[ffC.Q.x, ffC.Q.y], [1400, ffC.Q.y]], 'C', {});
    s.flag(1404, ffC.Q.y, 'C', { align: 'left', net: 'C', size: 14 });
    s.text(926, 306, 'D_C = (S_ADD ? CARRY : C) · ~S_CLC.', { cls: 'lbl-amber', size: 11.5 });
    s.text(926, 325, 'CLC сбрасывает C; ADC пишет CARRY; остальные команды C не меняют.', { cls: 'lbl-dim', size: 10.2 });

    /* ================= OUT ================= */
    s.panel(900, 360, 540, 232, 'OUT · ЗАЩЁЛКА СВЕТОДИОДА');
    const oMux = s.gate('MUX2', 960, 428);
    inTag(oMux.in0, 'OUT', 'OUT'); inTag(oMux.in1, 'A', 'A'); selTag(oMux.sel, 'S_OUT', 'S_OUT');
    s.wire([[oMux.out.x, oMux.out.y], [1180, oMux.out.y]], 'D_OUT', {});
    s.text(1040, oMux.out.y - 8, 'D_OUT', { cls: 'lbl-dim', size: 10 });
    const ffO = s.gate('DFFR', 1180, 438, { accent: true });
    inTagC(ffO.CLK, 'CLK_CPU', 'CLK_CPU');
    s.wire([[ffO.R.x, ffO.R.y], [ffO.R.x, 540]], 'RST', {});
    s.flag(ffO.R.x, 554, 'RST', { align: 'center', net: 'RST', size: 12.5 });
    s.wire([[ffO.Q.x, ffO.Q.y], [1290, ffO.Q.y]], 'OUT', {});
    s.flag(1294, ffO.Q.y, 'OUT', { align: 'left', net: 'OUT', size: 14 });
    s.text(1330, ffO.Q.y + 28, L.out, { cls: 'live', size: 12.5, live: 'out' });
    let oy = 532;
    oy = para(s, 926, oy, 'D_OUT = S_OUT ? A : OUT. Выход идёт на драйвер светодиода 2N7000 (лист 08).', { chars: 42, lh: 15.5, size: 10.3 }) + 3;
    oy = para(s, 926, oy, 'Защёлка обновляется командой OUT и сбрасывается по RST.', { chars: 42, lh: 15.5, size: 10.3 });

    /* ================= формулы и состав ================= */
    s.panel(900, 610, 540, 315, 'АЛУ · ФУНКЦИИ И СОСТАВ');
    const lines = [
      ['P = A ⊕ M', 'AND_VAL = A · M', 'OR_VAL = A + M', 'NOT_A = ~A'],
      ['SUM = P ⊕ C', 'CARRY = A·M + P·C', '', ''],
      ['OP1 OP0 E8', 'функция ALU_F', 'команда', ''],
      ['0 0 0', 'F_LO = AND_VAL', 'AND [a]', ''],
      ['0 1 0', 'F_LO = OR_VAL', 'OR [a]', ''],
      ['1 0 0', 'F_HI = P', 'XOR [a]', ''],
      ['1 1 0', 'F_HI = SUM', 'ADC [a]', ''],
      ['x x 1', 'NOT_A', 'NOT', '']
    ];
    let ny = 654;
    lines.forEach(function (cols, idx) {
      if (idx === 2) { ny += 6; s.text(920, ny, cols[0], { cls: 'lbl-dim', size: 10.5 }); s.text(1070, ny, cols[1], { cls: 'lbl-dim', size: 10.5 }); s.text(1260, ny, cols[2], { cls: 'lbl-dim', size: 10.5 }); ny += 20; return; }
      if (idx > 2) {
        s.text(920, ny, cols[0], { cls: 'lbl-amber', size: 11.5 });
        s.text(1070, ny, cols[1], { cls: 'lbl', size: 11.5 });
        s.text(1260, ny, cols[2], { cls: 'lbl-dim', size: 11.5 });
        ny += 19.5; return;
      }
      s.text(920, ny, cols[0], { cls: 'lbl-amber', size: 11.8 });
      s.text(1070, ny, cols[1], { cls: 'lbl', size: 11.5 });
      if (cols[2]) s.text(1260, ny, cols[2], { cls: 'lbl-dim', size: 11.5 });
      ny += 21;
    });
    // итог
    s.wire([[920, 832], [1420, 832]], null, { cls: 'ghost' });
    s.text(920, 856, 'Состав: 3×DFFR · 11×MUX2 · 2×XOR2 · 3×AND2 · 2×OR2 · 2×NOT', { cls: 'lbl-dim', size: 10.8 });
    s.text(920, 878, 'Итого: ' + mc.gates + ' вентилей NAND-экв. · ≈ ' + mc.fet + ' МОП-транзисторов', { cls: 'lbl-green', size: 11.5 });
    s.text(920, 902, 'M = RAM_Q (выход ОЗУ по адресу OPR[2:0]); A, C, RAM_Q, CARRY, ALU_F — одноразрядные.', { cls: 'lbl-dim', size: 10.2 });
    s.callout(1420, 632, 3);

    return s;
  }

  /* ================================================================== */
  /*  ЛИСТ 08 · ОЗУ 8×1 И ПОРТЫ ВВОДА-ВЫВОДА                            */
  /* ================================================================== */
  function buildRAM(meta, ctx) {
    const s = new KIT.Sheet(meta);
    const L = liveDefaults(ctx);
    const mc = K.COUNTS.modules.filter(function (m) { return m.id === 'ram'; })[0];

    function inTag(pin, text, net, opts) {
      opts = opts || {};
      const x = pin.x - 8;
      s.text(x, pin.y + 4.5, text, { cls: opts.cls || 'lbl', size: opts.size || 12, anchor: 'end' });
      s.wire([[x, pin.y], [pin.x, pin.y]], net, {});
    }
    function outTag(pin, text, net, dx, cls) {
      dx = dx == null ? 10 : dx;
      s.wire([[pin.x, pin.y], [pin.x + dx, pin.y]], net, {});
      s.text(pin.x + dx + 4, pin.y + 4.5, text, { cls: cls || 'lbl', size: 12 });
    }

    /* --- дешифратор адреса 3→8 (SEL0..SEL7) --- */
    s.text(60, 80, 'ДЕШИФРАТОР АДРЕСА 3→8 · OPR[2:0]', { cls: 'lbl-dim', size: 11.5, ls: 0.4 });
    const T0 = 72, pair = 74;
    const railX = [];
    for (let b = 0; b < 3; b++) {
      const t = T0 + pair * b, c = t + 44;
      railX[b] = { 1: t, 0: c };
      s.gate('NOT', t, 104);
      s.wire([[t, 121], [t, 824]], 'OPR' + b, {});
      s.wire([[c, 121], [c, 824]], 'OPR' + b + '_N', {});
      s.flag(t, 154, 'OPR' + b, { align: 'center', net: 'OPR' + b, size: 11.2 });
      s.flag(c, 180, '~OPR' + b, { align: 'center', net: 'OPR' + b + '_N', size: 11.2 });
    }
    const gateX = 278, decStart = 228, decStep = 76;
    for (let k = 0; k < 8; k++) {
      const top = decStart + k * decStep;
      const g = s.gate('AND3', gateX, top);
      for (let idx = 0; idx < 3; idx++) {
        const b = 2 - idx;
        const val = (k >> b) & 1;
        const rx = railX[b][val];
        s.wire([[rx, g.ins[idx].y], [gateX, g.ins[idx].y]], val ? 'OPR' + b : 'OPR' + b + '_N', {});
        s.dot(rx, g.ins[idx].y, val ? 'OPR' + b : 'OPR' + b + '_N', 3.2);
      }
      s.wire([[g.out.x, g.out.y], [344, g.out.y]], 'SEL' + k, {});
      s.flag(348, g.out.y, 'SEL' + k, { align: 'left', net: 'SEL' + k, size: 12 });
    }

    /* --- заголовки колонок --- */
    s.text(436, 132, 'ЗАПИСЬ WEi', { cls: 'lbl-dim', size: 10.5, ls: 0.4 });
    s.text(584, 132, 'ЗАЩЁЛКИ', { cls: 'lbl-dim', size: 10.5, ls: 0.4 });
    s.text(708, 132, 'ЧТЕНИЕ', { cls: 'lbl-dim', size: 10.5, ls: 0.4 });
    s.text(812, 132, 'ДЕРЕВО OR → RAM_Q', { cls: 'lbl-dim', size: 10.5, ls: 0.4 });
    s.wire([[430, 142], [1178, 142]], null, { cls: 'ghost' });

    /* --- 8 разрядов ОЗУ --- */
    for (let i = 0; i < 8; i++) {
      const y = 166 + i * 92;
      // WE_i = RAM_WE & SEL_i
      const we = s.gate('AND2', 456, y + 21);
      inTag(we.ins[0], 'RAM_WE', 'RAM_WE', { cls: 'lbl-amber' });
      inTag(we.ins[1], 'SEL' + i, 'SEL' + i, { cls: 'lbl-green' });
      s.text(452, y + 15, 'RAM[' + i + ']', { cls: 'lbl-dim', size: 9.5 });
      // защёлка (без сброса: RST не меняет ОЗУ)
      const lat = s.gate('DLATCHR', 560, y, { accent: i === (ctx.state.ir & 7) });
      s.wire([[we.out.x, we.out.y], [560, lat.EN.y]], 'WE' + i, {});
      s.text(524, we.out.y - 6, 'WE' + i, { cls: 'lbl-dim', size: 9.5 });
      inTag(lat.D, 'A', 'A', { cls: 'lbl-amber' });
      // чтение: RAM_i & SEL_i
      const rd = s.gate('AND2', 698, y + 10);
      s.wire([[lat.Q.x, lat.Q.y], [rd.ins[0].x, rd.ins[0].y]], 'RAM' + i, {});
      inTag(rd.ins[1], 'SEL' + i, 'SEL' + i, { cls: 'lbl-green' });
      outTag(rd.out, 'RD' + i, 'RD' + i);
    }

    /* --- дерево OR 8→1 --- */
    const stage1 = [['RD0', 'RD1', 'RD01', 180], ['RD2', 'RD3', 'RD23', 300], ['RD4', 'RD5', 'RD45', 420], ['RD6', 'RD7', 'RD67', 540]];
    stage1.forEach(function (it) {
      const g = s.gate('OR2', 812, it[3]);
      inTag(g.ins[0], it[0], it[0], { size: 11.5 });
      inTag(g.ins[1], it[1], it[1], { size: 11.5 });
      outTag(g.out, it[2], it[2], 10);
    });
    const s2a = s.gate('OR2', 932, 235);
    inTag(s2a.ins[0], 'RD01', 'RD01', { size: 11.5 }); inTag(s2a.ins[1], 'RD23', 'RD23', { size: 11.5 });
    outTag(s2a.out, 'RD0123', 'RD0123', 10);
    const s2b = s.gate('OR2', 932, 475);
    inTag(s2b.ins[0], 'RD45', 'RD45', { size: 11.5 }); inTag(s2b.ins[1], 'RD67', 'RD67', { size: 11.5 });
    outTag(s2b.out, 'RD4567', 'RD4567', 10);
    const s3 = s.gate('OR2', 1054, 355, { accent: true });
    inTag(s3.ins[0], 'RD0123', 'RD0123', { size: 11.5 }); inTag(s3.ins[1], 'RD4567', 'RD4567', { size: 11.5 });
    s.wire([[s3.out.x, s3.out.y], [1122, s3.out.y]], 'RAM_Q', {});
    s.flag(1126, s3.out.y, 'RAM_Q', { align: 'left', net: 'RAM_Q', size: 13 });
    s.text(812, 620, 'RAM_Q = RAM[OPR[2:0]]', { cls: 'lbl-amber', size: 12 });
    s.text(812, 642, 'Чтение асинхронное: пока адрес', { cls: 'lbl-dim', size: 10.5 });
    s.text(812, 660, 'OPR[2:0] стабилен, RAM_Q уже', { cls: 'lbl-dim', size: 10.5 });
    s.text(812, 678, 'несёт нужный бит.', { cls: 'lbl-dim', size: 10.5 });
    s.callout(836, 162, 4);

    /* --- правые панели: ввод, вывод, замечания --- */
    // IN
    s.panel(1192, 100, 248, 290, 'IN · КНОПКА ВВОДА');
    s.vcc(1250, 158, '+5 В');
    s.wire([[1250, 158], [1250, 190]], null, {});
    s.wire([[1250, 190], [1250, 212]], null, {});
    // нормально разомкнутая тактовая кнопка: контакты и нажимная планка
    s.raw('<circle cx="1250" cy="190" r="3.2" fill="#0a1822" stroke="#d5e2ea" stroke-width="1.8"/>');
    s.raw('<circle cx="1250" cy="212" r="3.2" fill="#0a1822" stroke="#d5e2ea" stroke-width="1.8"/>');
    s.wire([[1230, 178], [1270, 178]], null, {});
    s.wire([[1250, 178], [1250, 164]], null, {});
    s.wire([[1250, 212], [1250, 240]], null, {});
    s.dot(1250, 240, 'IN');
    s.wire([[1250, 240], [1294, 240]], 'IN', {});
    s.flag(1298, 240, 'IN', { align: 'left', net: 'IN', size: 13 });
    s.resistor(1250, 240, 1250, 302, { value: '10 кОм' });
    s.gnd(1250, 302, {});
    s.text(1282, 176, 'SB1', { cls: 'lbl-dim', size: 10.5 });
    s.text(1208, 350, 'Нажата → IN = 1; 100 нФ', { cls: 'lbl-dim', size: 10.3 });
    s.text(1208, 367, 'параллельно кнопке — антидребезг.', { cls: 'lbl-dim', size: 10.3 });
    s.text(1208, 384, L.in || '', { cls: 'live', size: 11, live: 'in' });

    // OUT драйвер
    s.panel(1192, 405, 248, 330, 'OUT · ДРАЙВЕР LED');
    s.vcc(1260, 458, '+5 В');
    s.wire([[1260, 458], [1260, 462]], null, {});
    s.resistor(1260, 462, 1260, 506, { value: '330 Ω' });
    s.wire([[1260, 506], [1260, 522]], null, {});
    // светодиод (анод сверху)
    s.parts.push('<path d="M1252 522 L1268 522 L1260 540 Z" class="diode-body"/>');
    s.wire([[1252, 540], [1268, 540]], null, { cls: 'thin' });
    s.wire([[1260, 540], [1260, 566]], null, {});
    // стрелки света
    s.wire([[1274, 522], [1284, 512]], null, { cls: 'thin' });
    s.wire([[1274, 534], [1284, 524]], null, { cls: 'thin' });
    s.text(1290, 532, 'HL1', { cls: 'lbl-dim', size: 10.5 });
    // N-MOSFET Q1
    s.wire([[1260, 566], [1260, 576], [1248, 576]], null, {});
    s.wire([[1248, 568], [1248, 602]], null, {});
    s.wire([[1238, 570], [1238, 600]], null, {});
    s.wire([[1248, 592], [1260, 592], [1260, 616]], null, {});
    s.text(1230, 589.5, 'OUT', { cls: 'lbl-amber', size: 12, anchor: 'end' });
    s.wire([[1230, 585], [1238, 585]], 'OUT', {});
    s.gnd(1260, 616, {});
    s.text(1272, 590, 'Q1 · 2N7000', { cls: 'lbl-dim', size: 10.5 });
    s.text(1208, 668, 'OUT = 1 → Q1 открыт → HL1 горит.', { cls: 'lbl', size: 10.5 });
    s.text(1208, 686, 'Ток ≈ (5 − 2) / 330 ≈ 9 мА.', { cls: 'lbl-dim', size: 10.3 });
    s.text(1208, 704, 'Не подключайте LED прямо к DFFR:', { cls: 'lbl-orange', size: 10.2 });
    s.text(1208, 721, 'выход с подтяжкой 4,7 кОм не отдаст ток.', { cls: 'lbl-dim', size: 10.2 });

    // замечания
    s.panel(1192, 750, 248, 175, 'ОЗУ · ЗАМЕЧАНИЯ');
    const noteLines = [
      '• Запись: WEi=1 при T=1 (STA);',
      '  защёлка закрывается на спаде T.',
      '• WEi = RAM_WE·SELi. Чтение —',
      '  асинхронное, через дерево OR.',
      '• RST не сбрасывает ОЗУ: данные',
      '  сохраняются; после включения',
      '  случайны. Адрес — OPR[2:0].'
    ];
    noteLines.forEach(function (ln, i) { s.text(1208, 784 + i * 12.8, ln, { cls: 'lbl', size: 9.4 }); });
    s.wire([[1208, 870], [1424, 870]], null, { cls: 'ghost' });
    s.text(1208, 884, 'Состав: 8×DLATCHR (4×NAND2) · 8×AND3', { cls: 'lbl-dim', size: 8.9 });
    s.text(1208, 898, '16×AND2 · 7×OR2 · 3×NOT', { cls: 'lbl-dim', size: 9.0 });
    s.text(1208, 913, 'Итого: ' + mc.gates + ' вент. · ' + mc.fet + ' МОП', { cls: 'lbl-green', size: 9.8 });

    s.callout(380, 80, 1);
    s.callout(836, 162, 4);

    return s;
  }

  /* ================================================================== */
  /*  ЛИСТ 09 · ЯЧЕЙКИ: DFFR, DLATCHR, MUX2, XOR2                        */
  /* ================================================================== */
  function buildCells(meta, ctx) {
    const s = new KIT.Sheet(meta);

    function pinIn(pin, text, net, cls) {
      const x = pin.x - 8;
      s.text(x, pin.y + 4.5, text, { cls: cls || 'lbl', size: 11.5, anchor: 'end' });
      s.wire([[x, pin.y], [pin.x, pin.y]], net, {});
    }
    function pinOut(pin, text, net, cls, dx) {
      dx = dx == null ? 10 : dx;
      s.wire([[pin.x, pin.y], [pin.x + dx, pin.y]], net, {});
      s.text(pin.x + dx + 4, pin.y + 4.5, text, { cls: cls || 'lbl', size: 12 });
    }

    /* ================= DFFR ================= */
    s.panel(60, 88, 920, 432, 'DFFR · D-ТРИГГЕР С АСИНХРОННЫМ СБРОСОМ');
    s.text(78, 136, 'Мастер-защёлка (EN = CLK_CPU_N) + ведомая защёлка (EN = CLK_CPU) · 2×NAND3 + 8×NAND2', { cls: 'lbl-dim', size: 11 });
    s.wire([[506, 160], [506, 392]], null, { cls: 'ghost' });

    function latchCore(ox, oy, cfg, prefix) {
      s.text(ox, oy - 26, cfg.title, { cls: 'panel-title', size: 11 });
      s.text(ox, oy - 8, cfg.sub, { cls: 'lbl-dim', size: 10.2 });
      function tin(pin, text, net, cls) {
        const x = pin.x - 8;
        s.text(x, pin.y + 4.5, text, { cls: cls || 'lbl', size: 11, anchor: 'end' });
        s.wire([[x, pin.y], [pin.x, pin.y]], net, {});
      }
      function tout(pin, text, net, cls) {
        s.wire([[pin.x, pin.y], [pin.x + 8, pin.y]], net, {});
        s.text(pin.x + 12, pin.y + 4.5, text, { cls: cls || 'lbl', size: 11.5 });
      }
      // g1 = NAND3(D, EN, RST_N)
      const g1 = s.gate('NAND3', ox + 58, oy + 10);
      tin(g1.ins[0], cfg.dLabel, cfg.dNet, cfg.dCls || 'lbl-amber');
      tin(g1.ins[1], cfg.enLabel, cfg.enNet, 'lbl-amber');
      tin(g1.ins[2], 'RST_N', 'RST_N', 'lbl-green');
      tout(g1.out, 'g1', prefix + 'g1', 'lbl');
      // e = NAND2(CLK, RST_N) или OR2(EN, RST)
      const e = s.gate(cfg.eType, ox + 58, oy + 118);
      tin(e.ins[0], cfg.eIn0[0], cfg.eIn0[1], cfg.eIn0[2] || 'lbl-amber');
      tin(e.ins[1], cfg.eIn1[0], cfg.eIn1[1], cfg.eIn1[2] || 'lbl-green');
      tout(e.out, 'e', prefix + 'e', 'lbl');
      // g2 = NAND2(g1, e)
      const g2 = s.gate('NAND2', ox + 190, oy + 118);
      tin(g2.ins[0], 'g1', prefix + 'g1'); tin(g2.ins[1], 'e', prefix + 'e');
      tout(g2.out, 'g2', prefix + 'g2', 'lbl');
      // g3 = NAND2(g1, g4) → Q
      const g3 = s.gate('NAND2', ox + 190, oy + 12);
      tin(g3.ins[0], 'g1', prefix + 'g1'); tin(g3.ins[1], cfg.qbLabel, prefix + 'g4');
      tout(g3.out, cfg.qLabel, cfg.qNet, 'lbl-amber');
      // g4 = NAND2(g2, g3) → Q̄
      const g4 = s.gate('NAND2', ox + 324, oy + 12);
      tin(g4.ins[0], 'g2', prefix + 'g2'); tin(g4.ins[1], cfg.qLabel, cfg.qNet);
      tout(g4.out, cfg.qbLabel, prefix + 'g4', 'lbl-amber');
    }

    latchCore(76, 204, {
      title: 'МАСТЕР · прозрачна при CLK_CPU = 0', sub: 'EN = CLK_CPU_N',
      dLabel: 'D', dNet: 'D', enLabel: 'CLK_N', enNet: 'CLK_CPU_N',
      eType: 'NAND2', eIn0: ['CLK', 'CLK_CPU', 'lbl-amber'], eIn1: ['RST_N', 'RST_N', 'lbl-green'],
      qLabel: 'Qm', qbLabel: 'Q̄m', qNet: 'Q_M'
    }, 'M_');
    latchCore(526, 204, {
      title: 'ВЕДОМАЯ · прозрачна при CLK_CPU = 1', sub: 'EN = CLK_CPU',
      dLabel: 'Qm', dNet: 'Q_M', dCls: 'lbl-amber', enLabel: 'CLK', enNet: 'CLK_CPU',
      eType: 'NAND2', eIn0: ['CLK_N', 'CLK_CPU_N', 'lbl-amber'], eIn1: ['RST_N', 'RST_N', 'lbl-green'],
      qLabel: 'Q', qbLabel: 'Q̄', qNet: 'S_Q'
    }, 'S_');

    s.wire([[78, 402], [962, 402]], null, { cls: 'ghost' });
    s.text(78, 426, 'g1 = NAND3(D, EN, RST_N)    e = NAND2(~EN, RST_N)    g2 = NAND2(g1, e)    g3 = NAND2(g1, g4) = Q    g4 = NAND2(g2, g3) = Q̄', { cls: 'lbl-dim', size: 10.4 });
    s.text(78, 446, 'e = EN + RST = NAND2(~EN, RST_N). При RST = 1 (RST_N = 0): g1 = 1, e = 1 → g2 = 0 → Q = 0, Q̄ = 1 асинхронно, даже если CLK стоит.', { cls: 'lbl', size: 10.4 });
    s.text(78, 466, 'На фронте CLK_CPU (0 → 1): мастер закрывается (EN = 0), ведомая открывается (EN = 1) и выдаёт Q ← Q_M. Спад CLK_CPU запирает ведущую.', { cls: 'lbl', size: 10.4 });
    s.text(78, 493, 'DFFR: 10 каскадов · 22 МОП · 10 резисторов 4,7 кОм.   ~EN мастера = CLK_CPU, ~EN ведомой = CLK_CPU_N (готовые фазы такта).', { cls: 'lbl-green', size: 10.8 });
    s.callout(948, 110, 1);

    /* ================= DLATCHR ================= */
    s.panel(1000, 88, 440, 432, 'DLATCHR · ЗАЩЁЛКА ОЗУ · 4×NAND2');
    s.text(1014, 136, 'Прозрачна при EN = 1 (WEi); фиксирует данные при спаде T. Без сброса.', { cls: 'lbl-dim', size: 10.2 });
    (function drawLatchCell() {
      const ox = 1010, oy = 204;
      s.text(ox, oy - 26, 'ЗАЩЁЛКА ОЗУ · D = A, EN = WEi, Q = RAMi', { cls: 'panel-title', size: 10.5 });
      s.text(ox, oy - 8, 'RST не подключён: содержимое ОЗУ сохраняется', { cls: 'lbl-dim', size: 10 });
      function tin(pin, text, net, cls) {
        const x = pin.x - 8;
        s.text(x, pin.y + 4.5, text, { cls: cls || 'lbl', size: 11, anchor: 'end' });
        s.wire([[x, pin.y], [pin.x, pin.y]], net, {});
      }
      function tout(pin, text, net, cls) {
        s.wire([[pin.x, pin.y], [pin.x + 8, pin.y]], net, {});
        s.text(pin.x + 12, pin.y + 4.5, text, { cls: cls || 'lbl', size: 11.5 });
      }
      // g1 = NAND2(D, EN)
      const g1 = s.gate('NAND2', ox + 58, oy + 44);
      tin(g1.ins[0], 'D = A', 'A', 'lbl-amber'); tin(g1.ins[1], 'WEi', 'EN', 'lbl-amber');
      tout(g1.out, 'g1', 'L_g1');
      // g2 = NAND2(g1, EN)
      const g2 = s.gate('NAND2', ox + 190, oy + 110);
      tin(g2.ins[0], 'g1', 'L_g1'); tin(g2.ins[1], 'WEi', 'EN', 'lbl-amber');
      tout(g2.out, 'g2', 'L_g2');
      // g3 = NAND2(g1, g4) → Q
      const g3 = s.gate('NAND2', ox + 190, oy + 24);
      tin(g3.ins[0], 'g1', 'L_g1'); tin(g3.ins[1], 'Q̄', 'L_g4');
      tout(g3.out, 'Q', 'L_Q', 'lbl-amber');
      // g4 = NAND2(g2, g3) → Q̄
      const g4 = s.gate('NAND2', ox + 316, oy + 24);
      tin(g4.ins[0], 'g2', 'L_g2'); tin(g4.ins[1], 'Q', 'L_Q');
      tout(g4.out, 'Q̄', 'L_g4', 'lbl-amber');
    })();
    s.wire([[1014, 402], [1426, 402]], null, { cls: 'ghost' });
    s.text(1014, 426, 'g1 = NAND2(D, EN);  g2 = NAND2(g1, EN);', { cls: 'lbl', size: 10.5 });
    s.text(1014, 445, 'g3 = NAND2(g1, g4) = Q;  g4 = NAND2(g2, g3) = Q̄.', { cls: 'lbl', size: 10.5 });
    s.text(1014, 465, 'EN = 1: g1 = ~D, g2 = D → Q = D.  EN = 0: g1 = g2 = 1 → хранение.', { cls: 'lbl', size: 10.2 });
    s.text(1014, 486, 'Сброса нет: после включения ОЗУ случайно, RST его не меняет.', { cls: 'lbl-orange', size: 10.2 });
    s.text(1014, 505, 'DLATCHR: 4 каскада · 8 МОП · 4 резистора.', { cls: 'lbl-green', size: 10.5 });

    /* ================= MUX2 ================= */
    s.panel(60, 540, 450, 388, 'MUX2 · МУЛЬТИПЛЕКСОР 2:1');
    s.text(78, 586, 'Y = S ? B : A', { cls: 'lbl-amber', size: 14 });
    s.text(78, 606, 'NOT + 3×NAND2 · 4 каскада · 7 МОП · 4 резистора', { cls: 'lbl-dim', size: 10.5 });
    const nS = s.gate('NOT', 100, 660);
    pinIn(nS.ins[0], 'S', 'S', 'lbl-amber');
    pinOut(nS.out, '~S', 'NS', 'lbl');
    const mt0 = s.gate('NAND2', 236, 634);
    pinIn(mt0.ins[0], 'A', 'A'); pinIn(mt0.ins[1], '~S', 'NS');
    pinOut(mt0.out, 't0', 'T0');
    const mt1 = s.gate('NAND2', 236, 728);
    pinIn(mt1.ins[0], 'B', 'B'); pinIn(mt1.ins[1], 'S', 'S', 'lbl-amber');
    pinOut(mt1.out, 't1', 'T1');
    const mY = s.gate('NAND2', 362, 676, { accent: true });
    pinIn(mY.ins[0], 't0', 'T0'); pinIn(mY.ins[1], 't1', 'T1');
    pinOut(mY.out, 'Y', 'Y', 'lbl-amber');
    s.wire([[78, 800], [492, 800]], null, { cls: 'ghost' });
    s.text(78, 824, 't0 = NAND(A, ~S);  t1 = NAND(B, S);  Y = NAND(t0, t1)', { cls: 'lbl', size: 10.6 });
    s.text(78, 844, 'S = 0 → t0 = ~A, t1 = 1 → Y = A (вход 0).', { cls: 'lbl-dim', size: 10.4 });
    s.text(78, 863, 'S = 1 → t0 = 1, t1 = ~B → Y = B (вход 1).', { cls: 'lbl-dim', size: 10.4 });
    s.text(78, 884, '~S = NOT(S). Все 27 MUX2 в КУБ-1 построены по этой схеме.', { cls: 'lbl-dim', size: 10.4 });
    s.callout(486, 560, 2);

    /* ================= XOR2 ================= */
    s.panel(530, 540, 450, 388, 'XOR2 · СУММАТОР ПО МОДУЛЮ 2');
    s.text(548, 586, 'Y = A ⊕ B', { cls: 'lbl-amber', size: 14 });
    s.text(548, 606, '4×NAND2 · 4 каскада · 8 МОП · 4 резистора', { cls: 'lbl-dim', size: 10.5 });
    const x1 = s.gate('NAND2', 580, 640);
    pinIn(x1.ins[0], 'A', 'A'); pinIn(x1.ins[1], 'B', 'B');
    pinOut(x1.out, 'n1', 'X1');
    const x2 = s.gate('NAND2', 716, 624);
    pinIn(x2.ins[0], 'A', 'A'); pinIn(x2.ins[1], 'n1', 'X1');
    pinOut(x2.out, 'n2', 'X2');
    const x3 = s.gate('NAND2', 716, 716);
    pinIn(x3.ins[0], 'B', 'B'); pinIn(x3.ins[1], 'n1', 'X1');
    pinOut(x3.out, 'n3', 'X3');
    const xY = s.gate('NAND2', 842, 670, { accent: true });
    pinIn(xY.ins[0], 'n2', 'X2'); pinIn(xY.ins[1], 'n3', 'X3');
    pinOut(xY.out, 'Y', 'Y', 'lbl-amber');
    s.wire([[548, 800], [962, 800]], null, { cls: 'ghost' });
    s.text(548, 824, 'n1 = NAND(A, B);  n2 = NAND(A, n1);', { cls: 'lbl', size: 10.6 });
    s.text(548, 841, 'n3 = NAND(B, n1);  Y = NAND(n2, n3)', { cls: 'lbl', size: 10.6 });
    s.text(548, 861, 'A B | Y:   0 0 | 0    0 1 | 1    1 0 | 1    1 1 | 0', { cls: 'lbl-amber', size: 10.6 });
    s.text(548, 881, 'XNOR = XOR + NOT: 5×NAND2 = 10 МОП, 5 резисторов.', { cls: 'lbl-dim', size: 10.4 });
    s.text(548, 901, 'В КУБ-1: 3×XOR2 в PC и 2×XOR2 в АЛУ (P и SUM).', { cls: 'lbl-dim', size: 10.4 });
    s.callout(956, 560, 3);

    /* ================= таблица каскадов ================= */
    s.panel(1000, 540, 440, 388, 'БАЗОВЫЕ ЭЛЕМЕНТЫ · ЦЕНА');
    s.text(1016, 588, 'ЭЛЕМЕНТ', { cls: 'lbl-dim', size: 10 }); s.text(1135, 588, 'РЕАЛИЗАЦИЯ', { cls: 'lbl-dim', size: 10 }); s.text(1300, 588, 'КАСК.', { cls: 'lbl-dim', size: 10 }); s.text(1362, 588, 'МОП', { cls: 'lbl-dim', size: 10 });
    s.wire([[1016, 596], [1424, 596]], null, { cls: 'ghost' });
    const rowsT = [
      ['NOT', 'NAND1 (1 вход)', 1, 1],
      ['NAND2 / NOR2', '2 МОП', 1, 2],
      ['NAND3 / NOR3', '3 МОП', 1, 3],
      ['AND2 / OR2', 'NAND/NOR + NOT', 2, 3],
      ['AND3 / OR3', 'NAND3/NOR3 + NOT', 2, 4],
      ['AND4 / OR4', 'NAND4/NOR4 + NOT', 2, 5],
      ['XOR2', '4×NAND2', 4, 8],
      ['MUX2', 'NOT + 3×NAND2', 4, 7],
      ['DLATCHR', '4×NAND2 (без сброса)', 4, 8],
      ['DFFR', '2×(NAND3 + 4×NAND2)', 10, 22]
    ];
    rowsT.forEach(function (r, i) {
      const yy = 618 + i * 25.5;
      s.text(1016, yy, r[0], { cls: 'lbl-amber', size: 11.2 });
      s.text(1135, yy, r[1], { cls: 'lbl-dim', size: 10.6 });
      s.text(1310, yy, String(r[2]), { cls: 'lbl', size: 11.2, anchor: 'middle' });
      s.text(1372, yy, String(r[3]), { cls: 'lbl', size: 11.2, anchor: 'middle' });
    });
    s.wire([[1016, 878], [1424, 878]], null, { cls: 'ghost' });
    s.text(1016, 897, '1 каскад = 1 резистор 4,7 кОм на +5 В; NOT — это NAND1 (1 МОП).', { cls: 'lbl-dim', size: 10 });
    s.text(1016, 914, 'AND = NAND + NOT; OR = NOR + NOT. OR делается через NOR.', { cls: 'lbl-dim', size: 10 });
    s.callout(1420, 560, 4);

    return s;
  }

  /* ================================================================== */
  /*  ЛИСТ 10 · ТРАНЗИСТОРНЫЙ УРОВЕНЬ · RTL НА 2N7000                    */
  /* ================================================================== */
  function buildTransistors(meta, ctx) {
    const s = new KIT.Sheet(meta);

    function nmos(x, y, label, lblX, lblY) {
      const segs = [[0, 10], [13, 23], [26, 36]];
      segs.forEach(function (sg) {
        s.raw('<line x1="' + x + '" y1="' + (y + sg[0]) + '" x2="' + x + '" y2="' + (y + sg[1]) + '" stroke="#d5e2ea" stroke-width="2.8" stroke-linecap="round"/>');
      });
      s.raw('<line x1="' + (x - 9) + '" y1="' + (y + 3) + '" x2="' + (x - 9) + '" y2="' + (y + 33) + '" stroke="#d5e2ea" stroke-width="2.8" stroke-linecap="round"/>');
      s.wire([[x - 36, y + 18], [x - 9, y + 18]], null, {});
      s.wire([[x, y - 16], [x, y]], null, {});
      s.wire([[x, y + 36], [x, y + 52]], null, {});
      s.text(lblX, lblY, label, { cls: 'lbl-dim', size: 10.5 });
      return { D: { x: x, y: y - 16 }, S: { x: x, y: y + 52 }, G: { x: x - 36, y: y + 18 } };
    }
    function tag(pin, text, net) {
      const x = pin.x - 8;
      s.text(x, pin.y + 4.5, text, { cls: 'lbl-amber', size: 12, anchor: 'end' });
      s.wire([[x, pin.y], [pin.x, pin.y]], net, {});
    }

    /* ================= NAND2 ================= */
    s.panel(60, 90, 460, 395, 'NAND2 · RTL НА 2N7000');
    s.vcc(160, 152, '+5 В');
    s.wire([[160, 152], [160, 164]], null, {});
    s.resistor(160, 164, 160, 208, { value: '4,7 кОм' });
    s.wire([[160, 208], [160, 230]], null, {});
    s.dot(160, 219, 'Y');
    s.wire([[160, 219], [240, 219]], 'Y', {});
    s.flag(244, 219, 'Y', { align: 'left', net: 'Y', size: 13 });
    const q1 = nmos(160, 246, 'Q1 · 2N7000', 174, 254);
    const q2 = nmos(160, 314, 'Q2 · 2N7000', 174, 322);
    s.dot(160, q2.D.y, null);
    s.gnd(160, q2.S.y, {});
    s.flag(86, q1.G.y, 'A', { align: 'left', net: 'A', size: 13 });
    s.flag(86, q2.G.y, 'B', { align: 'left', net: 'B', size: 13 });
    s.wire([[120, q1.G.y], [q1.G.x, q1.G.y]], 'A', {});
    s.wire([[120, q2.G.y], [q2.G.x, q2.G.y]], 'B', {});
    s.text(300, 178, 'A  B | Y', { cls: 'lbl-amber', size: 12 });
    s.text(300, 198, '0  0 | 1', { cls: 'lbl', size: 12 });
    s.text(300, 216, '0  1 | 1', { cls: 'lbl', size: 12 });
    s.text(300, 234, '1  0 | 1', { cls: 'lbl', size: 12 });
    s.text(300, 252, '1  1 | 0', { cls: 'lbl-amber', size: 12 });
    s.wire([[300, 264], [480, 264]], null, { cls: 'ghost' });
    s.text(300, 286, 'R = 4,7 кОм → +5 В', { cls: 'lbl-dim', size: 10.5 });
    s.text(300, 304, 'I₀ ≈ 5 В / 4,7 кОм ≈ 1 мА', { cls: 'lbl-dim', size: 10.5 });
    s.text(300, 322, 'Y = 1: резистор тянет вверх', { cls: 'lbl-dim', size: 10.5 });
    s.text(300, 340, 'Y = 0: оба МОП открыты', { cls: 'lbl-dim', size: 10.5 });
    s.text(300, 370, '2N7000 (TO-92):', { cls: 'lbl-amber', size: 10.5 });
    s.text(300, 388, '1 — S · 2 — G · 3 — D', { cls: 'lbl', size: 10.5 });
    s.wire([[300, 400], [480, 400]], null, { cls: 'ghost' });
    s.text(300, 420, 'Сверяйтесь с даташитом:', { cls: 'lbl-orange', size: 10 });
    s.text(300, 436, 'у BS170 другой порядок выводов!', { cls: 'lbl-orange', size: 10 });
    s.text(300, 464, 'Y = ~(A · B)', { cls: 'lbl-amber', size: 13 });
    s.callout(486, 110, 1);

    /* ================= NAND3 / NAND4 ================= */
    s.panel(540, 90, 430, 395, 'NAND3 · NAND4 · ПОСЛЕДОВАТЕЛЬНО');
    s.vcc(650, 152, '+5 В');
    s.wire([[650, 152], [650, 162]], null, {});
    s.resistor(650, 162, 650, 206, { value: '4,7 кОм' });
    s.wire([[650, 206], [650, 226]], null, {});
    s.dot(650, 216, 'Y');
    s.wire([[650, 216], [726, 216]], 'Y', {});
    s.flag(730, 216, 'Y', { align: 'left', net: 'Y', size: 13 });
    const n1 = nmos(650, 226, 'Q1', 664, 234);
    const n2 = nmos(650, 294, 'Q2', 664, 302);
    const n3 = nmos(650, 362, 'Q3', 664, 370);
    s.dot(650, n2.D.y, null); s.dot(650, n3.D.y, null);
    s.gnd(650, n3.S.y, {});
    tag(n1.G, 'A', 'A'); tag(n2.G, 'B', 'B'); tag(n3.G, 'C', 'C');
    s.text(792, 186, 'Последовательно:', { cls: 'lbl-dim', size: 10.5 });
    s.text(792, 204, '3 МОП + 4,7 кОм', { cls: 'lbl', size: 11 });
    s.text(792, 230, 'Y = ~(A·B·C)', { cls: 'lbl-amber', size: 12.5 });
    s.text(792, 262, 'NAND4: + ещё один МОП', { cls: 'lbl-dim', size: 10.2 });
    s.text(792, 280, 'в ту же цепочку.', { cls: 'lbl-dim', size: 10.2 });
    s.text(792, 308, '4 последовательных —', { cls: 'lbl-dim', size: 10.2 });
    s.text(792, 326, 'практический предел.', { cls: 'lbl-dim', size: 10.2 });
    s.text(792, 354, 'AND4 = NAND4 + NOT', { cls: 'lbl-green', size: 11 });
    s.text(792, 372, '(2 каскада, 5 МОП, 2 R)', { cls: 'lbl-dim', size: 10 });
    s.wire([[560, 442], [952, 442]], null, { cls: 'ghost' });
    s.text(560, 464, 'AND4 = NAND4 + NOT. Так собраны 32 элемента AND4 дешифраторов.', { cls: 'lbl', size: 10.4 });

    /* ================= NOR2 / NOT ================= */
    s.panel(990, 90, 450, 395, 'NOR2 · NOT · ПАРАЛЛЕЛЬНО');
    s.vcc(1080, 152, '+5 В');
    s.wire([[1080, 152], [1080, 162]], null, {});
    s.resistor(1080, 162, 1080, 204, { value: '4,7 кОм' });
    s.wire([[1080, 204], [1080, 222]], null, {});
    s.dot(1080, 222, 'Y');
    s.wire([[1044, 222], [1140, 222]], 'Y', {});
    s.flag(1144, 222, 'Y', { align: 'left', net: 'Y', size: 13 });
    const p1 = nmos(1044, 246, 'Q1', 1056, 254);
    const p2 = nmos(1116, 246, 'Q2', 1128, 254);
    s.wire([[1044, 222], [1044, p1.D.y]], null, {});
    s.wire([[1116, 222], [1116, p2.D.y]], null, {});
    s.wire([[1044, p1.S.y], [1116, p2.S.y]], null, {});
    s.dot(1080, p1.S.y, null);
    s.gnd(1080, p1.S.y, {});
    tag(p1.G, 'A', 'A'); tag(p2.G, 'B', 'B');
    s.text(1206, 178, 'A  B | Y', { cls: 'lbl-amber', size: 11.5 });
    s.text(1206, 197, '0  0 | 1', { cls: 'lbl', size: 11.5 });
    s.text(1206, 215, '0  1 | 0', { cls: 'lbl-amber', size: 11.5 });
    s.text(1206, 233, '1  0 | 0', { cls: 'lbl-amber', size: 11.5 });
    s.text(1206, 251, '1  1 | 0', { cls: 'lbl-amber', size: 11.5 });
    s.text(1206, 286, 'Y = ~(A + B)', { cls: 'lbl-amber', size: 11.5 });
    s.text(1206, 310, 'Параллельно — NOR.', { cls: 'lbl-dim', size: 10.2 });
    s.text(1206, 327, 'NOT = 1 МОП + 4,7 кОм', { cls: 'lbl-dim', size: 10.2 });
    s.text(1206, 344, '(затвор = вход).', { cls: 'lbl-dim', size: 10.2 });
    s.text(1206, 370, 'OR2 = NOR2 + NOT:', { cls: 'lbl-green', size: 10.5 });
    s.text(1206, 387, '3 МОП, 2 резистора.', { cls: 'lbl-dim', size: 10.2 });
    s.wire([[1010, 442], [1420, 442]], null, { cls: 'ghost' });
    s.text(1010, 464, 'Последовательные МОП → NAND, параллельные → NOR. OR = NOR + NOT.', { cls: 'lbl', size: 10.2 });

    /* ================= правила RTL ================= */
    s.panel(60, 505, 660, 423, 'RTL НА 2N7000 · ПРАВИЛА И ЦИФРЫ');
    const rules = [
      '• Выход каждого вентиля подтянут к +5 В резистором 4,7 кОм. В КУБ-1 ' + K.COUNTS.totals.gates + ' каскадов → ' + K.COUNTS.totals.gates + ' резисторов и ' + K.COUNTS.totals.fet + ' МОП 2N7000.',
      '• «1» — это +5 В через резистор (ток нагрузки не нужен), «0» — открытый МОП на GND, около 1 мА на каскад.',
      '• Входы — только затворы: по постоянному току fanout не ограничен, важна ёмкость. τ ≈ 4,7 кОм × C_нагрузки: при 50–150 пФ это доли микросекунды.',
      '• Все входы должны быть подключены: к выходу, к +5 В или к GND. Висячий затвор = случайные переключения.',
      '• NAND4 (4 МОП последовательно) даёт «0» ниже 0,1 В при 4,7 кОм; шире 4 входов не делайте.',
      '• Внешние кнопки: 10 кОм на GND, кнопка на +5 В, 100 нФ параллельно кнопке.',
      '• ПЗУ: столбцы на GND через 100 кОм (не 10 кОм!) — иначе высокий уровень просядет до ~3 В.',
      '• Светодиод — только через драйвер 2N7000 и 330 Ом: выход DFFR с подтяжкой 4,7 кОм не отдаст 9 мА.',
      '• Питание +5 В, ≥ 1 А: пиковый ток логики ≈ ' + (K.computeBOM('blink').summary.peakCurrentmA / 1000).toFixed(2).replace('.', ',') + ' А. Блокировочный конденсатор 100 нФ на каждые 5 вентилей + 470 мкФ по шине питания.',
      '• 2N7000 (TO-92): 1 — исток, 2 — затвор, 3 — сток. У BS170 другой порядок выводов — проверьте даташит перед пайкой!'
    ];
    let ry = 560;
    rules.forEach(function (r) { ry = para(s, 78, ry, r, { chars: 91, lh: 16.5, size: 10.5 }) + 5; });
    s.text(78, 908, 'Все величины напряжений — относительно общего провода GND (0 В).', { cls: 'lbl-dim', size: 10.2 });

    /* ================= сборка и проверка ================= */
    s.panel(750, 505, 690, 423, 'СБОРКА, ПРОВЕРКА, ЧАСТЫЕ ОШИБКИ');
    s.text(770, 560, 'ПОРЯДОК СБОРКИ', { cls: 'panel-title', size: 11 });
    const steps = [
      '1. Питание +5 В и GND, 470 мкФ + 100 нФ.',
      '2. Один NAND2 → проверьте таблицу A,B.',
      '3. DFFR: RST=1 → Q=0; D=1, фронт → Q=1.',
      '4. T-триггер: Q переключается каждым фронтом.',
      '5. PC: +1 на каждом такте, загрузка OPR.',
      '6. ПЗУ: проверьте D0…D7 при PC=0…F.',
      '7. IR и УУ: стробы S_* по таблице команд.',
      '8. АЛУ, A, C, OUT: прогоните 1+1 = 10₂.',
      '9. ОЗУ и порты, затем все узлы вместе.'
    ];
    steps.forEach(function (t, i) { s.text(770, 586 + i * 21.5, t, { cls: 'lbl', size: 10.5 }); });
    s.text(1112, 560, 'ЧАСТЫЕ ОШИБКИ', { cls: 'panel-title', size: 11 });
    const errs = [
      '• Перепутаны сток и исток 2N7000 (или BS170 вместо 2N7000).',
      '• Забыт RST_N = ~RST на NAND3-входах сброса.',
      '• В столбцах ПЗУ стоят 10 кОм вместо 100 кОм.',
      '• Светодиод подключён прямо к выходу DFFR.',
      '• Нет общего GND между блоками; длинные тонкие провода питания.',
      '• Кнопка ТАКТ без антидребезга — один «такт» даёт пачку импульсов.',
      '• Перепутаны фазы T: выборка T=0, исполнение T=1.',
      '• Входы MUX/AND висят в воздухе или перепутаны in0/in1.'
    ];
    let ey = 586;
    errs.forEach(function (t) { ey = para(s, 1112, ey, t, { chars: 50, lh: 13.6, size: 9.8 }) + 3; });
    s.wire([[770, 820], [1420, 820]], null, { cls: 'ghost' });
    s.text(770, 842, 'ПИТАНИЕ И ТАКТ', { cls: 'panel-title', size: 11 });
    s.text(770, 864, '+5 В ≥ 1 А; 470 мкФ по входу + 100 нФ у каждой группы из 5–8 вентилей; общий GND.', { cls: 'lbl', size: 10.3 });
    s.text(770, 883, 'CLK: кнопка с RC-антидребезгом или генератор 0…10 Гц с уровнями 0/5 В; для мигалки —', { cls: 'lbl', size: 10.3 });
    s.text(770, 902, 'автоколебательный мультивибратор на 2×2N3904 (схема и номиналы — в руководстве на сайте).', { cls: 'lbl', size: 10.3 });

    s.callout(952, 110, 2);
    s.callout(482, 525, 3);
    s.callout(1420, 525, 4);

    return s;
  }

  /* ================================================================== */
  /*  Реестр листов                                                     */
  /* ================================================================== */
  const SHEETS = [
    {
      id: 'overview', num: 1, short: 'Общая', title: 'Общая схема', subtitle: 'Архитектура · потоки данных и управления',
      ref: 'КУБ-1-01 · АРХИТЕКТУРА', desc: 'Верхний уровень: как связаны счётчик команд, ПЗУ, регистр команд, устройство управления, АЛУ, аккумулятор, перенос, ОЗУ и порты. Блоки кликабельны.',
      notes: [
        'Компьютер гарвардский: ПЗУ команд 16×8 и ОЗУ данных 8×1 разделены, данные везде одноразрядные.',
        'Команда исполняется за два такта: выборка (T=0) и исполнение (T=1). За выборку IR получает команду из ПЗУ[PC], а PC увеличивается на 1.',
        'Устройство управления — чистая комбинационная логика: дешифратор 4→16 и стробы, активные только при T=1.',
        'HLT не «замораживает» процессор программно: он снимает строб CLK_CPU, поэтому триггеры перестают получать фронты. Выход — только сброс RST.',
        'Нажмите на любой блок на схеме, чтобы открыть его детальный лист; цвета проводов меняются при работе симулятора.'
      ],
      build: buildOverview
    },
    {
      id: 'clock', num: 2, short: 'Такт', title: 'Синхронизация', subtitle: 'T-триггер · HLT · строб CLK_CPU',
      ref: 'КУБ-1-02 · ТАКТИРОВАНИЕ', desc: 'Один T-триггер делит такт на две фазы. HLT снимает строб CLK_CPU, не трогая внешний генератор. RST асинхронно обнуляет T и все регистры.',
      notes: [
        'T — обычный DFFR с обратной связью D = Q̄: каждый фронт CLK_CPU переключает фазу. T=0 — выборка, T=1 — исполнение.',
        'HLT = T · EF, где EF — дешифратор кода 1111₂. Сигнал HLT появляется уже после загрузки IR, поэтому команда HLT останавливает процессор до исполнения.',
        'Строб CLK_CPU = CLK · HLT̄. Когда HLT=1, фронтов для DFFR и защёлок ОЗУ нет — вся машина стоит.',
        'RST активен высоким уровнем и подан на все ячейки как активный низкий RST_N = ~RST. Сброс открывает строб для одного фронта и обнуляет T.',
        'CLK_CPU_N = ~CLK_CPU — вторая фаза мастер-защёлок DFFR. Её удобно развести отдельным проводом.',
        'На макете достаточно 0…10 Гц: длительность фронта не важна, важна последовательность. Выше 1 кГц поставьте буфер из двух NOT.'
      ],
      build: buildClock
    },
    {
      id: 'pc', num: 3, short: 'PC', title: 'Счётчик команд', subtitle: '4 бита · инкремент и загрузка перехода',
      ref: 'КУБ-1-03 · PC', desc: 'Четыре DFFR, комбинационный инкрементор +1 и два мультиплексора на разряд: хранение / инкремент / загрузка адреса перехода.',
      notes: [
        'PC_INC = T_BAR: в фазе выборки T=0, поэтому каждый фронт CLK_CPU увеличивает PC на 1.',
        'В фазе исполнения PC_INC=0. Если переход не выполняется, оба мультиплексора выбирают PCi — счётчик хранит значение.',
        'При выполненном переходе PC_LOAD=1: MUX2 загружает OPR[3:0] — адрес цели перехода JMP/JZ/JC.',
        'Инкрементор чисто комбинационный: INC0=~PC0, INC1=PC1⊕PC0, PC_C2=PC1·PC0, INC2=PC2⊕PC_C2, PC_C3=PC2·PC_C2, INC3=PC3⊕PC_C3.',
        'Обратная связь PCi → MUX1 идёт отдельным проводом под каждым разрядом; не перепутайте её с выходом INCi.',
        'RST=1 сбрасывает PC в 0 внутри каждого DFFR (асинхронно).'
      ],
      build: buildPC
    },
    {
      id: 'rom', num: 4, short: 'ПЗУ', title: 'ПЗУ 16×8', subtitle: 'Дешифратор 4→16 и диодная матрица',
      ref: 'КУБ-1-04 · ПЗУ', desc: 'Постоянное запоминающее устройство команд: 16 слов по 8 бит. Адрес PC[3:0] дешифрируется в 16 строк, единичные биты слова ставятся диодами 1N4148 на столбцы D7…D0.',
      notes: [
        'Дешифратор 4→16 собран из 4 инверторов и 16 элементов AND4: Wk=1 только при PC=k. Выход AND4 — обычная активная единица 0/5 В.',
        'Каждый единичный бит — диод 1N4148: анод на строке Wk, катод на столбце Db. Столбцы подтянуты к земле резисторами 100 кОм.',
        'Почему 100 кОм, а не 10 кОм: с 10 кОм и подтяжкой 4,7 кОм на столбце было бы всего ≈2,9 В. Со 100 кОм получается ≈4,1 В — достаточно для 2N7000.',
        'Таблица справа показывает прошивку текущей программы. Для другой программы переставьте диоды: число диодов равно числу единичных бит в коде.',
        'В симуляторе ПЗУ можно редактировать по битам — диодная матрица на листе перерисуется автоматически.',
        'Для макета удобно использовать панельку или гнёзда под диоды; на этапе отладки можно временно подавать D7…D0 вручную.'
      ],
      build: buildROM
    },
    {
      id: 'ir', num: 5, short: 'IR', title: 'Регистр команд', subtitle: '8 бит · загрузка из ПЗУ в фазе выборки',
      ref: 'КУБ-1-05 · IR', desc: 'Восемь одинаковых разрядов: мультиплексор 2:1 и DFFR. В фазе выборки регистр принимает байт из ПЗУ, в фазе исполнения хранит его и отдаёт коду OP[3:0] и операнду OPR[3:0].',
      notes: [
        'Каждый разряд: MUX2 выбирает между свежим битом Di из ПЗУ (IR_LOAD=1) и собственной обратной связью IRi (IR_LOAD=0).',
        'IR_LOAD = T_BAR. В фазе выборки T=0, поэтому на фронте CLK_CPU регистр команд защёлкивает слово ПЗУ[PC].',
        'Никакого отдельного буфера или регистра операнда нет: OP[3:0] = IR[7:4], OPR[3:0] = IR[3:0] — это те же самые выходы Q.',
        'RST=1 асинхронно сбрасывает IR в 00h (это код CLC).',
        'Восемь разрядов разбиты на две колонки только для удобства чтения: слева OPR0…OPR3, справа OP0…OP3.',
        'IR не проверяет чётность и не имеет защиты от неверного кода: любая комбинация 4 бит — допустимая команда.'
      ],
      build: buildIR
    },
    {
      id: 'control', num: 6, short: 'УУ', title: 'Устройство управления', subtitle: 'Дешифратор 4→16 и формирователи стробов',
      ref: 'КУБ-1-06 · УУ', desc: 'Чисто комбинационная логика: дешифратор кода операции E0…EF и стробы, которые пропускаются на схему только в фазе исполнения (T=1).',
      notes: [
        'Дешифратор 4→16 собран из 4 NOT и 16 AND4: E_k=1 только тогда, когда код операции равен k. Сигналы E_k не зависят от T.',
        'Стробы одиночных команд — это AND2(T, E_k): S_IMM=T·E1, S_LDA=T·E2, RAM_WE=T·E3, S_ADD=T·E7, S_LDC=T·E9, S_OUT=T·EA, S_IN=T·EB, S_CLC=T·E0.',
        'S_ALU = T·(E4+E5+E6+E7+E8): разрешает запись результата АЛУ в A для AND, OR, XOR, ADC и NOT. Внутри АЛУ функция выбирается кодом OP1,OP0 и E8.',
        'Переходы: BR_JZ=ED·~A, BR_JC=EE·C, BR_RAW=EC+BR_JZ+BR_JC, PC_LOAD=T·BR_RAW. При PC_LOAD=1 счётчик команд загружает OPR[3:0].',
        'HLT = T·EF формируется на листе синхронизации и снимает строб CLK_CPU. PC_INC и IR_LOAD равны T_BAR и идут напрямую с T-триггера.',
        'В фазе выборки T=0, поэтому все S_* и PC_LOAD равны нулю — регистры ничего не меняют.'
      ],
      build: buildControl
    },
    {
      id: 'datapath', num: 7, short: 'АЛУ · A · C', title: 'АЛУ, аккумулятор и флаги', subtitle: '1-битное АЛУ · A · C · OUT',
      ref: 'КУБ-1-07 · ТРАКТ ДАННЫХ', desc: 'Одноразрядное АЛУ (AND, OR, XOR, NOT и полный сумматор), аккумулятор A с цепочкой из пяти мультиплексоров, флаг переноса C и защёлка выхода OUT.',
      notes: [
        'АЛУ считает параллельно P=A⊕M, SUM=P⊕C, AND_VAL=A·M, OR_VAL=A|M, NOT_A=~A и CARRY=A·M + P·C.',
        'Выбор результата — каскад MUX2: F_LO выбирает AND/OR по OP0, F_HI — XOR/SUM по OP0, F4 — между ними по OP1, последний MUX по E8 выбирает NOT_A. Для AND/OR/XOR/ADC E8=0.',
        'Аккумулятор A: пять мультиплексоров подряд. S_ALU→ALU_F, S_IMM→OPR0, S_LDA→RAM_Q, S_LDC→C, S_IN→IN; если ни один строб не активен, выбирается сама A (хранение).',
        'Перенос C: C_MUX = S_ADD ? CARRY : C; затем C_MUX умножается на ~S_CLC. CLC сбрасывает C, ADC записывает перенос, остальные команды C не меняют.',
        'OUT — отдельный DFFR с мультиплексором: S_OUT=1 → A, иначе хранение. Выход OUT идёт на драйвер светодиода (лист 08).',
        'ADC — полный 1-битный сумматор: SUM=A⊕M⊕C, CARRY=A·M + (A⊕M)·C. Именно поэтому 4-битный сумматор собирается цепочкой ADC с переносом.'
      ],
      build: buildDatapath
    },
    {
      id: 'ram', num: 8, short: 'ОЗУ · порты', title: 'ОЗУ и порты ввода-вывода', subtitle: '8 × 1 бит · защёлки DLATCHR · IN и OUT',
      ref: 'КУБ-1-08 · ОЗУ · ПОРТЫ', desc: 'Оперативное запоминающее устройство 8×1 бит на простых защёлках 4×NAND2, асинхронное чтение через дерево OR, кнопка входа IN и драйвер светодиода OUT на 2N7000.',
      notes: [
        'ОЗУ хранит 8 одноразрядных слов. Адрес — младшие три бита операнда OPR[2:0]; дешифратор 3→8 даёт SEL0…SEL7.',
        'Запись: WEi = RAM_WE · SELi, где RAM_WE = T·E3 (команда STA). Защёлка DLATCHR прозрачна, пока WEi=1, и фиксирует бит A на спаде фазы T=1.',
        'Чтение асинхронное: 8 элементов AND2(RAM_i, SEL_i) и дерево OR2 собирают RAM_Q = RAM[OPR[2:0]]. Это же значение M поступает в АЛУ.',
        'Сигнал RST не подключён к защёлкам ОЗУ: как у настоящей статической памяти, содержимое сохраняется при сбросе. После подачи питания биты случайны, поэтому программа должна записать их до чтения. Именно это позволяет в железе загрузить X и Y загрузчиками, а затем запустить adder4.',
        'IN — кнопка на +5 В с резистором 10 кОм на землю и конденсатором 100 нФ. Сигнал считывается в A командой IN.',
        'OUT управляет затвором 2N7000 (Q1): светодиод HL1 с резистором 330 Ом включён между +5 В и стоком. Выход DFFR не рассчитан на прямой ток светодиода.'
      ],
      build: buildRAM
    },
    {
      id: 'cells', num: 9, short: 'Ячейки', title: 'Ячейки и базовые элементы', subtitle: 'DFFR · DLATCHR · MUX2 · XOR2 из NAND',
      ref: 'КУБ-1-09 · ЯЧЕЙКИ', desc: 'Как устроены внутри основные ячейки схемы: триггер DFFR с асинхронным сбросом, защёлка ОЗУ DLATCHR без сброса, мультиплексор 2:1 и XOR2 — только из NAND2 и NAND3.',
      notes: [
        'DFFR — это две защёлки: мастер (EN=CLK_CPU_N) и ведомая (EN=CLK_CPU). На фронте CLK_CPU мастер фиксирует D, ведомая выдаёт захваченное значение на Q.',
        'Каждая защёлка DFFR собрана из NAND3(D, EN, RST_N), NAND2(~EN, RST_N) и трёх NAND2. Формула e = EN + RST = NAND2(~EN, RST_N) позволяет сбрасывать защёлку, даже когда она заперта.',
        'DLATCHR (ячейка ОЗУ) — обычная прозрачная защёлка из четырёх NAND2 без сброса: 4 каскада, 8 МОП, 4 резистора. RST её не трогает, поэтому ОЗУ сохраняет данные при сбросе.',
        'MUX2 = NOT(S) + три NAND2; XOR2 = четыре NAND2. Всё остальное (AND, OR, AND4, OR4) — это NAND/NOR плюс инвертор.',
        'Один каскад NAND/NOR = один резистор 4,7 кОм на +5 В и n МОП-транзисторов для n входов. Именно поэтому число резисторов в BOM равно числу вентилей NAND-эквивалента.',
        'Проверьте полярность RST_N: в готовой схеме RST активен высоким уровнем, а RST_N = ~RST подаётся на NAND3-входы сброса триггеров.'
      ],
      build: buildCells
    },
    {
      id: 'transistors', num: 10, short: 'Транзисторы', title: 'Транзисторный уровень', subtitle: 'RTL на 2N7000 · NAND, NOR, NOT, правила сборки',
      ref: 'КУБ-1-10 · RTL 2N7000', desc: 'Переход от логических вентилей к дискретным транзисторам: NAND2/NAND3 (последовательно) и NOR2/NOT (параллельно) на N-канальных МОП 2N7000 с резисторной подтяжкой 4,7 кОм, правила RTL и порядок проверки.',
      notes: [
        'Каждый логический каскад — это n МОП-транзисторов 2N7000 (n входов) и один резистор 4,7 кОм на +5 В. Выход Low открывает транзисторы на землю, High — резистор тянет выход к +5 В.',
        'Последовательное включение даёт NAND, параллельное — NOR. AND/OR получаются добавлением инвертора (NOT = один МОП с затвором на входе).',
        'RTL-выход не отдаёт ток: High — это +5 В через 4,7 кОм. Поэтому светодиод подключается только через драйвер 2N7000 с резистором 330 Ом (лист 08).',
        'Столбцы диодного ПЗУ разряжаются через 100 кОм: с 10 кОм делитель с подтяжкой 4,7 кОм даёт всего ≈2,9 В. Со 100 кОм высокий уровень ≈4,1 В.',
        'Все входы должны быть подключены. Внешние кнопки — 10 кОм на GND и 100 нФ; тактовый вход — 0/5 В от кнопки с антидребезгом или генератора 0…10 Гц.',
        'Собирайте и проверяйте модулями: NAND2 → DFFR → T-триггер → PC → ПЗУ → IR/УУ → АЛУ/A/C → ОЗУ → всё вместе. При первом включении держите RST нажатым и проверяйте ток потребления.'
      ],
      build: buildTransistors
    }
  ];

  const INFO = {};
  SHEETS.forEach(function (sh) { sh.total = SHEETS.length; INFO[sh.id] = sh; });

  function renderSheet(id, ctx) {
    const sh = INFO[id] || SHEETS[0];
    ctx = ctx || {};
    if (!ctx.state) ctx.state = K.makeState(ctx.programId || 'blink');
    if (!ctx.rom) ctx.rom = ctx.state.rom;
    if (!ctx.nv) ctx.nv = K.netValues(ctx.state);
    const sheet = sh.build(sh, ctx);
    return sheet.render('sheet-' + sh.id);
  }

  global.KUB_SHEETS = { SHEETS: SHEETS, INFO: INFO, renderSheet: renderSheet, liveDefaults: liveDefaults };
})(typeof window !== 'undefined' ? window : globalThis);
