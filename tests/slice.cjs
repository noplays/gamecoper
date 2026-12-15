'use strict';
/** Offline replay + input-adapter tests, no modified game bundle or browser.
 * node tests/slice.cjs */
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const params=process.argv.slice(2);
const game=fs.readFileSync(params.find(v=>!v.startsWith('--'))||path.join(__dirname,'../web/games/slice.html'),'utf8');
const body=[...game.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]);
assert.equal(body.length,3);for(const b of body)new Function(b);
assert(!/<(?:img|link|script|iframe)\s+[^>]*(?:src|href)=|fetch\(|WebSocket|XMLHttpRequest|eval\(/i.test(game));
const digest=t=>crypto.createHash('sha256').update(t).digest('hex');
console.log('HTML',Buffer.byteLength(game),'SHA256',digest(game));
const G=Function(body[0]+';return Ferry')(),dt=1/120;
const step=(s,n=1)=>{for(let i=0;i<n;i++)G.tick(s,dt)};
const wait=(s,t)=>{while(s.phase==='play'&&s.clock<t)step(s)};
const sign=s=>[s.phase,s.cut,s.peak,s.twin,s.gate,s.miss,s.hp,s.score,G.grade(s),s.maxChain,s.charge,s.clock,s.time];
function motion(s,w,h,mode='safe'){
 const near=s.objects.filter(o=>!o.dead&&o.p>.437&&o.p<.712&&s.time-o.hitAt>.2);
 if(!near.length||mode==='idle')return null;
 if(mode==='blind')return [[0,near[0].y*h],[w,near[0].y*h]];
 let a=near.filter(o=>o.type!=='X').sort((a,b)=>a.x-b.x);
 if(!a.length)return null;
 if(mode==='one')a=a.slice(0,1);
 else {
  const barrier=near.find(o=>o.type==='X'&&o.x>a[0].x)?.x??2;
  a=a.filter(o=>o.x<barrier)
 }
 return [[a[0].x*w-G.radius(w,h)*.63,a[0].y*h],...a.map(o=>[o.x*w,o.y*h])]
}
function swipe(s,w,h,line){
 assert(G.begin(s,1,...line[0]));
 for(const pt of line.slice(1))G.glide(s,1,...pt,w,h);
 G.cancel(s,1)
}
function replay(i,w,h,mode='safe',seed=401,tape=null){
 const s=G.make(i,seed),actual=[];
 let next=0,j=0,focus=0,peakObjects=0;
 while(s.phase==='play'&&s.clock<200){
  step(s);j++;assert(j<45000);
  for(const e of s.events)focus+=Number(e.kind==='focus');s.events.length=0;
  peakObjects=Math.max(peakObjects,s.objects.length);
  if(s.phase!=='play'||j<next)continue;
  let line=tape?(tape[actual.length]?.[0]===j?tape[actual.length][1]:null):motion(s,w,h,mode);
  if(!line)continue;
  swipe(s,w,h,line);actual.push([j,line]);next=j+26
 }
 if(tape)assert.equal(tape.length,actual.length);
 return {s,actual,focus,peakObjects}
}
const dim=[[320,568],[390,844],[640,320],[768,768],[1366,768],[1920,1080]];
let waves=0,actors=0,marks=0,summary=[];
for(let i=0;i<6;i++){
 const state=G.make(i);waves+=state.wave;actors+=state.objects.length;
 marks+=state.objects.filter(o=>o.type==='X').length;
 const idle=replay(i,1366,768,'idle').s;
 assert.equal(idle.phase,'lost');assert.equal(idle.cut,0);assert.equal(idle.hp,3);
 const blind=replay(i,1366,768,'blind').s;
 if(i>0){assert.equal(blind.phase,'lost');assert.equal(blind.hp,0)}
 if([2,5].includes(i)){
  const singles=replay(i,390,844,'one').s;
  assert.equal(singles.phase,'lost');assert.equal(singles.twin,0);assert(singles.cut>=state.chapter.need.cut)
 }
 for(const [w,h] of dim){
  const {s,actual,focus}=replay(i,w,h);
  assert.equal(s.phase,'win');assert.equal(G.grade(s),3);assert.equal(s.miss,0);assert(focus>=2);assert(s.maxChain>=2);
  const re=replay(i,w,h,'idle',401,JSON.parse(JSON.stringify(actual)));
  assert.deepEqual(sign(re.s),sign(s));assert.equal(re.focus,focus);
  if(w===390)summary.push({stage:s.chapter.name,waves:s.wave,gestures:actual.length,cut:s.cut,twin:s.twin,peak:s.peak,gate:s.gate,focus,score:s.score,medals:G.grade(s),tape:digest(JSON.stringify(actual)).slice(0,12)})
 }
}
console.table(summary);console.log('casts',waves,'actors',actors,'ink',marks,'complete replays',dim.length*6);
assert.equal(waves,101);
const idleEnd=replay(6,390,844,'idle').s;assert.equal(idleEnd.hp,0);assert.equal(idleEnd.miss,9);assert.equal(idleEnd.phase,'lost');
const long=replay(6,390,844,'safe');assert.equal(long.s.phase,'play');assert(long.s.wave>=100);assert(long.peakObjects<32);
assert.deepEqual(sign(replay(6,390,844,'idle',401,long.actual).s),sign(long.s));
assert.notDeepEqual(sign(replay(6,390,844,'safe',418).s),sign(long.s));
console.log('endless seed 401, 200 world seconds',long.s.waveSeen,'casts',long.s.cut,'cut, peak retained candidates',long.peakObjects);
{
 // Two hits from one fast segment, exact apex score; taps and ghost pointers never count.
 const s=G.make(0),w=390,h=844;wait(s,4.205);
 const row=h*.321;assert(G.begin(s,8,121,row));G.glide(s,8,124,row,w,h);assert.equal(s.cut,0);G.cancel(s,8);
 G.glide(s,8,w,row,w,h);assert.equal(s.cut,0);
 swipe(s,w,h,[[10,row],[380,row]]);
 assert.equal(s.cut,2);assert.equal(s.twin,1);assert.equal(s.peak,2);assert.equal(s.score,48);
 swipe(s,w,h,[[380,row],[10,row]]);assert.equal(s.cut,2);
}
{
 // Hazard must reset the combo between two safe actors, even in one callback.
 const s=G.make(1),targets=s.objects.filter(o=>o.wave===3);assert.equal(targets.map(o=>o.type).join(''),'FXC');
 wait(s,targets[0].start+targets[0].life*.5);
 swipe(s,390,844,[[8,targets[0].y*844],...targets.map(o=>[o.x*390,o.y*844])]);
 assert.equal(s.hp,2);assert.equal(s.errors,1);assert.equal(s.twin,0);assert.equal(s.cut,2);assert.equal(s.charge,1)
}
{
 // A held finger cannot bypass layered lanterns by alternating with a second pointer.
 const s=G.make(5),o=s.objects.find(o=>o.type==='S'),w=390,h=844;
 wait(s,o.start+o.life*.398);
 const touch=k=>{const x=w*o.x,y=h*o.y;
  if(!s.paths.has(k))G.begin(s,k,x-26,y);
  G.glide(s,k,x+21,y,w,h);G.glide(s,k,x-16,y,w,h)
 };
 touch(1);assert.equal(o.layers,2);touch(2);assert.equal(o.layers,2);
 step(s,23);touch(2);assert.equal(o.layers,1);step(s,23);touch(1);assert.equal(o.layers,1);
 G.cancel(s,1);touch(1);assert.equal(o.layers,0);assert.equal(s.gate,1)
}
assert.deepEqual(G.saved('broken json'),G.saved('null'));assert.equal(G.unlocked(G.saved('{"medals":[0,3,3,3,3,3]}')),0);
assert.deepEqual(G.saved('{"points":[-9,7,1.4,false,1e12],"medals":[42]}').points,[0,7,0,0,0,0,0]);
function dom(w,h,raw=null,blocked=false){
 let frame,ms=1,next=0;
 const store={getItem(){if(blocked)throw Error('storage denied');return raw},setItem(k,v){if(blocked)throw Error('storage denied');raw=v}};
 function node(n='div',o={}){
  const events={},captures=new Set();
  return Object.assign(o,{tagName:n.toUpperCase(),style:{},children:[],getBoundingClientRect(){return{left:7,top:9,width:w,height:h}},
   appendChild(el){this.children.push(el)},replaceChildren(){this.children.length=0},setAttribute(key,value){this[key]=value},
   setPointerCapture(id){captures.add(id)},hasPointerCapture(id){return captures.has(id)},releasePointerCapture(id){captures.delete(id)},
   addEventListener(k,f){(events[k]??=[]).push(f)},emit(k,e={}){for(const cb of events[k]||[])cb({type:k,preventDefault(){},target:this,...e})}
  })
 }
 const grad={addColorStop(){}},dummy=new Proxy({createLinearGradient:()=>grad,createRadialGradient:()=>grad},{get:(a,b)=>a[b]??(()=>{})});
 const c=()=>node('canvas',{getContext(){return dummy}});
 const el={stage:node(),game:c(),controls:node(),readout:node()},window=node('window'),doc=node('document');
 doc.getElementById=id=>el[id];doc.createElement=n=>n==='canvas'?c():node(n);
 const client=body[2].replace('(()=>{','return (()=>{').replace(/\n}\)\(\);\s*$/, '\n;return {get s(){return s},get mode(){return mode},get p(){return p},buttons};})();');
 const view=Function('window','document','localStorage','requestAnimationFrame',body[0]+body[1]+client)(window,doc,store,cb=>{frame=cb;return ++next});
 const pump=(step=50)=>frame(ms+=step);
 const click=id=>{const b=view.buttons.get(id);assert(b,'missing button: '+id);b.el.emit('click');pump()};
 const key=k=>{window.emit('keydown',{key:k});pump()};
 const ptr=(type,id,x,y,opts={})=>el.game.emit(type,{button:0,buttons:type==='pointerup'?0:1,pointerType:'touch',pointerId:id,clientX:x+7,clientY:y+9,...opts});
 const until=(test,max=2400)=>{while(!test()&&max-->0)pump();assert(test(),'input deadline')};
 const checkButtons=()=>{
  let all=[];
  for(const [id,b] of view.buttons){
   const [x,y,bw,bh,W,H]=b.box.split('/').map(Number);
   assert(x>=bw/2-.01&&x<=W-bw/2+.01&&y>=bh/2-.01&&y<=H-bh/2+.01,'out of view '+id+' '+b.box);
   for(const other of all)assert(Math.abs(other.x-x)>=(other.bw+bw)/2-.5||Math.abs(other.y-y)>=(other.bh+bh)/2-.5,'overlap '+other.id+' and '+id+' '+W+' '+H);
   all.push({id,x,y,bw,bh})
  }
 };
 return {view,window,doc,el,pump,click,key,ptr,until,checkButtons,get raw(){return raw},size(a,b){w=a;h=b;window.emit('resize');pump()}}
}
{
 const d=dom(390,844),{view:v,click,key,pump,ptr,el,window,doc,until}=d;
 assert.equal(v.mode,'home');click('select');assert(!v.buttons.has('stage1'));click('back');click('begin');
 until(()=>v.s.clock>=2);
 const x=v.s.objects[0].x*390,y=v.s.objects[0].y*844;
 ptr('pointerdown',1,x,y);ptr('pointerup',1,x,y);assert.equal(v.s.cut,0);
 for(const type of ['pointercancel','lostpointercapture']){
  ptr('pointerdown',2,0,y);ptr(type,2,390,y);ptr('pointermove',2,390,y);ptr('pointerup',2,390,y);
  assert.equal(v.s.cut,0);assert.equal(v.s.paths.size,0);assert(!el.game.hasPointerCapture(2))
 }
 ptr('pointerdown',3,0,y);ptr('pointermove',3,390,y,{buttons:0,pointerType:'mouse'});ptr('pointerup',3,390,y);assert.equal(v.s.cut,0);
 ptr('pointerdown',4,0,y);ptr('pointerup',4,390,y);assert.equal(v.s.cut,1);assert.equal(v.s.peak,1);
 until(()=>v.s.clock>=4.185);
 ptr('pointerdown',4,0,844*.321);ptr('pointermove',4,0,20,{getCoalescedEvents:()=>[{pointerId:4,clientX:397,clientY:844*.321+9}]});
 ptr('pointerup',4,0,20);assert.equal(v.s.cut,3);assert.equal(v.s.twin,1);assert.equal(v.s.score,69);
 ptr('pointerdown',8,100,60);window.emit('blur');pump();assert.equal(v.mode,'pause');assert.equal(v.s.paths.size,0);
 assert(!el.game.hasPointerCapture(8));const now=v.s.clock;pump(30000);assert.equal(v.s.clock,now);
 click('option1');assert.equal(v.mode,'help');click('back');click('primary');assert.equal(v.s.clock,now);
 doc.hidden=true;doc.emit('visibilitychange');pump();assert.equal(v.mode,'pause');doc.hidden=false;key(' ');assert.equal(v.mode,'play');
 d.size(844,390);assert.equal(v.mode,'pause');key('r');assert.equal(v.s.score,0);assert.equal(v.s.clock,0);
 key('Escape');click('option2');click('endless');const seed=v.s.seed;
 until(()=>v.mode==='result');assert.equal(v.s.miss,9);click('primary');assert.equal(v.s.seed,seed);
}
{
 const d=dom(390,844),{view:v,click,ptr,pump}=d;
 click('begin');let id=6,deadline=1500,next=0;
 while(v.mode==='play'&&deadline-->0){
  pump();if(v.mode!=='play'||v.s.time<next)continue;
  const a=motion(v.s,390,844);if(!a)continue;
  ptr('pointerdown',id,...a[0]);for(const z of a.slice(1))ptr('pointermove',id,...z);ptr('pointerup',id,...a.at(-1));id++;next=v.s.time+.24
 }
 assert.equal(v.mode,'result');assert.equal(v.s.phase,'win');assert.equal(v.p.medals[0],3);assert.equal(v.s.cut,30);
 const d2=dom(390,844,d.raw);d2.click('select');assert(d2.view.buttons.has('stage1'));assert(!d2.view.buttons.has('stage2'));
 d2.click('stage1');assert.equal(d2.view.s.index,1);assert.equal(d2.view.p.points[0],v.s.score);
 click('primary');assert.equal(v.s.index,1);
 console.log('UI touch replay stage one: 30 cuts, 3 seals, persistent points',v.p.points[0]);
 const b=dom(320,568,null,true);b.click('sound');b.click('begin');b.until(()=>b.view.mode==='result');assert.equal(b.view.s.phase,'lost');
}
for(const [w,h] of [...dim,[320,320],[390,465],[1360,420]]){
 const d=dom(w,h),{click,checkButtons}=d;
 checkButtons();click('select');checkButtons();click('back');click('help');checkButtons();click('back');
 click('begin');checkButtons();d.until(()=>d.view.s.clock>4.16);
 d.ptr('pointerdown',19,w*.13,h*.321);d.ptr('pointermove',19,w*.85,h*.321);d.ptr('pointerup',19,w*.85,h*.321);d.pump();
 assert.equal(d.view.s.cut,2);click('pause');checkButtons()
}
console.log('PASS: replay / negative / storage / touch / pause / nine layouts');
