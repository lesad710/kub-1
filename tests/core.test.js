/* Тесты ядра КУБ-1: запуск через `node tests/core.test.js` */
'use strict';
const assert = require('assert');
const path = require('path');
const K = require(path.join(__dirname, '..', 'assets', 'js', 'core.js'));

let passed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ok  ' + name); }
  catch (e) { console.error('FAIL  ' + name + '\n' + (e && e.stack || e)); process.exitCode = 1; }
}

function bits(obj, prefix, count) {
  let v = 0;
  for (let i = 0; i < count; i++) v |= (obj[prefix + i] & 1) << i;
  return v;
}

/* Независимая «вентильная» модель: берёт только значения узлов из netValues()
   и делает следующий шаг так, как это сделали бы DFFR и защёлки по фронту. */
function netlistStep(st) {
  if (st.halted) return { blocked: true };
  const n = K.netValues(st);
  const next = {
    pc: bits(n, 'D_PC', 4),
    ir: bits(n, 'D_IR', 8),
    a: n.D_A & 1,
    c: n.D_C & 1,
    out: n.D_OUT & 1,
    t: n.T_BAR & 1,
    ram: st.ram.slice()
  };
  // Защёлки ОЗУ прозрачны, пока WE_i = 1 (фаза исполнения STA)
  for (let i = 0; i < 8; i++) if (n['WE' + i]) next.ram[i] = st.a & 1;
  st.pc = next.pc; st.ir = next.ir; st.a = next.a; st.c = next.c;
  st.out = next.out; st.t = next.t; st.ram = next.ram;
  st.halted = (st.t === 1) && ((st.ir >> 4) === 0xF);
  st.cycles++;
  return { blocked: false, halted: st.halted };
}

function run(programId, cycles, opts) {
  opts = opts || {};
  const st = K.makeState(programId);
  const trace = [];
  for (let i = 0; i < cycles; i++) {
    if (opts.input && st.t === 1) st.in = opts.input(i, st) & 1;
    const r = K.step(st);
    trace.push({ pc: st.pc, ir: st.ir, a: st.a, c: st.c, out: st.out, t: st.t, halted: st.halted });
    if (r.blocked) break;
  }
  return { st, trace };
}

test('Подсчёт вентилей: 511 NAND-экв., 998 МОП, 511 резисторов', () => {
  assert.strictEqual(K.COUNTS.totals.gates, 511);
  assert.strictEqual(K.COUNTS.totals.fet, 998);
  assert.strictEqual(K.COUNTS.totals.res, 511);
  assert.strictEqual(K.COUNTS.cells.DFFR, 16);
  assert.strictEqual(K.COUNTS.cells.DLATCHR, 8);
  const sum = K.COUNTS.modules.reduce((a, m) => a + m.gates, 0);
  assert.strictEqual(sum, 511);
});

test('BOM: диоды считаются по программе, пиковый ток > 0.5 А', () => {
  assert.strictEqual(K.computeBOM('blink').summary.diodes, 9);
  assert.strictEqual(K.computeBOM('button').summary.diodes, 7);
  assert.strictEqual(K.computeBOM('carry').summary.diodes, 17);
  assert.strictEqual(K.computeBOM('adder4').summary.diodes, 48);
  const bom = K.computeBOM('blink');
  assert.strictEqual(bom.rows[0].qty, 999);
  assert.strictEqual(bom.rows[1].qty, 511);
  assert.ok(bom.summary.peakCurrentmA > 520 && bom.summary.peakCurrentmA < 580);
  assert.strictEqual(K.computeBOM('loaderX').summary.diodes, 23);
  assert.strictEqual(K.computeBOM('loaderY').summary.diodes, 26);
});

test('Дизассемблер покрывает все 16 кодов операций', () => {
  const seen = new Set();
  for (let b = 0; b < 256; b++) {
    const s = K.disasm(b);
    assert.ok(s.length > 0);
    seen.add((b >> 4) & 15);
  }
  assert.strictEqual(seen.size, 16);
  assert.strictEqual(K.disasm(0x11), 'LDA #1');
  assert.strictEqual(K.disasm(0x10), 'LDA #0');
  assert.strictEqual(K.disasm(0x74), 'ADC [4]');
  assert.strictEqual(K.disasm(0xC0), 'JMP 0');
  assert.strictEqual(K.disasm(0xF0), 'HLT');
});

