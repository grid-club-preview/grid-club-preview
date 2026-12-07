/* Execute with Node: node tests/just-play-access.test.js */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../just-play-access.js'),'utf8');
async function test(source,check){
 function node(dataset={}){
  const listeners={},children=[];return {dataset,hidden:false,disabled:false,textContent:'',listeners,children,closest(){return this.hidden?this:null;},querySelector(q){return children.find(x=>'.'+x.className===q)||null;},append(n){children.push(n);n.remove=()=>children.splice(children.indexOf(n),1);},setAttribute(k,v){this[k]=v;},removeAttribute(k){delete this[k];if(k==='data-access-blocked')delete this.dataset.accessBlocked;},addEventListener(n,f){listeners[n]=f;}};
 }
 const ids=['randomScreen','pipe-random','wrFreePicker','gzDifficultyPicker','boPicker'],games=['dotTrails','pipeShift','wordRescue','zeroDown','blocksOut'],keys=[{size:'5'},{pipeTier:'beginner'},{freeMode:'tide'},{freeMode:'beginner'},{mode:'beginner'}],panels={};
 for(let i=0;i<ids.length;i++){const p=node(),b=node(keys[i]),status=node(),retry=node();p.querySelectorAll=()=>[b];p.querySelector=q=>q==='.gcAccessStatus'?status:q==='.gcAccessRetry'?retry:null;p.button=b;p.status=status;p.retry=retry;panels[ids[i]]=p;p.hidden=true;}
 const events={};const doc={hidden:false,getElementById:id=>panels[id],createElement:()=>node(),addEventListener:(n,f)=>events[n]=f};
 const root={GridAccountPinnedPlayer:'p1',setTimeout,clearTimeout,addEventListener:(n,f)=>events[n]=f,alert(){},crypto:{randomUUID:()=> 'test-request'}};
 new Function('globalThis','document',source)(root,doc);const api=root.GridJustPlayAccess;
 for(let i=0;i<games.length;i++){panels[ids[i]].hidden=false;await api.open(games[i]);check(api.info(games[i],i===2?'tide':'beginner').state==='available','beta access');check(await api.authorize(games[i],i===2?'tide':'beginner'),'beta start');panels[ids[i]].hidden=true;}
 let calls=[],state='limited',remaining=1,denied=false,fail=false,wrong=false,resolve;
 const provider={fetchSnapshot:async req=>{calls.push(req);if(fail)throw Error('offline');return {playerId:wrong?'wrong':req.playerId,membership:'registered',expiresAt:Date.now()+50000,choices:{beginner:{state,remaining},tide:{state,remaining}}};},authorizeStart:async req=>{calls.push(req);return {playerId:req.playerId,allowed:!denied,message:'Daily allowance used'};}};
 api.configure(provider);
 for(let i=0;i<games.length;i++){const p=panels[ids[i]],key=i===2?'tide':'beginner';p.hidden=false;await api.open(games[i]);check(api.info(games[i],key).remaining===1,'limited quota');check(!p.button.dataset.accessBlocked,'limited selectable');check(await api.authorize(games[i],i===0?5:key),'server authorization');check(calls.at(-1).difficulty===key,'stable key');api.leave(games[i]);p.hidden=true;}
 const p=panels.randomScreen;p.hidden=false;
 state='membership';await api.open('dotTrails');check(p.button.dataset.accessBlocked==='true'&&p.button['aria-disabled']==='true','membership blocked');let intercepted=0;p.listeners.click({target:{closest:()=>p.button},preventDefault:()=>intercepted++,stopImmediatePropagation:()=>intercepted++});check(intercepted===2,'blocked click');
 state='exhausted';await api.open('dotTrails');check(api.info('dotTrails',5).state==='exhausted','exhausted');
 state='available';await api.open('dotTrails');check(!p.button.dataset.accessBlocked&&!p.button['aria-disabled'],'available restored');
 denied=true;check(!await api.authorize('dotTrails',5),'server denial');check(!p.status.hidden,'denial visible');
 fail=true;await api.open('dotTrails');check(api.info('dotTrails',5).state==='unavailable'&&!p.retry.hidden,'failure no fallback');
 fail=false;wrong=true;await api.open('dotTrails');check(api.info('dotTrails',5).state==='unavailable','wrong identity rejected');
 wrong=false;api.configure({...provider,fetchSnapshot:()=>new Promise(r=>resolve=r)});const wait=api.open('dotTrails');root.GridAccountPinnedPlayer='p2';resolve({playerId:'p1',membership:'plus',expiresAt:Date.now()+50000,choices:{beginner:{state:'available'}}});await wait;check(api.info('dotTrails',5).state==='unavailable','stale identity discarded');
 let resolveStart;api.configure({...provider,authorizeStart:()=>new Promise(r=>resolveStart=r)});const request=api.authorize('dotTrails',5);check(!await api.authorize('dotTrails',5),'duplicate start blocked');api.leave('dotTrails');resolveStart({playerId:'p2',allowed:true});check(!await request,'back cancels pending start');
 api.configure(null);check(api.info('dotTrails',5).state==='available','beta restored');root.GridAccountBetaLocked=true;check(!await api.authorize('dotTrails',5),'account lock');
}
test(src,(v,m)=>assert.ok(v,m)).then(()=>console.log('Just Play access tests passed')).catch(e=>{console.error(e);process.exitCode=1;});
