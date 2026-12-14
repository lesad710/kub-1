/* КУБ-1 · ядро: архитектура, симулятор, подсчёт вентилей и BOM.
   Работает и в браузере, и в Node (через vm.runInThisContext). */
(function (global) {
  'use strict';

  const ISA = [
    { op: 0x0, mnem: 'CLC', fmt: 'CLC', args: '—', desc: 'C ← 0. Сброс переноса перед сложением.', kind: 'implied' },
    { op: 0x1, mnem: 'LDA', fmt: 'LDA #b', args: 'бит b', desc: 'A ← b (используется бит 0 операнда, b = 0 или 1).', kind: 'imm' },
    { op: 0x2, mnem: 'LDA', fmt: 'LDA [a]', args: 'адрес 0…7', desc: 'A ← RAM[a].', kind: 'mem' },
    { op: 0x3, mnem: 'STA', fmt: 'STA [a]', args: 'адрес 0…7', desc: 'RAM[a] ← A.', kind: 'mem' },
    { op: 0x4, mnem: 'AND', fmt: 'AND [a]', args: 'адрес 0…7', desc: 'A ← A & RAM[a]. Флаг C не меняется.', kind: 'mem' },
    { op: 0x5, mnem: 'OR', fmt: 'OR [a]', args: 'адрес 0…7', desc: 'A ← A | RAM[a]. Флаг C не меняется.', kind: 'mem' },
    { op: 0x6, mnem: 'XOR', fmt: 'XOR [a]', args: 'адрес 0…7', desc: 'A ← A ⊕ RAM[a]. Флаг C не меняется.', kind: 'mem' },
    { op: 0x7, mnem: 'ADC', fmt: 'ADC [a]', args: 'адрес 0…7', desc: 'A ← A + RAM[a] + C (бит суммы); C ← перенос. Полный 1-битный сумматор.', kind: 'mem' },
    { op: 0x8, mnem: 'NOT', fmt: 'NOT', args: '—', desc: 'A ← ~A. Флаг C не меняется.', kind: 'implied' },
    { op: 0x9, mnem: 'LDC', fmt: 'LDC', args: '—', desc: 'A ← C. Перенос можно прочитать аккумулятором.', kind: 'implied' },
    { op: 0xA, mnem: 'OUT', fmt: 'OUT', args: '—', desc: 'OUT ← A (светодиод).', kind: 'implied' },
    { op: 0xB, mnem: 'IN', fmt: 'IN', args: '—', desc: 'A ← IN (кнопка входа).', kind: 'implied' },
    { op: 0xC, mnem: 'JMP', fmt: 'JMP t', args: 'цель 0…15', desc: 'PC ← t. Безусловный переход.', kind: 'jump' },
    { op: 0xD, mnem: 'JZ', fmt: 'JZ t', args: 'цель 0…15', desc: 'Если A = 0, то PC ← t.', kind: 'jump' },
    { op: 0xE, mnem: 'JC', fmt: 'JC t', args: 'цель 0…15', desc: 'Если C = 1, то PC ← t.', kind: 'jump' },
    { op: 0xF, mnem: 'HLT', fmt: 'HLT', args: '—', desc: 'Останов тактирования до сброса RST.', kind: 'implied' }
  ];

  const OP_BY_CODE = {};
  ISA.forEach(function (o) { OP_BY_CODE[o.op] = o; });

  function hex(v, n) {
    let s = (v >>> 0).toString(16).toUpperCase();
    while (s.length < (n || 2)) s = '0' + s;
    return s;
  }

  function bin(v, n) {
    let s = (v >>> 0).toString(2);
    while (s.length < n) s = '0' + s;
    return s.slice(-n);
  }

  function disasm(byte, opts) {
    const op = (byte >> 4) & 0xF;
    const arg = byte & 0xF;
    const o = OP_BY_CODE[op];
    switch (o.kind) {
      case 'imm': return 'LDA #' + (arg & 1);
      case 'mem': return o.mnem + ' [' + (arg & 7) + ']';
      case 'jump': return o.mnem + ' ' + arg;
      default: return o.mnem;
    }
  }

  /* ------------------------------------------------------------------ */
  /*  Программы                                                          */
  /* ------------------------------------------------------------------ */

  function padRom(bytes) {
    const r = bytes.slice(0, 16);
    while (r.length < 16) r.push(0x00);
    return r;
  }

  const PROGRAMS = [
    {
      id: 'blink',
      name: 'Мигалка',
      tag: '5 команд · цикл',
      brief: 'LDA #1 → OUT → LDA #0 → OUT → JMP 0. Светодиод мигает с частотой тактов / 10 (на каждой команде по два такта).',
      rom: padRom([0x11, 0xA0, 0x10, 0xA0, 0xC0]),
      ram: [0, 0, 0, 0, 0, 0, 0, 0],
      note: 'Стартовая программа для первой проверки железа: не использует ОЗУ и ветвления по флагам.'
    },
    {
      id: 'button',
      name: 'Кнопка → LED',
      tag: '3 команды · порт IN',
      brief: 'IN → OUT → JMP 0. Светодиод повторяет состояние кнопки IN с задержкой в две команды.',
      rom: padRom([0xB0, 0xA0, 0xC0]),
      ram: [0, 0, 0, 0, 0, 0, 0, 0],
      note: 'Проверяет цепочку IN → A → OUT и безусловный переход.'
    },
    {
      id: 'carry',
      name: 'Перенос 1 + 1',
      tag: '8 команд · АЛУ и флаги',
      brief: 'CLC; LDA #1; STA [0]; ADC [0] → A=0, C=1; OUT (0); LDC; OUT (1); HLT. Светодиод показывает сумму, затем перенос.',
      rom: padRom([0x00, 0x11, 0x30, 0x70, 0xA0, 0x90, 0xA0, 0xF0]),
      ram: [0, 0, 0, 0, 0, 0, 0, 0],
      note: 'Сумма 1+1 — это 0, поэтому после первого OUT светодиод остаётся погашенным; после LDC и второго OUT загорается перенос, затем HLT.'
    },
    {
      id: 'adder4',
      name: 'Сумматор 4 бит',
      tag: '16 команд · ОЗУ предустановлено',
      brief: 'Складывает X = 1011₂ (11) и Y = 0110₂ (6) в ОЗУ: результат 10001₂ = 17. Биты суммы остаются в RAM[0..3], старший перенос — на LED.',
      rom: padRom([
        0x00, 0x20, 0x74, 0x30,
        0x21, 0x75, 0x31,
        0x22, 0x76, 0x32,
        0x23, 0x77, 0x33,
        0x90, 0xA0, 0xF0
      ]),
      // RAM[0..3] = биты X (младший первым): 1,1,0,1 = 1011₂ = 11
      // RAM[4..7] = биты Y: 0,1,1,0 = 0110₂ = 6
      ram: [1, 1, 0, 1, 0, 1, 1, 0],
      note: 'В симуляторе ОЗУ заполняется автоматически при выборе программы; в железе биты X и Y записываются загрузчиками loaderX и loaderY (RST не очищает ОЗУ), затем прошивается adder4.'
    },
    {
      id: 'loaderX', hidden: true, name: 'Загрузчик X (в ОЗУ)', tag: '9 команд · для железа',
      brief: 'Записывает X = 1011₂ в RAM[0..3]: LDA #1; STA [0]; LDA #1; STA [1]; LDA #0; STA [2]; LDA #1; STA [3]; HLT.',
      rom: padRom([0x11, 0x30, 0x11, 0x31, 0x10, 0x32, 0x11, 0x33, 0xF0]),
      ram: [0, 0, 0, 0, 0, 0, 0, 0],
      note: 'Служебная программа для железа: прошейте ПЗУ, нажмите СБРОС и выполните до HLT. ОЗУ не сбрасывается сигналом RST.'
    },
    {
      id: 'loaderY', hidden: true, name: 'Загрузчик Y (в ОЗУ)', tag: '9 команд · для железа',
      brief: 'Записывает Y = 0110₂ в RAM[4..7]: LDA #0; STA [4]; LDA #1; STA [5]; LDA #1; STA [6]; LDA #0; STA [7]; HLT.',
      rom: padRom([0x10, 0x34, 0x11, 0x35, 0x11, 0x36, 0x10, 0x37, 0xF0]),
      ram: [0, 0, 0, 0, 0, 0, 0, 0],
      note: 'Служебная программа для железа: прошейте ПЗУ после loaderX (СБРОС не очищает ОЗУ), выполните до HLT, затем прошейте adder4 и снова нажмите СБРОС.'
    }
  ];
  const VISIBLE_PROGRAMS = PROGRAMS.filter(function (p) { return !p.hidden; });

  const PROGRAM_BY_ID = {};
  PROGRAMS.forEach(function (p) { PROGRAM_BY_ID[p.id] = p; });

  /* ------------------------------------------------------------------ */
  /*  Симулятор                                                          */
  /* ------------------------------------------------------------------ */

  function makeState(programId) {
    const p = PROGRAM_BY_ID[programId] || PROGRAMS[0];
    const st = {
      programId: p.id,
      rom: p.rom.slice(),
      ram: p.ram.slice(),
      in: 0,
      pc: 0,
      ir: 0,
      irAddr: 0,
      a: 0,
      c: 0,
      out: 0,
      t: 0,
      halted: false,
      cycles: 0,
      lastEvent: 'Сброс: PC = 0, T = 0 (выборка). Нажмите «Такт» или «Пуск».',
      history: []
    };
    st.halted = false;
    st.history.push(sampleOf(st));
    return st;
  }

  function sampleOf(st) {
    return {
      pc: st.pc, ir: st.ir, a: st.a, c: st.c, out: st.out, t: st.t,
      halted: st.halted, cycles: st.cycles, in: st.in
    };
  }

  function resetState(st, opts) {
    opts = opts || {};
    const p = PROGRAM_BY_ID[st.programId] || PROGRAMS[0];
    st.pc = 0; st.ir = 0; st.irAddr = 0; st.a = 0; st.c = 0; st.out = 0; st.t = 0;
    st.halted = false; st.cycles = 0; st.in = 0;
    if (!opts.keepRam) st.ram = p.ram.slice();
    if (opts.keepRom !== true) st.rom = p.rom.slice();
    st.lastEvent = 'Сброс: PC = 0, T = 0 (выборка). Нажмите «Такт» или «Пуск».';
    st.history = [sampleOf(st)];
    return st;
  }

  function loadProgram(st, id, opts) {
    const p = PROGRAM_BY_ID[id] || PROGRAMS[0];
    st.programId = p.id;
    st.rom = p.rom.slice();
    st.ram = p.ram.slice();
    st.in = 0;
    resetState(st, { keepRam: true, keepRom: true });
    st.lastEvent = 'Загружена программа «' + p.name + '». ' + (opts && opts.keepRom ? '' : 'ПЗУ и ОЗУ инициализированы.');
    return st;
  }

  function samplePush(st) {
    st.history.push(sampleOf(st));
    if (st.history.length > 160) st.history.shift();
  }

  function step(st) {
    if (st.halted) {
      st.lastEvent = 'HLT: тактирование остановлено. Нажмите «Сброс».';
      return { blocked: true, halted: true, event: st.lastEvent };
    }
    if (st.t === 0) {
      // Фаза выборки (T = 0 → 1 на фронте)
      const pcOld = st.pc & 0xF;
      const ins = st.rom[pcOld] & 0xFF;
      st.ir = ins;
      st.irAddr = pcOld;
      st.pc = (st.pc + 1) & 0xF;
      st.t = 1;
      st.cycles++;
      st.halted = ((ins >> 4) === 0xF);
      st.lastEvent = 'T=0 · выборка: IR ← ПЗУ[' + pcOld + '] = 0x' + hex(ins) + ' (' + disasm(ins) + '); PC ← ' + st.pc;
      if (st.halted) st.lastEvent += ' → HLT, тактирование остановлено';
    } else {
      // Фаза исполнения (T = 1 → 0 на фронте)
      const op = (st.ir >> 4) & 0xF;
      const arg = st.ir & 0xF;
      const addr = arg & 7;
      const oldA = st.a, oldC = st.c;
      let ev = '';
      switch (op) {
        case 0x0: st.c = 0; ev = 'CLC: C ← 0'; break;
        case 0x1: st.a = arg & 1; ev = 'LDA #' + st.a + ': A ← ' + st.a; break;
        case 0x2: st.a = st.ram[addr]; ev = 'LDA [' + addr + ']: A ← RAM[' + addr + '] = ' + st.a; break;
        case 0x3: st.ram[addr] = oldA; ev = 'STA [' + addr + ']: RAM[' + addr + '] ← ' + oldA; break;
        case 0x4: st.a = oldA & st.ram[addr]; ev = 'AND [' + addr + ']: A ← ' + oldA + ' & ' + st.ram[addr] + ' = ' + st.a; break;
        case 0x5: st.a = oldA | st.ram[addr]; ev = 'OR [' + addr + ']: A ← ' + oldA + ' | ' + st.ram[addr] + ' = ' + st.a; break;
        case 0x6: st.a = oldA ^ st.ram[addr]; ev = 'XOR [' + addr + ']: A ← ' + oldA + ' ⊕ ' + st.ram[addr] + ' = ' + st.a; break;
        case 0x7: {
          const m = st.ram[addr];
          const p = oldA ^ m;
          const sum = p ^ oldC;
          const cout = (oldA & m) | (p & oldC);
          st.a = sum; st.c = cout;
          ev = 'ADC [' + addr + ']: ' + oldA + ' + ' + m + ' + ' + oldC + ' = ' + (sum + 2 * cout) + ' → A ← ' + sum + ', C ← ' + cout;
          break;
        }
        case 0x8: st.a = oldA ^ 1; ev = 'NOT: A ← ~' + oldA + ' = ' + st.a; break;
        case 0x9: st.a = oldC; ev = 'LDC: A ← C = ' + st.a; break;
        case 0xA: st.out = oldA; ev = 'OUT: LED ← A = ' + oldA; break;
        case 0xB: st.a = st.in & 1; ev = 'IN: A ← IN = ' + st.a; break;
        case 0xC: st.pc = arg; ev = 'JMP ' + arg + ': PC ← ' + arg; break;
        case 0xD:
          if (oldA === 0) { st.pc = arg; ev = 'JZ ' + arg + ': A = 0 → переход, PC ← ' + arg; }
          else { ev = 'JZ ' + arg + ': A = 1 → перехода нет, PC = ' + st.pc; }
          break;
        case 0xE:
          if (oldC === 1) { st.pc = arg; ev = 'JC ' + arg + ': C = 1 → переход, PC ← ' + arg; }
          else { ev = 'JC ' + arg + ': C = 0 → перехода нет, PC = ' + st.pc; }
          break;
        case 0xF: ev = 'HLT'; break;
      }
      st.t = 0;
      st.cycles++;
      st.halted = false;
      st.lastEvent = 'T=1 · исполнение: ' + ev + '; T ← 0 (выборка)';
    }
    samplePush(st);
    return { blocked: false, halted: st.halted, event: st.lastEvent };
  }

  /* ------------------------------------------------------------------ */
  /*  Значения узлов для подсветки схемы                                 */
  /* ------------------------------------------------------------------ */

  function netValues(st) {
    const pc = st.pc & 0xF;
    const ir = st.ir & 0xFF;
    const op = (ir >> 4) & 0xF;
    const arg = ir & 0xF;
    const addr = arg & 7;
    const T = st.t & 1;
    const A = st.a & 1, C = st.c & 1, OUT = st.out & 1, IN = st.in & 1;
    const M = st.ram[addr] & 1;
    const T_BAR = 1 - T;
    const n = {};

    // Биты PC и их инверсии
    for (let i = 0; i < 4; i++) {
      n['PC' + i] = (pc >> i) & 1;
      n['PC' + i + '_N'] = 1 - ((pc >> i) & 1);
    }
    // Биты IR / операнд / опкод
    for (let i = 0; i < 8; i++) n['IR' + i] = (ir >> i) & 1;
    for (let i = 0; i < 4; i++) {
      n['OPR' + i] = (ir >> i) & 1;       // IR[3:0] — операнд
      n['OP' + i] = (ir >> (4 + i)) & 1;  // IR[7:4] — код операции, OP0 = младший
      n['OP' + i + '_N'] = 1 - ((ir >> (4 + i)) & 1);
    }

    // Дешифратор ПЗУ и разрядные линии
    for (let k = 0; k < 16; k++) n['W' + k] = (pc === k) ? 1 : 0;
    const word = st.rom[pc] & 0xFF;
    for (let b = 0; b < 8; b++) n['D' + b] = (word >> b) & 1;

    // Базовые регистры и флаги
    n.T = T; n.T_BAR = T_BAR;
    n.A = A; n.C = C; n.OUT = OUT; n.IN = IN;
    n.RST = 0; n.RST_N = 1;
    n.CLK = null; n.CLK_CPU = null; n.CLK_CPU_N = null;
    n.M = M; n.RAM_Q = M;
    for (let i = 0; i < 8; i++) n['RAM' + i] = st.ram[i] & 1;

    // Дешифратор команд (без T)
    const E = [];
    for (let k = 0; k < 16; k++) { E[k] = (op === k) ? 1 : 0; n['E' + k.toString(16).toUpperCase()] = E[k]; }

    // Управляющие сигналы
    n.ALU_OPS = (op >= 4 && op <= 8) ? 1 : 0;
    n.HLT = T & E[0xF];
    n.HLT_N = 1 - n.HLT;
    n.S_ALU = T & n.ALU_OPS;
    n.S_IMM = T & E[1];
    n.S_LDA = T & E[2];
    n.S_LDC = T & E[9];
    n.S_IN = T & E[0xB];
    n.S_OUT = T & E[0xA];
    n.S_ADD = T & E[7];
    n.S_CLC = T & E[0];
    n.S_CLC_N = 1 - n.S_CLC;
    n.RAM_WE = T & E[3];
    n.BR_JZ = E[0xD] & (1 - A);
    n.BR_JC = E[0xE] & C;
    n.BR_RAW = E[0xC] | n.BR_JZ | n.BR_JC;
    n.PC_LOAD = T & n.BR_RAW;
    n.IR_LOAD = T_BAR;
    n.PC_INC = T_BAR;

    // Счётчик команд: инкрементор и мультиплексоры
    n.PC_C2 = n.PC1 & n.PC0;
    n.PC_C3 = n.PC2 & n.PC_C2;
    n.INC0 = n.PC0_N;
    n.INC1 = n.PC1 ^ n.PC0;
    n.INC2 = n.PC2 ^ n.PC_C2;
    n.INC3 = n.PC3 ^ n.PC_C3;
    for (let i = 0; i < 4; i++) {
      const m1 = n.PC_INC ? n['INC' + i] : n['PC' + i];
      n['PC_M' + i] = m1;
      n['D_PC' + i] = n.PC_LOAD ? ((arg >> i) & 1) : m1;
    }

    // Регистр команд
    for (let i = 0; i < 8; i++) n['D_IR' + i] = n.IR_LOAD ? n['D' + i] : n['IR' + i];

    // АЛУ и аккумулятор
    n.P = A ^ M;
    n.AND_VAL = A & M;
    n.OR_VAL = A | M;
    n.SUM = n.P ^ C;
    n.P_AND_C = n.P & C;
    n.CARRY = n.AND_VAL | n.P_AND_C;
    n.NOT_A = 1 - A;
    n.F_LO = n.OP0 ? n.OR_VAL : n.AND_VAL;
    n.F_HI = n.OP0 ? n.SUM : n.P;
    n.F4 = n.OP1 ? n.F_HI : n.F_LO;
    n.ALU_F = E[8] ? n.NOT_A : n.F4;
    n.A_M1 = n.S_ALU ? n.ALU_F : A;
    n.A_M2 = n.S_IMM ? n.OPR0 : n.A_M1;
    n.A_M3 = n.S_LDA ? M : n.A_M2;
    n.A_M4 = n.S_LDC ? C : n.A_M3;
    n.D_A = n.S_IN ? IN : n.A_M4;
    n.C_MUX = n.S_ADD ? n.CARRY : C;
    n.D_C = n.C_MUX & n.S_CLC_N;
    n.D_OUT = n.S_OUT ? A : OUT;

    // ОЗУ
    for (let k = 0; k < 8; k++) {
      const sel = (addr === k) ? 1 : 0;
      n['SEL' + k] = sel;
      n['WE' + k] = n.RAM_WE & sel;
      n['RD' + k] = (st.ram[k] & 1) & sel;
    }
    n.RD01 = n.RD0 | n.RD1;
    n.RD23 = n.RD2 | n.RD3;
    n.RD45 = n.RD4 | n.RD5;
    n.RD67 = n.RD6 | n.RD7;
    n.RD0123 = n.RD01 | n.RD23;
    n.RD4567 = n.RD45 | n.RD67;

    // Служебные узлы для отображения
    n.__phase = T ? 'EXEC' : 'FETCH';
    n.__op = op;
    n.__arg = arg;
    return n;
  }

  function currentSourceLine(st) {
    return st.t === 0 ? (st.pc & 0xF) : (st.irAddr & 0xF);
  }

  function phaseTitle(st) {
    if (st.halted) return 'HLT · останов';
    return st.t === 0 ? 'ВЫБОРКА · T=0' : 'ИСПОЛНЕНИЕ · T=1';
  }

  /* ------------------------------------------------------------------ */
  /*  Вентили, транзисторы, резисторы                                    */
  /* ------------------------------------------------------------------ */

  // Каждый элемент описан в NAND/NOR-эквиваленте:
  // gates — число каскадов с резисторной подтяжкой (= число резисторов 4,7 кОм),
  // fet   — число МОП-транзисторов 2N7000, res — число подтягивающих резисторов.
  const GATE_TYPES = {
    NOT:     { label: 'NOT',     gates: 1, fet: 1, res: 1, impl: '1×NAND1 (затворы соединены)' },
    NAND2:   { label: 'NAND2',   gates: 1, fet: 2, res: 1, impl: '2 МОП последовательно' },
    NAND3:   { label: 'NAND3',   gates: 1, fet: 3, res: 1, impl: '3 МОП последовательно' },
    NAND4:   { label: 'NAND4',   gates: 1, fet: 4, res: 1, impl: '4 МОП последовательно' },
    NOR2:    { label: 'NOR2',    gates: 1, fet: 2, res: 1, impl: '2 МОП параллельно' },
    AND2:    { label: 'AND2',    gates: 2, fet: 3, res: 2, impl: 'NAND2 + NOT' },
    AND3:    { label: 'AND3',    gates: 2, fet: 4, res: 2, impl: 'NAND3 + NOT' },
    AND4:    { label: 'AND4',    gates: 2, fet: 5, res: 2, impl: 'NAND4 + NOT' },
    OR2:     { label: 'OR2',     gates: 2, fet: 3, res: 2, impl: 'NOR2 + NOT' },
    OR3:     { label: 'OR3',     gates: 2, fet: 4, res: 2, impl: 'NOR3 + NOT' },
    OR4:     { label: 'OR4',     gates: 2, fet: 5, res: 2, impl: 'NOR4 + NOT' },
    XOR2:    { label: 'XOR2',    gates: 4, fet: 8, res: 4, impl: '4×NAND2' },
    MUX2:    { label: 'MUX2',    gates: 4, fet: 7, res: 4, impl: 'NOT + 3×NAND2' },
    DFFR:    { label: 'DFFR',    gates: 10, fet: 22, res: 10, impl: '2×(NAND3 + 4×NAND2): мастер- и ведомая защёлки со сбросом' },
    DLATCHR: { label: 'DLATCHR', gates: 4, fet: 8, res: 4, impl: '4×NAND2 (прозрачная защёлка; RST её не сбрасывает)' }
  };

  const MODULE_PARTS = [
    { id: 'clock',    sheet: 'clock',    name: 'Синхронизация: T, HLT, строб', parts: { DFFR: 1, AND2: 2, NOT: 3 } },
    { id: 'pc',       sheet: 'pc',       name: 'Счётчик команд PC',           parts: { DFFR: 4, MUX2: 8, XOR2: 3, AND2: 2, NOT: 1 } },
    { id: 'rom',      sheet: 'rom',      name: 'ПЗУ 16×8 (дешифратор + диоды)', parts: { AND4: 16, NOT: 4 } },
    { id: 'ir',       sheet: 'ir',       name: 'Регистр команд IR',           parts: { DFFR: 8, MUX2: 8 } },
    { id: 'control',  sheet: 'control',  name: 'Устройство управления',       parts: { AND4: 16, NOT: 4, AND2: 12, OR4: 1, OR2: 1, OR3: 1 } },
    { id: 'datapath', sheet: 'datapath', name: 'АЛУ, A, C, OUT',              parts: { DFFR: 3, MUX2: 11, XOR2: 2, AND2: 3, OR2: 2, NOT: 2 } },
    { id: 'ram',      sheet: 'ram',      name: 'ОЗУ 8×1',                     parts: { DLATCHR: 8, AND3: 8, AND2: 16, OR2: 7, NOT: 3 } }
  ];

  function computeCounts() {
    const modules = MODULE_PARTS.map(function (m) {
      const cells = Object.assign({}, m.parts);
      let gates = 0, fet = 0, res = 0;
      Object.keys(cells).forEach(function (k) {
        const g = GATE_TYPES[k];
        if (!g) throw new Error('Unknown gate ' + k);
        gates += g.gates * cells[k];
        fet += g.fet * cells[k];
        res += g.res * cells[k];
      });
      return { id: m.id, sheet: m.sheet, name: m.name, cells: cells, gates: gates, fet: fet, res: res };
    });
    const cells = {};
    modules.forEach(function (m) {
      Object.keys(m.cells).forEach(function (k) { cells[k] = (cells[k] || 0) + m.cells[k]; });
    });
    const totals = modules.reduce(function (acc, m) {
      acc.gates += m.gates; acc.fet += m.fet; acc.res += m.res; return acc;
    }, { gates: 0, fet: 0, res: 0 });
    return { modules: modules, cells: cells, totals: totals };
  }

  const COUNTS = computeCounts();

  function popcountByte(b) {
    let c = 0, x = b & 0xFF;
    while (x) { c += x & 1; x >>= 1; }
    return c;
  }

  function romDiodes(rom) {
    let total = 0;
    const perWord = [];
    for (let i = 0; i < 16; i++) {
      const c = popcountByte(rom[i] || 0);
      perWord.push(c);
      total += c;
    }
    return { total: total, perWord: perWord };
  }

  function computeBOM(program, opts) {
    opts = opts || {};
    const programId = typeof program === 'string' ? program : (program && program.id) || 'blink';
    const p = PROGRAM_BY_ID[programId] || PROGRAMS[0];
    const rom = (opts.rom || p.rom).slice(0, 16);
    const diodes = romDiodes(rom);
    const logicFets = COUNTS.totals.fet;
    const gates = COUNTS.totals.gates;
    const res = COUNTS.totals.res;
    const decoupling = Math.ceil(gates / 5) + 2;
    const rows = [
      {
        group: 'Логика', ref: 'VT1…', name: '2N7000 — N-канальный МОП-транзистор', pkg: 'TO-92',
        qty: logicFets + 1,
        note: logicFets + ' шт. — логические каскады; 1 шт. — драйвер светодиода OUT'
      },
      {
        group: 'Логика', ref: 'R1…', name: 'Резистор 4,7 кОм, 0,125 Вт', pkg: '0,25 Вт / выводной',
        qty: res,
        note: 'Подтяжка выхода каждого каскада NAND/NOR к +5 В (по числу вентилей NAND-экв.)'
      },
      {
        group: 'ПЗУ', ref: 'VD1…', name: 'Диод 1N4148', pkg: 'DO-35',
        qty: diodes.total,
        note: 'Диодная матрица ПЗУ для программы «' + p.name + '»: ' + diodes.total + ' единичных бит'
      },
      {
        group: 'ПЗУ', ref: 'R…', name: 'Резистор 100 кОм, 0,125 Вт', pkg: 'выводной',
        qty: 8,
        note: 'Разрядка 8 столбцов ПЗУ. Важно: 100 кОм, а не 10 кОм'
      },
      {
        group: 'Обвязка', ref: 'R…', name: 'Резистор 10 кОм, 0,125 Вт', pkg: 'выводной',
        qty: 2,
        note: 'Подтяжка к GND для цепей RST и IN'
      },
      {
        group: 'Обвязка', ref: 'HL1', name: 'Светодиод 5 мм, красный', pkg: 'выводной',
        qty: 1,
        note: 'Индикатор OUT; ток ~9 мА через драйвер 2N7000'
      },
      {
        group: 'Обвязка', ref: 'R…', name: 'Резистор 330 Ом, 0,125 Вт', pkg: 'выводной',
        qty: 1,
        note: 'Токоограничивающий резистор светодиода OUT'
      },
      {
        group: 'Обвязка', ref: 'SB…', name: 'Кнопка тактовая 6×6 мм', pkg: 'выводная',
        qty: 3,
        note: 'СБРОС, IN и ТАКТ (ручной шаг; для чистого фронта — антидребезг)'
      },
      {
        group: 'Обвязка', ref: 'C…', name: 'Конденсатор 100 нФ (0,1 мкФ), керамика', pkg: 'выводной',
        qty: decoupling,
        note: Math.ceil(gates / 5) + ' шт. — развязка питания (1 на 5 вентилей) + 2 шт. в RC-цепях RST и IN'
      },
      {
        group: 'Питание', ref: 'C…', name: 'Конденсатор 470 мкФ, 16 В, электролит', pkg: 'выводной',
        qty: 1,
        note: 'Входной фильтр по шине +5 В'
      },
      {
        group: 'Питание', ref: 'G1', name: 'Источник питания +5 В, ≥ 1 А', pkg: 'USB-адаптер / ЛБП',
        qty: 1,
        note: 'Пиковый ток логики до ~' + (Math.round(gates * 1.064 + 9) / 1000).toFixed(2).replace('.', ',') + ' А; пульсации < 0,1 В'
      },
      {
        group: 'Такт', ref: 'VT…', name: '2N3904 — NPN-транзистор (автогенератор ~1 Гц)', pkg: 'TO-92',
        qty: 2,
        note: 'Мультивибратор; можно заменить внешним генератором 0…10 Гц, 0/5 В'
      },
      {
        group: 'Такт', ref: 'R…', name: 'Резистор 1 кОм, 0,125 Вт', pkg: 'выводной',
        qty: 2,
        note: 'Коллекторные нагрузки генератора'
      },
      {
        group: 'Такт', ref: 'R…', name: 'Резистор 68 кОм, 0,125 Вт', pkg: 'выводной',
        qty: 2,
        note: 'Базовые резисторы: f ≈ 1/(1,4·R·C) ≈ 1 Гц при C = 10 мкФ'
      },
      {
        group: 'Такт', ref: 'C…', name: 'Конденсатор 10 мкФ, 16 В', pkg: 'выводной',
        qty: 2,
        note: 'Времязадающие конденсаторы мультивибратора'
      },
      {
        group: 'Такт', ref: 'SA…', name: 'Тумблер SPDT (выбор источника такта)', pkg: 'выводной',
        qty: 1,
        note: 'Переключает CLK: выход генератора / ручная кнопка ТАКТ'
      }
    ];
    const summary = {
      gates: gates, fets: logicFets, resistors: res, diodes: diodes.total, diodesPerWord: diodes.perWord,
      decoupling: decoupling, peakCurrentmA: Math.round(gates * 1.064 + 9), programId: p.id
    };
    return { rows: rows, summary: summary, program: p };
  }

  /* ------------------------------------------------------------------ */
  /*  Полный список покупок (для сборки одного КУБ-1 с запасом)          */
  /* ------------------------------------------------------------------ */
  function shoppingList() {
    const g = COUNTS.totals.gates, f = COUNTS.totals.fet, r = COUNTS.totals.res;
    const decoupling = Math.ceil(g / 5) + 2;
    const groups = [
      {
        id: 'semi', title: 'Полупроводники', note: 'Цоколёвку 2N7000 проверьте по даташиту: 1 — исток, 2 — затвор, 3 — сток. У BS170 порядок выводов другой!',
        items: [
          { id: '2n7000', name: '2N7000', spec: 'N-канальный МОП-транзистор, TO-92', need: String(f + 1) + ' шт.', buy: '1 100 шт.', use: f + ' шт. — логика (' + g + ' каскадов), 1 шт. — драйвер светодиода OUT; запас ~10 %', must: true },
          { id: '2n3904', name: '2N3904', spec: 'NPN-транзистор, TO-92', need: '2 шт.', buy: '10 шт.', use: 'автоколебательный генератор такта ≈1 Гц (2 шт.) + запас', must: true },
          { id: '1n4148', name: '1N4148', spec: 'импульсный диод, DO-35', need: '9…48 шт.', buy: '100 шт.', use: 'диодная матрица ПЗУ: 9 — «Мигалка», 17 — «Перенос 1+1», 48 — «Сумматор 4 бит», 7 — «Кнопка → LED», 23/26 — загрузчики. На одну прошивку нужно 7…48 шт.', must: true },
          { id: 'led', name: 'Светодиод 5 мм, красный', spec: 'Uпр ≈ 2 В, 20 мА', need: '1–2 шт.', buy: '10 шт.', use: 'HL1 — индикатор OUT; второй — индикатор включения питания (опционально)', must: true }
        ]
      },
      {
        id: 'res', title: 'Резисторы', note: 'Подойдут выводные 0,125–0,25 Вт, ±5 % (углеродистые или металлоплёночные). Если детали уже есть — сверяйтесь со столбцом «Нужно».',
        items: [
          { id: 'r4k7', name: 'Резистор 4,7 кОм', spec: '0,125–0,25 Вт, ±5 %', need: String(r) + ' + 2 шт.', buy: '600 шт.', use: r + ' шт. — подтяжка выходов всех каскадов NAND/NOR; 2 шт. — антидребезг кнопки ТАКТ (RS-триггер на 2×NAND2)', must: true },
          { id: 'r100k', name: 'Резистор 100 кОм', spec: '0,125–0,25 Вт', need: '8 шт.', buy: '20 шт.', use: 'разрядка 8 столбцов диодного ПЗУ. Важно: именно 100 кОм, не 10 кОм', must: true },
          { id: 'r10k', name: 'Резистор 10 кОм', spec: '0,125–0,25 Вт', need: '4 шт.', buy: '20 шт.', use: '2 шт. — подтяжка RST и IN к GND; 2 шт. — входы антидребезга ТАКТ', must: true },
          { id: 'r1k', name: 'Резистор 1 кОм', spec: '0,125–0,25 Вт', need: '2 шт.', buy: '10 шт.', use: 'коллекторные нагрузки генератора такта на 2N3904', must: true },
          { id: 'r68k', name: 'Резистор 68 кОм', spec: '0,125–0,25 Вт', need: '2 шт.', buy: '10 шт.', use: 'базовые резисторы генератора: f ≈ 1/(1,4·R·C) ≈ 1 Гц при C = 10 мкФ', must: true },
          { id: 'r330', name: 'Резистор 330 Ом', spec: '0,125–0,25 Вт', need: '1–2 шт.', buy: '10 шт.', use: '1 шт. — токозадающий для HL1 (OUT); вторая — для индикатора питания (опционально)', must: true }
        ]
      },
      {
        id: 'caps', title: 'Конденсаторы', note: 'Керамические 100 нФ — блокировочные по питанию; электролитические — по полярности.',
        items: [
          { id: 'c100n', name: 'Конденсатор 100 нФ (0,1 мкФ)', spec: 'керамика, 50 В, выводной', need: String(decoupling) + ' шт.', buy: '150 шт.', use: Math.ceil(g / 5) + ' шт. — развязка питания (1 на 5 вентилей) + 2 шт. в RC-цепях RST и IN; остальное — антидребезг ТАКТ и запас', must: true },
          { id: 'c470u', name: 'Конденсатор 470 мкФ', spec: 'электролит, 16 В', need: '1 шт.', buy: '3 шт.', use: 'входной фильтр по шине +5 В', must: true },
          { id: 'c10u', name: 'Конденсатор 10 мкФ', spec: 'электролит, 16 В', need: '2 шт.', buy: '10 шт.', use: 'времязадающие конденсаторы генератора такта', must: true }
        ]
      },
      {
        id: 'ctrl', title: 'Кнопки, переключатели, разъёмы', note: 'Для ручного такта и питания.',
        items: [
          { id: 'btn', name: 'Кнопка тактовая 6×6 мм', spec: 'нормально разомкнутая, 4 вывода', need: '3 шт.', buy: '10 шт.', use: 'СБРОС, IN, ТАКТ (ручной шаг)', must: true },
          { id: 'spdt', name: 'Тумблер SPDT', spec: 'на 3 положения-контакта (переключатель)', need: '1 шт.', buy: '2 шт.', use: 'выбор источника CLK: генератор / ручная кнопка', must: true },
          { id: 'pwrconn', name: 'Разъём питания', spec: 'USB-B breakout или DC-jack 5,5×2,1 мм + клеммник', need: '1 шт.', buy: '2 шт.', use: 'подключение источника +5 В к шине', must: true },
          { id: 'term', name: 'Клеммник 2–3 pin, 5,08 мм', spec: 'винтовой, для плат', need: '6–10 шт.', buy: '10 шт.', use: 'питание и межблочные соединения', must: false },
          { id: 'pin', name: 'Гребёнки штыревые 2,54 мм', spec: '40 контактов, «папа» и «мама»', need: '5–10 пар', buy: '10 наборов', use: 'соединение модулей жгутами', must: false },
          { id: 'dip8', name: 'DIP-переключатель 8 позиций', spec: '2,54 мм', need: '—', buy: '2 шт.', use: 'опционально: ручная подача D[7:0] при проверке ПЗУ и эксперименты', must: false },
          { id: 'fuse', name: 'Предохранитель 1 А (PTC) + держатель', spec: 'самовосстанавливающийся или плавкий', need: '—', buy: '2 компл.', use: 'опционально: защита шины +5 В (пиковый ток ≈0,55 А)', must: false }
        ]
      },
      {
        id: 'power', title: 'Питание', note: 'Пиковый ток логики ≈0,55 А при +5 В; блок питания с запасом ≥2 А прослужит дольше и не будет просаживать напряжение.',
        items: [
          { id: 'psu', name: 'Источник питания +5 В', spec: '≥ 2 А: USB-адаптер + кабель или лабораторный БП', need: '1 шт.', buy: '1 шт.', use: 'питание логики и обвязки; пульсации < 0,1 В', must: true },
          { id: 'switch', name: 'Выключатель питания', spec: 'тумблер/кнопка с фиксацией, ≥ 1 А', need: '—', buy: '2 шт.', use: 'опционально: отключение +5 В без выдёргивания разъёма', must: false }
        ]
      },
      {
        id: 'build', title: 'Монтаж и прототипирование', note: 'Полная сборка — это ~5000 паек/вставок. Реалистично собирать по модулям на перфоплатах или макетках; беспаечные макетки — для отладки узлов.',
        items: [
          { id: 'breadboard', name: 'Беспаечная макетка 830 точек', spec: 'стандартная, с шинами питания', need: '4–6 шт.', buy: '6 шт.', use: 'отладка узлов (NAND2, DFFR, PC, ПЗУ, УУ, АЛУ, ОЗУ). Для сборки всего компьютера только на breadboard понадобится 12–16 шт.', must: false },
          { id: 'perfboard', name: 'Перфорированная плата под пайку', spec: '9×15 см или 12×18 см, двусторонняя с металлизацией', need: '6–8 шт.', buy: '10 шт.', use: '7 модулей (такт, PC, ПЗУ, IR, УУ, АЛУ/A/C, ОЗУ) + запас. Можно заменить 2–3 самодельными печатными платами', must: true },
          { id: 'wire_solid', name: 'Провод монтажный одножильный', spec: '0,4–0,5 мм (24–26 AWG), 5–6 цветов', need: 'по 5 м', buy: 'набор 6×5–10 м', use: 'шины питания, перемычки и разводка на перфоплатах', must: true },
          { id: 'wire_flex', name: 'Провод гибкий многожильный', spec: '22–24 AWG, красный/чёрный + сигнальные цвета', need: 'по 3–5 м', buy: '5 цветов × 5 м', use: 'питание и межблочные жгуты', must: true },
          { id: 'dupont', name: 'Перемычки Dupont', spec: '«папа-папа» и «папа-мама», 20 см', need: '1 набор', buy: '1–2 набора (120 шт.)', use: 'быстрые соединения на макетках и между платами', must: true },
          { id: 'heatshrink', name: 'Термоусадочная трубка', spec: 'набор диаметров 1–6 мм', need: '1 набор', buy: '1 набор', use: 'изоляция соединений и выводов питания', must: true },
          { id: 'mark', name: 'Маркировка и крепёж', spec: 'маркер по пластику, малярная лента/наклейки, стяжки', need: '1 компл.', buy: '1 компл.', use: 'подписи цепей (A, C, T, SELi, WEi) и крепление плат', must: true }
        ]
      },
      {
        id: 'tools', title: 'Инструменты и расходники', note: 'Если чего-то из этого ещё нет — берите сразу нормального качества: паяльник и мультиметр используются чаще всего.',
        items: [
          { id: 'dmm', name: 'Мультиметр цифровой', spec: 'напряжение, сопротивление, прозвонка, проверка диодов', need: '1 шт.', buy: '1 шт.', use: 'проверка +5 В, цепей, диодов, цоколёвки транзисторов', must: true },
          { id: 'iron', name: 'Паяльник / паяльная станция', spec: 'с регулировкой температуры, 60 Вт, с подставкой', need: '1 шт.', buy: '1 шт.', use: '~5000 паек; тонкое жало 1–2 мм', must: true },
          { id: 'solder', name: 'Припой с канифолью', spec: '0,8 мм, Sn60Pb40 или бессвинцовый с флюсом', need: '100–250 г', buy: '250 г', use: 'много паек; бессвинцовый требует более высокой температуры', must: true },
          { id: 'flux', name: 'Флюс / канифоль', spec: 'флюс-гель или канифоль', need: '1 шт.', buy: '1 шт.', use: 'качественная пайка выводов 2N7000 и резисторов', must: true },
          { id: 'desolder', name: 'Оловоотсос и оплётка', spec: 'ручной насос + оплётка для снятия припоя', need: '1 компл.', buy: '1 компл.', use: 'исправление ошибок пайки', must: true },
          { id: 'handtools', name: 'Бокорезы, пинцет, стриппер, круглогубцы', spec: 'набор для мелкой пайки', need: '1 компл.', buy: '1 компл.', use: 'формовка выводов, зачистка проводов, обрезка', must: true },
          { id: 'thirdhand', name: '«Третья рука» / держатель плат', spec: 'с лупой и зажимами', need: '1 шт.', buy: '1 шт.', use: 'фиксация платы и проводов при пайке', must: false },
          { id: 'esd', name: 'Антистатический браслет / коврик', spec: 'ESD', need: '1 шт.', buy: '1 шт.', use: 'защита затворов МОП-транзисторов от статики', must: false },
          { id: 'iso', name: 'Изопропиловый спирт + ватные палочки', spec: '99 %, 0,5 л', need: '1 компл.', buy: '1 компл.', use: 'отмывка флюса после пайки', must: false },
          { id: 'loupe', name: 'Лупа с подсветкой / налобная лупа', spec: '×5…×10', need: '—', buy: '1 шт.', use: 'опционально: пайка и осмотр мелких соединений', must: false }
        ]
      },
      {
        id: 'optional', title: 'Опционально: отладка и удобство', note: 'Без этого можно собрать и запустить КУБ-1; покупка по желанию.',
        items: [
          { id: 'probe', name: 'Логический пробник', spec: 'или самодельный: 2N7000 + светодиод + 1 кОм', need: '—', buy: '1 шт. / собрать', use: 'быстрая проверка уровней 0/1 в схеме', must: false },
          { id: 'scope', name: 'Осциллограф / логический анализатор', spec: 'любой USB-анализатор 8 каналов или осциллограф ≥20 МГц', need: '—', buy: 'по желанию', use: 'не обязателен: на частоте 1–10 Гц хватает мультиметра и симулятора на сайте', must: false },
          { id: 'panels', name: 'Панельки/гнёзда для диодов ПЗУ', spec: '1×16 гнёзда или ZIF-панелька под DIP-16', need: '—', buy: '2 шт.', use: 'быстрая смена прошивки ПЗУ без перепайки диодов', must: false },
          { id: 'standoffs', name: 'Стойки и винты M3 + корпус/панель', spec: 'латунные стойки 10–15 мм, винты M3', need: '—', buy: '1 набор', use: 'крепление плат и защита от случайных замыканий', must: false }
        ]
      }
    ];
    let positions = 0, essential = 0;
    groups.forEach(gr => gr.items.forEach(it => { positions++; if (it.must) essential++; }));
    return { groups: groups, positions: positions, essential: essential };
  }

  const api = {
    ISA: ISA, OP_BY_CODE: OP_BY_CODE, PROGRAMS: PROGRAMS, VISIBLE_PROGRAMS: VISIBLE_PROGRAMS, PROGRAM_BY_ID: PROGRAM_BY_ID,
    hex: hex, bin: bin, disasm: disasm,
    makeState: makeState, resetState: resetState, loadProgram: loadProgram, step: step, sampleOf: sampleOf,
    netValues: netValues, currentSourceLine: currentSourceLine, phaseTitle: phaseTitle,
    GATE_TYPES: GATE_TYPES, MODULE_PARTS: MODULE_PARTS, COUNTS: COUNTS, computeCounts: computeCounts,
    romDiodes: romDiodes, computeBOM: computeBOM, shoppingList: shoppingList,
    TITLE: 'КУБ-1', VERSION: '1.0'
  };

  global.KUB = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