test('Мигалка: светодиод чередуется 0→1→0→1, PC ходит по кругу 0..4', () => {
  const { st, trace } = run('blink', 40);
  assert.strictEqual(st.halted, false);
  // Первая установка OUT=1 происходит на 4-м фронте (fetch0, exec0, fetch1, exec1)
  assert.deepStrictEqual(trace.slice(0, 10).map(x => x.out), [0, 0, 0, 1, 1, 1, 1, 0, 0, 0]);
  assert.strictEqual(trace[0].t, 1);   // после фронта выборки T=1
  assert.strictEqual(trace[0].ir, 0x11);
  assert.strictEqual(trace[1].a, 1);   // исполнение LDA #1
  assert.strictEqual(trace[1].t, 0);   // после исполнения снова выборка
  assert.strictEqual(trace[2].ir, 0xA0); // выборка OUT
  assert.strictEqual(trace[2].pc, 2);    // PC уже указывает на следующую команду
  assert.strictEqual(trace[3].out, 1); // исполнение OUT
  assert.strictEqual(trace[3].a, 1);
  // после исполнения JMP PC=0, затем выборка снова PC=1
  const jumps = trace.filter((x, i) => i > 0 && trace[i - 1].pc === 5 && x.pc === 0);
  assert.ok(jumps.length >= 2);
});

test('Кнопка → LED: OUT повторяет IN с задержкой', () => {
  // IN выставляется в фазе исполнения (T=1) перед фронтом: команда IN считывает его в A
  const { trace } = run('button', 60, { input: (i) => (Math.floor(i / 16) % 2) });
  // после смены входа на 1 светодиод должен загореться в пределах 2 команд (≤ 6 фронтов)
  let turnedOn = false;
  for (let i = 20; i < 34; i++) if (trace[i].out === 1) { turnedOn = true; break; }
  assert.ok(turnedOn, 'LED должен включиться при IN=1');
  let turnedOff = false;
  for (let i = 38; i < 52; i++) if (trace[i].out === 0) { turnedOff = true; break; }
  assert.ok(turnedOff, 'LED должен выключиться при IN=0');
});

test('Перенос 1+1: A=0, C=1 после ADC; LDC=1; HLT останавливает', () => {
  const { st, trace } = run('carry', 100);
  assert.strictEqual(st.halted, true);
  assert.strictEqual(st.a, 1);
  assert.strictEqual(st.c, 1);
  assert.strictEqual(st.out, 1);
  assert.strictEqual(st.ram[0], 1);
  assert.strictEqual(st.ir, 0xF0);
  assert.strictEqual(st.pc, 8);
  // Сумма 1+1 = 0 (LED остаётся погашенным), затем после LDC и OUT загорается перенос
  const outs = [];
  let prev = 0;
  trace.forEach((x, i) => { if (x.out !== prev) { outs.push(x.out); prev = x.out; } });
  assert.deepStrictEqual(outs, [1]);
  // OUT суммы был выполнен (индекс 4), но out остался 0
  assert.strictEqual(trace[2 * 4 + 1].a, 0);
  assert.strictEqual(trace[2 * 4 + 1].out, 0);
  // После HLT такты игнорируются
  const before = JSON.stringify(st);
  const r = K.step(st);
  assert.strictEqual(r.blocked, true);
  assert.strictEqual(K.makeState('carry').out, 0);
  assert.strictEqual(JSON.stringify(st), before);
});

test('Сумматор 4 бит: 1011₂ + 0110₂ = 10001₂', () => {
  const { st } = run('adder4', 100);
  assert.strictEqual(st.halted, true);
  const sumBits = st.ram.slice(0, 4);
  assert.deepStrictEqual(sumBits, [1, 0, 0, 0]);
  assert.strictEqual(st.c, 1);
  assert.strictEqual(st.a, 1);
  assert.strictEqual(st.out, 1);
  const val = sumBits.reduce((acc, b, i) => acc + b * (1 << i), 0) + 16 * st.c;
  assert.strictEqual(val, 17);
  // Y не должен измениться
  assert.deepStrictEqual(st.ram.slice(4), [0, 1, 1, 0]);
});

test('Сумматор 4 бит: другие входы (проверка переноса в середине)', () => {
  const st = K.makeState('adder4');
  st.ram = [1, 1, 1, 1, 0, 0, 0, 1]; // 15 + 8 = 23 = 10111₂
  runState(st, 100);
  assert.deepStrictEqual(st.ram.slice(0, 4), [1, 1, 1, 0]);
  assert.strictEqual(st.c, 1);
  const st2 = K.makeState('adder4');
  st2.ram = [1, 0, 1, 0, 1, 0, 1, 0]; // 5 + 5 = 10 = 01010₂
  runState(st2, 100);
  assert.deepStrictEqual(st2.ram.slice(0, 4), [0, 1, 0, 1]);
  assert.strictEqual(st2.c, 0);
  const st3 = K.makeState('adder4');
  st3.ram = [0, 0, 0, 0, 0, 0, 0, 0];
  runState(st3, 100);
  assert.deepStrictEqual(st3.ram.slice(0, 4), [0, 0, 0, 0]);
  assert.strictEqual(st3.c, 0);
  assert.strictEqual(st3.out, 0);
});

