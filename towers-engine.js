/* Towers: deterministic falling-letter engine. */
(function(root){'use strict';
const MATCH_DIRECTIONS=Object.freeze([[0,1],[1,0],[1,1],[1,-1]].map(Object.freeze));
const W=6,H=13,MAX_POWERS=5,LETTERS=['G','R','I','D','D','I'],COLORS=['#a18ab9','#c07883','#76b6ad','#d9b96b','#a8adb5','#7e9dc8'];
const empty=()=>Array.from({length:H},()=>Array(W).fill(null));
const valid=(r,c)=>r>=0&&r<H&&c>=0&&c<W;
const tile=(kind,charged=false,spin=false)=>({kind,charged:!!charged,spin:!!charged&&!!spin});
const snapshot=board=>board.map(row=>row.map(v=>v?{...v}:null));
const letter=v=>v&&!v.stone?LETTERS[v.kind]:null;
function random(s,key='seed'){s[key]=(Math.imul(s[key],1664525)+1013904223)>>>0;return s[key]/4294967296;}
function piece(s){return Array.from({length:3},()=>{const kind=Math.floor(random(s,'pieceSeed')*6),roll=random(s,'pieceSeed');if(s.mode==='towers')return tile(kind);const rare=1/150,medusa=s.mode==='duel'?rare:0;if(roll<rare)return {...tile(0),rainbow:true};if(roll<rare+medusa)return {...tile(kind),medusa:true};if(roll<2*rare+medusa)return {...tile(kind),shuffle:true,...(s.mode==='duel'&&roll>=1.5*rare+medusa?{shuffleAttack:true}:{})};const adjusted=roll-(2*rare+medusa);return tile(kind,adjusted<.07,s.mode==='power'||adjusted<.035);});}
function pushPower(s,p){s.vault.push(p);if(s.vault.length>MAX_POWERS)s.vault.shift();}
function matches(board){
 const cells=new Set(),wordCells=new Set();let words=0;
 for(let r=0;r<H;r++)for(let c=0;c<W;c++){
  if(!board[r][c]||board[r][c].stone)continue;
  if(LETTERS[board[r][c].kind]==='G')for(const [dr,dc] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){
   const coords=Array.from({length:6},(_,i)=>[r+dr*i,c+dc*i]);
   if(coords.every(([y,x],i)=>valid(y,x)&&letter(board[y][x])==='GRIDDI'[i])){words++;for(const [y,x] of coords){cells.add(y*W+x);wordCells.add(y*W+x);}}
  }
  // Maximal straight runs in four axes; adjacent off-line tiles stay.
  const kind=board[r][c].kind,same=(y,x)=>valid(y,x)&&board[y][x]&&!board[y][x].stone&&board[y][x].kind===kind;
  for(const [dr,dc] of MATCH_DIRECTIONS){
   if(same(r-dr,c-dc))continue;
   let n=1;
   while(same(r+n*dr,c+n*dc))n++;
   if(n>=3)for(let i=0;i<n;i++)cells.add((r+i*dr)*W+c+i*dc);
  }
 }
 return {cells:[...cells].sort((a,b)=>a-b),wordCells:[...wordCells],words};
}
function gravity(board){const moves=[];for(let c=0;c<W;c++){let target=H-1;for(let r=H-1;r>=0;r--)if(board[r][c]){const v=board[r][c];board[r][c]=null;board[target][c]=v;if(target!==r)moves.push({from:r*W+c,to:target*W+c,rows:target-r});target--;}while(target>=0)board[target--][c]=null;}return moves;}
function collect(s,v){if(s.mode==='towers'||v.stone)return;if(v.rainbow)pushPower(s,{type:'rainbow',kind:0});else if(v.medusa&&s.mode==='duel')pushPower(s,{type:'medusa',kind:v.kind});else if(v.shuffle)pushPower(s,{type:s.mode==='duel'&&v.shuffleAttack?'shuffleAttack':'shuffle',kind:v.kind});else if(v.charged)pushPower(s,{type:v.spin||s.mode==='power'?'defensive':'offensive',kind:v.kind});}
function resolve(s,source='manual'){
 const waves=[],startedActive=s.attack>0;while(true){const m=matches(s.board);if(!m.cells.length)break;
  const before=snapshot(s.board),explosionCells=[],excluded=new Set(m.cells),wordSet=new Set(m.wordCells),ordinary=m.cells.filter(i=>!wordSet.has(i)),active=s.attack>0;
  if(m.words){s.attack+=active?m.words:3+m.words-1;const candidates=[];for(let r=0;r<H;r++)for(let c=0;c<W;c++){const i=r*W+c;if(s.board[r][c]&&!excluded.has(i))candidates.push(i);}
   for(let n=0;n<6*m.words&&candidates.length;n++)explosionCells.push(candidates.splice(Math.floor(random(s)*candidates.length),1)[0]);
   m.cells.push(...explosionCells);
  }
  const transferable=[...explosionCells,...(active?ordinary:[])].filter(i=>!before[Math.floor(i/W)][i%W].stone);
  if(s.mode==='duel'&&source!=='incoming')s.outgoing.push(...transferable.map(i=>before[Math.floor(i/W)][i%W].kind));
  if(s.mode!=='duel'&&active&&source!=='incoming')s.score+=ordinary.length*20;
  for(const i of m.cells){const r=Math.floor(i/W),c=i%W;collect(s,s.board[r][c]);s.board[r][c]=null;}
  const depth=waves.length+1;s.score+=(m.cells.length*10+m.words*100)*depth;s.words+=m.words;s.cleared+=m.cells.length;
  const moves=gravity(s.board);waves.push({count:m.cells.length,words:m.words,cells:m.cells,wordCells:m.wordCells,explosionCells,before,after:snapshot(s.board),moves});
 }if(source==='placement'&&startedActive)s.attack=Math.max(0,s.attack-1);s.waves=waves;return waves;
}
function fits(s,col,row){return col>=0&&col<W&&row+2<H&&[0,1,2].every(i=>row+i<0||!s.board[row+i][col]);}
function spawn(s){s.active={col:2,row:-3,tiles:s.next};s.next=piece(s);}
function create(seed=Date.now(),mode='power'){if(!['towers','power','duel'].includes(mode))throw Error('Unknown mode');const s={mode,seed:(seed^0x9e3779b9)>>>0,pieceSeed:seed>>>0,attack:0,outgoing:[],elapsed:0,board:empty(),vault:[],score:0,words:0,cleared:0,placed:0,waves:[],status:'playing',active:null,next:null};s.next=piece(s);spawn(s);return s;}
function move(s,dx){if(s.status!=='playing'||![-1,1].includes(dx)||!fits(s,s.active.col+dx,s.active.row))return false;s.active.col+=dx;return true;}
function rotate(s){if(s.status!=='playing')return false;s.active.tiles.unshift(s.active.tiles.pop());return true;}
function lock(s){const a=s.active;if(a.row<0){s.status='over';s.active=null;return false;}a.tiles.forEach((v,i)=>s.board[a.row+i][a.col]=v);s.placed++;resolve(s,'placement');spawn(s);return true;}
function step(s){if(s.status!=='playing')return false;if(fits(s,s.active.col,s.active.row+1)){s.active.row++;return true;}return lock(s);}
function drop(s){if(s.status!=='playing')return false;while(fits(s,s.active.col,s.active.row+1))s.active.row++;return lock(s);}
function landing(s){if(!s.active)return -3;let row=s.active.row;while(fits(s,s.active.col,row+1))row++;return row;}
function protectActive(s){if(!s.active)return;while(!fits(s,s.active.col,s.active.row)&&s.active.row>-3)s.active.row--;}
function receive(s,kinds){
 if(s.status!=='playing')return [];const landed=[],counts=Array(W).fill(0);
 for(const kind of kinds){if(!Number.isInteger(kind)||kind<0||kind>=6)continue;const available=[];for(let c=0;c<W;c++)if(!s.board[0][c])available.push(c);
  if(!available.length){s.status='over';s.active=null;break;}
  const min=Math.min(...available.map(c=>counts[c])),choices=available.filter(c=>counts[c]<=min+1),c=choices[Math.floor(random(s)*choices.length)];let r=H-1;while(s.board[r][c])r--;s.board[r][c]=tile(kind);counts[c]++;landed.push({index:r*W+c,kind});
 }
 if(s.status==='playing'){resolve(s,'incoming');protectActive(s);}else s.waves=[];return landed;
}
function coords(s,predicate){const a=[];for(let r=0;r<H;r++)for(let c=0;c<W;c++){const v=s.board[r][c];if(v&&predicate(v))a.push(r*W+c);}return a;}
const at=(s,i)=>s.board[Math.floor(i/W)][i%W],put=(s,i,v)=>{s.board[Math.floor(i/W)][i%W]=v;};
function clusterPlan(s,kind){
 const own=coords(s,v=>!v.stone&&v.kind===kind),others=coords(s,v=>!v.stone&&v.kind!==kind);if(own.length<2||!others.length)return null;
 const eligible=new Set([...own,...others]),ownSet=new Set(own);let best=null;
 for(const n of [3,2]){if(own.length<n)continue;for(let r=0;r<H;r++)for(let c=0;c<W;c++)for(const [dr,dc] of MATCH_DIRECTIONS){
  const line=Array.from({length:n},(_,i)=>[r+i*dr,c+i*dc]);if(!line.every(([y,x])=>valid(y,x)&&eligible.has(y*W+x)))continue;
  const target=line.map(([y,x])=>y*W+x),missing=target.filter(i=>!ownSet.has(i)),donors=own.filter(i=>!target.includes(i));if(!missing.length||donors.length<missing.length)continue;
  const cost=missing.length*100+target.reduce((sum,i)=>sum+Math.min(...own.map(j=>Math.abs(i%W-j%W)+Math.abs(Math.floor(i/W)-Math.floor(j/W)))),0);if(!best||cost<best.cost)best={missing,donors,cost};
 }if(best)return best;}return null;
}
function canShuffle(s){return !!s&&s.status==='playing'&&new Set(coords(s,v=>!v.stone).map(i=>at(s,i).kind)).size>=2;}
function shuffleBoard(s,source='power'){if(!canShuffle(s))return false;const indices=coords(s,v=>!v.stone),tiles=indices.map(i=>at(s,i)),original=tiles.slice();for(let i=tiles.length-1;i>0;i--){const j=Math.floor(random(s)*(i+1));[tiles[i],tiles[j]]=[tiles[j],tiles[i]];}if(tiles.every((v,i)=>v.kind===original[i].kind)){const k=tiles.findIndex(v=>v.kind!==tiles[0].kind);[tiles[0],tiles[k]]=[tiles[k],tiles[0]];}indices.forEach((i,k)=>put(s,i,tiles[k]));resolve(s,source);protectActive(s);return true;}
function canPower(s,opponent=null,target='self'){if(s.status!=='playing'||!s.vault.length)return false;const p=s.vault.at(-1);
 if(p.type==='medusa')return s.mode==='duel'&&!!opponent&&opponent.status==='playing'&&opponent.board[0].some(v=>!v);
 if(p.type==='shuffle')return target==='self'&&canShuffle(s);
 if(p.type==='shuffleAttack')return s.mode==='duel'&&target==='opponent'&&canShuffle(opponent);
 if(p.type==='rainbow')return s.board[H-1].some(Boolean);
 if(p.type==='offensive')return !!opponent&&coords(opponent,v=>!v.stone&&v.kind===p.kind).length>0;
 return p.type==='defensive'&&!!clusterPlan(s,p.kind);
}
function petrify(s,kind){if(s.status!=='playing')return -1;const a=coords(s,v=>!v.stone&&v.kind===kind);if(!a.length)return -1;const i=a[Math.floor(random(s)*a.length)];put(s,i,{kind:0,stone:true});s.waves=[];return i;}
function usePower(s,opponent=null,target='self'){
 if(!canPower(s,opponent,target))return false;const p=s.vault.pop();s.waves=[];
 if(p.type==='offensive')return {type:'stone',kind:p.kind};
 if(p.type==='medusa')return {type:'medusa',kind:p.kind};
 if(p.type==='shuffleAttack')return {type:'shuffleAttack',kind:p.kind};
 if(p.type==='shuffle'){shuffleBoard(s);return {type:'shuffle',kind:p.kind};}
 if(p.type==='rainbow'){const before=snapshot(s.board),cells=[];for(let c=0;c<W;c++)if(s.board[H-1][c]){cells.push((H-1)*W+c);s.board[H-1][c]=null;}s.score+=cells.length*10;s.cleared+=cells.length;const moves=gravity(s.board),wave={count:cells.length,words:0,power:true,cells,wordCells:cells,explosionCells:[],before,after:snapshot(s.board),moves};resolve(s,'power');s.waves.unshift(wave);}
 else{const plan=clusterPlan(s,p.kind);for(let k=0;k<plan.missing.length;k++){const to=plan.missing[k],from=plan.donors[k],v=at(s,to);put(s,to,at(s,from));put(s,from,v);}resolve(s,'power');}
 protectActive(s);return {type:p.type,kind:p.kind};
}
// A Medusa is a single incoming stone; only edge-sharing tiles at its landing position petrify.
function landMedusa(s){if(s.status!=='playing')return {index:-1,cells:[]};const cols=Array.from({length:W},(_,c)=>c).filter(c=>!s.board[0][c]);if(!cols.length){s.status='over';s.active=null;s.waves=[];return {index:-1,cells:[]};}const c=cols[Math.floor(random(s)*cols.length)];let r=H-1;while(s.board[r][c])r--;const index=r*W+c,cells=[];s.board[r][c]={kind:0,stone:true};for(const [dr,dc] of [[-1,0],[1,0],[0,-1],[0,1]]){const y=r+dr,x=c+dc;if(valid(y,x)&&s.board[y][x]&&!s.board[y][x].stone){s.board[y][x]={kind:0,stone:true};cells.push(y*W+x);}}s.waves=[];protectActive(s);return {index,cells};}
// Retain the opening pace; accelerate progressively at 90s and 120s without jumps.
const interval=s=>{const ms=Math.max(0,Number(s.elapsed)||0);const standard=Math.max(350,ms<=60000?850-ms*.0025:ms<=90000?700-(ms-60000)*.0019:ms<=120000?643-(ms-90000)*.0028:559-(ms-120000)*.0035);return s.mode==='power'&&ms>180000?Math.max(300,350-(ms-180000)/600):standard;};
const ALPHABET='.012345abcdefABCDEF#*ghijklmnopqrSTUVWX';
function encode(b){return b.flat().map(v=>!v?'.':v.stone?'#':v.rainbow?'*':v.medusa?'mnopqr'[v.kind]:v.shuffle?(v.shuffleAttack?'STUVWX':'ghijkl')[v.kind]:v.charged?(v.spin?'ABCDEF':'abcdef')[v.kind]:String(v.kind)).join('');}
function decode(code){if(typeof code!=='string'||code.length!==W*H||[...code].some(c=>!ALPHABET.includes(c)))throw Error('Invalid tower snapshot');return Array.from({length:H},(_,r)=>Array.from({length:W},(_,c)=>{const v=code[r*W+c];return v==='.'?null:v==='#'?{kind:0,stone:true}:v==='*'?{...tile(0),rainbow:true}:/[m-r]/.test(v)?{...tile(v.charCodeAt(0)-109),medusa:true}:/[S-X]/.test(v)?{...tile(v.charCodeAt(0)-83),shuffle:true,shuffleAttack:true}:/[g-l]/.test(v)?{...tile(v.charCodeAt(0)-103),shuffle:true}:/[A-F]/.test(v)?tile(v.charCodeAt(0)-65,true,true):/[a-f]/.test(v)?tile(v.charCodeAt(0)-97,true):tile(Number(v));}));}
function nearWord(board){for(let r=0;r<H;r++)for(let c=0;c<W;c++)for(const [dr,dc] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){let hits=0,holes=0;for(let i=0;i<6;i++){const y=r+i*dr,x=c+i*dc;if(!valid(y,x)){hits=-99;break;}const v=board[y][x];if(!v)holes++;else if(letter(v)==='GRIDDI'[i])hits++;else{hits=-99;break;}}if(hits===5&&holes===1)return true;}return false;}
function packet(s,seq=0){return {q:seq,b:encode(s.board),n:s.placed,a:s.attack>0?1:0,g:s.words,p:s.vault.length,o:s.status==='over'?1:0,w:s.waves.filter(w=>w.words).map(w=>({b:encode(w.before),c:w.wordCells,x:w.explosionCells,m:w.words})),h:nearWord(s.board)?1:0};}
function createDuel(seed=Date.now()){return {players:[create(seed,'duel'),create(seed,'duel')],events:[],seq:0,pending:[],elapsed:0,result:null};}
function emit(d,i,type,extra={}){d.events.push({i,type,...packet(d.players[i],++d.seq),...extra});}
function settle(d){if(d.result!==null)return;const a=d.players.map(s=>s.status==='over');if(a[0]||a[1])d.result=a[0]&&a[1]?'draw':a[0]?'loss':'win';}
function dispatch(d,i,action,arg){
 if(d.result!==null)return false;const s=d.players[i],other=d.players[1-i],old=s.placed,status=s.status;let result;
 if(action==='power')result=usePower(s,other,arg);else if(action==='move')result=move(s,arg);else if(action==='rotate')result=rotate(s);else if(action==='step')result=step(s);else if(action==='drop')result=drop(s);else return false;
 if(action==='power'&&result||s.placed!==old||s.status!==status){
  const attack=s.outgoing.splice(0);emit(d,i,action==='power'?'power':'placement',{t:attack,k:result?.type==='stone'?result.kind:undefined,sh:result?.type==='shuffleAttack'?1:undefined,md:result?.type==='medusa'?1:undefined});
  if(attack.length&&other.status==='playing'){const landed=receive(other,attack);emit(d,1-i,'incoming',{landed});}
  if(result?.type==='stone'||result?.type==='shuffleAttack'||result?.type==='medusa')d.pending.push({to:1-i,kind:result.kind,type:result.type,at:d.elapsed+800});settle(d);
 }return result;
}
function advanceDuel(d,ms){if(d.result!==null)return;d.elapsed+=Math.max(0,ms);d.players.forEach(s=>s.elapsed=d.elapsed);const ready=d.pending.filter(x=>x.at<=d.elapsed);d.pending=d.pending.filter(x=>x.at>d.elapsed);for(const p of ready){if(p.type==='medusa'){const landed=landMedusa(d.players[p.to]);emit(d,p.to,'medusa',{...landed,w:[]});continue;}if(p.type==='shuffleAttack'){const ok=shuffleBoard(d.players[p.to],'incoming');emit(d,p.to,'shuffle',{ok});continue;}const i=petrify(d.players[p.to],p.kind);emit(d,p.to,'stone',{index:i,k:p.kind,w:[]});}settle(d);}
function drain(d){return d.events.splice(0);}
function chooseBot(s){
 if(s.status!=='playing')return null;let best=null;
 for(let rot=0;rot<3;rot++)for(let col=0;col<W;col++){
  const q={...s,board:snapshot(s.board),vault:s.vault.map(v=>({...v})),active:{...s.active,tiles:s.active.tiles.map(v=>({...v}))},next:s.next.map(v=>({...v})),outgoing:[],waves:[]};for(let i=0;i<rot;i++)rotate(q);
  const dx=Math.sign(col-q.active.col);while(q.active.col!==col&&move(q,dx)){}if(q.active.col!==col)continue;drop(q);if(q.status==='over')continue;
  const heights=Array.from({length:W},(_,c)=>{const r=q.board.findIndex(row=>row[c]);return r<0?0:H-r;});
  let pairs=0;for(let r=0;r<H;r++)for(let c=0;c<W;c++){const v=q.board[r][c];if(!v||v.stone)continue;for(const [dr,dc] of MATCH_DIRECTIONS){const y=r+dr,x=c+dc;if(valid(y,x)&&q.board[y][x]?.kind===v.kind&&!q.board[y][x]?.stone)pairs++;}}
  const value=(q.score-s.score)*.11+(q.words-s.words)*30+q.outgoing.length*3+pairs*2-Math.max(...heights)*3-heights.reduce((a,b)=>a+b*b,0)*.13+(nearWord(q.board)?8:0);if(!best||value>best.value)best={col,rot,value};
 }return best;
}
const api=Object.freeze({W,H,LETTERS:Object.freeze(LETTERS),COLORS:Object.freeze(COLORS),MAX_POWERS,empty,tile,create,move,rotate,step,drop,landing,gravity,matches,resolve,pushPower,canPower,usePower,interval,receive,petrify,landMedusa,shuffleBoard,encode,decode,packet,nearWord,createDuel,dispatch,advanceDuel,drain,chooseBot});
if(typeof module==='object'&&module.exports)module.exports=api;else root.TowersEngine=api;
})(globalThis);
