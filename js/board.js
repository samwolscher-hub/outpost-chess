// The one board on the page, plus move input by click, drag and typing.
import { Chessground } from '../vendor/chessground.js';
import { Chess } from '../vendor/chess.js';
import { P } from './store.js';
const long = c => c == 'w' ? 'white' : 'black';
const $ = s => document.querySelector(s);
export const tone = { good: 'green', bad: 'red', idea: 'blue', soft: 'paleBlue' };
let cg, onMove = null, chess = null, ctx;
export function init() {
  cg = Chessground($('#board'), {
    animation: { duration: matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : 180 }, highlight: { lastMove: true, check: true }, premovable: { enabled: false }, movable: { free: false, showDests: true },
    drawable: { enabled: true, brushes: { green: { key: 'g', color: '#1f9d6b', opacity: 1, lineWidth: 10 }, red: { key: 'r', color: '#d6402b', opacity: 1, lineWidth: 10 }, blue: { key: 'b', color: '#ff7a2f', opacity: 1, lineWidth: 10 }, yellow: { key: 'y', color: '#e8b500', opacity: 1, lineWidth: 10 }, paleBlue: { key: 'pb', color: '#ff7a2f', opacity: .45, lineWidth: 9 }, paleGreen: { key: 'pg', color: '#1f9d6b', opacity: .45, lineWidth: 9 } } } });
  new ResizeObserver(() => cg.redrawAll()).observe($('#board'));
  $('#typed').addEventListener('submit', e => {
    e.preventDefault(); const i = $('#san'), v = i.value.trim(); if (!v || !onMove || !chess) return;
    let m = null; try { m = new Chess(chess.fen(), { skipValidation: true }).move(v); } catch { try { m = new Chess(chess.fen(), { skipValidation: true }).move({ from: v.slice(0, 2), to: v.slice(2, 4), promotion: v[4] }); } catch {} }
    if (!m) { say(`${v} is not a legal move here.`); i.select(); return; }
    i.value = ''; onMove(m.lan, m);
  });
}
export const say = t => { $('#live').textContent = t; };
const dests = c => { const d = new Map(); for (const m of c.moves({ verbose: true })) d.set(m.from, [...(d.get(m.from) || []), m.to]); return d; };
/** Show a position. move: callback for the viewer's move, or null for a board that only displays. */
export function show(c, { move = null, side = null, orient, last, shapes = [], stars = [] } = {}) {
  chess = c; onMove = move; const t = c.turn(), can = move && (!side || side == t);
  closePromo();
  cg.set({
    fen: c.fen(), turnColor: long(t), check: c.inCheck() ? long(t) : false, lastMove: last ? [last.slice(0, 2), last.slice(2, 4)] : undefined, coordinates: P.set.coords,
    ...(orient ? { orientation: orient } : {}), viewOnly: false,
    movable: { color: can ? long(t) : undefined, dests: can ? dests(c) : new Map(), events: { after: (a, b) => tryMove(a, b) } } });
  if (!last) cg.set({ lastMove: undefined });
  draw(shapes, stars);
  $('#typed').hidden = !can;
}
const STAR = '<circle cx="50" cy="50" r="30" fill="none" stroke="#ff7a2f" stroke-width="9"/><circle cx="50" cy="50" r="11" fill="#ff7a2f"/>';
export function draw(shapes = [], stars = []) { cg.setAutoShapes([...shapes.map(s => Array.isArray(s) ? { orig: s[0], dest: s[1] || undefined, brush: tone[s[2]] || s[2] || 'blue' } : s), ...stars.map(s => ({ orig: s, customSvg: { html: STAR } }))]); }
export const orient = c => cg.set({ orientation: c }); export const flip = () => cg.toggleOrientation(); export const facing = () => cg.state.orientation;
export const badge = (sq, sign, color) => cg.setAutoShapes([...cg.state.drawable.autoShapes, { orig: sq, customSvg: { html: `<g transform="translate(66 -10)"><circle cx="22" cy="22" r="22" fill="${color}"/><text x="22" y="31" font-size="26" font-weight="700" font-family="sans-serif" text-anchor="middle" fill="#fff">${sign}</text></g>` } }]);
function tryMove(from, to) {
  const p = chess.get(from);
  if (p?.type == 'p' && /[18]/.test(to[1])) return askPromo(from, to, p.color);
  const m = new Chess(chess.fen(), { skipValidation: true }).move({ from, to }); onMove?.(m.lan, m);
}
function closePromo() { $('#promo').hidden = true; }
function askPromo(from, to, color) {
  const box = $('#promo'), f = 'abcdefgh'.indexOf(to[0]), white = facing() == 'white';
  box.innerHTML = 'qrbn'.split('').map(t => `<button data-t="${t}" aria-label="Promote to ${{ q: 'queen', r: 'rook', b: 'bishop', n: 'knight' }[t]}"><span class="pc ${t} c${color}"></span></button>`).join('');
  box.style.left = (white ? f : 7 - f) * 12.5 + '%'; const top = (to[1] == '8') == white; box.style.top = top ? 0 : 'auto'; box.style.bottom = top ? 'auto' : 0;
  box.hidden = false; box.querySelector('button').focus();
  const fen = chess.fen(), cb = onMove;
  box.onclick = e => { const b = e.target.closest('button'); if (!b) return; box.hidden = true; const m = new Chess(fen, { skipValidation: true }).move({ from, to, promotion: b.dataset.t }); cb?.(m.lan, m); };
  box.onkeydown = e => { if (e.key == 'Escape') { box.hidden = true; cg.set({ fen, turnColor: long(color), movable: { color: long(color), dests: dests(chess) } }); } };
}
/** Evaluation bar. cp from White's side; null hides it. */
export function evalBar(cp, text) {
  const b = $('#eval'); b.classList.toggle('off', cp == null || !P.set.evalbar); if (cp == null) return;
  const w = 50 + 50 * (2 / (1 + Math.exp(-.0036 * cp)) - 1), pct = Math.max(3, Math.min(97, w));
  b.style.setProperty('--w', pct + '%'); b.classList.toggle('flip', facing() == 'black'); b.querySelector('span').textContent = text || ''; b.classList.toggle('neg', cp < 0);
  b.setAttribute('aria-label', 'Evaluation ' + text);
}
export function sound(m) {
  if (!P.set.sound) return;
  try {
    ctx ??= new AudioContext(); if (ctx.state == 'suspended') ctx.resume();
    const hit = (f, v, d, at = 0) => { const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at; o.type = 'triangle'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * .45, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + d); };
    if (m == 'ok') { hit(523, .12, .14); hit(784, .12, .2, .09); return; } if (m == 'no') { hit(170, .2, .22); return; }
    hit(m?.captured ? 300 : 210, .32, .07); if (m?.captured) hit(150, .25, .1, .025); if (m?.san?.includes('+')) hit(620, .1, .16, .05);
  } catch {}
}
