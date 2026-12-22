import { Chess } from '../vendor/chess.js';
import * as B from './board.js'; import * as S from './store.js'; import { analyst, rivalMove, LEVELS } from './engine.js'; import * as C from './coach.js';
import { $, esc, panel, actions, send, side, who, captured, moveTable, showCurrent, take } from './ui.js';
let g = null, token = 0, ac = null, prep = null, talk = null, busy = '', viewing = null, book = {};
const START = new Chess().fen(), lvl = e => LEVELS.find(l => l.elo == e) || LEVELS[2];
const myTurn = () => g && !g.over && g.chess.turn() == g.me;
const cancel = () => { token++; ac?.abort(); ac = new AbortController(); };
export function mount() {
  const p = take(); cancel(); talk = null; viewing = null; C.loadBook().then(b => book = b);
  if (p?.fen) begin({ fen: p.fen, me: p.me || p.fen.split(' ')[1], elo: S.P.set.elo });
  else if (S.live && !S.live.over) resume(); else if (g?.over) draw(); else setup();
}
export function unmount() { cancel(); }
export const context = () => g ? { fen: g.chess.fen(), last: g.chess.history().at(-1), notes: talk?.j?.notes, role: `The learner plays ${side(g.me)} against a ${g.elo}-rated opponent.` } : null;
function setup() {
  g = null; who(); B.evalBar(null); const c = new Chess(); B.show(c, { orient: S.P.set.color == 'black' ? 'black' : 'white' });
  const near = LEVELS.reduce((a, l) => Math.abs(l.elo - S.P.play.r) < Math.abs(a.elo - S.P.play.r) ? l : a);
  panel(`<h1>Play Stockfish</h1><p>Your playing rating is about ${S.P.play.r}. ${near.name} is a fair match.</p>
  <div class="pick" role="radiogroup" aria-label="Opponent">${LEVELS.map(l => `<button role="radio" aria-checked="${l.elo == S.P.set.elo}" data-act="elo" data-v="${l.elo}">${l.name}, ${l.elo}<small>${l.note}</small></button>`).join('')}</div>
  <div class="row fill" role="group" aria-label="Your colour">${['white', 'random', 'black'].map(x => `<button aria-pressed="${S.P.set.color == x}" data-act="color" data-v="${x}">${x == 'random' ? 'Either colour' : x == 'white' ? 'White' : 'Black'}</button>`).join('')}</div>
  <label class="sw"><input type="checkbox" id="coach" ${S.P.set.coach ? 'checked' : ''}>Coach me: judge every move and stop me after a mistake</label>
  <button class="main" data-act="start">Start game</button><p class="fine">Ratings are approximate. Below 1400 the opponents are Stockfish with a controlled chance of error.</p>`);
  $('#coach').onchange = e => { S.P.set.coach = e.target.checked; S.save(); };
  actions({ elo: v => { S.P.set.elo = +v; S.save(); setup(); }, color: v => { S.P.set.color = v; S.save(); setup(); }, start: () => begin({ elo: S.P.set.elo, me: S.P.set.color == 'random' ? 'wb'[Math.random() * 2 | 0] : S.P.set.color[0] }) });
}
function begin({ fen = START, me, elo }) { g = { fen, me, elo, chess: new Chess(fen), grades: [], helped: fen != START, over: null, at: Date.now() }; talk = null; keep(); draw(); next(); }
function resume() { const l = S.live; g = { ...l, chess: new Chess(l.fen), grades: l.grades || [] }; for (const u of l.moves) C.play(g.chess, u); talk = null; draw(); next(); }
const keep = () => { if (!g) return S.setLive(null); const { chess, ...r } = g; S.setLive({ ...r, moves: chess.history({ verbose: true }).map(m => m.lan) }); };
const opening = () => { let n = ''; const c = new Chess(g.fen); for (const m of g.chess.history()) { c.move(m); n = book[C.bookKey(c.fen())] || n; } return n.replace(/^\S+ /, ''); };
function draw() {
  const h = g.chess.history({ verbose: true }), lv = lvl(g.elo), mine = myTurn() && busy != 'judge' && !talk?.stop;
  let shown = g.chess; if (viewing != null) { shown = new Chess(g.fen); h.slice(0, viewing + 1).forEach(m => shown.move(m.san)); }
  B.show(shown, { orient: g.me == 'w' ? 'white' : 'black', last: h[viewing ?? h.length - 1]?.lan, side: g.me, move: viewing == null && mine ? onMove : null, shapes: viewing == null ? talk?.shapes || [] : [] });
  if (viewing == null && talk?.j && h.length && ['bad', 'awful', 'meh', 'top'].includes(C.GRADES[talk.j.grade].tone) && h.at(-1).lan == talk.uci) B.badge(h.at(-1).to, C.GRADES[talk.j.grade].sign, { top: '#0b7f99', meh: '#b98500', bad: '#d8601a', awful: '#c0261c' }[C.GRADES[talk.j.grade].tone]);
  who(`${lv.name}<small>${lv.elo}${busy == 'think' ? ', thinking' : ''}</small>${captured(g.chess, C.other(g.me))}`, `You<small>${S.P.play.r}</small>${captured(g.chess, g.me)}`);
  if (g.ev && S.P.set.coach) B.evalBar(g.ev.cp, g.ev.text); else B.evalBar(null);
  const op = opening(), t = talk;
  panel(`<div class="row spread"><h1>${g.over ? g.over.title : myTurn() ? 'Your move' : `${lv.name} to move`}</h1></div>${op ? `<p class="fine">${esc(op)}</p>` : ''}
  ${g.over ? `<div class="say"><p>${esc(g.over.text)}</p><div class="row"><button class="main" data-act="review">Review this game</button><button data-act="again">New game</button></div></div>` : ''}
  ${t?.html ? `<div class="say">${t.html}</div>` : !g.over && !h.length && myTurn() ? '<div class="say"><p>Open with a centre pawn, bring out your knights and bishops, then castle.</p></div>' : ''}
  ${h.length ? moveTable(h.map(m => m.san), g.grades, viewing ?? h.length - 1, C.GRADES, g.fen.split(' ')[1] == 'b' ? 1 : 0) : ''}
  ${g.over ? '' : `<div class="row fill"><button data-act="hint" ${mine ? '' : 'disabled'}>Hint</button><button data-act="threat" ${mine ? '' : 'disabled'}>Show threat</button><button data-act="back" ${h.some(m => m.color == g.me) ? '' : 'disabled'}>Take back</button><button data-act="resign">${g.sure ? 'Confirm resign' : 'Resign'}</button></div>
  ${g.helped ? '<p class="fine">Hints, take-backs and custom starts make a game unrated.</p>' : ''}`}`);
  showCurrent();
  actions({ goto: v => { viewing = +v == h.length - 1 ? null : +v; draw(); }, hint, threat, back, resign: () => { if (!g.sure) { g.sure = true; return draw(); } finish(0, 'You resigned', 'Have a look at where it turned. That is where the learning is.'); }, on: () => { talk = { ...talk, stop: false, shapes: [] }; draw(); reply(); }, best: () => { talk.shapes = [[talk.j.best.slice(0, 2), talk.j.best.slice(2, 4), 'good']]; g.helped = true; const u = talk.uci; g.chess.undo(); g.grades.pop(); talk = { ...talk, stop: false, html: `<b class="g good">${esc(talk.j.bestSan)}</b><p>${esc(C.purpose(g.chess.fen(), talk.j.best))}</p><p>Play it, or try your own idea.</p>`, j: null }; keep(); draw(); think(); },
    again: () => { S.setLive(null); setup(); }, review: () => { const id = g.saved; send('review', { game: S.games[id] || pack(), run: true }); } });
}
function think() { // study the position while the learner does
  const fen = g.chess.fen(); prep = { fen, p: analyst.search(fen, { depth: 15, movetime: 1100, multipv: 3, signal: ac.signal }) };
  prep.p.then(r => { if (r?.lines[0] && g?.chess.fen() == fen) { g.ev = { cp: r.lines[0].cp * (g.me == 'w' ? 1 : -1), text: C.scoreText(r.lines[0], g.me) }; if (S.P.set.coach) B.evalBar(g.ev.cp, g.ev.text); } }).catch(() => {});
}
function next() { if (ended()) return; if (myTurn()) think(); else reply(); }
async function onMove(uci) {
  cancelSoft(); const fen = g.chess.fen(), m = C.play(g.chess, uci); if (!m) return draw(); g.sure = false; B.sound(m); const my = token; talk = null;
  const done = g.chess.isGameOver(), coach = S.P.set.coach; busy = coach ? 'judge' : ''; keep(); draw();
  if (coach) {
    try {
      const before = await (prep?.fen == fen ? prep.p : analyst.search(fen, { movetime: 700, multipv: 3, signal: ac.signal }));
      const after = done ? null : await analyst.search(g.chess.fen(), { depth: 14, movetime: 700, signal: ac.signal });
      if (my != token) return; busy = '';
      if (before) {
        const j = C.judge(fen, uci, before, after, !!book[C.bookKey(g.chess.fen())]), gr = C.GRADES[j.grade], serious = ['mistake', 'blunder'].includes(j.grade) && !done;
        g.grades[g.chess.history().length - 1] = { grade: j.grade, acc: j.acc }; const l = after?.lines[0]; if (l) g.ev = { cp: j.cp, text: C.scoreText(l, g.chess.turn()) };
        talk = { j, uci, stop: serious, shapes: serious && l ? [[l.pv[0].slice(0, 2), l.pv[0].slice(2, 4), 'bad']] : [], html: `<b class="g ${gr.tone}">${gr.label}: ${esc(j.san)}</b>${j.notes.map(n => `<p>${esc(n)}</p>`).join('')}${serious ? '<div class="row"><button class="main" data-act="back">Take back and try again</button><button data-act="best">Show the best move</button><button data-act="on">Play on</button></div>' : ''}` };
        if (serious) { const id = 'm' + hash(fen); S.addCard(id, { kind: 'mistake', fen, best: before.best, played: uci, why: j.notes[0] || '' }); }
        keep(); draw(); if (serious) return;
      }
    } catch (e) { busy = ''; trouble(e); }
  }
  if (my == token) { if (!ended()) reply(); }
}
const hash = s => { let h = 0; for (const c of s) h = Math.imul(h, 31) + c.charCodeAt(0) | 0; return (h >>> 0).toString(36); };
const cancelSoft = () => { token++; };
async function reply() {
  if (ended()) return; const my = token, t0 = performance.now(); busy = 'think'; draw();
  try {
    const u = await rivalMove(g.chess, g.elo, ac.signal); await new Promise(r => setTimeout(r, Math.max(0, 450 - (performance.now() - t0))));
    if (my != token || !g || !u) return; busy = ''; viewing = null; const m = C.play(g.chess, u); B.sound(m); if (talk) talk.shapes = []; keep(); B.say(`${lvl(g.elo).name} plays ${m.san}`);
    if (ended()) return; think(); draw();
  } catch (e) { busy = ''; trouble(e); }
}
function trouble(e) { console.error(e); if (!g) return; talk = { html: '<p>Stockfish is not answering. Reload the page to restart it; your game is saved.</p>' }; draw(); }
function ended() {
  const c = g.chess; if (g.over) return true; if (!c.isGameOver()) return false;
  if (c.isCheckmate()) c.turn() == g.me ? finish(0, 'Checkmate', 'You were mated. Review the game to find the turning point.') : finish(1, 'You won by checkmate', 'Well played.');
  else finish(.5, 'Draw', c.isStalemate() ? 'Stalemate.' : c.isInsufficientMaterial() ? 'Neither side has enough pieces left to give mate.' : c.isThreefoldRepetition() ? 'The same position came up three times.' : 'Fifty moves without a capture or pawn move.');
  return true;
}
function finish(score, title, text) {
  cancel(); busy = ''; const n = g.chess.history().length, rated = !g.helped && n >= 10; let d = 0; if (rated) d = S.rate('play', g.elo, score);
  g.over = { score, title, text: text + (rated ? ` Playing rating ${d >= 0 ? 'up' : 'down'} ${Math.abs(d)} to ${S.P.play.r}.` : '') };
  if (n >= 10) { g.saved = S.saveGame(pack()); S.did('game'); S.save(); } S.setLive(null); viewing = null; if (talk) { talk.stop = false; talk.html = talk.html.replace(/<div class="row">.*<\/div>/, ''); } draw(); B.sound(score == 1 ? 'ok' : null);
}
const pack = () => ({ kind: 'game', at: g.at, fen: g.fen, me: g.me, elo: g.elo, name: lvl(g.elo).name, score: g.over?.score ?? null, moves: g.chess.history({ verbose: true }).map(m => m.lan), opening: opening(), t: Date.now() });
function back() {
  cancel(); busy = ''; viewing = null; g.helped = true; if (g.chess.turn() == g.me) { g.chess.undo(); g.grades.pop(); } if (g.chess.turn() != g.me) g.chess.undo(); g.grades.length = Math.min(g.grades.length, g.chess.history().length); talk = null; keep(); draw(); next();
}
async function hint() {
  const my = token, step = talk?.hint || 0; g.helped = true; const r = await prep?.p; if (my != token || !r?.best) return; const fen = g.chess.fen(), b = r.best, mo = C.motif(fen, b), pc = C.NAME[g.chess.get(b.slice(0, 2)).type];
  talk = step == 0 ? { hint: 1, shapes: [[b.slice(0, 2), null, 'idea']], html: `<b class="g">Look at your ${pc} on ${b.slice(0, 2)}</b><p>${mo ? { mate: 'There is a checkmate here.', fork: 'It can attack two things at once.', double: 'A double check is possible.', discovered: 'Moving it uncovers something.', hanging: 'Something is undefended.' }[mo.kind] : r.lines[0].mate > 0 ? 'You can force mate from here.' : 'It has a useful job to do.'} Press Hint again to see the move.</p>` }
    : { hint: 2, shapes: [[b.slice(0, 2), b.slice(2, 4), 'good']], html: `<b class="g good">${esc(C.play(new Chess(fen), b).san)}</b><p>${esc(mo ? mo.text + '.' : C.purpose(fen, b))}</p>` };
  draw();
}
async function threat() {
  const my = token, f = C.passFen(g.chess.fen()); g.helped = true; if (!f) { talk = { html: '<p>You are in check. Deal with that first.</p>' }; return draw(); }
  const r = await analyst.search(f, { depth: 12, movetime: 600, signal: ac.signal }); if (my != token || !r?.best) return; const o = C.outcome(f, r.lines[0].pv), mo = C.motif(f, r.best), san = C.play(new Chess(f), r.best)?.san;
  const real = r.lines[0].mate > 0 || o.net >= 1 || mo; talk = { shapes: [[r.best.slice(0, 2), r.best.slice(2, 4), 'bad']], html: `<b class="g">${real ? `The threat is ${esc(san)}` : 'No immediate threat'}</b><p>${r.lines[0].mate > 0 ? `If you ignore it, mate follows in ${r.lines[0].mate}.` : mo ? esc(mo.text) + '.' : real ? 'It wins material if you do nothing.' : `Left alone, your opponent would play ${esc(san)}.`}</p>` }; draw();
}
