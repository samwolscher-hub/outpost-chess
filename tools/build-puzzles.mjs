// Merge generated puzzles into data/puzzles.json. node build-puzzles.mjs <dir>
import fs from 'fs';const s=new Map();for(const f of fs.readdirSync(process.argv[2]).filter(f=>f.endsWith('.jsonl')))for(const l of fs.readFileSync(process.argv[2]+'/'+f,'utf8').trim().split('\n')){try{const p=JSON.parse(l);s.set(p[0].split(' ').slice(0,4).join(' '),p)}catch{}}
let i=0;const h=x=>{let h=0;for(const c of x)h=Math.imul(h,31)+c.charCodeAt(0)|0;return 's'+(h>>>0).toString(36)};const A=[...s].map(([k,p])=>[h(k),...p]);fs.writeFileSync('../data/puzzles.json','[\n'+A.map(x=>JSON.stringify(x)).join(',\n')+'\n]\n');
const t={};A.forEach(p=>p[4].split(' ').forEach(k=>t[k]=(t[k]||0)+1));console.log(A.length,t)
