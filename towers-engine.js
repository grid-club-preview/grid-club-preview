/* Towers: deterministic falling-letter engine. */
(function(root){'use strict';
const W=6,H=13,MAX_POWERS=6,LETTERS=['G','R','I','D','D','I'],COLORS=['#8954bb','#a83249','#168d87','#d2a33f','#858991','#426fb7'];
const empty=()=>Array.from({length:H},()=>Array(W).fill(null));
const valid=(r,c)=>r>=0&&r<H&&c>=0&&c<W;
const tile=(kind,charged=false,spin=false)=>({kind,charged:!!charged,spin:!!charged&&!!spin});
const snapshot=board=>board.map(row=>row.map(v=>v?{...v}:null));
function random(s){s.seed=(Math.imul(s.seed,1664525)+1013904223)>>>0;return s.seed/4294967296;}
function piece(s){return Array.from({length:3},()=>{const kind=Math.floor(random(s)*6),roll=random(s);return tile(kind,roll<.07,roll<.035);});}
function pushPower(s,p){s.vault.push(p);if(s.vault.length>MAX_POWERS)s.vault.shift();}
function matches(board){
 const cells=new Set(),wordCells=new Set(),seen=new Set();let words=0;
 for(let r=0;r<H;r++)for(let c=0;c<W;c++){
  if(!board[r][c])continue;
  if(LETTERS[board[r][c].kind]==='G')for(const [dr,dc] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){
   const coords=Array.from({length:6},(_,i)=>[r+dr*i,c+dc*i]);
   if(coords.every(([y,x],i)=>valid(y,x)&&board[y][x]&&LETTERS[board[y][x].kind]==='GRIDDI'[i])){words++;for(const [y,x] of coords){cells.add(y*W+x);wordCells.add(y*W+x);}}
  }
  const k=r*W+c;if(seen.has(k))continue;const group=[[r,c]],kind=board[r][c].kind;seen.add(k);
  for(let i=0;i<group.length;i++){const [y,x]=group[i];for(const [dy,dx] of [[1,0],[-1,0],[0,1],[0,-1]]){const nr=y+dy,nc=x+dx,nk=nr*W+nc;if(valid(nr,nc)&&!seen.has(nk)&&board[nr][nc]?.kind===kind){seen.add(nk);group.push([nr,nc]);}}}
  if(group.length>=6)for(const [y,x] of group)cells.add(y*W+x);
 }
 return {cells:[...cells].sort((a,b)=>a-b),wordCells:[...wordCells],words};
}
function gravity(board){const moves=[];for(let c=0;c<W;c++){let target=H-1;for(let r=H-1;r>=0;r--)if(board[r][c]){const v=board[r][c];board[r][c]=null;board[target][c]=v;if(target!==r)moves.push({from:r*W+c,to:target*W+c,rows:target-r});target--;}while(target>=0)board[target--][c]=null;}return moves;}
function resolve(s){
 const waves=[];while(true){const m=matches(s.board);if(!m.cells.length)break;
  const before=snapshot(s.board);
  for(const i of m.cells){const r=Math.floor(i/W),c=i%W,v=s.board[r][c];if(v.charged)pushPower(s,{type:'electric',kind:v.kind});s.board[r][c]=null;}
  for(let n=0;n<m.words;n++)pushPower(s,{type:'griddi'});
  const depth=waves.length+1;s.score+=(m.cells.length*10+m.words*100)*depth;s.words+=m.words;s.cleared+=m.cells.length;
  const moves=gravity(s.board);waves.push({count:m.cells.length,words:m.words,cells:m.cells,wordCells:m.wordCells,before,after:snapshot(s.board),moves});
 }s.waves=waves;return waves;
}
function fits(s,col,row){return col>=0&&col<W&&row+2<H&&[0,1,2].every(i=>row+i<0||!s.board[row+i][col]);}
function spawn(s){s.active={col:2,row:-3,tiles:s.next};s.next=piece(s);}
function create(seed=Date.now()){const s={seed:seed>>>0,board:empty(),vault:[],score:0,words:0,cleared:0,placed:0,waves:[],status:'playing',active:null,next:null};s.next=piece(s);spawn(s);return s;}
function move(s,dx){if(s.status!=='playing'||![-1,1].includes(dx)||!fits(s,s.active.col+dx,s.active.row))return false;s.active.col+=dx;return true;}
function rotate(s){if(s.status!=='playing')return false;s.active.tiles.push(s.active.tiles.shift());return true;}
function lock(s){const a=s.active;if(a.row<0){s.status='over';s.active=null;return false;}a.tiles.forEach((v,i)=>s.board[a.row+i][a.col]=v);s.placed++;resolve(s);spawn(s);return true;}
function step(s){if(s.status!=='playing')return false;if(fits(s,s.active.col,s.active.row+1)){s.active.row++;return true;}return lock(s);}
function drop(s){if(s.status!=='playing')return false;while(fits(s,s.active.col,s.active.row+1))s.active.row++;return lock(s);}
function landing(s){if(!s.active)return -3;let row=s.active.row;while(fits(s,s.active.col,row+1))row++;return row;}
function canPower(s){if(s.status!=='playing'||!s.vault.length)return false;const p=s.vault.at(-1);return p.type==='griddi'?s.board[H-1].some(Boolean):s.board.flat().filter(v=>v&&v.kind!==p.kind).length>=3;}
function usePower(s){if(!canPower(s))return false;const p=s.vault.pop();let powerWave=null;if(p.type==='griddi'){const before=snapshot(s.board),cells=[];let n=0;for(let c=0;c<W;c++)if(s.board[H-1][c]){s.board[H-1][c]=null;n++;cells.push((H-1)*W+c);}s.score+=10*n;s.cleared+=n;const moves=gravity(s.board);powerWave={count:n,words:0,power:true,cells,wordCells:cells,before,after:snapshot(s.board),moves};}else{const candidates=[];for(let r=0;r<H;r++)for(let c=0;c<W;c++)if(s.board[r][c]&&s.board[r][c].kind!==p.kind)candidates.push([r,c]);for(let i=0;i<3;i++){const [r,c]=candidates.splice(Math.floor(random(s)*candidates.length),1)[0];s.board[r][c].kind=p.kind;}}
 resolve(s);if(powerWave)s.waves.unshift(powerWave);return true;}
const api=Object.freeze({W,H,LETTERS:Object.freeze(LETTERS),COLORS:Object.freeze(COLORS),MAX_POWERS,empty,tile,create,move,rotate,step,drop,landing,gravity,matches,resolve,pushPower,canPower,usePower,interval:s=>Math.max(220,850-70*Math.floor(s.placed/10))});
if(typeof module==='object'&&module.exports)module.exports=api;else root.TowersEngine=api;
})(globalThis);
