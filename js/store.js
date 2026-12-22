// Progress. Kept in this browser at once, and in the page's private per-person
// database when there is one, so it follows you to other devices.
const KEY = 'chess-trainer-v1';
const day = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export { day };
const fresh = () => ({ epoch: 0, t: 0, puzzle: { r: 800, n: 0 }, play: { r: 800, n: 0 }, level: '', themes: {}, lessons: {}, lines: {}, seen: {}, days: {}, hist: {}, set: { theme: 'reef', sound: true, coach: true, evalbar: true, coords: true, elo: 800, color: 'white' } });
export let P = fresh(); export let cards = {}, games = {};
export let live = null; export const sync = { state: 'local' };
const subs = new Set(); export const onChange = f => (subs.add(f), () => subs.delete(f)); const tell = () => subs.forEach(f => f());
const cache = () => { try { localStorage.setItem(KEY, JSON.stringify({ P, cards, games, live })); } catch {} };
try { const o = JSON.parse(localStorage.getItem(KEY)); if (o) { const f = fresh(); P = { ...f, ...o.P, set: { ...f.set, ...o.P?.set } }; cards = o.cards || {}; games = o.games || {}; live = o.live || null; } } catch {}

let coll = null; const dirty = new Set(), busy = new Set(); let timer;
function later(id) { dirty.add(id); cache(); if (coll) { clearTimeout(timer); timer = setTimeout(flush, 1200); } }
const valueOf = id => id == 'profile' ? { kind: 'profile', ...P } : id.startsWith('c_') ? (cards[id] || { kind: 'gone', t: Date.now() }) : games[id];
async function flush() {
  for (const id of [...dirty]) {
    if (busy.has(id)) continue; const v = valueOf(id); if (!v) { dirty.delete(id); continue; }
    dirty.delete(id); busy.add(id);
    try { await coll.doc(id).set(JSON.parse(JSON.stringify(v))); sync.state = 'synced'; }
    catch (e) { dirty.add(id); sync.state = 'local'; console.warn('Save failed', e); }
    busy.delete(id);
  }
  if (dirty.size) { clearTimeout(timer); timer = setTimeout(flush, 15000); }
}
// Combine progress from two devices without losing either side's work.
export function merge(a, b) {
  if ((a.epoch || 0) != (b.epoch || 0)) return structuredClone((a.epoch || 0) > (b.epoch || 0) ? a : b);
  const [old, neu] = (a.t || 0) <= (b.t || 0) ? [a, b] : [b, a], f = fresh(), out = { ...f, ...old, ...neu, set: { ...f.set, ...old.set, ...neu.set } };
  const big = (x = {}, y = {}, k) => (x[k] || 0) >= (y[k] || 0) ? x : y;
  out.puzzle = big(neu.puzzle, old.puzzle, 'n'); out.play = big(neu.play, old.play, 'n'); out.level = neu.level || old.level;
  for (const [k, n] of [['themes', 'n'], ['lines', 'n'], ['lessons', 't']]) { out[k] = { ...old[k] }; for (const [i, v] of Object.entries(neu[k] || {})) out[k][i] = out[k][i] ? big(v, out[k][i], n) : v; }
  out.seen = { ...old.seen, ...neu.seen }; out.hist = { ...old.hist, ...neu.hist };
  out.days = { ...old.days }; for (const [d, v] of Object.entries(neu.days || {})) { const w = out.days[d] || {}; out.days[d] = {}; for (const k of new Set([...Object.keys(v), ...Object.keys(w)])) out.days[d][k] = Math.max(v[k] || 0, w[k] || 0); }
  return structuredClone(out);
}
export async function connect() {
  try {
    const [db, user] = await Promise.all([window.claude?.use?.('db'), window.claude?.use?.('user')]);
    const id = db && user && await user.id(); if (!id) return;
    coll = null; const c = db.collection('data/users/' + id); let first = true;
    c.onSnapshot(s => {
      if (s.metadata?.fromCache) return;
      const there = new Set(); let changed = false;
      s.docs.forEach(d => {
        const v = d.data(); there.add(d.id); if (!v || dirty.has(d.id) && !first && d.id != 'profile') return;
        if (d.id == 'profile') { const { kind, ...r } = v, before = JSON.stringify(P); const m = merge(P, r); if (JSON.stringify(m) != before) { P = m; changed = true; } if (JSON.stringify(m.days) != JSON.stringify(r.days) || (P.t || 0) > (r.t || 0)) dirty.add('profile'); }
        else if (d.id.startsWith('c_')) { if ((v.t || 0) > (cards[d.id]?.t || 0)) { if (v.kind == 'gone') delete cards[d.id]; else cards[d.id] = structuredClone(v); changed = true; } }
        else if (d.id.startsWith('g_') && !games[d.id]) { games[d.id] = structuredClone(v); changed = true; }
      });
      if (first) { first = false; coll = c; if (!there.has('profile') && P.t) dirty.add('profile'); for (const k of [...Object.keys(cards), ...Object.keys(games)]) if (!there.has(k)) dirty.add(k); sync.state = 'synced'; }
      if (dirty.size) { clearTimeout(timer); timer = setTimeout(flush, 1200); }
      if (changed) { cache(); }
      tell();
    }, e => { console.warn('Sync stopped', e); sync.state = 'local'; });
  } catch (e) { console.warn('Sync unavailable', e); }
}
addEventListener('visibilitychange', () => { if (document.hidden && coll) flush(); });

