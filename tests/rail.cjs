'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../web/games/rail.html'),'utf8');
function script(id){return src.split('<script id="'+id+'">')[1].split('</script>')[0]}
const R=new Function(script('rail-core')+';return Rail')();
function guide(bot,a,send){
 const row=a.rows.find(r=>r.z>=a.z);
 if(!row)return;
 const d=row.z-a.z;
 if(row.i!==bot.idx){
  let allowed=[-1,0,1].filter(k=>'JDR.'.includes(row.p[k+1])),target=row.loot[0].lane;
  if(bot.alt&&allowed.length>1&&!row.loot.some(c=>c.t==='seal'))target=allowed.sort((i,j)=>Math.abs(j-target)-Math.abs(i-target))[0];
  bot.idx=row.i;bot.target=target;bot.acted=false;
 }
 if(d>10.65)return;
 if(!bot.acted&&a.ground&&a.y>2.3&&row.p[bot.target+1]==='J'){send('U');bot.acted=true}
 if(a.goal!==bot.target&&a.switchT>=R.SHIFT-.001)send(a.goal<bot.target?'R':'L');
 const t=row.p[bot.target+1];
 if(!bot.acted&&((t==='J'&&d<a.v*.405)||(t==='D'&&d<a.v*.353))){send(t==='J'?'U':'D');bot.acted=true}
}
function run(n,fast,alt,seed=73419,limit=2600,resume=false){
 let a=R.fresh(n,seed,fast),bot={alt},inputs=[],timeline=[],events={},maxY=0,fastChains=0,lastShift=-99,lastShiftDist=-99;
 for(let i=0;i<40000&&a.phase==='run'&&a.z<limit;i++){
  if(i%2===0)guide(bot,a,k=>{inputs.push([a.z.toFixed(1),k]);timeline.push([a.t,k]);if(k==='D'&&a.v===R.TOP&&a.t-lastShift<.4&&a.z-lastShiftDist>0)fastChains++;if(k==='R'||k==='L'){lastShift=a.t;lastShiftDist=a.z}R.act(a,k)});
  R.tick(a);maxY=Math.max(maxY,a.y);
  for(let e of a.events)events[e.id]=(events[e.id]||0)+1;a.events=[];
  if(resume&&i%161===12){const b=R.restore(JSON.parse(JSON.stringify(R.resumeData(a))));assert.ok(b||a.phase!=='run');if(b)a=b}
 }
 const ok=(n===3?a.phase==='run'&&a.z>=limit:a.phase==='clear')&&!a.hits;
 if(!ok)console.log('FAIL',n,fast,alt,seed,a.z.toFixed(1),a.x.toFixed(1),a.y.toFixed(1),a.why,a.hits,a.rows.slice(0,3).map(r=>r.z+':'+r.p),inputs.slice(-6));
 return {a,inputs,timeline,events,maxY,ok,fastChains}
}
assert.ok(!/<(?:link|img|iframe|audio|video|object|source)\b|<script[^>]*src=|fetch\(|XMLHttpRequest|https?:\/\/|sendBeacon|WebSocket\b|\.innerHTML\s*=\s*location/i.test(src),'no external resources or requests');
for(let k of ['rail-core','rail-art','rail-render','rail-ui'])new Function(script(k));
const p=R.load(null);
assert.equal(p.version,3);assert.deepEqual([0,1,2,3].map(n=>R.open(p,n)),[true,false,false,true]);
let wins=0;
for(let n=0;n<3;n++)for(let fast of [false,true]){
 const tracks=[];
 for(let alt of [false,true]){
  const {a,inputs,events,maxY,ok}=run(n,fast,alt);
  assert.ok(ok);assert.equal(a.z,R.routes[n].len);assert.equal(a.seals,3);assert.equal(a.hits,0);assert.ok(a.roofTime>1.75);assert.ok(maxY>=R.H);
  assert.ok(a.money>=R.routes[n].quota);assert.ok(events.switch>5&&events.coin>=46&&events.jump>1&&events.roll>1&&events.land>1);if(alt||n<2)assert.ok(events.power>=1);
  assert.equal(R.rank(a),3);assert.equal(a.stock>=1,true);assert.equal(events.rescue,undefined);assert.equal(R.resumeData(a),null);
  const copy=run(n,fast,alt,73419,2600,true);
  assert.ok(copy.ok);assert.deepEqual(copy.inputs,inputs);assert.equal(copy.a.money,a.money);assert.equal(copy.a.score,a.score);assert.equal(copy.a.t,a.t);
  tracks.push({inputs,money:a.money});
  R.finish(p,a);R.finish(p,a);assert.equal(p.wins,++wins);assert.equal(p.stars[n],3);assert.ok(R.open(p,n+1));assert.equal(p.save,null);
  console.log('route',n+1,fast?'fast':'normal',alt?'fork':'trace',a.z+'m',a.t.toFixed(2)+'s',a.money+' coins',a.score+' pts',inputs.length+' actions')
 }
 assert.notDeepEqual(tracks[0].inputs,tracks[1].inputs);assert.notEqual(tracks[0].money,tracks[1].money)
}
let fastChains=0;const pairs=new Set(),blocks=new Set();
const seedCount=256;
for(let seed=0;seed<seedCount;seed++){
 const routes=[];
 for(let alt of [false,true]){
  const r=run(3,false,alt,seed,2600,seed<8);assert.ok(r.ok);assert.equal(r.a.v,22);assert.equal(r.a.hits,0);
  assert.ok(r.a.rows.length<10&&r.a.taken.size<120);routes.push(r);fastChains+=r.fastChains
 }
 assert.notDeepEqual(routes[0].inputs,routes[1].inputs);
 let last='';
 for(let i=0;i<90;i+=6){
  const b=Array.from({length:6},(_,j)=>R.pattern(3,i+j,seed)).join(' ');
  blocks.add(b);if(last)pairs.add(last+'|'+b);last=b
 }
}
assert.equal(blocks.size,18);assert.equal(pairs.size,324);assert.ok(fastChains>100);
console.log('endless',seedCount*2,'no-hit runs >=2600m;',blocks.size,'distinct blocks;',pairs.size,'ordered adjacent block types;',fastChains,'shift→duck chains at 22m/s');
function step(a,count){for(let i=0;i<count&&a.phase==='run';i++)R.tick(a)}
function to(a,z){while(a.z<z&&a.phase==='run')R.tick(a)}
for(let n=0;n<3;n++)for(let fast of [false,true]){
 const a=R.fresh(n,73419,fast);step(a,12000);assert.equal(a.phase,'fail');assert.ok(a.z<R.start[n]+1);
 const score=a.score;R.act(a,'U');R.tick(a);assert.equal(a.score,score);assert.equal(R.resumeData(a),null)
}
for(let k of ['U','D','L','R']){
 const a=R.fresh(0);for(let i=0;i<12000&&a.phase==='run';i++){if(i%33===0)R.act(a,k);R.tick(a)}
 assert.equal(a.phase,'fail')
}
{
 const a=R.fresh();R.act(a,'U');step(a,24);assert.ok(a.y>.9);R.act(a,'L');R.act(a,'D');assert.equal(a.slideCancel,1);assert.ok(a.vy<0);step(a,24);assert.equal(a.x,-R.W);assert.ok(a.ground&&a.roll>0);R.act(a,'U');assert.equal(a.roll,0)
}
{
 const a=R.fresh();R.act(a,'L');step(a,30);R.act(a,'L');assert.ok(a.heat>4&&a.phase==='run');step(a,67);R.act(a,'L');assert.equal(a.phase,'fail');assert.match(a.why,/连续擦碰/)
}
{
 const a=R.fresh();R.act(a,'sail');assert.equal(a.stock,0);R.act(a,'sail');assert.equal(a.stock,0);
 to(a,46.2);assert.ok(a.grace>1&&a.sail===0&&a.hits===1&&a.phase==='run');assert.equal(a.broken.size,1);
 let b=R.restore(JSON.parse(JSON.stringify(R.resumeData(a))));assert.ok(b);assert.deepEqual(b.broken,a.broken);
 to(b,76);assert.equal(b.phase,'fail');assert.match(b.why,/低梁/)
}
{
 const a=R.fresh();to(a,41.6);R.act(a,'U');to(a,70.5);R.act(a,'D');to(a,100);R.act(a,'L');to(a,108);R.act(a,'R');step(a,45);
 assert.equal(a.phase,'run');assert.equal(a.goal,-1);assert.ok(a.heat>0);R.act(a,'R');step(a,45);assert.equal(a.phase,'fail')
}
{
 const a=R.fresh();to(a,41.5);R.act(a,'U');to(a,71.3);R.act(a,'D');to(a,105);assert.equal(a.phase,'fail');assert.match(a.why,/列车/)
}
{
 const a=R.fresh();R.act(a,'sail');to(a,69);assert.equal(a.sail,0);assert.equal(a.grace,0);
 const save=R.resumeData(a);
 for(const d of [null,{},Object.assign({},save,{stock:99}),{...save,n:8},{...save,z:Infinity},{...save,x:'0'},{...save,hover:30},{...save,taken:[{}]},{...save,phase:'clear'},{...save,seals:10},{...save,seed:-1},{...save,amp:-1},{...save,goal:2},{...save,money:-9}])assert.equal(R.restore(d),null);
 for(const raw of ['','{','null','[0]',JSON.stringify({version:1,n:2,save}),JSON.stringify({version:3,n:2,save:{...save,n:2}})]){
   const q=R.load(raw);assert.equal(q.n,0);assert.equal(q.save,null)
 }
 const q=R.load(JSON.stringify({version:3,best:[9,'3',null],stars:[-3,9],n:1,save:{...save,n:0,fast:true}}));
 assert.deepEqual(q.best,[9,0,0,0]);assert.equal(q.save,null);assert.equal(q.fast,false)
}
{
 const keys=[],g=R.gesture(k=>keys.push(k));
 g.down(1,51,50,0);g.move(1,5,51,10);g.move(1,143,50,20);g.up(1,153,50,29);
 g.down(2,25,44,30);g.up(2,64,42,53);g.down(3,65,78,61);g.up(3,68,12,92);g.down(4,12,22,93);g.up(4,19,63,111);
 assert.deepEqual(keys,['L','R','U','D']);
 const tap=(t,x=20)=>{g.down(5,x,10,t);g.up(5,x+1,12,t+50)};
 tap(150);assert.equal(keys.length,4);tap(333);assert.equal(keys.at(-1),'sail');
 tap(900);tap(1300);g.clear();tap(1500);tap(1700,130);g.clear();
 g.down(7,45,50,2000);g.clear();g.up(7,45,0,2011);
 g.down(7,45,50,2100);g.down(8,45,50,2101);g.up(7,0,0,2150);g.up(8,100,0,2150);
 assert.equal(keys.length,5)
}
console.log('pass: idle and repeated-key loss; jump correction; side graze; front impact; interrupted pointer; double tap; shield drain; checkpoint equivalence and rejection');
// No browser here. Exercise production event listeners via a deterministic clock and minimal DOM double.
function demo(backing={},denied=false,noGL=false){
 class E{
  constructor(id){this.id=id;this.listeners={};this.style={};this.innerHTML='';this.textContent='';this.hidden=false;this.clientWidth=390;this.clientHeight=844;this.tagName='DIV'}
  addEventListener(k,f){(this.listeners[k]??=[]).push(f)}
  event(k,data={}){for(const f of this.listeners[k]||[])f({target:this,preventDefault(){},...data})}
  closest(){return this}contains(){return true}querySelector(){return null}setPointerCapture(){}cloneNode(){return new E(this.id)}replaceWith(e){els[this.id]=e}
 }
 const els={};for(const [,id] of src.matchAll(/ id="([-\w]+)"/g))els[id]=new E(id);
 const win=new E('window'),doc=new E('document');doc.getElementById=k=>els[k];
 const store={getItem(k){if(denied)throw Error('disabled');return backing[k]||null},setItem(k,v){if(denied)throw Error('disabled');backing[k]=v}};
 const stub={gpu:()=>noGL?null:()=>{},raster:()=>()=>{}};
 let loop=null,clock=2000;
 const inspect=script('rail-ui').replace('home();ready=true;', 'window.read=()=>({a,p,mode,panel,changed,active,low,quality,stamp,rem});home();ready=true;');
 new Function('window','document','localStorage','requestAnimationFrame','Project','Frame','Rail',inspect)(win,doc,store,fn=>loop=fn,stub,{scenery:()=>({})},R);
 const read=()=>win.read();
 function frames(n=1,delta=1000/60){for(let i=0;i<n;i++){clock+=delta;loop(clock)}}
 function key(code,repeat=false){win.event('keydown',{code,repeat})}
 function click(k){const b=new E(k);b.dataset={do:k};els.screen.event('click',{target:b})}
 function press(k,at=clock,release=true){
  const b=new E(k);b.dataset={do:k,press:'1'};b.tagName='BUTTON';
  els.screen.event('pointerdown',{target:b,pointerId:4,isPrimary:true,button:0,timeStamp:at});
  if(release)els.screen.event('click',{target:b,detail:1,timeStamp:at+63});
  return b
 }
 function pointer(id,phase,x,y,t=clock){els.screen.event(phase,{target:els.world,isPrimary:true,button:0,pointerId:id,clientX:x,clientY:y,timeStamp:t})}
 function swipe(k){
  const [dx,dy]={L:[-93,0],R:[95,0],U:[0,-72],D:[0,64]}[k];
  pointer(18,'pointerdown',140,330);pointer(18,'pointermove',140+dx,330+dy,clock+1);
  pointer(18,'pointerup',140+dx,330+dy,clock+2);pointer(18,'lostpointercapture',140,330,clock+3)
 }
 function tap(){pointer(22,'pointerdown',147,367);pointer(22,'pointerup',147,370,clock+34);pointer(22,'lostpointercapture',147,370,clock+35)}
 function whole(alt,byTouch){
  const bot={alt};
  for(let i=0;i<10000&&['run','count'].includes(read().mode);i++){
   if(read().mode==='run')guide(bot,read().a,k=>byTouch?swipe(k):key({U:'ArrowUp',D:'ArrowDown',R:'ArrowRight',L:'ArrowLeft'}[k]));
   frames()
  }
  assert.equal(read().a.phase,'clear');assert.equal(read().panel,'result');assert.equal(read().a.hits,0);assert.equal(read().p.save,null)
 }
 return {win,doc,read,els,frames,key,click,pointer,swipe,tap,whole,press,now:()=>clock}
}
{
 const db={};let d=demo(db);
 d.frames();assert.equal(d.read().mode,'home');d.click('book');assert.equal(d.read().panel,'book');d.click('route1');assert.equal(d.read().panel,'book');
 d.click('back');d.click('launch');d.frames(100);assert.equal(d.read().mode,'run');
 d.swipe('R');d.frames(16);assert.equal(d.read().a.x,R.W);d.key('ArrowLeft',true);assert.equal(d.read().a.goal,1);
 d.pointer(6,'pointerdown',145,350);d.pointer(6,'pointercancel',145,350);d.pointer(6,'pointerup',10,350);assert.equal(d.read().a.goal,1);
 d.tap();d.frames(8);assert.equal(d.read().a.stock,1);d.tap();assert.equal(d.read().a.stock,0);
 d.swipe('U');d.frames(18);d.swipe('D');assert.equal(d.read().a.slideCancel,1);
 d.pointer(4,'pointerdown',150,300);d.doc.hidden=true;d.doc.event('visibilitychange');assert.equal(d.read().mode,'pause');const z=d.read().a.z;
 d.frames(7,900);assert.equal(d.read().a.z,z);d.doc.hidden=false;d.doc.event('visibilitychange');d.frames(50);assert.equal(d.read().a.z,z);
 d.click('prefs');d.click('guide');d.click('subtle');d.click('back');assert.equal(d.read().panel,'pause');d.click('home');
 d=demo(db);assert.equal(d.read().p.guide,false);assert.equal(d.read().p.subtle,true);assert.equal(d.read().p.save.z,z);
 d.click('book');d.click('route3');d.click('new3');assert.equal(d.read().panel,'replace');d.click('keep');assert.equal(d.read().p.save.z,z);
 d.click('launch');assert.equal(d.read().a.z,z);d.frames(97);assert.equal(d.read().mode,'run');d.pointer(4,'pointerup',25,325);assert.equal(d.read().a.goal,1);
 d.win.event('blur');assert.equal(d.read().mode,'pause');d.key('Escape');d.frames(98);d.win.event('orientationchange');assert.equal(d.read().mode,'pause');
 d.click('resume');d.frames(96);d.frames(1,1100);assert.equal(d.read().mode,'pause');
 d.click('restart');d.click('again');assert.equal(d.read().a.z,0);d.frames(410);assert.equal(d.read().a.phase,'fail');assert.equal(d.read().panel,'result');assert.equal(d.read().p.save,null);
 d.click('again');d.whole(false,true);d.click('next');d.whole(true,false);d.click('next');d.whole(false,true);
 assert.equal(d.read().p.wins,3);assert.deepEqual(d.read().p.stars,[3,3,3,0]);
 d.click('book');d.click('route2');d.click('fast2');assert.ok(d.read().a.fast);d.whole(true,true);
 d.click('next');d.frames(101);assert.equal(d.read().a.n,3);const seed=d.read().a.seed;d.swipe('L');d.swipe('L');d.frames(36);d.swipe('L');assert.equal(d.read().a.phase,'fail');d.click('again');assert.equal(d.read().a.seed,seed);
 d.key('KeyP');d.click('home');d.click('book');d.click('route0');d.click('new0');assert.equal(d.read().panel,'replace');d.click('replace');assert.equal(d.read().a.n,0);
 const previous=JSON.parse(db[R.KEY]);assert.equal(previous.wins,4);assert.equal(previous.save.n,0);
 d=demo({[R.KEY]:'not json'});assert.deepEqual(d.read().p.best,[0,0,0,0]);
 d=demo({},true,true);d.frames();assert.ok(d.read().low);assert.equal(d.els.saveNote.hidden,false);d.click('launch');d.frames(410);assert.equal(d.read().a.phase,'fail');
}
console.log('pass: simulated DOM+clock including 4 wins via swipe/keyboard, loss/retry, hidden/cancel/orientation, malformed/disabled storage, unfinished-run confirmation, unlocks and same-seed retry');
for(let n=0;n<=2;n++)for(let fast of [false,true])for(let pauseFrames of [9,13,17]){
 const seedP=R.load(null);seedP.n=n;seedP.stars=[3,3,3,0];seedP.fast=fast;
 const d=demo({[R.KEY]:JSON.stringify(seedP)});d.click('launch');d.frames(95);const actions=[];
 let timer=0,last='';
 for(let i=0;i<10000 && d.read().mode==='run';i++){
  const w=d.els.warn.textContent,a=d.read().a;
  let key='';
  if(w.startsWith('↑'))key='U';else if(w.startsWith('↓'))key='D';else if(w.includes('←'))key='L';else if(w.includes('→'))key='R';else if(w.startsWith('中轨'))key=a.goal>0?'L':'R';
  if(!key||key!==last)timer=0;last=key;
  if(key&&++timer>=pauseFrames){actions.push([a.z.toFixed(1),key,w,a.goal]);d.swipe(key);timer=0}
  d.frames(1);
 }
 const a=d.read().a;
 assert.equal(a.phase,'clear',JSON.stringify({n,fast,pauseFrames,z:a.z,last:actions.slice(-5)}));
 assert.equal(a.hits,0)
}
console.log('pass: all 18 scripted HUD-only trajectories at 9, 13 and 17-frame reaction delays on each route and speed');
// Test production timing and touch buttons, not an alternative implementation of the clock.
for(const hz of [2,4,6,8,10,12,24,30,45,60,90,120,144]){
 const d=demo();d.click('launch');d.frames(1,0);d.frames(4*hz,1000/hz);
 const {a,quality,rem}=d.read();
 assert.equal(a.phase,'run');
 assert.ok(Math.abs(a.t+rem-(4-1.48))<1e-6, [hz,a.t,rem]);
 assert.equal(d.els.track0.textContent,'↑');
 assert.match(d.els.track1.className,/here/);
 if(hz<=8)assert.ok(quality>=1);
 if(hz>=30)assert.equal(quality,0)
}
{
 const d=demo();d.click('launch');d.frames(1,0);d.frames(22,125);
 d.press('L');assert.equal(d.read().a.goal,-1);assert.equal(d.read().a.hits,0);
 d.press('R');assert.equal(d.read().a.goal,0);
 d.frames(2,125);
 d.press('U',d.now()+42,false);
 assert.ok(d.read().a.vy>7);
 const atPress=d.read().a.t;d.frames(1,125);assert.ok(d.read().a.t>atPress);
 assert.ok(Math.abs(d.read().a.t+d.read().rem-1.645)<1e-8);
 d.press('D');assert.equal(d.read().a.slideCancel,1);
 d.press('sail');assert.equal(d.read().a.stock,0);
 assert.equal(d.read().a.sail,6);
 d.frames(1,761);assert.equal(d.read().mode,'pause');
 const z=d.read().a.z;
 d.frames(4,1000);assert.equal(d.read().a.z,z);
 d.click('resume');d.frames(1,0);d.frames(1,610);assert.equal(d.read().mode,'count');assert.equal(d.read().a.z,z);
 d.frames(2,512);assert.equal(d.read().mode,'run');assert.ok(d.read().a.z>z&&d.read().a.z<z+2.5)
}
console.log('pass: 13 clocks at 2–144Hz; zero clipping or countdown overshoot loss; timestamped button press without release; no duplicate clicks; pause recovery, adaptive resolution');
// Replay actual input timestamps in jittery wall time. These schedules are learned
// from normal legal inputs, never by changing the DOM run position, HP or money.
let schedules=0;
for(const hz of [3,7,11,30])for(let n=0;n<3;n++)for(const fast of [false,true])for(const alt of [true,false]){
 const profile=R.load(null);profile.n=n;profile.fast=fast;profile.stars=[3,3,3,0];
 const d=demo({[R.KEY]:JSON.stringify(profile)},false,hz===7),ref=run(n,fast,alt);
 d.click('launch');d.frames(1,0);const base=d.now()+1480;
 let j=0;
 for(let i=0;i<4000&&['run','count'].includes(d.read().mode);i++){
  const dt=(1+.28*Math.cos(i*1.793))*1000/hz;
  while(j<ref.timeline.length&&base+1000*ref.timeline[j][0]<=d.now()+dt){
   const [time,k]=ref.timeline[j++];d.press(k,base+1000*time)
  }
  d.frames(1,dt)
 }
 const {a}=d.read();assert.equal(a.phase,'clear',JSON.stringify({n,fast,hz,alt,z:a.z,why:a.why,j}));
 assert.equal(a.score,ref.a.score);assert.equal(a.money,ref.a.money);assert.equal(a.t,ref.a.t);assert.equal(a.hits,0);assert.equal(R.rank(a),3);
 assert.equal(j,ref.timeline.length);schedules++
}
console.log('pass:',schedules,'full timestamped button runs at jittery 3, 7, 11, 30Hz exactly match 120Hz physics reference score, coins, clear time and stars');