function runState(st, n) {
  for (let i = 0; i < n; i++) { const r = K.step(st); if (r.blocked) break; }
  return st;
}

test('Вентильная модель (D-входы, WE_i, Q̄→T) совпадает с step() на всех программах', () => {
  ['blink', 'button', 'carry', 'adder4'].forEach((id) => {
    const a = K.makeState(id);
    const b = K.makeState(id);
    b.history = [];
    for (let i = 0; i < 80; i++) {
      // одинаковый вход для программы с кнопкой
      const inp = id === 'button' ? ((i >> 2) & 1) : 0;
      a.in = inp; b.in = inp;
      const ra = K.step(a);
      const rb = netlistStep(b);
      assert.strictEqual(!!ra.blocked, !!rb.blocked, id + ': blocked @' + i);
      assert.strictEqual(b.pc, a.pc, id + ': pc @' + i);
      assert.strictEqual(b.ir, a.ir, id + ': ir @' + i);
      assert.strictEqual(b.a, a.a, id + ': a @' + i);
      assert.strictEqual(b.c, a.c, id + ': c @' + i);
      assert.strictEqual(b.out, a.out, id + ': out @' + i);
      assert.strictEqual(b.t, a.t, id + ': t @' + i);
      assert.strictEqual(b.halted, a.halted, id + ': halted @' + i);
      assert.deepStrictEqual(b.ram, a.ram, id + ': ram @' + i);
      if (ra.blocked) break;
    }
  });
});

test('Логические операции AND/OR/XOR/NOT и сброс CLC работают, C не меняется', () => {
  // Небольшая тестовая программа в ПЗУ
  const st = K.makeState('blink');
  st.rom = [
    0x11,       // LDA #1
    0x30,       // STA [0] = 1
    0x10,       // LDA #0
    0x50,       // OR [0]  -> 1
    0x40,       // AND [0] -> 1
    0x60,       // XOR [0] -> 0
    0x70,       // ADC [0] -> 1, C=0 (0+1+0)
    0x11,       // LDA #1
    0x70,       // ADC [0] -> 0, C=1 (1+1+0)
    0x54,       // OR [4]=0 (RAM[4]=0) -> 0, C остаётся 1
    0x80,       // NOT -> 1, C остаётся 1
    0x00,       // CLC -> C=0
    0xE0,       // JC 14 (не перейти)
    0x90,       // LDC -> A=0
    0x64,       // XOR [4] (0) -> 0
    0xF0        // HLT
  ];
  const trace = [];
  for (let i = 0; i < 80; i++) {
    const r = K.step(st); trace.push({ a: st.a, c: st.c, pc: st.pc, halted: st.halted });
    if (r.blocked) break;
  }
  assert.strictEqual(st.a, 0);
  assert.strictEqual(st.c, 0);
  assert.strictEqual(st.halted, true);
  // после OR [4] (индекс 9) C=1 и A=0
  const execIndex = 2 * 9 + 1;
  assert.strictEqual(trace[execIndex].a, 0);
  assert.strictEqual(trace[execIndex].c, 1);
  // после NOT (индекс 10) A=1, C=1
  assert.strictEqual(trace[2 * 10 + 1].a, 1);
  assert.strictEqual(trace[2 * 10 + 1].c, 1);
  // после ADC [0] на индексе 8: A=1+1=0, C=1
  assert.strictEqual(trace[2 * 8 + 1].a, 0);
  assert.strictEqual(trace[2 * 8 + 1].c, 1);
});

test('netValues: фазовые и управляющие сигналы согласованы', () => {
  const st = K.makeState('carry');
  K.step(st); // выборка 0: IR=0x00, T=1
  let n = K.netValues(st);
  assert.strictEqual(st.ir, 0x00);
  assert.strictEqual(n.T, 1);
  assert.strictEqual(n.S_CLC, 1);
  assert.strictEqual(n.S_ALU, 0);
  assert.strictEqual(n.RAM_WE, 0);
  assert.strictEqual(n.PC_INC, 0);
  K.step(st); // исполнение CLC
  n = K.netValues(st);
  assert.strictEqual(n.T, 0);
  assert.strictEqual(n.PC_INC, 1);
  assert.strictEqual(n.D_A, st.a);
  assert.strictEqual(st.pc, 1);
  assert.strictEqual(n.D_PC0, 0); // PC=1 (01₂) -> +1 = 2 (10₂)
  assert.strictEqual(n.D_PC1, 1);
  assert.strictEqual(n.INC0, 0);
  // Проверим HLT
  const s2 = K.makeState('carry');
  s2.rom[0] = 0xF0;
  const r = K.step(s2);
  assert.strictEqual(r.halted, true);
  const nh = K.netValues(s2);
  assert.strictEqual(nh.HLT, 1);
  assert.strictEqual(nh.HLT_N, 0);
  assert.strictEqual(s2.halted, true);
});

