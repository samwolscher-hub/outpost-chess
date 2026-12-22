import { Chess } from '../vendor/chess.js';
import { OPENINGS } from '../data/openings.js';
import * as B from './board.js'; import * as S from './store.js'; import * as C from './coach.js'; import { analyst } from './engine.js';
import { esc, panel, actions, send, side, who, moveTable, showCurrent } from './ui.js';
let O = null, li = 0, drill = false, at = 0, miss = 0, c, note = '', token = 0, last, ac, res = null;
const lines = OPENINGS.flatMap(o => o.lines.map((l, i) => ({ o, i, id: o.id + '.' + i }))), DAYS = [0, 1, 3, 7, 16, 35, 90];
export const dueLines = () => lines.filter(l => S.P.lines[l.id]?.due <= Date.now());
export const noBoard = arg => !OPENINGS.some(o => o.id == arg);
export function mount(arg) { token++; ac = new AbortController(); B.evalBar(null); O = OPENINGS.find(o => o.id == arg); if (!O) return list(); const d = dueLines().find(l => l.o == O); li = d ? d.i : Math.max(0, O.lines.findIndex((l, i) => !S.P.lines[O.id + '.' + i])); drill = !!d; begin(); }
export function unmount() { token++; ac?.abort(); }
export const context = () => O && c ? { fen: c.fen(), last: c.history().at(-1), role: `Opening study: ${O.name}, ${O.lines[li].name}, as ${side(O.side)}. Idea: ${O.idea}` } : null;
function list() {
  c = null; const d = dueLines(), sec = s => OPENINGS.filter(o => o.side == s).map(o => { const n = o.lines.filter((l, i) => S.P.lines[o.id + '.' + i]?.box > 0).length; return `<a href="#openings-${o.id}"><span>${o.name}<small>${o.level}. ${o.idea}</small></span><span class="end">${n} / ${o.lines.length}</span></a>`; }).join('');
  panel(`<h1>Openings</h1><p>Learn the moves with their reasons, then drill them from memory. Pick one for White and one or two for Black before adding more.</p>${d.length ? `<div><a class="btn main" href="#openings-${d[0].o.id}">Repeat ${d.length} due ${d.length == 1 ? 'line' : 'lines'}</a></div>` : ''}<div class="cols"><section><h2>For White</h2><div class="list">${sec('w')}</div></section><section><h2>For Black</h2><div class="list">${sec('b')}</div></section></div>`); actions({});
}
const L = () => O.lines[li], M = () => L().moves.split(' ');
function begin() { token++; c = new Chess(); at = 0; miss = 0; last = undefined; res = null; note = ''; draw(); auto(); }
function auto() { if (at >= M().length) return finish(); if (c.turn() == O.side) return draw(); const my = token; setTimeout(() => { if (my != token) return; const m = c.move(M()[at++]); last = m.lan; B.sound(m); draw(); if (at >= M().length) finish(); }, at ? 450 : 700); }
function finish() { if (res) return; res = { ok: drill && !miss }; if (drill) { const id = O.id + '.' + li, x = S.P.lines[id] ??= { n: 0, box: 0 }; x.n++; x.box = miss ? Math.max(0, Math.min(1, x.box - 1)) : Math.min(6, x.box + 1); const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + (DAYS[x.box] || 1)); x.due = d.getTime(); S.did('line'); S.save(); B.sound('ok'); } draw(); }
function draw() {
  const mine = c.turn() == O.side && !res, want = mine && M()[at] ? new Chess(c.fen()).move(M()[at]) : null, k = drill ? at : at + (mine ? 1 : 0), why = L().notes[k] || (k > 1 && !drill && !mine ? L().notes[k - 1] : '');
  B.show(c, { orient: O.side == 'w' ? 'white' : 'black', last, side: O.side, move: mine ? move : null, shapes: want && (!drill || miss && note) ? [[want.from, want.to, 'good']] : [] }); who();
  panel(`<div class="row spread"><a href="#openings" class="fine">All openings</a><span class="fine">${side(O.side)}</span></div><h1>${O.name}</h1><p>${esc(O.idea)}</p>
  <div class="row">${O.lines.map((l, i) => `<button data-act="line" data-v="${i}" aria-pressed="${i == li}">${esc(l.name)}</button>`).join('')}</div>
  <div class="say">${res ? `<b class="g ${drill && miss ? 'meh' : 'good'}">${drill ? miss ? `${miss} ${miss == 1 ? 'slip' : 'slips'}. Try it once more` : 'Remembered' : 'That is the line'}</b><p>${drill ? (miss ? 'Play it through again while it is fresh.' : `It comes back in ${DAYS[S.P.lines[O.id + '.' + li].box]} day${DAYS[S.P.lines[O.id + '.' + li].box] == 1 ? '' : 's'}.`) : 'Now play it from memory.'}</p><div class="row"><button class="main" data-act="${drill && !miss ? 'nextline' : 'drill'}">${drill ? miss ? 'Drill again' : 'Next line' : 'Drill it'}</button><button data-act="playon">Play on against Stockfish</button></div>`
    : note || (mine ? (drill ? '<b class="g">Your move</b><p>What comes next?</p>' : `<b class="g">Play ${esc(want.san)}</b><p>${esc(why || C.purpose(c.fen(), want.lan))}</p>`) : `<b class="g">${side(c.turn())} replies</b><p>${esc(why || 'Watch the answer.')}</p>`)}</div>
  ${c.history().length ? moveTable(c.history(), [], c.history().length - 1, {}) : ''}
  <div class="row"><button data-act="learn" aria-pressed="${!drill}">Learn</button><button data-act="drill" aria-pressed="${drill}">Drill</button><button data-act="again">Restart line</button></div>`); showCurrent();
  actions({ goto() {}, line: v => { li = +v; begin(); }, learn: () => { drill = false; begin(); }, drill: () => { drill = true; begin(); }, again: begin, nextline: () => { li = (li + 1) % O.lines.length; drill = !!S.P.lines[O.id + '.' + li]; begin(); }, playon: () => send('play', { fen: c.fen(), me: O.side }) });
}
async function move(uci, m) {
  const want = new Chess(c.fen()).move(M()[at]);
  if (want.lan == uci) { note = ''; B.sound(C.play(c, uci)); last = uci; at++; if (at >= M().length) return finish(); draw(); return auto(); }
  miss++; B.sound('no'); const my = token, fen = c.fen(); note = `<b class="g meh">${esc(m.san)} is not this line</b><p>Here we play ${esc(want.san)}. ${esc(L().notes[at + 1] || C.purpose(fen, want.lan))}</p>`; draw();
  try { const a = await analyst.search(fen, { movetime: 400, multipv: 2, signal: ac.signal }), t = new Chess(fen); C.play(t, uci); const b = await analyst.search(t.fen(), { movetime: 400, signal: ac.signal }); if (my != token || c.fen() != fen || !a || !b) return; const j = C.judge(fen, uci, a, b); note = note.replace(/<\/p>$/, '') + (j.loss < 5 ? ` Stockfish says ${esc(m.san)} is playable too, so this is about memory and not a blunder.</p>` : ` ${esc(j.notes[0])}</p>`); draw(); } catch {}
}
