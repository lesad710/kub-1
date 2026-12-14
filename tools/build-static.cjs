#!/usr/bin/env node
/* КУБ-1 · генерация статических файлов: SVG-листы, доп. иллюстрации, BOM CSV, прошивки, PDF. */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const SCH = path.join(ROOT, 'schematics');
const DL = path.join(ROOT, 'downloads');
const TOOLS = path.join(ROOT, 'tools');
for (const dir of [SCH, DL]) fs.mkdirSync(dir, { recursive: true });

// Загружаем браузерные модули в глобальный контекст Node
for (const f of ['core.js', 'kit.js', 'sheets.js']) {
  vm.runInThisContext(fs.readFileSync(path.join(ROOT, 'assets/js', f), 'utf8'), { filename: f });
}
const K = globalThis.KUB, S = globalThis.KUB_SHEETS;
const pad2 = (n) => String(n).padStart(2, '0');

/* ------------------------------------------------------------------ */
/*  1. Листы схемы                                                     */
/* ------------------------------------------------------------------ */
const sheetFiles = [];
for (const sh of S.SHEETS) {
  const svg = S.renderSheet(sh.id, { programId: 'blink' });
  const file = `kub-1-sheet-${pad2(sh.num)}-${sh.id}.svg`;
  fs.writeFileSync(path.join(SCH, file), svg, 'utf8');
  sheetFiles.push({ id: sh.id, num: sh.num, title: sh.title, file, bytes: Buffer.byteLength(svg) });
  console.log('svg ', file, (svg.length / 1024).toFixed(1) + ' КБ');
}

/* ------------------------------------------------------------------ */
/*  2. Дополнительные иллюстрации для сайта                            */
/* ------------------------------------------------------------------ */
function extraNand2() {
  const W = 620, H = 420;
  const w = (pts, color, width, dash) => `<polyline points="${pts.map(p => p.join(',')).join(' ')}" fill="none" stroke="${color || '#d5e2ea'}" stroke-width="${width || 2.2}" stroke-linejoin="round" stroke-linecap="round"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;
  const txt = (x, y, s, o = {}) => `<text x="${x}" y="${y}" fill="${o.fill || '#d7e3ea'}" font-family="'JetBrains Mono','DejaVu Sans Mono',monospace" font-size="${o.size || 12}" font-weight="${o.weight || 500}" text-anchor="${o.anchor || 'start'}"${o.ls ? ` letter-spacing="${o.ls}"` : ''}>${s}</text>`;
  const nmos = (x, y, label) => {
    let out = '';
    for (const sg of [[0, 10], [13, 23], [26, 36]]) out += `<line x1="${x}" y1="${y + sg[0]}" x2="${x}" y2="${y + sg[1]}" stroke="#d5e2ea" stroke-width="2.8" stroke-linecap="round"/>`;
    out += `<line x1="${x - 9}" y1="${y + 3}" x2="${x - 9}" y2="${y + 33}" stroke="#d5e2ea" stroke-width="2.8" stroke-linecap="round"/>`;
    out += w([[x - 36, y + 18], [x - 9, y + 18]]);
    out += w([[x, y - 16], [x, y]]);
    out += w([[x, y + 36], [x, y + 52]]);
    if (label) out += txt(x + 14, y + 24, label, { fill: '#8eacbf', size: 10.5 });
    return out;
  };
  const flag = (x, y, text, align) => {
    const wd = text.length * 8 + 18, h = 25;
    const left = align === 'right' ? x - wd : x, top = y - h / 2;
    return `<path d="M${left + 6} ${top} H${left + wd} V${top + h} H${left} V${top + 6} Z" fill="#0f2838" stroke="#547a92" stroke-width="1.2"/>` + txt(left + wd / 2, top + h / 2 + 4.5, text, { size: 12.5, weight: 600, anchor: 'middle', fill: '#dceaf3' });
  };
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="NAND2 на двух МОП-транзисторах 2N7000">`;
  s += `<rect width="${W}" height="${H}" fill="#0a1822"/>`;
  for (let x = 0; x <= W; x += 24) s += `<line x1="${x}" y1="0" x2="${x}" y2="${H}" stroke="${x % 96 === 0 ? '#163a52' : '#102b3d'}" stroke-width="1"/>`;
  for (let y = 0; y <= H; y += 24) s += `<line x1="0" y1="${y}" x2="${W}" y2="${y}" stroke="${y % 96 === 0 ? '#163a52' : '#102b3d'}" stroke-width="1"/>`;
  s += `<rect x="10" y="10" width="${W - 20}" height="${H - 20}" rx="4" fill="none" stroke="#294c63" stroke-width="1.4"/>`;
  s += txt(28, 40, 'NAND2 · RTL НА 2N7000', { size: 15, weight: 700, fill: '#ffcf3f', ls: 0.4 });
  s += txt(28, 58, 'два МОП последовательно + подтяжка 4,7 кОм', { size: 11, fill: '#8eacbf' });
  // питание и резистор
  s += txt(140, 84, '+5 В', { size: 11, fill: '#8eacbf', anchor: 'middle' });
  s += w([[126, 90], [154, 90]], '#d5e2ea', 1.6); s += w([[140, 90], [140, 108]], '#d5e2ea', 1.6);
  const rz = [[140, 108], [145, 116], [135, 124], [145, 132], [135, 140], [145, 148], [140, 156], [140, 162]];
  s += w(rz, '#d5e2ea', 2); s += txt(156, 137, '4,7 кОм', { size: 11, fill: '#8eacbf' });
  s += w([[140, 162], [140, 190]]); s += `<circle cx="140" cy="174" r="4" fill="#d5e2ea"/>`; s += w([[140, 174], [212, 174]]); s += flag(216, 174, 'Y', 'left');
  // транзисторы
  s += nmos(140, 206, 'Q1 · 2N7000'); s += nmos(140, 274, 'Q2 · 2N7000');
  s += `<circle cx="140" cy="274" r="3.5" fill="#d5e2ea"/>`;
  s += w([[112, 344], [168, 344]], '#d5e2ea', 1.6); s += w([[119, 350], [161, 350]], '#d5e2ea', 1.6); s += w([[125, 356], [155, 356]], '#d5e2ea', 1.6); s += txt(140, 373, 'GND', { size: 10, fill: '#8eacbf', anchor: 'middle' });
  s += flag(72, 224, 'A', 'left'); s += w([[106, 224], [122, 224]], '#d5e2ea', 2.2);
  s += flag(72, 292, 'B', 'left'); s += w([[106, 292], [122, 292]], '#d5e2ea', 2.2);
  // таблица
  const tx = 304, ty = 136;
  s += txt(tx, ty, 'A  B | Y', { size: 12.5, fill: '#ffcf3f', weight: 700 });
  [['0  0 | 1', '#f2f7fb'], ['0  1 | 1', '#f2f7fb'], ['1  0 | 1', '#f2f7fb'], ['1  1 | 0', '#ffb000']].forEach((r, i) => { s += txt(tx, ty + 22 + i * 20, r[0], { size: 12.5, fill: r[1], weight: 600 }); });
  s += w([[tx, ty + 94], [562, ty + 94]], '#294c63', 1);
  s += txt(tx, ty + 116, 'Y = ~(A · B)', { size: 14, fill: '#ffb000', weight: 700 });
  s += txt(tx, ty + 138, 'I₀ ≈ 5 В / 4,7 кОм ≈ 1 мА', { size: 11, fill: '#8eacbf' });
  s += txt(tx, ty + 158, '«1» на выходе = +5 В через R', { size: 11, fill: '#8eacbf' });
  s += txt(tx, ty + 178, '«0» = оба МОП открыты на GND', { size: 11, fill: '#8eacbf' });
  s += w([[tx, ty + 194], [562, ty + 194]], '#294c63', 1);
  s += txt(tx, ty + 216, 'AND = NAND + NOT · 3 МОП, 2 R', { size: 11, fill: '#38c793', weight: 600 });
  s += txt(tx, ty + 236, '2N7000 (TO-92): 1 S · 2 G · 3 D', { size: 11, fill: '#f2f7fb' });
  s += txt(tx, ty + 254, 'у BS170 порядок выводов другой!', { size: 10.5, fill: '#ff8c5a' });
  s += `</svg>`;
  return s;
}

