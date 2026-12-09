/* Node regression: node tests/daily-hub.test.js */
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const test=function(src,check){
 const data=new Map(),elements=new Map(),events={},opened=[],closed=[];let now=Date.UTC(2026,11,8,12),walletSettings=null;
 class Clock extends Date{constructor(...args){super(...(args.length?args:[now]));}static now(){return now;}}
 function node(tag='div'){return {tag,hidden:false,textContent:'',dataset:{},children:[],style:{},disabled:false,open:false,append(...items){this.children.push(...items);},replaceChildren(...items){this.children=items;},setAttribute(k,v){this[k]=v;},querySelector(){return null;},closest(){return this.parentHidden?{}:null;},showModal(){this.open=true;},close(){this.open=false;},get childElementCount(){return this.children.length;}};}
 const $=id=>{if(!elements.has(id)){const x=node();x.hidden=true;elements.set(id,x);}return elements.get(id);};$('home').hidden=false;
 const doc={hidden:false,getElementById:$,createElement:node,querySelectorAll:()=>[],addEventListener(n,f){(events[n]||=[]).push(f);},dispatchEvent(ev){for(const f of events[ev.type]||[])f(ev);}};
 const root={GridPlayerStorage:{getItem:k=>data.get(k)||null},GridClubVault:{show(id,settings){walletSettings=settings;}},setInterval(fn){root.interval=fn;},addEventListener(){},scrollTo(){}};
 const games=[['dotTrails','GridDotTrailsApp','dotDailyScreen','dotDailyScreen','dotDailyBack','openDaily'],['pipeShift','PipeShiftApp','pipeShiftScreen','pipe-daily','pipeDailyBack','dailyMenu'],['wordRescue','WordRescueApp','wordRescueScreen','wrDaily','wrBack','openDaily'],['zeroDown','GridZeroApp','gridZeroScreen','gzdMenu','gzBack','openDaily'],['blocksOut','BlocksOutApp','blocksOutScreen','boDaily','boBack','openDaily'],['wordsDown','WordsDownApp','wordsDownScreen','wdMenu','wdBack','openDaily']];
 for(const [id,app,screen,landing,back,open] of games){root[app]={dailyReady:true,[open](){opened.push(id);$('home').hidden=true;$(screen).hidden=false;$(landing).hidden=false;},home(){closed.push(id);$(screen).hidden=true;$(landing).hidden=true;$('home').hidden=false;}};$(back).onclick=()=>opened.push('original:'+id);}
 new Function('globalThis','document','Date','Event',src)(root,doc,Clock,class {constructor(type){this.type=type;}});
 const J=root.GridClubDailyJourney;J.mountHub();
 check($('gcHubHomeCount').textContent==='0 of 6 complete','initial home count');
 $('gcHubHome').onclick();check($('home').hidden&&!$('gcDailyHub').hidden,'home opens hub');
 check($('gcHubGrid').children.length===6,'six tiles');
 const tile=id=>$('gcHubGrid').children.find(b=>b.dataset.game===id);
 for(const [id,,,,back] of games){tile(id).onclick();check(opened.at(-1)===id&&$('gcDailyHub').hidden,'launch '+id);$(back).onclick();check(closed.at(-1)===id&&!$('gcDailyHub').hidden,'return '+id);}
 const day='2026-12-08';const stores=[['gridclub-stats-v1',{games:{dotTrails:{daily:{[day]:{moves:5}}}}}],['gridclub-pipeshift-progress-v1',{daily:{[day]:{completed:true}}}],['gridclub-word-rescue-daily-v1',{[day]:{completed:true}}],['gridclub-zero-daily-v1',{[day]:{completed:true}}],['griddi-blocks-daily-v1',{[day]:{completed:true}}],['griddi-words-down-daily-v1',{[day]:{completed:true}}]];
 for(let i=0;i<stores.length;i++){data.set(stores[i][0],JSON.stringify(stores[i][1]));J.renderHub();check(tile(games[i][0]).dataset.complete==='true'&&!tile(games[i][0]).children.at(-1).hidden,'tick '+games[i][0]);check($('gcHubProgress').textContent===(i+1)+' of 6 complete','count '+i);}
 check(!$('gcHubAllDone').hidden,'all done');tile('dotTrails').onclick();check(opened.at(-1)==='dotTrails','completed still clickable');J.update('dotTrails',true,'next','done','menu');check(!$('next').hidden&&$('next').textContent==='More Daily Challenges ›'&&!$('done').hidden,'all done still offers hub');
 J.showResult('dotTrails',{earned:10,canCollect:()=>true});check($('gcDailyResult').open,'result modal');check(walletSettings.earned===10,'credit flow intact');$('gcDailyPrimary').onclick();check($('gcDailyResult').open,'cannot leave before collection');walletSettings.onCollected();$('gcDailyPrimary').onclick();check(!$('gcDailyResult').open&&!$('gcDailyHub').hidden,'after collection hub opens');
 $('gcHubBack').onclick();check(!$('home').hidden&&$('gcDailyHub').hidden,'hub back');
 root.GridAccountBetaLocked=true;check(!J.openHub(),'locked account');root.GridAccountBetaLocked=false;
 now+=86400000;root.interval();check($('gcHubHomeCount').textContent==='0 of 6 complete'&&$('gcHubAllDone').hidden,'UTC rollover');
 J.openHub();tile('wordsDown').onclick();check(J.backToHub('wordsDown'),'edge back');J.closeHub();J.clearHubOrigin();root.WordsDownApp.openDaily();$('wdBack').onclick();check(opened.at(-1)==='original:wordsDown','ordinary game menu back unchanged');
 root.GridClubCredits={weeklyMode:()=>true};root.GridAccountBetaKind='account';const weekly={week_start:'2026-12-07',days:['2026-12-09'],milestones:[{days:5,reward:10},{days:7,reward:10}],awarded:[]};root.GridAuthoritativeWalletSession={state:()=>({weekly_reward:weekly}),profile:async()=>({weekly_reward:weekly})};
 J.renderWeeklyPanels();const panel=$('gcHubWeekly');check(!panel.hidden,'weekly panel available in hub');check(panel.children[1].textContent==='Complete any challenge today','compact instruction');check(panel.children[4].textContent==='4 more days to your next reward','compact progress copy');check(panel.children[2].children[2].dataset.done==='true','server date tick');
 for(const id of ['dotDailyWeekly','pipeDailyWeekly','wrDailyWeekly','gzDailyWeekly','boDailyWeekly','wdDailyWeekly'])check($(id).hidden&&$(id).children.length===0,'no weekly panel in '+id);
 root.GridAccountBetaKind='guest';J.renderWeeklyPanels();check(panel.children.length===1&&panel.children[0].textContent==='Create an account to earn Daily challenge rewards','guest invitation retained');
 root.GridAccountBetaKind='account';weekly.days=['2026-12-07','2026-12-08','2026-12-09','2026-12-10','2026-12-11'];weekly.awarded=[{days:5,reward:10}];J.renderWeeklyPanels();check(panel.children[3].children[0].dataset.earned==='true'&&panel.children[4].textContent==='2 more days to your next reward','milestone progress retained');

};
test(fs.readFileSync(path.join(__dirname,'..','daily-journey.js'),'utf8'),(v,m)=>assert.ok(v,m));console.log('Daily hub simulation passed');