export const save = () => { P.t = Date.now(); later('profile'); tell(); };
export const setLive = g => { live = g; cache(); };
export const did = (k, n = 1) => { const d = P.days[day()] ??= {}; d[k] = (d[k] || 0) + n; };
export const today = () => P.days[day()] || {};
export function streak() { let n = 0; const d = new Date(); const on = () => Object.values(P.days[day(d)] || {}).some(v => v > 0); if (!on()) d.setDate(d.getDate() - 1); while (on()) { n++; d.setDate(d.getDate() - 1); } return n; }
/** Elo with a faster start while the rating is still a guess. */
export function rate(kind, oppRating, score) {
  const o = P[kind], e = 1 / (1 + 10 ** ((oppRating - o.r) / 400)), k = o.n < 12 ? 64 : o.n < 40 ? 36 : 22, d = Math.round(k * (score - e));
  o.r = Math.max(100, o.r + d); o.n++; (P.hist[kind + ':' + day()] = o.r); return d;
}
const STEP = [0, 1, 3, 7, 16, 35, 90];
const inDays = n => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + n); return d.getTime(); };
export function addCard(id, data) { id = 'c_' + id; if (cards[id]) return; cards[id] = { ...data, box: 0, due: inDays(1), t: Date.now() }; later(id); tell(); }
export function answerCard(id, ok) { const c = cards[id]; if (!c) return; c.box = ok ? Math.min(6, c.box + 1) : 0; c.due = ok ? inDays(STEP[c.box]) : inDays(1); c.t = Date.now(); later(id); did('review'); save(); return STEP[c.box] || 1; }
export function dropCard(id) { delete cards[id]; later(id); tell(); }
export const due = () => Object.entries(cards).filter(([, c]) => c.due <= Date.now()).sort((a, b) => a[1].due - b[1].due);
export function saveGame(g) { const id = 'g_' + g.at; games[id] = g; later(id); tell(); return id; }
/** Everything as text, to carry progress to another device or browser. */
export const backup = () => JSON.stringify({ outpost: 1, P, cards, games });
export function restore(text) {
  const o = JSON.parse(text); if (o?.outpost != 1 || typeof o.P != 'object' || !o.P?.puzzle) throw Error('not a backup');
  P = merge(P, { ...o.P, epoch: P.epoch || 0 }); P.t = Date.now();
  for (const [k, v] of Object.entries(o.cards || {})) if (k.startsWith('c_') && (v.t || 0) > (cards[k]?.t || 0)) { cards[k] = v; later(k); }
  for (const [k, v] of Object.entries(o.games || {})) if (/^g_\d+$/.test(k) && !games[k]) { games[k] = v; later(k); }
  later('profile'); tell();
}
export function resetAll() { const e = (P.epoch || 0) + 1, set = P.set; P = { ...fresh(), epoch: e, set, t: Date.now() }; Object.keys(cards).forEach(k => { delete cards[k]; later(k); }); later('profile'); tell(); }
