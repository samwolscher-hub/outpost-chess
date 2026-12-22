const V={p:1,n:3,b:3,r:5,q:9,k:100};
export const win=cp=>50+50*(2/(1+Math.exp(-0.00368208*cp))-1);
const mat=(c,s)=>c.board().flat().reduce((a,p)=>p&&p.type!='k'?a+(p.color==s?1:-1)*V[p.type]:a,0);
// Tag a solution (array of uci, solver first) from a position
export function themes(Chess,fen,sol,mate){
 const c=new Chess(fen),me=c.turn(),T=new Set();const start=mat(c,me);let low=start;
 const n=c.board().flat().filter(p=>p&&p.type!='p'&&p.type!='k').length;
 T.add(n<=6?'endgame':(+fen.split(' ')[5]<=12?'opening':'middlegame'));
 sol.forEach((u,i)=>{
  const mv=c.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]});
  if(i%2)return void(low=Math.min(low,mat(c,me)));
  if(mv.promotion)T.add('promotion');
  if(mv.isEnPassant())T.add('enPassant');
  const opp=me=='w'?'b':'w';
  // fork
  const tg=[];for(const r of c.board())for(const p of r)if(p&&p.color==opp&&c.attackers(p.square,me).includes(mv.to)){const def=c.attackers(p.square,opp).length;if(p.type=='k'||V[p.type]>V[mv.piece]||(!def&&p.type!='p'))tg.push(p)}
  if(tg.length>1&&!c.isCheckmate())T.add('fork');
  if(c.inCheck()){const k=c.findPiece({type:'k',color:opp})[0];const a=c.attackers(k,me);if(a.length>1)T.add('doubleCheck');if(!a.includes(mv.to))T.add('discoveredAttack')}
  if(i==0&&mv.captured&&!new Chess(fen).attackers(mv.to,opp).length&&!T.has('promotion'))T.add('hangingPiece');
  if(c.isCheckmate()){const k=c.findPiece({type:'k',color:opp})[0],home=opp=='w'?'1':'8';
   if(k[1]==home&&'rq'.includes(mv.piece)&&mv.to[1]==home)T.add('backRankMate');
   if(mv.piece=='n'){T.add('knightMate')}}
 });
 if(low<=start-2)T.add('sacrifice');
 if(mate){T.add('mate');T.add('mateIn'+Math.ceil(sol.length/2))}
 // pin / skewer on the first move, slider lines
 {const d=new Chess(fen);const u=sol[0];const mv=d.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]});
  if('brq'.includes(mv.promotion||mv.piece)){const p=mv.promotion||mv.piece,dirs=[...(p!='b'?[[1,0],[-1,0],[0,1],[0,-1]]:[]),...(p!='r'?[[1,1],[1,-1],[-1,1],[-1,-1]]:[])];
   for(const [dx,dy] of dirs){let x=mv.to.charCodeAt(0)-97,y=+mv.to[1]-1,hit=[];for(;;){x+=dx;y+=dy;if(x<0||y<0||x>7||y>7)break;const q=d.get('abcdefgh'[x]+(y+1));if(q){hit.push(q);if(hit.length==2||q.color==me)break}}
    if(hit.length==2&&hit.every(h=>h.color!=me)&&!d.isCheckmate()){if(hit[1].type=='k'&&hit[0].type!='p')T.add('pin');else if((hit[0].type=='k'||V[hit[0].type]>V[hit[1].type])&&V[hit[1].type]>=3)T.add('skewer')}}}}
 return [...T];
}