function extraOscillator() {
  const W = 760, H = 432;
  const w = (pts, color, width, dash) => `<polyline points="${pts.map(p => p.join(',')).join(' ')}" fill="none" stroke="${color || '#d5e2ea'}" stroke-width="${width || 2.2}" stroke-linejoin="round" stroke-linecap="round"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;
  const txt = (x, y, s, o = {}) => `<text x="${x}" y="${y}" fill="${o.fill || '#d7e3ea'}" font-family="'JetBrains Mono','DejaVu Sans Mono',monospace" font-size="${o.size || 12}" font-weight="${o.weight || 500}" text-anchor="${o.anchor || 'start'}"${o.ls ? ` letter-spacing="${o.ls}"` : ''}>${s}</text>`;
  const flag = (x, y, text, align, stroke) => {
    const wd = text.length * 8 + 18, h = 25;
    const left = align === 'right' ? x - wd : x, top = y - h / 2;
    return `<path d="M${left + 6} ${top} H${left + wd} V${top + h} H${left} V${top + 6} Z" fill="#0f2838" stroke="${stroke || '#547a92'}" stroke-width="1.3"/>` + txt(left + wd / 2, top + h / 2 + 4.5, text, { size: 12.5, weight: 600, anchor: 'middle', fill: '#dceaf3' });
  };
  const resV = (x, y1, y2, value, side) => {
    const zz = 5, lead = 14, len = y2 - y1;
    const pts = [[x, y1], [x, y1 + lead]];
    const n = 6, zl = len - 2 * lead;
    for (let i = 0; i <= n; i++) pts.push([x + (i === 0 || i === n ? 0 : (i % 2 ? zz : -zz)), y1 + lead + zl * i / n]);
    pts.push([x, y2]);
    return w(pts) + txt(x + (side === 'left' ? -12 : 12), (y1 + y2) / 2 + 4, value, { size: 10.5, fill: '#8eacbf', anchor: side === 'left' ? 'end' : 'start' });
  };
  const npn = (x, cy, label) => {
    // x — центр символа; база слева
    const bx = x - 14;
    let out = '';
    out += `<line x1="${bx}" y1="${cy - 24}" x2="${bx}" y2="${cy + 24}" stroke="#d5e2ea" stroke-width="3" stroke-linecap="round"/>`;
    out += w([[bx, cy - 12], [x + 14, cy - 32], [x + 14, cy - 58]]); // коллектор
    out += w([[bx, cy + 12], [x + 14, cy + 32], [x + 14, cy + 58]]); // эмиттер
    // стрелка на эмиттере
    out += `<path d="M${x + 1} ${cy + 26} L${x + 14} ${cy + 32} L${x + 10} ${cy + 18} Z" fill="#d5e2ea"/>`;
    out += txt(x + 22, cy + 5, label, { size: 11.5, fill: '#f2f7fb', weight: 600 });
    return out;
  };
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Автоколебательный мультивибратор на двух NPN-транзисторах 2N3904">`;
  s += `<rect width="${W}" height="${H}" fill="#0a1822"/>`;
  for (let x = 0; x <= W; x += 24) s += `<line x1="${x}" y1="0" x2="${x}" y2="${H}" stroke="${x % 96 === 0 ? '#163a52' : '#102b3d'}" stroke-width="1"/>`;
  for (let y = 0; y <= H; y += 24) s += `<line x1="0" y1="${y}" x2="${W}" y2="${y}" stroke="${y % 96 === 0 ? '#163a52' : '#102b3d'}" stroke-width="1"/>`;
  s += `<rect x="10" y="10" width="${W - 20}" height="${H - 20}" rx="4" fill="none" stroke="#294c63" stroke-width="1.4"/>`;
  s += txt(26, 38, 'ТАКТОВЫЙ ГЕНЕРАТОР ≈ 1 Гц', { size: 15, weight: 700, fill: '#ffcf3f', ls: 0.4 });
  s += txt(26, 56, 'симметричный мультивибратор · 2×2N3904 · 10 мкФ · 68 кОм · 1 кОм', { size: 10.8, fill: '#8eacbf' });
  // шины питания
  s += txt(70, 84, '+5 В', { size: 11, fill: '#8eacbf' });
  s += w([[96, 92], [690, 92]], '#d5e2ea', 2.4);
  s += w([[96, 392], [690, 392]], '#d5e2ea', 2.4);
  s += txt(96, 413, 'GND', { size: 10, fill: '#8eacbf', anchor: 'start' });
  // Q1
  const q1x = 214, q1cy = 234;
  s += npn(q1x, q1cy, 'Q1 · 2N3904');
  s += w([[114, 234], [q1x - 14 - 70, 234]]); // база Q1
  // на самом деле выведем базу влево до x=120
  // (линия уже покрывает 114..130; продолжим до базы)
  // Rc1
  s += w([[228, 92], [228, 112]]); s += resV(228, 112, 168, '1 кОм', 'right'); s += w([[228, 168], [228, 176]]);
  s += `<circle cx="228" cy="188" r="4" fill="#d5e2ea"/>`; s += w([[228, 176], [228, 176]]);
  // коллектор Q1: (228, 176) — соединяем с узлом 188
  s += w([[228, 176], [228, 188]]);
  // Rb1
  s += w([[120, 92], [120, 110]]); s += resV(120, 110, 166, '68 кОм', 'left'); s += w([[120, 166], [120, 234]]);
  s += `<circle cx="120" cy="234" r="4" fill="#d5e2ea"/>`;
  s += w([[120, 234], [q1x - 14, 234]]);
  // эмиттер Q1 вниз
  s += w([[q1x + 14, q1cy + 58], [q1x + 14, 392]]);
  // Q2
  const q2x = 574, q2cy = 234;
  s += npn(q2x, q2cy, 'Q2 · 2N3904');
  s += w([[480, 234], [q2x - 14 - 70, 234]]); // база Q2
  // Rc2
  s += w([[588, 92], [588, 112]]); s += resV(588, 112, 168, '1 кОм', 'right'); s += w([[588, 168], [588, 188]]);
  s += `<circle cx="588" cy="188" r="4" fill="#d5e2ea"/>`; s += w([[588, 188], [588, 176]]);
  // Rb2
  s += w([[480, 92], [480, 110]]); s += resV(480, 110, 166, '68 кОм', 'right'); s += w([[480, 166], [480, 234]]);
  s += `<circle cx="480" cy="234" r="4" fill="#d5e2ea"/>`;
  s += w([[480, 234], [q2x - 14, 234]]);
  // эмиттер Q2 вниз
  s += w([[q2x + 14, q2cy + 58], [q2x + 14, 392]]);
  // выход CLK
  s += w([[588, 188], [666, 188]]); s += flag(672, 188, 'CLK', 'left', '#ffb000');
  // метки коллекторов и баз
  s += w([[228, 188], [262, 188]]); s += flag(266, 188, 'K1', 'left');
  s += w([[588, 188], [620, 188]]); // к CLK
  s += w([[110, 234], [78, 234]]); s += flag(74, 234, 'B1', 'right');
  // узел базы Q2: флаг B2 слева от 480
  s += w([[480, 234], [456, 234]]); s += flag(452, 234, 'B2', 'right');
  // узел коллектора Q2: флаг K2 (в свободном месте ниже выхода)
  s += w([[588, 188], [588, 214], [632, 214]]); s += flag(636, 214, 'K2', 'left');
  // конденсаторы связи (нет-метки)
  const cap = (y, leftNet, rightNet, label) => {
    let o = '';
    o += flag(300, y, leftNet, 'right');
    o += w([[300, y], [354, y]]);
    o += `<line x1="354" y1="${y - 18}" x2="354" y2="${y + 18}" stroke="#d5e2ea" stroke-width="3"/>`;
    o += `<line x1="364" y1="${y - 18}" x2="364" y2="${y + 18}" stroke="#d5e2ea" stroke-width="3"/>`;
    o += w([[364, y], [418, y]]);
    o += flag(422, y, rightNet, 'left');
    o += txt(359, y - 26, label, { size: 10.5, fill: '#ffcf3f', anchor: 'middle', weight: 600 });
    return o;
  };
  s += cap(302, 'K1', 'B2', 'C1 · 10 мкФ');
  s += cap(350, 'K2', 'B1', 'C2 · 10 мкФ');
  s += txt(378, 413, 'K1→B2: C1  ·  K2→B1: C2  ·  «+» электролита — к коллектору', { size: 10.2, fill: '#8eacbf', anchor: 'middle' });
  s += `</svg>`;
  return s;
}

