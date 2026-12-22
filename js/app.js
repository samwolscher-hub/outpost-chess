import * as B from './board.js'; import * as S from './store.js'; import { analyst, status } from './engine.js'; import * as Ask from './ask.js';
import * as Play from './play.js'; import * as Puzzles from './puzzles.js'; import * as Learn from './learn.js'; import * as Openings from './openings.js'; import * as Review from './review.js'; import * as Progress from './progress.js'; import * as Offline from './offline.js'; import { parcel } from './home.js';
import { $, take } from './ui.js';
const NAV = [['today', 'Today', 'k'], ['play', 'Play', 'r'], ['puzzles', 'Puzzles', 'n'], ['learn', 'Learn', 'p'], ['openings', 'Openings', 'b'], ['review', 'Review', 'q']];
const VIEWS = { play: Play, puzzles: Puzzles, learn: Learn, openings: Openings, review: Review, progress: Progress };
let cur = null, name = '';
document.documentElement.dataset.board = S.P.set.theme;
$('#nav').innerHTML = NAV.map(([h, t, p]) => `<a href="#${h}"><i class="pc ${p} cw"></i>${t}</a>`).join('');
function route() {
  let [h, ...rest] = location.hash.slice(1).split('-'); const arg = rest.join('-'); if (h != 'today' && !VIEWS[h]) h = 'today'; name = h;
  cur?.unmount(); Ask.clear(); cur = h == 'today' ? Puzzles : VIEWS[h];
  document.querySelectorAll('#nav a').forEach(a => { const on = a.hash == '#' + h; on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); a.querySelector('.pc').className = `pc ${NAV.find(n => '#' + n[0] == a.hash)[2]} c${on ? 'b' : 'w'}`; });
  $('#main').classList.toggle('noboard', !!cur.noBoard?.(arg)); scrollTo(0, 0);
  if (h == 'today') { take(); Puzzles.today(parcel); } else cur.mount(arg);
  Ask.refresh(); head();
}
function head() { const n = S.streak(); $('#streak').textContent = n > 1 ? `${n}-day streak` : 'Progress'; $('#sync').textContent = S.sync.state == 'synced' ? 'Progress saved to your account' : 'Progress saved on this device'; }
addEventListener('hashchange', route);
addEventListener('keydown', e => { if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return; const k = cur?.keys?.[e.key]; if (k) { e.preventDefault(); k(); } });
const eng = () => { $('#engine').textContent = status.state == 'loading' ? `Loading Stockfish 19, ${Math.round(status.progress * 100)}%` : status.state == 'ready' ? `${status.label} is running on your device` : status.state == 'failed' ? 'Stockfish could not start in this browser' : ''; };
status.listeners.add(eng); S.onChange(head);
B.init(); route(); Ask.init(() => cur?.context?.());
analyst.boot().catch(() => {}); S.connect(); Offline.start(t => { $('#offline').textContent = t; }); Puzzles.load().catch(() => {});
new MutationObserver(() => Ask.refresh()).observe($('#panel'), { childList: true });