/* Структурная проверка вентильных ячеек: DLATCHR (4×NAND2) и DFFR (2×(NAND3+4×NAND2)) */
test('Вентильная модель DLATCHR и DFFR: прозрачность, хранение, фронт, сброс', () => {
  const nand = (...a) => a.every(x => x === 1) ? 0 : 1;
  function latch(D, EN, state) {
    // DLATCHR без сброса: l1=NAND2(D,EN), l2=NAND2(l1,EN), l3=NAND2(l1,l4), l4=NAND2(l2,l3)
    const l1 = nand(D, EN);
    const l2 = nand(l1, EN);
    let q = state[0], qb = state[1];
    for (let i = 0; i < 12; i++) {
      const nq = nand(l1, qb), nqb = nand(l2, nq);
      if (nq === q && nqb === qb) break;
      q = nq; qb = nqb;
    }
    return [q, qb];
  }
  // Исчерпывающая проверка защёлки DLATCHR
  for (let D = 0; D < 2; D++) for (let EN = 0; EN < 2; EN++) {
    for (const st0 of [[0, 1], [1, 0]]) {
      const [q, qb] = latch(D, EN, st0);
      if (EN) { assert.strictEqual(q, D); assert.strictEqual(qb, 1 - D); }
      else { assert.strictEqual(q, st0[0]); assert.strictEqual(qb, st0[1]); }
    }
  }
  // DFFR: мастер EN=CLK_N, ведомая EN=CLK; e = NAND(противоположная фаза, RST_N)
  function dffrStep(D, CLK, RST, st) {
    const RST_N = 1 - RST, CLKN = 1 - CLK;
    // мастер
    const em = nand(CLK, RST_N);
    const m1 = nand(D, CLKN, RST_N), m2 = nand(m1, em);
    let mq = st.mq, mqb = st.mqb;
    for (let i = 0; i < 12; i++) { const nq = nand(m1, mqb), nqb = nand(m2, nq); if (nq === mq && nqb === mqb) break; mq = nq; mqb = nqb; }
    // ведомая
    const es = nand(CLKN, RST_N);
    const s1 = nand(mq, CLK, RST_N), s2 = nand(s1, es);
    let q = st.q, qb = st.qb;
    for (let i = 0; i < 12; i++) { const nq = nand(s1, qb), nqb = nand(s2, nq); if (nq === q && nqb === qb) break; q = nq; qb = nqb; }
    return { mq, mqb, q, qb };
  }
  let st = { mq: 1, mqb: 0, q: 1, qb: 0 };
  // асинхронный сброс при CLK=0 и CLK=1
  st = dffrStep(0, 0, 1, st); assert.deepStrictEqual([st.mq, st.mqb, st.q, st.qb], [0, 1, 0, 1]);
  st = dffrStep(1, 1, 1, st); assert.deepStrictEqual([st.mq, st.mqb, st.q, st.qb], [0, 1, 0, 1]);
  for (const D of [0, 1]) {
    let s2 = { mq: 0, mqb: 1, q: 0, qb: 1 };
    s2 = dffrStep(D, 0, 0, s2);          // мастер прозрачен, ведомая заперта
    assert.strictEqual(s2.q, 0);
    s2 = dffrStep(D, 1, 0, s2);          // фронт: Q ← D
    assert.strictEqual(s2.q, D); assert.strictEqual(s2.qb, 1 - D);
    s2 = dffrStep(1 - D, 1, 0, s2);      // D меняется при CLK=1 — Q держится
    assert.strictEqual(s2.q, D);
    s2 = dffrStep(1 - D, 0, 0, s2);      // спад: мастер ловит новое D, Q держится
    assert.strictEqual(s2.q, D);
    s2 = dffrStep(1 - D, 1, 0, s2);      // следующий фронт
    assert.strictEqual(s2.q, 1 - D);
    s2 = dffrStep(D, 1, 1, s2);          // сброс при высоком CLK
    assert.strictEqual(s2.q, 0); assert.strictEqual(s2.mq, 0);
  }
});

console.log('\nПройдено тестов: ' + passed);