/* ------------------------------------------------------------------ */
/*  2b. Иллюстрации для гида: полусумматор, полный сумматор, 4 бита    */
/* ------------------------------------------------------------------ */
function guideKit(W, H) {
  const P = [];
  const txt = (x, y, s, o = {}) => `<text x="${x}" y="${y}" fill="${o.fill || '#d7e3ea'}" font-family="'JetBrains Mono','DejaVu Sans Mono',monospace" font-size="${o.size || 12.5}" font-weight="${o.weight || 500}" text-anchor="${o.anchor || 'start'}"${o.ls ? ` letter-spacing="${o.ls}"` : ''}>${s}</text>`;
  const wire = (pts, color, width) => `<polyline points="${pts.map(p => p.join(',')).join(' ')}" fill="none" stroke="${color || '#d5e2ea'}" stroke-width="${width || 2.2}" stroke-linejoin="round" stroke-linecap="round"/>`;
  const flag = (x, y, text, align, stroke) => {
    const wd = text.length * 7.8 + 18, h = 25;
    const left = align === 'right' ? x - wd : (align === 'center' ? x - wd / 2 : x), top = y - h / 2;
    return `<path d="M${left + 6} ${top} H${left + wd} V${top + h} H${left} V${top + 6} Z" fill="#0f2838" stroke="${stroke || '#547a92'}" stroke-width="1.2"/>` + txt(left + wd / 2, top + h / 2 + 4.5, text, { size: 12.5, weight: 600, anchor: 'middle', fill: '#dceaf3' });
  };
  const dot = (x, y, color) => `<circle cx="${x}" cy="${y}" r="3.8" fill="${color || '#d5e2ea'}"/>`;
  const gate = (type, x, y) => {
    let out = '';
    if (type === 'XOR' || type === 'OR') {
      const isXor = type === 'XOR';
      const ox = isXor ? 7 : 0;
      out += `<path d="M${x + ox} ${y} Q${x + ox + 22} ${y + 27} ${x + ox} ${y + 54} Q${x + ox + 38} ${y + 54} ${x + ox + 58} ${y + 27} Q${x + ox + 38} ${y} ${x + ox} ${y} Z" fill="#0d2232" stroke="#d5e2ea" stroke-width="2.2"/>`;
      if (isXor) out += `<path d="M${x + 1} ${y} Q${x + 23} ${y + 27} ${x + 1} ${y + 54}" fill="none" stroke="#d5e2ea" stroke-width="2.2"/>`;
      return { svg: out, in0: { x: x + (isXor ? 5 : 0), y: y + 14 }, in1: { x: x + (isXor ? 5 : 0), y: y + 40 }, out: { x: x + ox + 58, y: y + 27 } };
    }
    if (type === 'AND') {
      out += `<path d="M${x} ${y} H${x + 29} C${x + 46} ${y} ${x + 58} ${y + 11} ${x + 58} ${y + 27} C${x + 58} ${y + 43} ${x + 46} ${y + 54} ${x + 29} ${y + 54} H${x} Z" fill="#0d2232" stroke="#d5e2ea" stroke-width="2.2"/>`;
      return { svg: out, in0: { x: x, y: y + 14 }, in1: { x: x, y: y + 40 }, out: { x: x + 58, y: y + 27 } };
    }
  };
  const frame = (title, sub) => {
    let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${title}">`;
    s += `<rect width="${W}" height="${H}" fill="#0a1822"/>`;
    for (let x = 0; x <= W; x += 24) s += `<line x1="${x}" y1="0" x2="${x}" y2="${H}" stroke="${x % 96 === 0 ? '#163a52' : '#102b3d'}" stroke-width="1"/>`;
    for (let y = 0; y <= H; y += 24) s += `<line x1="0" y1="${y}" x2="${W}" y2="${y}" stroke="${y % 96 === 0 ? '#163a52' : '#102b3d'}" stroke-width="1"/>`;
    s += `<rect x="10" y="10" width="${W - 20}" height="${H - 20}" rx="4" fill="none" stroke="#294c63" stroke-width="1.4"/>`;
    s += txt(24, 36, title, { size: 15, weight: 700, fill: '#ffcf3f', ls: 0.4 });
    s += txt(24, 54, sub, { size: 10.8, fill: '#8eacbf' });
    return s;
  };
  return { P, txt, wire, flag, dot, gate, frame };
}

