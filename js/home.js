import * as S from './store.js'; import * as Pz from './puzzles.js'; import { nextLesson } from './learn.js'; import { dueLines } from './openings.js';
import { $, esc, panel, actions, go } from './ui.js';
const LV = { new: ['I am new to chess', 'Learn the moves first', 500], rules: ['I know the rules', 'Casual games, few plans', 800], club: ['I play regularly', 'Club or online, about 1200 and up', 1300] };
export function plan() {
  const t = S.today(), n = S.due().length, l = nextLesson(), d = dueLines().length, done = Math.min(10, t.puzzle || 0);
  const items = [n || t.review ? [`Second chances`, n ? `${n} saved ${n == 1 ? 'mistake' : 'mistakes'} to put right` : 'All done for today', 'puzzles-review', !n] : null, ['Solve 10 puzzles', `${done} of 10`, 'puzzles', done >= 10],
    l || t.lesson ? ['Take a lesson', t.lesson && !l ? 'Done' : l.name, l ? 'learn-' + l.id : 'learn', t.lesson > 0] : null, ['Opening line', d ? `${d} to repeat` : 'Learn or repeat one line', d ? 'openings-' + dueLines()[0].o.id : 'openings', t.line > 0 && !d], ['Play a game', 'Then review it', 'play', t.game > 0]].filter(Boolean);
  const s = S.streak();
  return `<div class="row spread"><h1>${s > 1 ? `Day ${s} in a row` : 'Today’s training'}</h1></div>
  ${S.P.level ? '' : `<div class="say"><b class="g">Where are you starting from?</b><div class="list">${Object.entries(LV).map(([k, v]) => `<button data-act="level" data-v="${k}"><span>${v[0]}<small>${v[1]}</small></span></button>`).join('')}</div></div>`}
  <div class="list">${items.map(([a, b, h, ok]) => `<a href="#${h}"><i class="tick ${ok ? 'on' : ''}"></i><span>${a}<small>${esc(b)}</small></span></a>`).join('')}</div>`;
}
const acts = { level: v => { S.P.level = v; if (!S.P.puzzle.n) S.P.puzzle.r = LV[v][2]; if (!S.P.play.n) { S.P.play.r = LV[v][2]; S.P.set.elo = { new: 400, rules: 800, club: 1200 }[v]; } S.save(); go(v == 'new' ? 'learn-rook' : 'today'); } };
export const parcel = () => ({ plan: plan(), acts });
