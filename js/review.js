import { Chess } from '../vendor/chess.js';
import * as B from './board.js'; import * as S from './store.js'; import { analyst } from './engine.js'; import * as C from './coach.js';
import { $, esc, panel, actions, send, side, who, captured, moveTable, showCurrent, take } from './ui.js';
// Morphy against the Duke of Brunswick and Count Isouard, Paris 1858.
const SAMPLE = { name: 'Morphy’s Opera Game, 1858', pgn: '1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8#' };
let G = null, at = -1, vari = null, live = null, lines = [], rep = null, prog = null, token = 0, runTok = 0, view = 'game', err = '', book = {}, deep = true, face = 'white', ro;
export function mount() {
  token++; const p = take(); C.loadBook().then(b => { book = b; }); ro = new ResizeObserver(graph);
  if (p?.game) load(p.game); else if (p?.fen) load({ fen: p.fen, moves: [], name: 'Analysis' }); else if (!G) { load(fromPgn(SAMPLE.pgn, SAMPLE.name)); at = -1; }
  draw(); if (p?.run) report();
}
export function unmount() { token++; runTok++; live?.abort(); ro?.disconnect(); prog = null; }
export const context = () => { const c = pos(); const g = !vari && rep?.[at]; return { fen: c.fen(), last: c.history().at(-1), notes: g?.notes, role: `Reviewing ${G.name || 'a game'}.${g ? ` The last move was graded ${g.grade}; the best was ${g.bestSan}.` : ''}` }; };
function fromPgn(t, name) { const c = new Chess(); c.loadPgn(t); const h = c.getHeaders(), hist = c.history({ verbose: true }), f = hist[0]?.before || c.fen(); return { fen: f, moves: hist.map(m => m.lan), name: name || (h.White && h.White != '?' ? `${h.White} against ${h.Black}` : 'Pasted game') }; }
function load(g) { runTok++; prog = null; const c = new Chess(g.fen || undefined); G = { ...g, fen: g.fen || c.fen(), name: g.kind == 'game' ? `You against ${g.name}` : g.name }; G.san = []; G.fens = [c.fen()]; for (const u of G.moves) { const m = C.play(c, u); if (!m) break; G.san.push(m.san); G.fens.push(c.fen()); } rep = g.rep || null; at = g.kind == 'game' ? -1 : G.moves.length - 1; if (!G.moves.length) at = -1; vari = null; face = G.me == 'b' ? 'black' : 'white'; view = 'game'; err = ''; }
const pos = () => { const c = new Chess(G.fen); G.moves.slice(0, at + 1).forEach(u => C.play(c, u)); vari?.forEach(u => C.play(c, u)); return c; };
const first = () => G.fen.split(' ')[1] == 'b' ? 1 : 0;
function draw() {
  const c = pos(), h = c.history({ verbose: true }), l = h.at(-1), g = !vari && rep?.[at], op = [...G.fens.slice(0, at + 2)].reverse().map(f => book[C.bookKey(f)]).find(Boolean);
  B.show(c, { orient: face, last: l?.lan, move, shapes: g && g.best && g.loss >= 5 ? [[g.best.slice(0, 2), g.best.slice(2, 4), 'good']] : [] });
  if (g && C.GRADES[g.grade].sign) B.badge(l.to, C.GRADES[g.grade].sign, { top: '#0b7f99', meh: '#b98500', bad: '#d8601a', awful: '#c0261c' }[C.GRADES[g.grade].tone]);
  const topc = face == 'white' ? 'b' : 'w', nm = x => G.me ? (x == G.me ? 'You' : esc(G.name.replace('You against ', ''))) : side(x); who(nm(topc) + captured(c, topc), nm(C.other(topc)) + captured(c, C.other(topc)));
  const saved = Object.values(S.games).sort((a, b) => b.at - a.at);
  panel(view == 'open' ? `<div class="row spread"><h1>Open a game</h1><button data-act="view" data-v="game">Close</button></div>${err ? `<p class="awful">${esc(err)}</p>` : ''}
    <label for="pgn">Paste a PGN or a FEN position. Chess.com and Lichess both offer PGN on their share menus.</label><textarea id="pgn" spellcheck="false" placeholder="1. e4 e5 2. Nf3 …"></textarea><div class="row"><button class="main" data-act="import">Open</button><button data-act="blank">Empty analysis board</button><button data-act="sample">Morphy’s Opera Game</button></div>
    <h2>Your games</h2>${saved.length ? `<div class="list">${saved.map(x => `<button data-act="saved" data-v="g_${x.at}"><span>${x.score == 1 ? 'Won' : x.score == 0 ? 'Lost' : 'Drew'} against ${esc(x.name)}, ${esc(x.elo)}<small>${esc(x.opening || 'Unnamed opening')}, ${Math.ceil(x.moves.length / 2)} moves</small></span><span class="end">${new Date(x.at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span></button>`).join('')}</div>` : '<p class="fine">Games you finish against Stockfish are kept here.</p>'}`
  : `<div class="row spread"><h1>${esc(G.name)}</h1><button data-act="view" data-v="open">Open a game</button></div>${op ? `<p class="fine">${esc(op)}</p>` : ''}
    ${prog != null ? `<div><progress max="1" value="${prog}" aria-label="Review progress"></progress><p class="fine">Stockfish is checking every move.</p></div>` : ''}
    ${rep ? summary() : G.moves.length && prog == null ? '<div class="row"><button class="main" data-act="report">Review every move</button></div>' : ''}
    ${g ? `<div class="say"><b class="g ${C.GRADES[g.grade].tone}">${C.GRADES[g.grade].label}: ${esc(g.san)}</b>${g.notes.map(n => `<p>${esc(n)}</p>`).join('')}</div>` : ''}
    ${vari ? `<div class="row"><p>Your variation: ${esc(C.sanLine(at < 0 ? G.fen : G.fens[at + 1], vari, 30))}</p><button data-act="main">Back to the game</button></div>` : ''}
    ${G.moves.length ? `<div class="row fill"><button data-act="first" aria-label="First position">Start</button><button data-act="prev" aria-label="Previous move">Back</button><button data-act="fwd" aria-label="Next move">Forward</button><button data-act="end">End</button></div>${moveTable(G.san, rep || [], vari ? -1 : at, C.GRADES, first())}` : vari ? '<div class="row"><button data-act="prev">Undo move</button></div>' : '<p>Move any piece to explore. Stockfish follows along.</p>'}
    <section><div class="row spread"><h2>Stockfish’s best lines</h2><button data-act="deep" aria-pressed="${deep}">${deep ? 'On' : 'Off'}</button></div><div class="lines" id="lines"></div></section>
    <div class="row"><button data-act="flip">Flip board</button><button data-act="playhere">Play from here</button><button data-act="copy">Copy PGN</button><button data-act="copyfen">Copy FEN</button></div>`);
  if (at < 0 && $('#moves')) $('#moves').scrollTop = 0; else showCurrent(); const gr = $('#graph'); ro.disconnect(); if (gr) ro.observe(gr); watch(c);
  actions({ goto: v => to(+v), first: () => to(-1), prev, fwd, end: () => to(G.moves.length - 1), main: () => { vari = null; draw(); }, view: v => { view = v; err = ''; draw(); }, report, deep: () => { deep = !deep; draw(); }, flip: () => { face = face == 'white' ? 'black' : 'white'; draw(); }, playhere: () => send('play', { fen: pos().fen(), me: pos().turn() }),
    copy: (v, b) => clip(pgn(), b), copyfen: (v, b) => clip(pos().fen(), b), saved: v => { load(S.games[v]); draw(); }, sample: () => { load(fromPgn(SAMPLE.pgn, SAMPLE.name)); at = -1; draw(); }, blank: () => { load({ moves: [], name: 'Analysis board' }); draw(); },
    import: () => { const t = $('#pgn').value.trim(); try { if (!t) throw 0; load(/^[rnbqkpRNBQKP1-8]+\/\S+ [wb]/.test(t) ? { fen: new Chess(t).fen(), moves: [], name: 'Pasted position' } : fromPgn(t)); at = -1; draw(); } catch (e) { err = 'That could not be read as a PGN or FEN. Copy the whole text, including the move numbers.'; draw(); $('#pgn').value = t; } },
    key: k => to(+k), line: v => { const u = lines[v]?.pv[0]; if (u) push(u); } });
}
const pgn = () => { const c = new Chess(G.fen); G.moves.forEach(u => C.play(c, u)); c.setHeader('Event', G.name); return c.pgn(); };
async function clip(t, b) { const o = b.textContent; try { await navigator.clipboard.writeText(t); b.textContent = 'Copied'; } catch { b.textContent = 'Copy was blocked'; } setTimeout(() => { b.textContent = o; }, 1500); }
const to = i => { vari = null; at = Math.max(-1, Math.min(G.moves.length - 1, i)); draw(); };
const prev = () => { if (vari) { vari.pop(); if (!vari.length) vari = null; draw(); } else to(at - 1); }, fwd = () => { if (!vari) to(at + 1); };
export const keys = { ArrowLeft: () => prev(), ArrowRight: () => fwd(), Home: () => to(-1), End: () => to(G.moves.length - 1) };
function move(u, m) { B.sound(m); push(u); }
function push(u) { if (!vari && G.moves[at + 1] == u) return to(at + 1); (vari ??= []).push(u); draw(); }
function watch(c) { // live engine lines for the position on the board
  live?.abort(); const sig = live = new AbortController(), fen = c.fen(), t = c.turn(); lines = [];
  if (c.isGameOver()) { const v = c.isCheckmate() ? (t == 'w' ? -10000 : 10000) : 0; B.evalBar(v, v ? '#' : '0.0'); const el = $('#lines'); if (el) el.textContent = c.isCheckmate() ? 'Checkmate.' : 'Draw.'; return; }
  if (!deep || prog != null) { const g = !vari && rep?.[at]; B.evalBar(g ? g.cp : null, g ? g.text : ''); return; }
  const paint = L => { if (sig.signal.aborted) return; lines = L; B.evalBar(L[0].cp * (t == 'w' ? 1 : -1), C.scoreText(L[0], t)); const el = $('#lines'); if (el) el.innerHTML = L.map((l, i) => `<button data-act="line" data-v="${i}"><b>${C.scoreText(l, t)}</b><span>${esc(C.sanLine(fen, l.pv, 9))}</span></button>`).join('') + `<p class="fine">Depth ${L[0].depth}. Press a line to play its first move.</p>`; };
  const el = $('#lines'); if (el) el.innerHTML = '<p class="fine">Thinking.</p>';
  setTimeout(() => { if (sig.signal.aborted) return; analyst.search(fen, { depth: 22, movetime: 6000, multipv: 3, onInfo: paint, signal: sig.signal }).then(r => r?.lines[0] && paint(r.lines)).catch(() => { const el = $('#lines'); if (el) el.textContent = 'Stockfish did not start. Reload the page to try again.'; }); }, 120);
}
function summary() {
  const s = c => { const x = rep.filter(r => r?.side == c); return { acc: C.gameAccuracy(x.map(r => r.acc)), n: k => x.filter(r => r.grade == k).length }; }, w = s('w'), b = s('b'), nm = c => G.me ? c == G.me ? 'You' : 'Opponent' : side(c);
  const keyMoves = rep.map((r, i) => [r, i]).filter(([r]) => r && r.loss >= 10 && (!G.me || r.side == G.me)).sort((a, b) => b[0].loss - a[0].loss).slice(0, 4).sort((a, b) => a[1] - b[1]);
  return `<div class="figs"><div><b>${w.acc ?? '–'}%</b>${nm('w')}, accuracy</div><div><b>${b.acc ?? '–'}%</b>${nm('b')}, accuracy</div></div><svg class="graph" id="graph" role="img" aria-label="Evaluation through the game. Above the middle, White is better."></svg>
  <p class="fine">${['blunder', 'mistake', 'inaccuracy'].map(k => { const p = { blunder: 'Blunders', mistake: 'Mistakes', inaccuracy: 'Inaccuracies' }[k]; return `${p}: ${nm('w')} ${w.n(k)}, ${nm('b')} ${b.n(k)}`; }).join('. ')}.</p>
  ${keyMoves.length ? `<h2>Turning points</h2><div class="list">${keyMoves.map(([r, i]) => `<button data-act="key" data-v="${i}"><span class="${C.GRADES[r.grade].tone}">${Math.floor((i + first()) / 2) + 1}${r.side == 'w' ? '.' : '…'} ${esc(r.san)}${C.GRADES[r.grade].sign}<small>${esc(r.notes[0])}</small></span></button>`).join('')}</div>` : ''}`;
}
function graph() {
  const s = $('#graph'); if (!s || !rep) return; const W = s.clientWidth, H = s.clientHeight, n = Math.max(1, rep.length), y = cp => H - H * C.winPct(cp) / 100, x = i => (i + 1) / n * W;
  s.setAttribute('viewBox', `0 0 ${W} ${H}`); let d = `M0 ${y(20)}`; rep.forEach((r, i) => { if (r) d += `L${x(i).toFixed(1)} ${y(r.cp).toFixed(1)}`; });
  s.innerHTML = `<path d="${d}V${H}H0Z" fill="#f1ede0"/><path d="M0 ${H / 2}H${W}" stroke="#7d8b8d" stroke-dasharray="3 4"/>${rep.map((r, i) => r && r.loss >= 10 ? `<circle cx="${x(i)}" cy="${y(r.cp)}" r="5" fill="${r.grade == 'blunder' ? '#d6402b' : '#ff7a2f'}" stroke="#fff"/>` : '').join('')}${at >= 0 ? `<path d="M${x(at)} 0V${H}" stroke="#ff7a2f" stroke-width="2"/>` : ''}`;
  s.onclick = e => to(Math.round((e.clientX - s.getBoundingClientRect().left) / W * n) - 1);
}
async function report() {
  const my = ++runTok, game = G, sr = []; prog = 0; draw();
  try {
    await C.loadBook().then(b => book = b);
    for (let i = 0; i < G.fens.length; i++) { const over = new Chess(G.fens[i]).isGameOver(); sr[i] = over ? null : await analyst.search(G.fens[i], { depth: 14, movetime: 650, multipv: 2 }); if (my != runTok) return; prog = (i + 1) / G.fens.length; const p = $('#panel progress'); if (p) p.value = prog; }
  } catch (e) { prog = null; err = ''; panel('<h1>Stockfish did not start</h1><p>Reload the page to try again.</p>'); return; }
  rep = G.moves.map((u, i) => { const j = C.judge(G.fens[i], u, sr[i], sr[i + 1], !!book[C.bookKey(G.fens[i + 1])]); const l = sr[i + 1]?.lines[0]; return { ...j, text: l ? C.scoreText(l, G.fens[i + 1].split(' ')[1]) : '' }; }); prog = null; game.rep = rep;
  if (G.me) rep.forEach((r, i) => { if (r.side == G.me && r.loss >= 10 && r.best) { let h = 0; for (const c of G.fens[i]) h = Math.imul(h, 31) + c.charCodeAt(0) | 0; S.addCard('m' + (h >>> 0).toString(36), { kind: 'mistake', fen: G.fens[i], best: r.best, played: G.moves[i], why: r.notes[0] || '' }); } });
  S.did('review'); S.save(); draw();
}