function extraHalfAdder() {
  const W = 760, H = 330, k = guideKit(W, H);
  let s = k.frame('ПОЛУСУММАТОР · 1 БИТ', 'складывает два бита без входного переноса');
  s += k.flag(42, 142, 'A', 'left') + k.flag(42, 168, 'B', 'left');
  const xor = k.gate('XOR', 210, 128), and = k.gate('AND', 210, 226);
  s += xor.svg + and.svg;
  s += k.wire([[68, 142], [xor.in0.x, 142]]);
  s += k.wire([[68, 168], [xor.in1.x, 168]]);
  s += k.dot(140, 142); s += k.wire([[140, 142], [140, and.in0.y], [and.in0.x, and.in0.y]]);
  s += k.dot(162, 168); s += k.wire([[162, 168], [162, and.in1.y], [and.in1.x, and.in1.y]]);
  s += k.wire([[xor.out.x, xor.out.y], [372, xor.out.y]]); s += k.flag(376, xor.out.y, 'S = A⊕B', 'left', '#ffb000');
  s += k.wire([[and.out.x, and.out.y], [372, and.out.y]]); s += k.flag(376, and.out.y, 'C = A·B', 'left', '#5ec8e5');
  // таблица истинности
  const tx = 538, ty = 108;
  s += k.txt(tx, ty, 'A  B | S  C', { size: 12.5, fill: '#ffcf3f', weight: 700 });
  [['0  0 | 0  0', '#f2f7fb'], ['0  1 | 1  0', '#f2f7fb'], ['1  0 | 1  0', '#f2f7fb'], ['1  1 | 0  1', '#ffb000']].forEach((r, i) => { s += k.txt(tx, ty + 24 + i * 20, r[0], { size: 12.5, fill: r[1], weight: 600 }); });
  s += k.wire([[tx, 204], [W - 26, 204]], '#294c63', 1);
  s += k.txt(tx, 228, 'S = A ⊕ B', { size: 14, fill: '#ffb000', weight: 700 });
  s += k.txt(tx, 250, 'C = A · B', { size: 14, fill: '#5ec8e5', weight: 700 });
  s += k.txt(tx, 278, 'XOR2 + AND2 =', { size: 11, fill: '#8eacbf' });
  s += k.txt(tx, 296, '11 МОП · 6 резисторов', { size: 11, fill: '#f2f7fb', weight: 600 });
  s += k.txt(42, 302, 'Младший разряд: переноса на входе нет — достаточно полусумматора.', { size: 10.6, fill: '#8eacbf' });
  s += '</svg>';
  return s;
}

