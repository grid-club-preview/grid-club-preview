/* Words Down Daily v1. Deterministic, independent engine. */
(function(root){
'use strict';
const N=6,TOTAL=15,RACK=7,BONUS=25,NEW_BONUS=0,TARGET_START='2026-12-08',BALANCE_START='2026-12-09';
const SIX='PLANET SINGER SILVER BRIDGE STREAM GARDEN MARKET WINTER SUMMER FLOWER BRIGHT CANDLE PLANTS STONES PLAYER ROCKET LITTLE OCEANS BOTTLE FRIEND CAMERA ORANGE DRAGON TUNNEL RABBIT NATURE TRAVEL PURPLE MARBLE JACKET BANNER WIZARD CASTLE BASKET ANCHOR FOREST ISLAND VALLEY MEADOW PENCIL SCHOOL BUTTER CHEESE COFFEE POETRY MONKEY DONKEY PARROT TURTLE CARPET WINDOW HANDLE BUTTON POCKET TICKET LETTER PUZZLE SPRING AUTUMN SUNSET CLOUDS STARRY WONDER MEMORY WILLOW CIRCLE SQUARE RIBBON'.split(' ');
const FIVE='PLANE TRAIN STONE WATER OCEAN PLANT CLOUD STORM EARTH BEACH RIVER GREEN BROWN WHITE BLACK LIGHT NIGHT HEART MUSIC PIANO BREAD APPLE GRAPE PEACH LEMON CHAIR TABLE HOUSE FLOOR ROOMS SHEEP HORSE TIGER EAGLE OTTER SHARK WHALE ROBIN TULIP DAISY MAPLE CEDAR FRUIT HONEY SUGAR CREAM SMILE DREAM CLOCK WATCH SHELL PEARL CORAL BRICK GLASS PAPER PAINT BRUSH GRASS FIELD STARS MOON? TRACK TRAIL TRUCK SPEED SPACE ROADS SHIPS BOATS SNAKE ZEBRA CAMEL BERRY'.split(' ').filter(w=>w.length===5&&/^[A-Z]+$/.test(w));
function hash(s){let h=2166136261;for(const c of s){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}return h>>>0;}
function rng(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
function shuffle(a,r){a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
function accepted(w){return root.GridClubWordRescueEngine?.isAcceptedWord(w)===true;}
function daily(day){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||new Date(day+'T00:00:00Z').toISOString().slice(0,10)!==day)throw Error('Invalid day');
 return generate(day,'griddi-words-down-v1:'+day);
}
function generate(day,seed){
 const r=rng(hash(seed)),pick=a=>a[Math.floor(r()*a.length)],six=SIX.filter(accepted),five=FIVE.filter(accepted);
 for(let attempt=0;attempt<100;attempt++){
  const a=pick(six),row=Math.floor(r()*6),col=Math.floor(r()*6);
  if(!a)break;
  const b=pick(six.filter(w=>w!==a&&w[row]===a[col]));if(!b)continue;
  const lastRow=pick([0,1,2,3,4,5].filter(y=>Math.abs(y-row)>=2)),start=pick([0,1].filter(x=>col>=x&&col<x+5));
  const c=pick(five.filter(w=>w[col-start]===b[lastRow]));if(!c)continue;
  const words=[...a].map((l,x)=>({index:row*6+x,letter:l}));
  const second=[...b].map((l,y)=>({index:y*6+col,letter:l})).filter(p=>p.index!==row*6+col);
  const third=[...c].map((l,x)=>({index:lastRow*6+start+x,letter:l})).filter(p=>p.index!==lastRow*6+col);
  const raw=[...words,...second,...third].map(p=>p.letter);
  const letters=shuffle(raw.slice(0,7),r).concat(shuffle(raw.slice(7,13),r),shuffle(raw.slice(13),r));
  const weights=shuffle([5,5,5,5,3,3,3,3,3,3,3,3,2,2,2,2,2,2,2,2,2,2,2,2,1,1,1,1,1,1,1,1,1,1,1,1],r);
  const puzzle={version:1,day,letters,weights,witness:[words,second,third]};
  if(day>=TARGET_START){
   // Score a complete known arrangement, including both shared squares. Legacy v2 includes its original bonus.
   const witnessScore=raw.reduce((sum,_,i)=>sum+weights[[...words,...second,...third][i].index],0)+weights[row*6+col]+weights[lastRow*6+col];
   if(day>=BALANCE_START){puzzle.version=3;puzzle.target=Math.floor(witnessScore*.85/5)*5;}else{puzzle.version=2;puzzle.target=Math.floor((witnessScore+BONUS)*.85/5)*5;}
  }
  return puzzle;
 }
 throw Error('Unable to prepare Words Down');
}
function create(p){return {board:Array(36).fill(null),rack:Array.from({length:7},(_,i)=>i),cursor:7,score:0,commits:[],finished:false};}
function line(board,index,axis){
 let x=index%6,y=Math.floor(index/6),dx=axis===0?1:0,dy=axis===1?1:0;
 while(x-dx>=0&&y-dy>=0&&board[(y-dy)*6+x-dx]){x-=dx;y-=dy;}
 const cells=[];while(x<6&&y<6&&board[y*6+x]){cells.push(y*6+x);x+=dx;y+=dy;}
 return cells;
}
function inspect(p,s,placements){
 const fail=message=>({ok:false,message});
 if(s.finished)return fail('This puzzle is complete.');
 if(!Array.isArray(placements)||!placements.length||placements.length>s.rack.length)return fail('Place letters to make a word.');
 if(s.commits.reduce((n,c)=>n+c.length,0)+placements.length>(p.maxLetters||TOTAL))return fail('Letter limit exceeded.');
 const positions=new Set(),tiles=new Set(),board=s.board.slice();
 for(const t of placements){
  if(!t||!Number.isInteger(t.index)||t.index<0||t.index>=36||board[t.index]||p.blocked?.includes(t.index)||!s.rack.includes(t.tile)||tiles.has(t.tile)||positions.has(t.index))return fail('Choose unused letters and empty squares.');
  positions.add(t.index);tiles.add(t.tile);board[t.index]=p.letters[t.tile];
 }
 const indexes=[...positions],row=indexes.every(i=>Math.floor(i/6)===Math.floor(indexes[0]/6)),col=indexes.every(i=>i%6===indexes[0]%6);
 if(!row&&!col)return fail('Place new letters in one row or column.');
 if(indexes.length>1){const main=line(board,indexes[0],row?0:1);if(!indexes.every(i=>main.includes(i)))return fail('Leave no gaps in your word.');}
 if(s.commits.length&&!indexes.some(i=>[i%6>0?i-1:-1,i%6<5?i+1:-1,i-6,i+6].some(j=>j>=0&&j<36&&s.board[j])))return fail('Connect to a word already on the board.');
 const words=new Map();
 for(const i of indexes){let used=false;for(let axis=0;axis<2;axis++){const cells=line(board,i,axis);if(cells.length<2)continue;used=true;const word=cells.map(j=>board[j]).join('');if(cells.length<3)return fail(word+' is not an accepted word — minimum is 3 letters');if(!accepted(word))return fail(word+' is not an accepted word.');words.set(axis+':'+cells[0],{word,cells,points:cells.reduce((n,j)=>n+p.weights[j],0)});}if(!used)return fail('Every new letter must form part of a word.');}
 const list=[...words.values()];if(!list.length)return fail('Make a word of at least three letters.');
 const bonus=s.commits.reduce((n,c)=>n+c.length,0)+placements.length===TOTAL?bonusFor(p):0;
 return {ok:true,board,words:list,points:list.reduce((n,w)=>n+w.points,0)+bonus,bonus};
}
function commit(p,s,placements){const result=inspect(p,s,placements);if(!result.ok)return result;const ids=new Set(placements.map(t=>t.tile));s.board=result.board;s.rack=s.rack.filter(i=>!ids.has(i));while(s.rack.length<7&&s.cursor<15)s.rack.push(s.cursor++);s.score+=result.points;s.commits.push(placements.map(t=>({index:t.index,tile:t.tile})));if((!s.rack.length&&s.cursor===15)||s.commits.reduce((n,c)=>n+c.length,0)>=(p.maxLetters||TOTAL))s.finished=true;return result;}
function replay(p,commits){if(!Array.isArray(commits)||commits.length>15)throw Error('Invalid history');const s=create(p);for(const c of commits){if(!commit(p,s,c).ok)throw Error('Invalid committed word');}return s;}
const bonusFor=p=>p.version>=3?NEW_BONUS:BONUS;
const LEVELS=Object.freeze([
 {name:'First words',reward:0,stages:3,ratio:.85,budget:15,blocked:0},
 {name:'Making connections',reward:0,stages:3,ratio:.90,budget:15,blocked:0},
 {name:'Every point counts',reward:2,stages:5,ratio:.95,budget:15,blocked:0},
 {name:'Less is more',reward:2,stages:4,ratio:.95,budget:12,blocked:0},
 {name:'Restricted grid',reward:5,stages:6,ratio:1,budget:12,blocked:4},
 {name:'Word efficiency',reward:10,stages:4,ratio:1,budget:11,blocked:7}
]);
function witnessState(p,limit=TOTAL){const s=create(p);for(const word of p.witness){if(s.commits.reduce((n,c)=>n+c.length,0)+word.length>limit)break;const rack=s.rack.slice();const moves=word.map(t=>{const i=rack.findIndex(id=>p.letters[id]===t.letter);if(i<0)throw Error('Missing witness tile');return {index:t.index,tile:rack.splice(i,1)[0]};});if(!commit(p,s,moves).ok)throw Error('Invalid witness');}return s;}
function tuned(seed,ratio,budget,blocked,mode){const p=generate('2026-12-09',seed);p.mode=mode;p.maxLetters=budget;p.blocked=[];if(mode==='free'&&ratio===.50){const low=shuffle(p.weights.map((v,i)=>v<3?i:-1).filter(i=>i>=0),rng(hash(seed+':easy-values')));for(const i of low.slice(0,8))p.weights[i]=3;}if(mode==='free'&&ratio===1){const high=shuffle(p.weights.map((v,i)=>v>=3?i:-1).filter(i=>i>=0),rng(hash(seed+':hard-values')));for(const i of high.slice(0,6))p.weights[i]=2;}const witness=witnessState(p,budget);p.target=Math.max(5,Math.floor(witness.score*ratio/5)*5);if(blocked){const occupied=new Set(p.witness.flat().map(t=>t.index));p.blocked=shuffle(Array.from({length:36},(_,i)=>i).filter(i=>!occupied.has(i)),rng(hash(seed+':walls'))).slice(0,blocked);}return p;}
function free(seed,tier){if(!['easy','medium','hard'].includes(tier)||typeof seed!=='string'||seed.length>100)throw Error('Invalid free puzzle');return tuned('words-down-free-v1:'+tier+':'+seed,{easy:.50,medium:.85,hard:1}[tier],15,tier==='hard'?4:0,'free');}
// An opening move can score at most the highest complete row or column.
function openingCeiling(p){return Math.max(...Array.from({length:6},(_,i)=>p.weights.slice(i*6,i*6+6).reduce((a,b)=>a+b,0)),...Array.from({length:6},(_,i)=>Array.from({length:6},(_,j)=>p.weights[j*6+i]).reduce((a,b)=>a+b,0)));}
function level(n,stage){const l=LEVELS[n-1];if(!Number.isInteger(n)||!l||!Number.isInteger(stage)||stage<1||stage>l.stages)throw Error('Invalid level');for(let attempt=0;attempt<100;attempt++){const p=tuned('words-down-level-v1:'+n+':'+stage+(attempt?':retry:'+attempt:''),l.ratio,l.budget,l.blocked,'level'),max=openingCeiling(p),w=witnessState(p,l.budget);if(w.score<=max)continue;p.target=Math.max(p.target,max+1);p.level=n;p.stage=stage;return p;}throw Error('No solvable multi-word level');}
const finalScore=(p,s)=>p.version>=2?p.target-s.score:s.score;
const achieved=(p,s)=>p.version>=2?finalScore(p,s)<=0:true;
// Future ranked play: only completed, successful, bonus-free results are eligible.
const isRankable=r=>r?.version>=3&&r.completed===true&&r.achieved===true&&Number.isInteger(r.used)&&r.used>=3&&r.used<=TOTAL&&Number.isFinite(r.earnedPoints)&&Number.isFinite(r.target)&&r.earnedPoints>=r.target&&Number.isFinite(r.elapsed)&&r.elapsed>=0;
const compareRankedResults=(a,b)=>a.used-b.used||b.earnedPoints-a.earnedPoints||a.elapsed-b.elapsed;
root.WordsDownEngine=Object.freeze({LEVELS,level,openingCeiling,free,witnessState,isRankable,compareRankedResults,daily,create,inspect,commit,replay,finalScore,achieved,bonusFor,TARGET_START,BALANCE_START,BONUS,TOTAL});
})(globalThis);
