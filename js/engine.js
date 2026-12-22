// Stockfish 19 in Web Workers, spoken to over UCI. One worker plays, one analyses.
const DIR = new URL('../engine/', import.meta.url).href, NAME = 'stockfish-19-lite-single';
let files; // engine bytes, downloaded once and shared by both workers
export const status = { state: 'idle', progress: 0, label: '', listeners: new Set() };
const say = (state, progress, label) => { Object.assign(status, { state, progress, label }); status.listeners.forEach(f => f(status)); };

async function download() {
  say('loading', 0, 'Loading Stockfish 19');
  const [js, res] = await Promise.all([
    fetch(DIR + NAME + '.js').then(r => { if (!r.ok) throw Error('engine js ' + r.status); return r.text(); }),
    fetch(DIR + NAME + '.wasm')]);
  if (!res.ok) throw Error('engine wasm ' + res.status);
  const total = 1845971, reader = res.body.getReader(), parts = [];
  let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value); got += value.length;
    say('loading', Math.min(1, got / total), 'Loading Stockfish 19');
  }
  return { js, wasm: await new Blob(parts).arrayBuffer() };
}

// The engine script fetches its own .wasm. Inside a blob worker it has no address
// to fetch from, so hand it the bytes that were already downloaded.
const SHIM = `{const w=new Promise(r=>self.addEventListener('message',function f(e){if(e.data&&e.data.wasm){e.stopImmediatePropagation();self.removeEventListener('message',f);r(e.data.wasm)}}));
self.fetch=()=>w.then(b=>new Response(b,{headers:{'Content-Type':'application/wasm'}}))}\n`;

async function spawn() {
  const attempts = [
    async () => {
      files ??= download();
      const { js, wasm } = await files;
      const w = new Worker(URL.createObjectURL(new Blob([SHIM + js], { type: 'text/javascript' })));
      w.postMessage({ wasm });
      return w;
    },
    async () => new Worker(DIR + NAME + '.js'),
    // Last resort where WebAssembly is blocked: the plain JavaScript build, slower but complete.
    async () => new Worker(URL.createObjectURL(new Blob(["importScripts('https://cdn.jsdelivr.net/npm/stockfish@19.0.2/bin/stockfish-19-asm.js')"], { type: 'text/javascript' }))),
  ];
  let last;
  for (const [i, make] of attempts.entries()) {
    let w;
    try {
      w = await make();
      await new Promise((ok, no) => {
        const t = setTimeout(() => no(Error('engine did not answer')), i == 2 ? 40000 : 15000);
        w.onmessage = e => { if (String(e.data).includes('uciok')) { clearTimeout(t); ok(); } };
        w.onerror = e => { clearTimeout(t); no(Error(e.message || 'engine failed to start')); };
        w.postMessage('uci');
      });
      say('ready', 1, i == 2 ? 'Stockfish 19 (compatibility build)' : 'Stockfish 19');
      return w;
    } catch (e) { last = e; w?.terminate(); console.warn('Engine start, attempt', i + 1, e); }
  }
  say('failed', 0, 'Stockfish could not start');
  throw last;
}

