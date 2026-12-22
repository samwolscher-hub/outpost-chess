export const $ = (s, r = document) => r.querySelector(s);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const panel = html => { $('#panel').innerHTML = html; };
/** Route clicks on [data-act] inside the panel to the current view. */
let acts = {}; export const actions = a => { acts = a; };
document.addEventListener('click', e => { const b = e.target.closest('#panel [data-act]'); if (b && !b.disabled) acts[b.dataset.act]?.(b.dataset.v, b); });
export const go = h => { if (location.hash == '#' + h) dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = h; };
/** Hand a value to the next view without putting it in the address. */
let parcel = null; export const send = (h, v) => { parcel = v; go(h); }; export const take = () => { const v = parcel; parcel = null; return v; };
export const side = c => c == 'w' ? 'White' : 'Black';
export const cap = s => s[0].toUpperCase() + s.slice(1);
export function who(top, bottom) { $('#who-top').innerHTML = top || ''; $('#who-bot').innerHTML = bottom || ''; }
export function captured(chess, color) { // pieces taken by this colour
  const left = {}; chess.board().flat().forEach(p => { if (p && p.color != color) left[p.type] = (left[p.type] || 0) + 1; }); const opp = color == 'w' ? 'b' : 'w';
  return `<span class="cap">${[['q', 1], ['r', 2], ['b', 2], ['n', 2], ['p', 8]].map(([t, n]) => `<i class="pc ${t} c${opp}"></i>`.repeat(Math.max(0, n - (left[t] || 0)))).join('')}</span>`;
}
export function moveTable(moves, grades, at, GR, first = 0) {
  let h = '', n = Math.floor(first / 2) + 1; const cell = i => { const g = GR[grades[i]?.grade]; return `<button data-act="goto" data-v="${i}" ${i == at ? 'aria-current="true"' : ''}>${esc(moves[i])}${g?.sign ? `<b class="${g.tone}">${g.sign}</b>` : ''}</button>`; };
  for (let i = -(first % 2); i < moves.length; i += 2) { h += `<span>${n++}.</span>${i < 0 ? '<span>…</span>' : cell(i)}${i + 1 < moves.length ? cell(i + 1) : '<span></span>'}`; }
  return `<div class="moves" id="moves">${h}</div>`;
}
export const showCurrent = () => { const m = $('#moves'), c = m?.querySelector('[aria-current]'); if (m) m.scrollTop = c ? c.offsetTop - m.offsetTop - m.clientHeight / 2 : m.scrollHeight; };
