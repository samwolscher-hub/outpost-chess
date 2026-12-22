import { Chess } from '../vendor/chess.js';
import * as B from './board.js'; import * as S from './store.js'; import { analyst } from './engine.js'; import * as C from './coach.js';
import { esc, panel, actions, send, side, who, go, take } from './ui.js';
export const THEMES = { mateIn1: 'Mate in 1', mateIn2: 'Mate in 2', mateIn3: 'Mate in 3', backRankMate: 'Back-rank mate', smotheredMate: 'Smothered mate', fork: 'Forks', pin: 'Pins', skewer: 'Skewers', discoveredAttack: 'Discovered attacks', doubleCheck: 'Double check', hangingPiece: 'Loose pieces', trappedPiece: 'Trapped pieces', capturingDefender: 'Removing the defender', sacrifice: 'Sacrifices', deflection: 'Deflection', attraction: 'Attraction', intermezzo: 'In-between moves', quietMove: 'Quiet moves', defensiveMove: 'Defence', promotion: 'Promotion', zugzwang: 'Zugzwang', pawnEndgame: 'Pawn endings', rookEndgame: 'Rook endings', opening: 'Opening', middlegame: 'Middlegame', endgame: 'All endgames' };
let all = null, by = {}, q = null, mode = { kind: 'rated' }, run = 0, token = 0, plan = '', planActs = {}, ac;
export const load = () => all ? Promise.resolve(all) : fetch(new URL('../data/puzzles.json', import.meta.url)).then(r => { if (!r.ok) throw Error(r.status); return r.json(); }).then(d => { all = d.map(([id, fen, moves, rating, themes]) => ({ id, fen, moves: moves.split(' '), rating, themes: themes.split(' ') })); all.forEach(p => { by[p.id] = p; }); return all; });
let planOf = null;
/** The Today view: the training plan with a puzzle on the board. */
export const today = f => mount('', f);
export async function mount(arg, f = null) {
  take(); planOf = f; const p = f; ac = new AbortController(); token++; plan = f ? f().plan : ''; planActs = f ? f().acts : {};
  if (arg == 'review') mode = { kind: 'review' }; else if (THEMES[arg]) mode = { kind: 'theme', theme: arg }; else if (plan) mode = { kind: 'rated' }; else if (mode.kind == 'review') mode = { kind: 'rated' };
  B.evalBar(null); const my = token;
  try { await load(); } catch (e) { return panel('<h1>Puzzles</h1><p>The puzzle file did not load. Check your connection and reload.</p>'); }
  if (my != token) return; if (q && !q.done && q.start && mode.kind == q.mode) show(); else pick();
}
export function unmount() { token++; ac?.abort(); }
export const context = () => q ? { fen: q.chess.fen(), last: q.chess.history().at(-1), role: q.done ? `A puzzle, now solved. The solution was ${C.sanLine(q.start, q.sol)}.` : 'The learner is still solving this puzzle. Give a nudge, never the solution move.' } : null;
function pick() {
  if (mode.kind == 'review') { const d = S.due().filter(([, c]) => c.kind != 'puzzle' || by[c.ref]); if (!d.length) return empty(); const [id, c] = d[0]; return c.kind == 'puzzle' ? open(by[c.ref], id) : openMistake(c, id); }
  const pool = mode.kind == 'theme' ? all.filter(p => p.themes.includes(mode.theme)) : all, goal = mode.kind == 'streak' ? 500 + run * 70 : S.P.puzzle.r + (Math.random() - .5) * 120;
  let c = pool.filter(p => !S.P.seen[p.id]); if (!c.length) c = pool; if (!c.length) return panel('<h1>No puzzles here yet</h1><button data-act="modes">Choose another theme</button>');
  c = c.map(p => [Math.abs(p.rating - goal), p]).sort((a, b) => a[0] - b[0]).slice(0, 8); open(c[Math.random() * c.length | 0][1]);
}
function open(p, card) {
  const c = new Chess(p.fen), my = ++token, first = p.moves[0]; q = { p, card, mode: mode.kind, chess: c, sol: p.moves.slice(1), at: 0, miss: 0, hint: 0, me: C.other(c.turn()), note: '' };
  B.show(c, { orient: q.me == 'w' ? 'white' : 'black' }); render();
  setTimeout(() => { if (my != token) return; const m = C.play(c, first); q.start = c.fen(); q.last = first; B.sound(m); show(); }, 600);
}
function openMistake(card, id) { q = { mistake: card, card: id, mode: 'review', chess: new Chess(card.fen), start: card.fen, sol: [card.best], at: 0, miss: 0, hint: 0, me: card.fen.split(' ')[1], note: '' }; show(); }
function show(shapes = []) { B.show(q.chess, { orient: q.me == 'w' ? 'white' : 'black', last: q.last, side: q.me, move: q.done || !q.start ? null : attempt, shapes }); render(); }
async function attempt(uci, m) {
  const want = q.sol[q.at], c = new Chess(q.chess.fen()); C.play(c, uci); const my = token;
  let ok = uci == want || (c.isCheckmate() && q.sol.length > q.at);
  if (!ok && q.mistake) { q.note = '<p>Checking your move.</p>'; q.chess = c; q.last = uci; B.show(c, { last: uci }); render(); try { const fen = q.start, a = await analyst.search(fen, { movetime: 500, multipv: 2, signal: ac.signal }), b = c.isGameOver() ? null : await analyst.search(c.fen(), { movetime: 500, signal: ac.signal }); if (my != token) return; const j = C.judge(fen, uci, a, b); ok = j.loss < 5; if (!ok) q.why = j.notes[0]; } catch { q.why = ''; } q.chess = new Chess(q.start); q.last = undefined; }
  if (ok) {
    const done = C.play(q.chess, uci); q.last = uci; B.sound(done); q.at++; q.note = ''; if (q.at >= q.sol.length || q.chess.isCheckmate()) return solved();
    B.show(q.chess, { last: uci }); q.note = `<b class="g good">${esc(done.san)}, yes</b><p>Keep going.</p>`; render();
    setTimeout(() => { if (my != token) return; const r = C.play(q.chess, q.sol[q.at++]); q.last = q.sol[q.at - 1]; B.sound(r); show(); }, 420);
  } else {
    B.sound('no'); q.miss++; q.note = `<b class="g bad">${esc(m.san)} is not it</b><p>${esc(q.why || nudge(uci))}</p>`; q.why = ''; if (mode.kind == 'streak' || q.miss == 1) score(0); if (mode.kind == 'streak') { q.over = run; run = 0; reveal(); } else show();
  }
}
const nudge = u => { const f = q.chess.fen(), c = new Chess(f); const m = C.play(c, u); if (!m) return 'Try again.'; const opp = C.other(q.me); if (c.attackers(m.to, opp).length && !c.attackers(m.to, q.me).length) return `Your ${C.NAME[m.piece]} can simply be taken there. Look at checks and captures first.`; return ['Look at every check first, then every capture.', 'Which enemy piece is undefended or short of squares?', 'What does your opponent’s king have no answer to?'][q.miss % 3]; };
function score(s) {
  if (q.scored) return; q.scored = true; if (q.card) { q.next = S.answerCard(q.card, s == 1); return; }
  q.delta = S.rate('puzzle', q.p.rating, s); S.P.seen[q.p.id] = s; q.p.themes.forEach(t => { const x = S.P.themes[t] ??= { n: 0, ok: 0 }; x.n++; x.ok += s; }); S.did('puzzle'); if (s < 1) S.addCard('p' + q.p.id, { kind: 'puzzle', ref: q.p.id }); S.save();
}
function solved() { q.done = true; score(q.miss ? 0 : q.hint ? .5 : 1); if (mode.kind == 'streak' && !q.miss) run++; B.sound('ok'); show(); }
function reveal() { const u = q.sol[q.at]; score(0); q.done = true; q.gave = true; if (u) { const c = new Chess(q.chess.fen()); C.play(c, u); show([[u.slice(0, 2), u.slice(2, 4), 'good']]); } else show(); }
function explain() {
  const o = C.outcome(q.start, q.sol), mo = C.motif(q.start, q.sol[0]), l = C.sanLine(q.start, q.sol, 20);
  return `<p>${esc(l)}</p><p>${esc(o.mate ? 'It ends in checkmate.' : (mo ? mo.text + '. ' : '') + (o.net >= 1 ? `The line wins ${o.net >= 8 ? 'a queen’s worth of' : o.net >= 5 ? 'a rook’s worth of' : o.net >= 3 ? 'a piece’s worth of' : 'some'} material.` : 'Stockfish rates every other move as clearly worse.'))}</p>`;
}
function render() {
  if (planOf) plan = planOf().plan;
  who('', ''); const r = S.P.puzzle, n = S.due().length, title = plan ? '' : { rated: 'Puzzles', theme: THEMES[mode.theme], streak: 'Streak run', review: 'Second chances' }[mode.kind], turn = `${side(q.me)} to move`;
  panel(`${plan}${plan ? `<h2>${q.done ? 'Solved' : `Today’s puzzle: ${turn.toLowerCase()}`}</h2>` : `<div class="row spread"><h1>${title}</h1><span class="fine">${mode.kind == 'streak' ? `Run of ${run}` : mode.kind == 'review' ? `${n} to do` : `Rating ${r.r}`}</span></div>`}
  <div class="say">${q.done ? `<b class="g ${q.gave || q.miss ? '' : 'good'}">${q.over != null ? `Run over at ${q.over}` : q.gave ? 'The answer' : q.miss ? 'Got there in the end' : 'Correct'}${q.delta ? `, ${q.delta > 0 ? '+' : '−'}${Math.abs(q.delta)}` : ''}</b>${explain()}${q.mistake ? `<p>In your game you played ${esc(C.play(new Chess(q.start), q.mistake.played)?.san || '')}. ${esc(q.mistake.why)}</p>` : `<p class="fine">Puzzle rating ${q.p.rating}. ${q.p.themes.filter(t => THEMES[t]).map(t => THEMES[t]).join(', ')}.</p>`}${q.next ? `<p class="fine">You will see this again in ${q.next == 1 ? 'a day' : q.next + ' days'}.</p>` : q.miss || q.gave ? '<p class="fine">Saved. It comes back tomorrow so you can get it right.</p>' : ''}` : q.note || `<b class="g">${turn}</b><p>${q.mistake ? 'You went wrong here in one of your games. Find something better.' : 'Find the best move. There is only one.'}</p>`}
  <div class="row">${q.done ? `<button class="main" data-act="next">Next puzzle</button><button data-act="analyse">Analyse</button>` : `<button data-act="hint" ${q.start ? '' : 'disabled'}>Hint</button><button data-act="reveal" ${q.start ? '' : 'disabled'}>Show answer</button>`}</div></div>
  ${plan ? '' : `<div class="row"><button data-act="mode" data-v="rated" aria-pressed="${mode.kind == 'rated'}">Rated</button><button data-act="mode" data-v="streak" aria-pressed="${mode.kind == 'streak'}">Streak run</button><button data-act="mode" data-v="review" aria-pressed="${mode.kind == 'review'}">Second chances${n ? `, ${n}` : ''}</button></div>
  <h2>Practise one theme</h2><div class="row">${Object.entries(THEMES).filter(([k]) => all.filter(p => p.themes.includes(k)).length >= 5).map(([k, v]) => `<button data-act="theme" data-v="${k}" aria-pressed="${mode.theme == k}">${v}</button>`).join('')}</div>`}`);
  actions({ ...planActs, next: pick, reveal, analyse: () => send('review', { fen: q.start }), hint: () => { q.hint++; const u = q.sol[q.at]; if (!u) return; const pc = C.NAME[q.chess.get(u.slice(0, 2)).type]; q.note = `<b class="g">${q.hint > 1 ? `Move it to ${u.slice(2, 4)}` : `Use the ${pc} on ${u.slice(0, 2)}`}</b><p>${q.hint > 1 ? '' : 'Press Hint again for the square.'}</p>`; show(q.hint > 1 ? [[u.slice(0, 2), u.slice(2, 4), 'good']] : [[u.slice(0, 2), null, 'idea']]); },
    mode: v => { mode = { kind: v }; run = 0; pick(); }, theme: v => { mode = { kind: 'theme', theme: v }; pick(); }, modes: () => { mode = { kind: 'rated' }; pick(); } });
}
function empty() {
  q = null; B.show(new Chess()); const next = Object.values(S.cards).map(c => c.due).sort((a, b) => a - b)[0];
  panel(`<h1>Nothing to repeat</h1><p>${next ? `Your next one is due ${new Date(next).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}.` : 'Puzzles you miss and mistakes from your games are saved here and return after 1, 3, 7, 16, 35 and 90 days.'}</p><button class="main" data-act="mode" data-v="rated">Solve new puzzles</button>`);
  actions({ mode: () => { mode = { kind: 'rated' }; pick(); } });
}
