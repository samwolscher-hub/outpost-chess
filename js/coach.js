// Turns engine output into judgements and plain-English reasons.
import { Chess } from '../vendor/chess.js';
export const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
export const NAME = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
export const other = c => c == 'w' ? 'b' : 'w';
export const play = (c, u) => { try { return c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); } catch { return null; } };
export const winPct = cp => 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * Math.max(-1500, Math.min(1500, cp)))) - 1);
export const accuracy = loss => Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * Math.max(0, loss)) - 3.1669));
export const material = (c, s) => c.board().flat().reduce((a, p) => p ? a + (p.color == s ? 1 : -1) * VAL[p.type] : a, 0);
export function scoreText(l, turn) { // from White's side, the usual convention
  const f = turn == 'w' ? 1 : -1;
  if (l.mate !== null) return (l.mate * f < 0 ? '-' : '') + 'M' + Math.abs(l.mate);
  const v = l.cp * f / 100; return (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(1);
}
export function sanLine(fen, pv, n = 8) {
  const c = new Chess(fen); let s = '';
  for (const [i, u] of pv.slice(0, n).entries()) { const no = c.moveNumber(), t = c.turn(), m = play(c, u); if (!m) break; s += (t == 'w' ? no + '. ' : i ? '' : no + '… ') + m.san + ' '; }
  return s.trim();
}
/** What a forcing line achieves for the side to move. */
export function outcome(fen, pv) {
  const c = new Chess(fen), me = c.turn(), start = material(c, me), steps = [];
  for (const u of pv.slice(0, 10)) { const m = play(c, u); if (!m) break; steps.push({ m, bal: material(c, me) - start }); if (c.isGameOver()) break; }
  // Measure where the dust settles: the last point not followed by a capture.
  let net = 0, at = 0;
  for (let i = 0; i < steps.length; i++) if (!steps[i + 1]?.m.captured && !steps[i].m.promotion && i < 7) { net = steps[i].bal; at = i; if (i >= 2 && !steps[i + 2]?.m.captured) break; }
  return { net, at, first: steps[0]?.m, mate: c.isCheckmate(), end: c };
}
const amount = n => n >= 8 ? 'a queen' : n >= 5 ? 'a rook' : n >= 3 ? 'a piece' : n == 2 ? 'the exchange or two pawns' : 'a pawn';
export function motif(fen, uci) {
  const c = new Chess(fen), me = c.turn(), opp = other(me), m = play(c, uci);
  if (!m) return null;
  if (c.isCheckmate()) return { kind: 'mate', text: `${m.san} is checkmate` };
  const hits = c.board().flat().filter(p => p && p.color == opp && c.attackers(p.square, me).includes(m.to) &&
    (p.type == 'k' || VAL[p.type] > VAL[m.piece] || (p.type != 'p' && !c.attackers(p.square, opp).length)));
  if (hits.length > 1) return { kind: 'fork', text: `${m.san} forks the ${hits.map(h => NAME[h.type]).slice(0, 3).join(' and ')}` };
  if (c.inCheck()) { const k = c.findPiece({ type: 'k', color: opp })[0], a = c.attackers(k, me); if (a.length > 1) return { kind: 'double', text: `${m.san} is double check` }; if (!a.includes(m.to)) return { kind: 'discovered', text: `${m.san} uncovers a check` }; }
  if (m.captured && !new Chess(fen).attackers(m.to, opp).length) return { kind: 'hanging', text: `${m.san} takes an undefended ${NAME[m.captured]}` };
  return null;
}
export const GRADES = {
  best: { label: 'Best', sign: '', tone: 'good' }, good: { label: 'Good', sign: '', tone: 'good' }, brilliant: { label: 'Brilliant', sign: '!!', tone: 'top' }, great: { label: 'Only move', sign: '!', tone: 'top' }, book: { label: 'Book', sign: '', tone: 'book' },
  inaccuracy: { label: 'Inaccuracy', sign: '?!', tone: 'meh' }, mistake: { label: 'Mistake', sign: '?', tone: 'bad' }, blunder: { label: 'Blunder', sign: '??', tone: 'awful' } };
/**
 * Grade a move. before: search of the position (2+ lines), after: search once it was played.
 * Both scored from their own side to move.
 */
export function judge(fen, uci, before, after, inBook) {
  const c = new Chess(fen), me = c.turn(), m = play(c, uci), top = before.lines[0], best = before.best, bestSan = best && play(new Chess(fen), best)?.san;
  const overMate = c.isCheckmate(), overDraw = !overMate && c.isGameOver();
  const cpAfter = overMate ? 10000 : overDraw ? 0 : after?.lines[0] ? -after.lines[0].cp : top.cp;
  const was = winPct(top.cp), now = winPct(cpAfter), loss = uci == best || overMate ? 0 : Math.max(0, was - now);
  let grade = uci == best || overMate ? 'best' : loss < 5 ? 'good' : loss < 10 ? 'inaccuracy' : loss < 15 ? 'mistake' : 'blunder';
  const second = before.lines[1];
  if (uci == best && !overMate && second && was - winPct(second.cp) > 18 && was > 35 && !new Chess(fen).inCheck()) {
    const out = outcome(fen, top.pv), gave = VAL[m.piece] - (m.captured ? VAL[m.captured] : 0);
    // A sacrifice: the piece can be taken for less than it is worth.
    const takers = c.moves({ verbose: true }).filter(x => x.to == m.to && x.captured).map(x => VAL[x.piece] || 9);
    const taken = takers.length && gave - (c.attackers(m.to, me).length ? Math.min(...takers) : 0) >= 2;
    grade = taken && (out.net >= 0 || top.mate > 0) && winPct(second.cp) < 90 ? 'brilliant' : m.captured ? 'best' : 'great';
  }
  if (inBook && loss < 10) grade = 'book';
  const notes = [];
  if (overMate) notes.push('Checkmate. The game is over.');
  else if (overDraw && was > 65) notes.push(c.isStalemate() ? 'Stalemate: your opponent has no legal move and is not in check, so a winning position is only a draw.' : 'This ends the game as a draw from a better position.');
  else if (loss >= 5) {
    const reply = after?.lines[0];
    if (reply?.mate > 0) notes.push(`It allows mate in ${reply.mate}, starting with ${play(new Chess(c.fen()), reply.pv[0])?.san}.`);
    else if (reply) {
      const o = outcome(c.fen(), reply.pv), mo = motif(c.fen(), reply.pv[0]), had = m.captured ? VAL[m.captured] : 0;
      if (o.net - had >= 1) notes.push(`${mo && mo.kind != 'hanging' ? mo.text : o.first.captured && o.first.to == m.to ? `Your ${NAME[m.promotion || m.piece]} on ${m.to} can be taken: ${o.first.san}` : o.first.captured ? `It leaves the ${NAME[o.first.captured]} on ${o.first.to} to be taken: ${o.first.san}` : `The answer is ${o.first.san}`}, and you end up losing ${amount(o.net - had)}.`);
      else if (mo) notes.push(`It allows ${mo.text}.`);
    }
    if (top.mate > 0) notes.push(`You had mate in ${top.mate} with ${bestSan}.`);
    else if (best) {
      const o = outcome(fen, top.pv), mo = motif(fen, best);
      if (mo && o.net > 0) notes.push(`Better: ${mo.text}, winning ${amount(o.net)}.`);
      else if (o.net >= 1) notes.push(`Better: ${bestSan}, which wins ${amount(o.net)}.`);
      else notes.push(`Better: ${bestSan}. ${purpose(fen, best)}`);
    }
    if (notes.length == 1 && loss < 15 && !(reply?.mate > 0)) notes.unshift('No material is lost at once, but your position gets worse.');
  } else if (grade == 'brilliant') notes.push('You gave up material and the sacrifice works.');
  else if (grade == 'great') notes.push('Every other move was clearly worse.');
  else { const mo = motif(fen, uci); notes.push(mo ? mo.text + '.' : purpose(fen, uci)); }
  return { grade, loss, notes, best, bestSan, san: m.san, cp: me == 'w' ? cpAfter : -cpAfter, acc: accuracy(loss), side: me };
}
/** A short, factual description of what a quiet move does. */
export function purpose(fen, uci) {
  const b = new Chess(fen), me = b.turn(), opp = other(me), c = new Chess(fen), m = play(c, uci);
  if (!m) return '';
  const home = me == 'w' ? '1' : '8', bits = [], n = +fen.split(' ')[5];
  if (m.isKingsideCastle() || m.isQueensideCastle()) return 'Castling tucks the king away and brings a rook into play.';
  if (m.promotion) return `The pawn becomes a ${NAME[m.promotion]}.`;
  if (m.captured) { const def = b.attackers(m.to, opp).length; return `It captures the ${NAME[m.captured]} on ${m.to}${def ? '' : ', which was undefended'}.`; }
  const threatened = b.attackers(m.from, opp).length && VAL[m.piece] > Math.min(...b.attackers(m.from, opp).map(s => VAL[b.get(s).type] || 9)) || (b.attackers(m.from, opp).length && !b.attackers(m.from, me).length);
  if (threatened && m.piece != 'k') bits.push(`moves the ${NAME[m.piece]} out of danger`);
  if (c.inCheck()) bits.push('gives check');
  const t = c.board().flat().find(p => p && p.color == opp && p.type != 'k' && c.attackers(p.square, me).includes(m.to) && (VAL[p.type] > VAL[m.piece] || !c.attackers(p.square, opp).length));
  if (t) bits.push(`attacks the ${NAME[t.type]} on ${t.square}`);
  const saved = c.board().flat().find(p => p && p.color == me && p.square != m.to && p.type != 'k' && b.attackers(p.square, opp).length && !b.attackers(p.square, me).length && c.attackers(p.square, me).length);
  if (saved) bits.push(`defends the ${NAME[saved.type]} on ${saved.square}`);
  if (!bits.length && n < 16) {
    if ('nb'.includes(m.piece) && m.from[1] == home) bits.push(`develops the ${NAME[m.piece]}`);
    else if (m.piece == 'p' && /[cde][45]/.test(m.to)) bits.push('claims space in the centre');
  }
  if (!bits.length && m.piece == 'r' && !c.board().flat().some(p => p && p.type == 'p' && p.color == me && p.square[0] == m.to[0])) bits.push(`puts the rook on the ${m.to[0]}-file, which has none of your pawns on it`);
  if (!bits.length && m.piece == 'k') bits.push(c.board().flat().filter(p => p && !'pk'.includes(p.type)).length <= 4 ? 'brings the king into the endgame' : 'moves the king to a safer square');
  if (!bits.length && m.piece == 'p') bits.push('gains space');
  if (!bits.length) bits.push(`improves the ${NAME[m.piece]}`);
  return 'It ' + (bits.length > 1 ? bits.slice(0, -1).join(', ') + ' and ' + bits.at(-1) : bits[0]) + '.';
}
export function gameAccuracy(list) {
  if (!list.length) return null;
  const mean = list.reduce((a, b) => a + b, 0) / list.length, harm = list.length / list.reduce((a, b) => a + 1 / Math.max(1, b), 0);
  return Math.round((mean + harm) / 2 * 10) / 10;
}
/** Same position with the other side to move, for "what is the threat?". */
export function passFen(fen) {
  const c = new Chess(fen); if (c.inCheck()) return null;
  const f = fen.split(' '); f[1] = other(f[1]); f[3] = '-';
  try { return new Chess(f.join(' ')).fen(); } catch { return null; }
}
let book; export const loadBook = () => book ??= fetch(new URL('../data/opening-names.json', import.meta.url)).then(r => r.json()).catch(() => ({}));
export const bookKey = fen => fen.split(' ').slice(0, 3).join(' ');
