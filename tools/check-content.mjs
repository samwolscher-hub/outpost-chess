// Verifies every lesson and opening with chess.js rules and Stockfish. node check-content.mjs
import {createRequire} from 'module';import {Chess} from '../vendor/chess.js';import {TRACKS} from '../data/lessons.js';import {OPENINGS} from '../data/openings.js';import {win} from './themes.mjs';
const UCI=createRequire(import.meta.url)('./uci.cjs');let bad=0;const W=(...a)=>{bad++;console.log('!!',...a)};
const steps=TRACKS.flatMap(t=>t.lessons.flatMap(l=>l.steps.map((s,i)=>[l.id+'#'+i,s])));
const pos=s=>{const c=new Chess(s.fen||undefined,{skipValidation:!!s.stars});if(s.pgn)for(const m of s.pgn.split(' '))c.move(m);return c};
async function lesson([id,s],E){let c;try{c=pos(s)}catch(e){return W(id,e.message)}
 if(s.stars){for(const q of s.stars){const f=c.fen().split(' ');let ok=false,fr=[c.fen()];for(let k=0;k<4&&!ok;k++){const nx=[];for(const p of fr){const d=new Chess(p,{skipValidation:true});for(const m of d.moves({verbose:true})){const e=new Chess(p,{skipValidation:true});e.move(m);const g=e.fen().split(' ');g[1]='w';g[3]='-';nx.push(g.join(' '));if(m.to==q){ok=true;c=new Chess(g.join(' '),{skipValidation:true});break}}if(ok)break}fr=nx}if(!ok)W(id,'star unreachable',q)}return}
 const n=c.moves({verbose:true});if(s.any=='mate'){const k=n.filter(m=>m.san.endsWith('#'));if(!k.length)W(id,'no mate');return}
 if(s.any=='castle'){if(!n.some(m=>/^O-O/.test(m.san)))W(id,'no castle');return}
 if(s.play){const r=await E.go(c.fen(),{nodes:500000});const v=r.lines[0].cp*(s.side&&s.side!=c.turn()?-1:1);if(s.play=='win'&&v<400||s.play=='draw'&&v<-250)W(id,'eval',v);return}
 if(s.ask){const r=n.length?await E.go(c.fen(),{nodes:300000}):null;console.log('ask',id,s.ask[0][s.ask[1]],'| eval',r?.lines[0].cp,r?.best);return}
 for(const a of s.alt||[]){if(!n.some(m=>m.san==a))W(id,'alt illegal',a)}
 const L=s.line.split(' ');for(let i=0;i<L.length;i++){if(i%2==0){const r=await E.go(c.fen(),{nodes:250000,multipv:2});const fen=c.fen();let m;try{m=c.move(L[i])}catch{return W(id,'illegal',L[i],fen)}
   if(m.san!=L[i])W(id,'san',L[i],m.san);const a=c.isCheckmate()?9999:-(await E.go(c.fen(),{nodes:250000})).lines[0].cp;const l=win(r.lines[0].cp)-win(a);if(l>6&&!id.startsWith('check#'))W(id,L[i],'loses',l.toFixed(1),'best',r.best,r.lines[0].cp,'got',a)}
  else try{c.move(L[i])}catch{return W(id,'illegal reply',L[i],c.fen())}}
}
async function opening([o,l],E){const c=new Chess();const L=l.moves.split(' ');let r=await E.go(c.fen(),{nodes:150000});for(let i=0;i<L.length;i++){const mine=(i%2==0)==(o.side=='w');try{const m=c.move(L[i]);if(m.san!=L[i])W(o.id,l.name,'san',L[i],m.san)}catch{return W(o.id,l.name,'illegal',L[i],i+1)}const n=c.isGameOver()?{lines:[{cp:-9999}]}:await E.go(c.fen(),{nodes:150000});const d=r.lines[0].cp+n.lines[0].cp;if(d>(mine?70:150))W(o.id,l.name,'ply',i+1,L[i],'cp loss',d,'best',r.best);r=n}
 for(const k of Object.keys(l.notes)){if(+k>L.length||(k%2==1)!=(o.side=='w'))W(o.id,l.name,'note ply',k)}}
const jobs=[...steps.map(s=>E=>lesson(s,E)),...OPENINGS.flatMap(o=>o.lines.map(l=>E=>opening([o,l],E)))];
await Promise.all([0,1,2,3].map(async()=>{const E=new UCI();while(jobs.length)await jobs.shift()(E);E.quit()}));
console.log(steps.length,'steps,',OPENINGS.reduce((a,o)=>a+o.lines.length,0),'lines,',bad,'problems');
