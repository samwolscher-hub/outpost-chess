// Ask Claude about the position. Claude gets Stockfish's lines and can call the engine itself.
import { Chess } from '../vendor/chess.js'; import { analyst } from './engine.js'; import * as C from './coach.js'; import { $ } from './ui.js'; import * as S from './store.js';
let sample = null, getCtx = () => null, chat = [], key = '', ac = null;
export async function init(ctx) { getCtx = ctx; try { sample = await window.claude?.use?.('sample'); } catch {} refresh(); $('#askform').onsubmit = e => { e.preventDefault(); const q = $('#q').value.trim(); if (q) ask(q); }; }
export function refresh() { $('#ask').hidden = !sample || !getCtx(); }
export function clear() { chat = []; key = ''; ac?.abort(); ac = null; $('#chat').replaceChildren(); $('#askform button').disabled = false; }
const add = (t, cls = '') => { const p = document.createElement('p'); p.className = cls; p.textContent = t; $('#chat').append(p); return p; };
const study = async fen => { const c = new Chess(fen); if (c.isGameOver()) return c.isCheckmate() ? 'Checkmate.' : 'Drawn.'; const r = await analyst.search(fen, { movetime: 900, multipv: 3 }); return r.lines.map(l => `${C.scoreText(l, c.turn())}: ${C.sanLine(fen, l.pv, 8)}`).join('\n'); };
async function ask(q) {
  const x = getCtx(); if (!x) return; if (key != x.fen) { chat = []; key = x.fen; } ac?.abort(); const my = ac = new AbortController(); $('#q').value = ''; add(q, 'me'); const out = add('Checking with Stockfish'), btn = $('#askform button'); btn.disabled = true;
  try {
    const eng = await study(x.fen); if (my.signal.aborted) return;
    const intro = `You are a friendly, precise chess coach. The learner's rating is about ${S.P.play.r}. Answer in at most 120 words of plain text without markdown, at that level. Name squares and pieces concretely and explain ideas, not only variations. Base every claim about moves on the Stockfish output or on the analyse tool; never invent a line.\n\nPosition (FEN): ${x.fen}\nBoard:\n${new Chess(x.fen).ascii()}\nSide to move: ${x.fen.split(' ')[1] == 'w' ? 'White' : 'Black'}\n${x.last ? `Move just played: ${x.last}\n` : ''}${x.role ? `Situation: ${x.role}\n` : ''}${x.notes?.length ? `Trainer's notes on it: ${x.notes.join(' ')}\n` : ''}Stockfish 19, scores from White's side:\n${eng}`;
    const msgs = [...chat, { role: 'user', content: `${intro}\n\nQuestion: ${q}` }];
    const r = await sample(msgs, { signal: my.signal, onText: ({ text }) => { out.textContent = text; }, tools: [{ name: 'analyse', description: 'Play moves from the current position and get Stockfish\'s three best lines afterwards. Use it to check any move not in the lines given.', inputSchema: { type: 'object', properties: { moves: { type: 'array', items: { type: 'string' }, description: 'Moves in SAN, in order, starting with the side to move' } }, required: ['moves'] }, execute: async ({ moves }) => { const c = new Chess(x.fen); for (const m of moves.slice(0, 20)) c.move(m); return study(c.fen()); } }] });
    out.textContent = r.text; chat.push({ role: 'user', content: q }, { role: 'assistant', content: r.text }); chat = chat.slice(-6);
  } catch (e) { if (my.signal.aborted) return; out.textContent = e.code == 'rate_limited' ? 'You have reached your Claude limit for now. Try again later.' : e.code == 'not_granted' ? 'Claude was not given permission, so questions are off for this visit.' : 'Claude could not answer that. Please try again.'; if (e.code == 'not_granted') { $('#askform').hidden = true; } console.warn(e); }
  finally { if (ac == my) btn.disabled = false; }
}
