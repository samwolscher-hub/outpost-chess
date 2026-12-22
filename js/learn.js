import { Chess } from '../vendor/chess.js';
import { TRACKS } from '../data/lessons.js';
import * as B from './board.js'; import * as S from './store.js'; import { analyst, rival } from './engine.js'; import * as C from './coach.js';
import { $, esc, panel, actions, who, go } from './ui.js';
export const ALL = TRACKS.flatMap(t => t.lessons.map(l => ({ ...l, track: t })));
export const nextLesson = () => { const from = { club: 'tactics', rules: 'tactics' }[S.P.level]; const i = Math.max(0, ALL.findIndex(l => l.track.id == from)); return [...ALL.slice(i), ...ALL.slice(0, i)].find(l => !S.P.lessons[l.id]); };
let L = null, step = 0, c = null, at = 0, note = '', ok = false, last, stars, token = 0, moves = 0, ac, orient;
export const noBoard = arg => !ALL.some(l => l.id == arg);
export function mount(arg) { ac = new AbortController(); L = ALL.find(l => l.id == arg); token++; B.evalBar(null); if (!L) return list(); step = 0; begin(); }
export function unmount() { token++; ac?.abort(); }
export const context = () => L && c && !L.steps[step].stars ? { fen: c.fen(), role: `A lesson called "${L.name}". This step says: ${L.steps[step].t}` } : null;
function list() {
  c = null; const n = ALL.filter(l => S.P.lessons[l.id]).length, nx = nextLesson();
  panel(`<h1>Learn</h1><p>${n} of ${ALL.length} lessons done. Every lesson happens on the board.</p>${nx ? `<div><a class="btn main" href="#learn-${nx.id}">${n ? 'Continue' : 'Start'}: ${nx.name}</a></div>` : ''}
  <div class="cols">${TRACKS.map(t => `<section><h2>${t.name}</h2><p class="fine">${t.about}</p><div class="list">${t.lessons.map(l => `<a href="#learn-${l.id}"><i class="tick ${S.P.lessons[l.id] ? 'on' : ''}"></i>${l.name}${S.P.lessons[l.id] ? '<span class="sr">, done</span>' : ''}</a>`).join('')}</div></section>`).join('')}</div>`); actions({});
}
function begin() {
  token++; ac.abort(); ac = new AbortController(); const s = L.steps[step]; at = 0; note = ''; last = undefined; moves = 0; ok = false; c = new Chess(s.fen, { skipValidation: !!s.stars }); if (s.pgn) for (const m of s.pgn.split(' ')) last = c.move(m).lan;
  stars = s.stars ? [...s.stars] : null; orient = (s.side || c.turn()) == 'w' ? 'white' : 'black'; draw(); if (s.play && s.side && s.side != c.turn()) answer();
}
function draw(shapes = []) {
  const s = L.steps[step], me = s.side || c.turn(), can = !ok && !s.ask;
  B.show(c, { orient, last, side: s.play ? orient[0] : null, move: can ? move : null, shapes, stars: stars ? stars.slice(0, 1) : [] }); who();
  panel(`<div class="row spread"><a href="#learn" class="fine">All lessons</a><span class="fine">Step ${step + 1} of ${L.steps.length}</span></div><h1>${L.name}</h1><progress max="${L.steps.length}" value="${step + (ok ? 1 : 0)}" aria-label="Lesson progress"></progress>
  <p>${esc(s.t)}</p>${s.ask && !ok ? `<div class="list">${s.ask[0].map((o, i) => `<button data-act="pick" data-v="${i}">${esc(o)}</button>`).join('')}</div>` : ''}
  ${note ? `<div class="say">${note}</div>` : ''}${ok ? `<div class="say"><b class="g good">${s.play ? s.play == 'win' ? 'Won' : 'Held' : 'Right'}</b><p>${esc(s.done)}</p></div>` : ''}
  <div class="row">${ok ? (step + 1 < L.steps.length ? '<button class="main" data-act="next">Next step</button>' : `${L.theme ? `<button class="main" data-act="drill">Practise this in puzzles</button>` : ''}<button ${L.theme ? '' : 'class="main"'} data-act="after">Next lesson</button>`) : `${s.ask ? '' : '<button data-act="hint">Hint</button>'}<button data-act="again">Start again</button>`}</div>`);
  actions({ next: () => { step++; begin(); }, again: begin, after: () => { const i = ALL.findIndex(l => l.id == L.id); go(ALL[i + 1] ? 'learn-' + ALL[i + 1].id : 'learn'); }, drill: () => go('puzzles-' + L.theme), hint, pick: v => { if (+v == s.ask[1]) pass(); else { note = '<b class="g bad">Not quite</b><p>Look at the board once more and try again.</p>'; draw(); } } });
}
function pass() { ok = true; note = ''; if (step + 1 == L.steps.length) { S.P.lessons[L.id] = { t: Date.now() }; S.did('lesson'); S.save(); } B.sound('ok'); draw(); }
async function hint() {
  const s = L.steps[step]; let u; if (stars) { note = '<p>Head for the marked square. It can take more than one move.</p>'; return draw(); }
  if (s.line) { const d = new Chess(c.fen()); u = d.move(s.line.split(' ')[at]).lan; } else if (s.any) u = c.moves({ verbose: true }).find(m => fits(s.any, m)).lan; else { const my = token; u = (await analyst.search(c.fen(), { movetime: 600, signal: ac.signal }).catch(() => null))?.best; if (my != token || !u) return; }
  draw([[u.slice(0, 2), u.slice(2, 4), 'idea']]);
}
const fits = (k, m) => k == 'mate' ? m.san.endsWith('#') : m.san.startsWith('O-O');
function no(t) { B.sound('no'); note = `<b class="g bad">Try another move</b><p>${esc(t)}</p>`; draw(); }
function move(uci, m) {
  const s = L.steps[step]; note = '';
  if (stars) { const d = C.play(c, uci); B.sound(d); last = uci; const f = c.fen().split(' '); f[1] = 'w'; f[3] = '-'; c = new Chess(f.join(' '), { skipValidation: true }); if (m.to == stars[0]) stars.shift(); return stars.length ? draw() : pass(); }
  if (s.any) { if (!fits(s.any, m)) return no(s.any == 'mate' ? `${m.san} is not mate. The king still has a way out.` : 'Move the king two squares towards a rook.'); B.sound(C.play(c, uci)); last = uci; return pass(); }
  if (s.play) { B.sound(C.play(c, uci)); last = uci; moves++; if (!over()) { draw(); answer(); } return; }
  const line = s.line.split(' '), want = new Chess(c.fen()).move(line[at]);
  if (want.lan != uci && !(at == 0 && s.alt?.includes(m.san))) return no(`${m.san} is legal, but it is not the idea of this step.`);
  B.sound(C.play(c, uci)); last = uci; at++; if (at >= line.length) return pass();
  const my = token; note = '<p>Good. Keep going.</p>'; draw(); B.show(c, { last }); setTimeout(() => { if (my != token) return; const r = c.move(line[at++]); last = r.lan; B.sound(r); at >= line.length ? pass() : draw(); }, 500);
}
function over() {
  const s = L.steps[step], me = orient[0], won = c.isCheckmate() && c.turn() != me, lost = c.isCheckmate() && c.turn() == me;
  if (s.play == 'win' ? won : (!lost && (c.isDraw() || moves >= 25))) return pass(), true;
  if (c.isGameOver()) { B.sound('no'); ok = false; note = `<b class="g bad">${lost ? 'Checkmated' : c.isStalemate() ? 'Stalemate' : 'Drawn'}</b><p>${s.play == 'win' ? 'The win slipped away. Start again and take more care.' : 'It happens. Start again.'}</p>`; draw(); return true; } return false;
}
async function answer() {
  const my = token; try { const r = await rival.search(c.fen(), { movetime: 350, signal: ac.signal }); if (my != token || !r?.best) return; const m = C.play(c, r.best); last = r.best; B.sound(m); if (!over()) draw(); }
  catch { note = '<p>Stockfish did not start, so this step cannot be played. Reload the page to try again.</p>'; draw(); }
}
