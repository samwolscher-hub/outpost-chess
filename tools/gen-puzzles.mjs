// Generates puzzles from low-strength Stockfish self-play. node gen-puzzles.mjs <out.jsonl> <seconds>
import {createRequire} from 'module';import fs from 'fs';import {Chess} from '../vendor/chess.js';import {themes,win} from './themes.mjs';
const UCI=createRequire(import.meta.url)('./uci.cjs');const [out,secs]=process.argv.slice(2);const E=new UCI();const end=Date.now()+secs*1e3;
const mv=(c,u)=>c.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]});const seen=new Set();
const uniq=(L)=>{if(!L[0])return false;const a=L[0],b=L[1];if(!b)return true;if(a.mate>0)return !(b.mate>0)&&b.cp<700||(a.mate==1?b.mate!=1&&win(b.cp)<90:false);return win(a.cp)-win(b.cp)>=22};
while(Date.now()<end){
 const c=new Chess();let prev=20;const temp=40+Math.random()*130;
 for(let ply=0;ply<130&&!c.isGameOver();ply++){
  const r=await E.go(c.fen(),{nodes:9000,multipv:6});if(!r.lines.length)break;
  const top=r.lines[0].cp;
  if(ply>8&&(-prev<130&&top>=190||r.lines[0].mate>0&&r.lines[0].mate<5&&-prev<9000)&&uniq(r.lines)){await tryPuzzle(c)}
  if(Math.abs(top)>900&&Math.random()<.06)break;
  const w=r.lines.map(l=>Math.exp((l.cp-top)/temp));let x=Math.random()*w.reduce((a,b)=>a+b),i=0;while((x-=w[i])>0&&i<w.length-1)i++;
  let u=r.lines[i].pv[0];if(Math.random()<.05){const m=c.moves({verbose:true});u=m[Math.random()*m.length|0].lan}
  const chosen=r.lines.find(l=>l.pv[0]==u);prev=chosen?chosen.cp:top-150;c._pre=c.fen();c._last=u;mv(c,u);prev=prev;
 }}
E.quit();
async function tryPuzzle(c){
 const fen=c.fen(),pre=c._pre,last=c._last;if(seen.has(fen))return;seen.add(fen);
 const d=new Chess(fen),sol=[];let mate=false,found=0;
 for(let k=0;k<5;k++){
  const r=await E.go(d.fen(),{nodes:350000,multipv:2});const a=r.lines[0];if(!a)break;
  if(a.cp<180&&!sol.length)return;if(!uniq(r.lines)||a.cp<150){if(mate)return;break}
  if(k==0){mate=a.mate>0;if(mate&&a.mate>5)return;let f=r.hist.findIndex(h=>h[1]==a.pv[0]);for(let j=r.hist.length-1;j>=0&&r.hist[j][1]==a.pv[0];j--)f=j;found=r.hist[f]?.[0]||1}
  sol.push(a.pv[0]);mv(d,a.pv[0]);if(d.isGameOver())break;
  const o=await E.go(d.fen(),{nodes:150000});if(!o.lines[0])break;sol.push(o.best);mv(d,o.best)}
 if(sol.length%2==0)sol.pop();if(!sol.length||(mate&&!isMate(fen,sol)))return;
 const t=themes(Chess,fen,sol,mate),n=(sol.length+1)/2;
 const c0=new Chess(fen),f=mv(c0,sol[0]);const prevC=new Chess(pre),pm=mv(prevC,last);
 if(!mate&&n==1&&pm.captured&&f.to==pm.to)return; // plain recapture
 if(!mate&&n==1&&!f.captured&&!t.includes('fork')&&!t.includes('promotion')&&!t.includes('pin')&&!t.includes('skewer'))return;
 if(!mate&&n==1&&t.includes('hangingPiece')&&Math.random()<.8)return;
 let R=620+(n-1)*260+found*42;if(!f.captured&&!f.san.includes('+')&&!f.san.includes('#')){R+=230;t.push('quietMove')}if(t.includes('sacrifice'))R+=220;if(t.includes('hangingPiece'))R-=180;if(mate&&n==1)R-=170;
 R+=Math.min(200,(c0.moves().length+new Chess(fen).moves().length)*2-60);
 R=Math.max(400,Math.min(2500,Math.round(R)));
 fs.appendFileSync(out,JSON.stringify([pre,[last,...sol].join(' '),R,t.join(' ')])+'\n');
}
function isMate(fen,sol){const d=new Chess(fen);sol.forEach(u=>mv(d,u));return d.isCheckmate()}
