const {spawn}=require('child_process');
const BIN=__dirname+'/../engine/stockfish-19-lite-single.js';
module.exports=class{
 constructor(){this.p=spawn('node',[BIN],{stdio:['pipe','pipe','ignore']});this.buf='';this.p.stdout.on('data',d=>{this.buf+=d;let i;while((i=this.buf.indexOf('\n'))>=0){const l=this.buf.slice(0,i).trim();this.buf=this.buf.slice(i+1);this.on&&this.on(l)}});this.pv=1}
 s(c){this.p.stdin.write(c+'\n')}
 go(fen,{nodes,depth,multipv=1}={}){return new Promise(r=>{const L=[];const hist=[];if(this.pv!==multipv){this.s('setoption name MultiPV value '+multipv);this.pv=multipv}
  this.on=l=>{let m;if(l.startsWith('info')&&(m=l.match(/ depth (\d+) .*?multipv (\d+) score (cp|mate) (-?\d+).*? pv (.+)/))){const v=+m[4];L[m[2]-1]={depth:+m[1],mate:m[3]=='mate'?v:null,cp:m[3]=='mate'?(v>0?10000-v*10:-10000-v*10):v,pv:m[5].split(' ')};if(m[2]=='1')hist.push([+m[1],m[5].split(' ')[0]])}
   else if(l.startsWith('bestmove')){this.on=null;r({best:l.split(' ')[1],lines:L.filter(Boolean),hist})}};
  this.s('position fen '+fen);this.s('go '+(nodes?'nodes '+nodes:'depth '+depth))})}
 quit(){this.p.kill()}
};