export class Engine {
  constructor() { this.queue = Promise.resolve(); this.opts = {}; this.ids = 0; this.live = null; }
  boot() { return this.ready ??= spawn().then(w => { this.w = w; w.onmessage = e => this.hear?.(String(e.data)); w.onerror = e => this.fail?.(e); this.w.postMessage('setoption name UCI_ShowWDL value true'); }).catch(e => { this.ready = null; throw e; }); }
  set(name, value) { if (this.opts[name] !== value) { this.opts[name] = value; this.w.postMessage(`setoption name ${name} value ${value}`); } }
  /** Search a position. Resolves {best, lines:[{cp, mate, depth, pv, wdl}]}, scores from the side to move. Null if cancelled. */
  search(fen, { depth, movetime, nodes, multipv = 1, elo = 0, skill = 20, onInfo, signal } = {}) {
    const job = async () => {
      if (signal?.aborted) return null;
      await this.boot();
      if (signal?.aborted) return null;
      this.set('MultiPV', multipv); this.set('Skill Level', skill);
      this.set('UCI_LimitStrength', !!elo); if (elo) this.set('UCI_Elo', elo);
      return new Promise((resolve, reject) => {
        const lines = []; let lastTell = 0;
        const stop = () => this.w.postMessage('stop');
        signal?.addEventListener('abort', stop, { once: true });
        const end = v => { this.hear = this.fail = null; signal?.removeEventListener('abort', stop); resolve(v); };
        this.fail = reject;
        this.hear = l => {
          if (l.startsWith('bestmove')) { const b = l.split(' ')[1]; return end(signal?.aborted ? null : { best: b == '(none)' ? null : b, lines: lines.filter(Boolean) }); }
          const p = parse(l); if (!p) return;
          lines[p.i] = p;
          if (onInfo && !signal?.aborted && p.i == 0 && performance.now() - lastTell > 90) { lastTell = performance.now(); onInfo(lines.filter(Boolean)); }
        };
        this.w.postMessage('position fen ' + fen);
        this.w.postMessage('go' + (depth ? ' depth ' + depth : '') + (movetime ? ' movetime ' + movetime : '') + (nodes ? ' nodes ' + nodes : ''));
      });
    };
    const p = this.queue.then(job, job);
    this.queue = p.catch(() => {});
    return p;
  }
}
function parse(l) {
  if (!l.startsWith('info') || l.includes('bound')) return null;
  const m = l.match(/ depth (\d+) .*?multipv (\d+) score (cp|mate) (-?\d+)(?: wdl (\d+) (\d+) (\d+))?.*? pv (.+)/);
  if (!m) return null;
  const v = +m[4], mate = m[3] == 'mate' ? v : null;
  return { i: m[2] - 1, depth: +m[1], mate, cp: mate === null ? v : mate > 0 ? 10000 - mate * 10 : -10000 - mate * 10, wdl: m[5] ? [+m[5], +m[6], +m[7]] : null, pv: m[8].trim().split(' ') };
}
export const analyst = new Engine(), rival = new Engine();

// Opponents. Stockfish's own rating limiter stops at 1320, so weaker ones pick
// from a shallow list of candidate moves with a chance that grows with error.
export const LEVELS = [
  { elo: 400, name: 'Pebble', note: 'Misses most threats' }, { elo: 600, name: 'Fern', note: 'Takes what is free, sometimes' },
  { elo: 800, name: 'Otter', note: 'Knows the moves, forgets your plan' }, { elo: 1000, name: 'Marlow', note: 'Punishes loose pieces' },
  { elo: 1200, name: 'Juniper', note: 'Sees simple tactics' }, { elo: 1400, name: 'Ansel', note: 'Steady club beginner' },
  { elo: 1600, name: 'Petra', note: 'Solid club player' }, { elo: 1800, name: 'Corvin', note: 'Strong club player' },
  { elo: 2000, name: 'Isolde', note: 'Expert' }, { elo: 2300, name: 'Magda', note: 'Master strength' },
  { elo: 2700, name: 'Tarrow', note: 'Grandmaster strength' }, { elo: 3190, name: 'Stockfish', note: 'Full strength, no limits' }];
const WEAK = { 400: [330, 2, .24], 600: [230, 3, .15], 800: [150, 4, .09], 1000: [95, 5, .045], 1200: [55, 7, .015] };
export async function rivalMove(chess, elo, signal) {
  const fen = chess.fen();
  if (WEAK[elo]) {
    const [temp, depth, slip] = WEAK[elo], r = await rival.search(fen, { depth, multipv: 20, signal });
    if (!r?.best) return r?.best ?? null;
    if (Math.random() < slip) { const m = chess.moves({ verbose: true }); return m[Math.random() * m.length | 0].lan; }
    if (r.lines[0].mate == 1 && Math.random() < elo / 1300) return r.best;
    const w = r.lines.map(l => Math.exp((l.cp - r.lines[0].cp) / temp)); let x = Math.random() * w.reduce((a, b) => a + b), i = 0;
    while ((x -= w[i]) > 0 && i < w.length - 1) i++;
    return r.lines[i].pv[0];
  }
  const r = await rival.search(fen, elo >= 3190 ? { movetime: 900, signal } : { movetime: 450, elo, signal });
  return r?.best ?? null;
}