function extraFullAdder() {
  const W = 920, H = 440, k = guideKit(W, H);
  let s = k.frame('ПОЛНЫЙ СУММАТОР · 1 БИТ · ЯДРО ADC', 'A + B + Cin → SUM и Cout; именно это считает АЛУ КУБ-1 за одну команду ADC');
  s += k.flag(34, 124, 'A', 'left') + k.flag(34, 150, 'B', 'left');
  const xor1 = k.gate('XOR', 128, 110), and1 = k.gate('AND', 128, 222);
  s += xor1.svg + and1.svg;
  s += k.wire([[60, 124], [xor1.in0.x, 124]]);
  s += k.wire([[60, 150], [xor1.in1.x, 150]]);
  s += k.dot(96, 124); s += k.wire([[96, 124], [96, and1.in0.y], [and1.in0.x, and1.in0.y]]);
  s += k.dot(112, 150); s += k.wire([[112, 150], [112, and1.in1.y], [and1.in1.x, and1.in1.y]]);
  s += k.wire([[xor1.out.x, xor1.out.y], [204, xor1.out.y]]); s += k.flag(208, xor1.out.y, 'p', 'left');
  s += k.wire([[and1.out.x, and1.out.y], [204, and1.out.y]]); s += k.flag(208, and1.out.y, 'g', 'left');
  // SUM = p XOR Cin
  const xor2 = k.gate('XOR', 320, 94), and2 = k.gate('AND', 320, 218);
  s += xor2.svg + and2.svg;
  s += k.flag(300, xor2.in0.y, 'p', 'right') + k.wire([[300, xor2.in0.y], [xor2.in0.x, xor2.in0.y]]);
  s += k.flag(300, xor2.in1.y, 'Cin', 'right') + k.wire([[300, xor2.in1.y], [xor2.in1.x, xor2.in1.y]]);
  s += k.flag(300, and2.in0.y, 'p', 'right') + k.wire([[300, and2.in0.y], [and2.in0.x, and2.in0.y]]);
  s += k.flag(300, and2.in1.y, 'Cin', 'right') + k.wire([[300, and2.in1.y], [and2.in1.x, and2.in1.y]]);
  s += k.wire([[xor2.out.x, xor2.out.y], [400, xor2.out.y]]); s += k.flag(404, xor2.out.y, 'SUM', 'left', '#ffb000');
  s += k.wire([[and2.out.x, and2.out.y], [400, and2.out.y]]); s += k.flag(404, and2.out.y, 'p·Cin', 'left');
  // Cout = g OR pCin
  const or1 = k.gate('OR', 512, 158);
  s += or1.svg;
  s += k.flag(502, or1.in0.y, 'g', 'right') + k.wire([[502, or1.in0.y], [or1.in0.x, or1.in0.y]]);
  s += k.flag(502, or1.in1.y, 'p·Cin', 'right') + k.wire([[502, or1.in1.y], [or1.in1.x, or1.in1.y]]);
  s += k.wire([[or1.out.x, or1.out.y], [586, or1.out.y]]); s += k.flag(590, or1.out.y, 'Cout', 'left', '#5ec8e5');
  // таблица истинности
  const tx = 682, ty = 104;
  s += k.txt(tx, ty, 'A B Cin|SUM Cout', { size: 11.2, fill: '#ffcf3f', weight: 700 });
  const rows = ['0 0 0 | 0  0', '0 0 1 | 1  0', '0 1 0 | 1  0', '0 1 1 | 0  1', '1 0 0 | 1  0', '1 0 1 | 0  1', '1 1 0 | 0  1', '1 1 1 | 1  1'];
  rows.forEach((r, i) => { const hot = i === 3 || i === 5 || i === 6 || i === 7; s += k.txt(tx, ty + 22 + i * 19, r, { size: 11.2, fill: hot ? '#ffb000' : '#e4eef5', weight: hot ? 600 : 500 }); });
  s += k.wire([[34, 320], [W - 30, 320]], '#294c63', 1);
  s += k.txt(34, 344, 'p = A ⊕ B  |  g = A · B  |  SUM = p ⊕ Cin  |  Cout = g + p·Cin', { size: 12.5, fill: '#f2f7fb', weight: 600 });
  s += k.txt(34, 366, 'Cout = A·B + (A⊕B)·Cin — мажоритарная функция «два из трёх».', { size: 11, fill: '#8eacbf' });
  s += k.txt(34, 388, 'В КУБ-1: A — аккумулятор, B — RAM[адрес] (сигнал M), Cin — флаг C.', { size: 11, fill: '#8eacbf' });
  s += k.txt(34, 410, 'Команда ADC [a]: A ← SUM, C ← Cout. Оба результата защёлкиваются по фронту.', { size: 11, fill: '#38c793', weight: 600 });
  s += '</svg>';
  return s;
}

function extraRipple4() {
  const W = 1000, H = 370, k = guideKit(W, H);
  let s = k.frame('4-БИТНЫЙ СУММАТОР · ПОСЛЕДОВАТЕЛЬНЫЙ ПЕРЕНОС', 'четыре полных сумматора в цепочке; в КУБ-1 их роль играют четыре команды ADC подряд');
  const xs = [96, 300, 504, 708], bw = 160, by = 146, bh = 106;
  s += k.flag(18, by + 60, 'C0=0', 'left', '#ffb000');
  s += k.wire([[68, by + 60], [xs[0], by + 60]]);
  for (let i = 0; i < 4; i++) {
    const x = xs[i];
    s += `<rect x="${x}" y="${by}" width="${bw}" height="${bh}" rx="4" fill="#102b3d" stroke="#d5e2ea" stroke-width="2.2"/>`;
    s += k.txt(x + 12, by + 23, 'FA' + i, { size: 15, fill: '#ffcf3f', weight: 700 });
    s += k.txt(x + bw - 10, by + 23, '1 бит', { size: 9.5, fill: '#8eacbf', anchor: 'end' });
    s += k.txt(x + 12, by + 42, 'x' + i + ' + y' + i + ' + C' + i, { size: 10.5, fill: '#d7e3ea' });
    s += k.txt(x + bw / 2, by + bh - 9, 's' + i, { size: 11, fill: '#ffb000', weight: 700, anchor: 'middle' });
    // входы сверху
    s += k.flag(x + 40, 108, 'x' + i, 'center') + k.wire([[x + 40, 121], [x + 40, by]]);
    s += k.flag(x + 120, 108, 'y' + i, 'center') + k.wire([[x + 120, 121], [x + 120, by]]);
    // выход суммы
    s += k.wire([[x + bw / 2, by + bh], [x + bw / 2, 280]]);
    s += k.flag(x + bw / 2, 293, 's' + i, 'center', '#ffb000');
    // подписи переносов
    s += k.txt(x + 10, by + 76, 'Cin', { size: 9.5, fill: '#8eacbf' });
    s += k.txt(x + bw - 9, by + 48, 'Cout', { size: 9.5, fill: '#8eacbf', anchor: 'end' });
    if (i < 3) {
      const x1 = x + bw, x2 = xs[i + 1];
      s += k.wire([[x1, by + 40], [x1 + 20, by + 40], [x1 + 20, by + 60], [x2, by + 60]], '#ffb000', 2.6);
      s += `<path d="M${x2 - 9} ${by + 55} L${x2} ${by + 60} L${x2 - 9} ${by + 65} Z" fill="#ffb000"/>`;
      s += k.txt((x1 + x2) / 2, by + 32, 'C' + (i + 1), { size: 11, fill: '#ffb000', weight: 700, anchor: 'middle' });
    } else {
      s += k.wire([[x + bw, by + 40], [x + bw + 20, by + 40]], '#ffb000', 2.6);
      s += k.flag(x + bw + 20, by + 40, 'C4', 'left', '#ffb000');
    }
  }
  s += k.wire([[34, 324], [W - 30, 324]], '#294c63', 1);
  s += k.txt(34, 345, 'C0 = 0;  для i = 0…3:  (C(i+1), sᵢ) = xᵢ + yᵢ + Cᵢ.  Каждый следующий разряд получает перенос от предыдущего.', { size: 11, fill: '#e4eef5' });
  s += k.txt(34, 362, 'В КУБ-1 цепочка свёрнута в программу: CLC → LDA [i] → ADC [i+4] → STA [i] — и так для i = 0, 1, 2, 3.', { size: 10.5, fill: '#8eacbf' });
  s += '</svg>';
  return s;
}

const extras = [
  ['kub-1-rtl-nand2.svg', extraNand2()],
  ['kub-1-clock-oscillator.svg', extraOscillator()],
  ['kub-1-guide-half-adder.svg', extraHalfAdder()],
  ['kub-1-guide-full-adder.svg', extraFullAdder()],
  ['kub-1-guide-ripple4.svg', extraRipple4()]
];
for (const [file, svg] of extras) {
  fs.writeFileSync(path.join(SCH, file), svg, 'utf8');
  console.log('svg ', file, (svg.length / 1024).toFixed(1) + ' КБ');
}

/* ------------------------------------------------------------------ */
/*  3. BOM CSV                                                         */
/* ------------------------------------------------------------------ */
function bomCsv(id) {
  const bom = K.computeBOM(id);
  const esc = (v) => { const t = String(v); return /[";\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
  const rows = [['Группа', 'Позиция', 'Корпус', 'Кол-во', 'Примечание']];
  bom.rows.forEach(r => rows.push([r.group, r.name, r.pkg, r.qty, r.note]));
  rows.push(['', '', '', '', '']);
  rows.push(['ИТОГО', 'Вентилей NAND-экв.', '', bom.summary.gates, '2N7000 в логике: ' + bom.summary.fets + ' + 1 драйвер LED']);
  rows.push(['ИТОГО', 'Пиковый ток, А', '', (bom.summary.peakCurrentmA / 1000).toFixed(2).replace('.', ','), 'при +5 В']);
  return '\uFEFF' + rows.map(r => r.map(esc).join(';')).join('\r\n') + '\r\n';
}
for (const id of ['blink', 'adder4']) {
  const name = id === 'blink' ? 'kub-1-bom.csv' : 'kub-1-bom-adder4.csv';
  fs.writeFileSync(path.join(DL, name), bomCsv(id), 'utf8');
  console.log('csv ', name);
}

/* ------------------------------------------------------------------ */
/*  3b. Полный список покупок                                          */
/* ------------------------------------------------------------------ */
(function buildShopping() {
  const data = K.shoppingList();
  const esc = (v) => { const t = String(v); return /[";\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
  const rows = [['Группа', 'Что купить', 'Характеристика', 'Нужно по схеме', 'Рекомендуется купить', 'Зачем и где используется', 'Обязательно']];
  data.groups.forEach(gr => gr.items.forEach(it => rows.push([gr.title, it.name, it.spec, it.need, it.buy, it.use, it.must ? 'да' : 'опционально'])));
  fs.writeFileSync(path.join(DL, 'kub-1-shopping-list.csv'), '\uFEFF' + rows.map(r => r.map(esc).join(';')).join('\r\n') + '\r\n', 'utf8');

  let md = '# КУБ-1 · Полный список покупок\n\n';
  md += 'Всё, что нужно для сборки одного КУБ-1 на 2N7000. «Нужно» — точное количество по схеме, «Купить» — рекомендуемое с запасом 10–20 % на потери и отладку.\n\n';
  md += '**Позиций:** ' + data.positions + ' · **обязательных:** ' + data.essential + ' · **с запасом:** 2N7000 — 1100 шт., резисторы — 670 шт., диоды 1N4148 — 100 шт.\n\n';
  md += '> Цены зависят от магазина и страны. Ориентир по компонентам — порядка 30–60 $ без инструментов и плат; дешевле брать 2N7000, 1N4148 и резисторы россыпью по 100–1000 шт.\n\n';
  data.groups.forEach(gr => {
    md += '## ' + gr.title + '\n\n';
    if (gr.note) md += '_' + gr.note + '_\n\n';
    gr.items.forEach(it => {
      md += '- [ ] **' + it.name + '** (' + it.spec + ') — нужно: ' + it.need + '; **купить: ' + it.buy + '**' + (it.must ? '' : ' _(опционально)_') + '. ' + it.use + '\n';
    });
    md += '\n';
  });
  md += '## Важные замечания\n\n';
  md += '- **2N7000 (TO-92):** 1 — исток, 2 — затвор, 3 — сток. У BS170 другой порядок выводов!\n';
  md += '- **ПЗУ:** столбцы на GND через 100 кОм, не 10 кОм. Число диодов 1N4148 зависит от прошивки: 9 («Мигалка»), 7 («Кнопка → LED»), 17 («Перенос 1+1»), 48 («Сумматор 4 бит»), 23 и 26 (загрузчики loaderX/loaderY).\n';
  md += '- **Питание:** пиковый ток логики ≈ 0,55 А при +5 В; источник ≥ 2 А с запасом. 100 нФ на каждые 5 вентилей + 470 мкФ по шине.\n';
  md += '- **RTL-выход не отдаёт ток:** светодиод — только через драйвер 2N7000 + 330 Ом.\n';
  md += '- **ОЗУ не сбрасывается сигналом RST:** для 4-битного сумматора в железе используйте загрузчики loaderX и loaderY (см. kub-1-programs.txt).\n';
  md += '- **Старт с малого:** для проверки первого вентиля достаточно 2×2N7000, резистора 4,7 кОм, светодиода с 330 Ом, макетки, мультиметра и источника 5 В.\n';
  fs.writeFileSync(path.join(DL, 'kub-1-shopping-list.md'), md, 'utf8');
  console.log('csv/md kub-1-shopping-list');
})();

/* ------------------------------------------------------------------ */
/*  4. Прошивки ПЗУ                                                    */
/* ------------------------------------------------------------------ */
let ptxt = '';
ptxt += 'КУБ-1 · ПРОШИВКИ ПЗУ (16 слов × 8 бит, адреса 0…F)\n';
ptxt += '============================================================\n\n';
ptxt += 'Формат: адрес (hex) · код (hex) · команда · единичные биты → диоды 1N4148.\n';
ptxt += 'Диод ставится между строкой W<адрес> и столбцом D<бит> (анод на W, катод на D).\n';
ptxt += 'Столбцы D7…D0 разряжаются на GND через 100 кОм.\n\n';
for (const p of K.PROGRAMS) {
  const diodes = K.romDiodes(p.rom);
  const last = p.rom.reduce((acc, b, i) => (b !== 0 ? i : acc), 0);
  ptxt += '[' + p.id + '] ' + p.name + (p.hidden ? '  (служебная для железа)' : '') + '\n';
  ptxt += 'Команд: ' + (last + 1) + ' · диодов 1N4148: ' + diodes.total + '\n';
  ptxt += 'HEX: ' + p.rom.map(b => K.hex(b, 2)).join(' ') + '\n';
  ptxt += 'Адр  Код  Команда     Диоды (строка → столбцы)\n';
  p.rom.forEach((b, i) => {
    if (i > last) return;
    const bits = [];
    for (let bit = 7; bit >= 0; bit--) if ((b >> bit) & 1) bits.push('D' + bit);
    ptxt += ' ' + K.hex(i, 1) + '   ' + K.hex(b, 2) + '   ' + K.disasm(b).padEnd(11, ' ') + (bits.length ? 'W' + K.hex(i, 1) + ' → ' + bits.join(' ') : '—') + '\n';
  });
  if (p.note) ptxt += 'Примечание: ' + p.note + '\n';
  ptxt += '\n';
}
ptxt += 'ЗАГРУЗКА 4-БИТНОГО СУММАТОРА В ЖЕЛЕЗЕ (RST не сбрасывает ОЗУ!)\n';
ptxt += '1. Прошейте ПЗУ кодом loaderX. Нажмите СБРОС, выполните до HLT: RAM[0..3] = 1,1,0,1 (X = 1011₂).\n';
ptxt += '2. Прошейте ПЗУ кодом loaderY. Нажмите СБРОС (ОЗУ сохранится!), выполните до HLT: RAM[4..7] = 0,1,1,0 (Y = 0110₂).\n';
ptxt += '3. Прошейте ПЗУ кодом adder4. Нажмите СБРОС и запустите: LED = старший перенос (1), RAM[0..3] = 0001₂.\n';
ptxt += 'Результат: 1011₂ + 0110₂ = 10001₂ = 17. Для других X и Y измените коды загрузчиков (LDA #b / STA [a]).\n';
fs.writeFileSync(path.join(DL, 'kub-1-programs.txt'), ptxt, 'utf8');
console.log('txt  kub-1-programs.txt');

/* ------------------------------------------------------------------ */
/*  4b. Чек-лист сборки                                                */
/* ------------------------------------------------------------------ */
const checklist = `КУБ-1 · ЧЕК-ЛИСТ СБОРКИ И ПРОВЕРКИ
============================================================

ОБЩЕЕ
[ ] Источник +5 В ≥ 1 А, общий GND для всех блоков.
[ ] 470 мкФ по питанию + 100 нФ на каждые 5 вентилей.
[ ] Куплены 2N7000 (TO-92: 1 S, 2 G, 3 D). Не перепутаны с BS170!
[ ] Резисторы 4,7 кОм (511 шт.) — подтяжки выходов всех каскадов.
[ ] Резисторы 100 кОм (8 шт.) — разрядка столбцов ПЗУ. НЕ 10 кОм!
[ ] Резисторы 10 кОм (2 шт.) — RST и IN; 330 Ом (1 шт.) — светодиод.
[ ] Диоды 1N4148 — по таблице прошивки (для «Мигалки» 9 шт.).
[ ] Кнопки: СБРОС, IN, ТАКТ; конденсаторы 100 нФ в RC-цепях RST и IN.

ШАГ 0. ОДИН ВЕНТИЛЬ
[ ] Собран NAND2: 2 МОП последовательно + 4,7 кОм на +5 В.
[ ] A=B=1 → Y≈0 В; иначе Y≈5 В. Ток при Y=0 около 1 мА.
[ ] Проверены NOT и NOR2.

ШАГ 1. ЯЧЕЙКИ
[ ] DLATCHR: 4×NAND2; при EN=1 Q=D, при EN=0 Q хранит.
[ ] DFFR: 2×(NAND3 + 4×NAND2); RST=1 → Q=0 даже без такта.
[ ] D=1, фронт CLK → Q=1; D=0, фронт → Q=0.
[ ] CLK_CPU_N = ~CLK_CPU и RST_N = ~RST разведены.

ШАГ 2. ТАКТ И HLT
[ ] T-триггер (DFFR, D=Q̄) переключается каждым фронтом CLK_CPU.
[ ] HLT = T · EF; HLT=1 снимает строб CLK_CPU.
[ ] RST возвращает T=0 и снимает останов.

ШАГ 3. PC
[ ] PC увеличивается на 1 в фазе выборки (T=0) и идёт 0…F→0.
[ ] При PC_LOAD=1 (T=1) PC ← OPR[3:0].

ШАГ 4. ПЗУ
[ ] Дешифратор: Wk=1 только при PC=k.
[ ] Для «Мигалки»: D = 11, A0, 10, A0, C0, далее 00.
[ ] Высокий уровень на столбцах ≥ 4 В (при 100 кОм).

ШАГ 5. IR И УУ
[ ] В T=0 IR ← ПЗУ[PC]; в T=1 IR хранит команду.
[ ] E_k = (OP=k); стробы S_* = T · E_k.
[ ] S_ALU = T·(E4+…+E8); RAM_WE=T·E3; PC_LOAD=T·(EC+ED·~A+EE·C).

ШАГ 6. АЛУ, A, C, OUT
[ ] AND, OR, XOR, NOT работают; C не меняется.
[ ] ADC: 1+1+0 → A=0, C=1; CLC обнуляет C; LDC копирует C в A.
[ ] OUT ← A по S_OUT; A хранит значение, когда все S_*=0.

ШАГ 7. ОЗУ И ПОРТЫ
[ ] WEi = RAM_WE · SELi; STA [a] пишет, LDA [a] читает.
[ ] RST не меняет ОЗУ (проверьте: записать 1, нажать RST, прочитать 1).
[ ] IN: кнопка на +5 В, 10 кОм на GND, 100 нФ.
[ ] OUT → затвор 2N7000 → светодиод HL1 + 330 Ом на +5 В.

ШАГ 8. ПЕРВЫЙ ЗАПУСК
[ ] Прошита «Мигалка»; после СБРОС и тактов LED мигает.
[ ] «Кнопка → LED»: LED повторяет IN.
[ ] «Перенос 1+1»: LED загорается после LDC; OUT.
[ ] «Сумматор 4 бит»: loaderX → СБРОС → HLT; loaderY → СБРОС → HLT; adder4 → СБРОС → Пуск. LED=1, RAM[0..3]=0001.

ЕСЛИ НЕ РАБОТАЕТ
[ ] Проверьте +5 В и GND на каждом модуле.
[ ] Проверьте цоколёвку 2N7000 и отсутствие висящих затворов.
[ ] Проверьте RST_N на NAND3-входах DFFR.
[ ] Проверьте, что столбцы ПЗУ на 100 кОм, а не 10 кОм.
[ ] Проверьте фазы: выборка T=0, исполнение T=1.
[ ] Проверьте антидребезг кнопки ТАКТ.
`;
fs.writeFileSync(path.join(DL, 'kub-1-checklist.txt'), checklist, 'utf8');
console.log('txt  kub-1-checklist.txt');

/* ------------------------------------------------------------------ */
/*  5. Печатная версия PDF (A3 landscape, 10 страниц)                  */
/* ------------------------------------------------------------------ */
const cssFonts = `
@font-face{font-family:'Unbounded';src:url('../assets/fonts/unbounded-cyrillic-wght-normal.woff2') format('woff2');font-weight:200 900;unicode-range:U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116;}
@font-face{font-family:'Unbounded';src:url('../assets/fonts/unbounded-latin-wght-normal.woff2') format('woff2');font-weight:200 900;unicode-range:U+0000-00FF,U+2000-206F,U+2212;}
@font-face{font-family:'Onest';src:url('../assets/fonts/onest-cyrillic-wght-normal.woff2') format('woff2');font-weight:100 900;unicode-range:U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116;}
@font-face{font-family:'Onest';src:url('../assets/fonts/onest-latin-wght-normal.woff2') format('woff2');font-weight:100 900;unicode-range:U+0000-00FF,U+2000-206F;}
@font-face{font-family:'JetBrains Mono';src:url('../assets/fonts/jetbrains-mono-cyrillic-wght-normal.woff2') format('woff2');font-weight:100 800;unicode-range:U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116;}
@font-face{font-family:'JetBrains Mono';src:url('../assets/fonts/jetbrains-mono-latin-wght-normal.woff2') format('woff2');font-weight:100 800;unicode-range:U+0000-00FF,U+2000-206F,U+2212;}
@page{size:A3 landscape;margin:0}
html,body{margin:0;padding:0;background:#0a1822;}
.page{width:420mm;height:297mm;overflow:hidden;page-break-after:always;break-after:page;background:#0a1822;}
.page:last-child{page-break-after:auto;break-after:auto;}
.page svg{display:block;width:420mm;height:297mm;}
`;
let printHtml = '<!doctype html><html lang="ru"><head><meta charset="utf-8"><title>КУБ-1 — принципиальная схема</title><style>' + cssFonts + '</style></head><body>';
for (const sh of S.SHEETS) {
  printHtml += '<section class="page">' + S.renderSheet(sh.id, { programId: 'blink' }) + '</section>';
}
printHtml += '</body></html>';
fs.writeFileSync(path.join(TOOLS, 'print.html'), printHtml, 'utf8');
console.log('html tools/print.html');

const chrome = ['chromium', 'chromium-browser', 'google-chrome'].find(cmd => {
  try { execFileSync('which', [cmd], { stdio: 'ignore' }); return true; } catch (e) { return false; }
});
if (chrome) {
  const pdf = path.join(DL, 'kub-1-schematic.pdf');
  try {
    execFileSync(chrome, [
      '--headless=new', '--no-sandbox', '--disable-gpu', '--no-pdf-header-footer',
      '--virtual-time-budget=4000',
      '--print-to-pdf=' + pdf,
      'file://' + path.join(TOOLS, 'print.html')
    ], { stdio: 'ignore', timeout: 90000 });
    console.log('pdf ', 'downloads/kub-1-schematic.pdf', (fs.statSync(pdf).size / 1024).toFixed(0) + ' КБ');
  } catch (e) {
    console.error('Не удалось напечатать PDF:', e.message);
  }
}
// манифест для проверок
fs.writeFileSync(path.join(SCH, 'index.json'), JSON.stringify({ sheets: sheetFiles, extras: extras.map(e => e[0]) }, null, 2));
console.log('\nГотово.');
