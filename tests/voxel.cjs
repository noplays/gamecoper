#!/usr/bin/env node
// Offline tests use the shipped engine and event listeners. No browser/device claims.
'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path'),crypto=require('node:crypto');
const html=fs.readFileSync(process.argv[2]||path.join(__dirname,'../web/games/voxel.html'),'utf8'),scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]);
assert.equal(scripts.length,2);
const D=Function(scripts[0]+';return Quarry;')();
const md=b=>crypto.createHash('sha256').update(b).digest('hex');
const aim=(s,x,y,z)=>{
 const p=s.p, dx=x-p.x,dy=y-p.y-D.EYE,dz=z-p.z;
 p.yaw=Math.atan2(dx,-dz);p.pitch=Math.atan2(dy,Math.hypot(dx,dz));assert(Math.abs(p.pitch)<=1.541,'not nearly vertical');
};
const run=(s,seconds,m={})=>{for(let i=0;i<Math.round(seconds*90);i++)D.tick(s,m,1/90)};
function walk(s,x,z,options={}){
 let p=s.p;let n=0;while(n++<1400){
  let dx=x-p.x,dz=z-p.z,d=Math.hypot(dx,dz);
  if(d<.066&&(!options.jumping||p.ground))break;
  let right=dx*Math.cos(p.yaw)+dz*Math.sin(p.yaw),forward=dx*Math.sin(p.yaw)-dz*Math.cos(p.yaw);
  const r=Math.min(1,d*2.42)/Math.max(d,.001);
  D.tick(s,{right:right*r,forward:forward*r,jump:options.jumping&&p.ground&&d>.4},1/90);
  if(s.dead){assert(options.death,'unexpected fall walking to '+x+' '+z);return}
 }
 run(s,.26);assert(n<1400,'stuck walking to '+[x,z]+' at '+[p.x,p.y,p.z]+' slot '+s.slot);assert(!D.collides(s,p.x,p.y,p.z));return n;
}
function height(s,h){
 assert(s.p.fly);for(let i=0;i<600;i++){
  let d=h-s.p.y;if(Math.abs(d)<.04)return;
  D.tick(s,{up:d>0,down:d<0},1/90);
 }assert.fail('blocked at height '+s.p.y+' to '+h)
}
const dig=(s,x,y,z)=>{
 aim(s,x+.5,y+.5,z+.5);
 const f=D.focus(s);assert.deepEqual([f?.x,f?.y,f?.z],[x,y,z],'correct face for excavation');
 assert(D.act(s,'dig').ok);assert.equal(D.at(s,x,y,z),0)
};
function save(s){
 const raw=D.encode(s),accept=D.decode(s.slot,raw);
 assert(accept,'failed load '+JSON.stringify(s.p));
 assert.deepEqual(accept.g,s.g);
 assert.equal(accept.lit,s.lit);assert.equal(accept.complete,s.complete);assert.equal(accept.track,s.track);
 assert.equal(accept.dirty.size,s.dirty.size);assert.deepEqual(accept.palette,s.palette);assert.equal(accept.sel,s.sel);
 assert.equal(accept.power,s.power);
 return accept;
}
function amber(s){
 walk(s,32.5,29.5);
 const p=s.p;
 p.yaw=0;p.pitch=0;run(s,1.25,{forward:1});assert(p.z>27.28&&p.z<27.5);
 assert.equal(D.at(s,32,13,26),38);walk(s,32.5,29.5);
 let hit=D.focus(s);assert.equal(hit.face,4);
 dig(s,32,13,26);
 p.yaw=0;run(s,1.25,{forward:1});assert(p.z>27.28&&p.z<27.5,'cannot walk through a one-block opening');
 walk(s,32.5,29.5);dig(s,32,12,26);
 s=save(s);
 for(let z of s.plan.walls.slice(1)){
  walk(s,32.5,z+2.6);
  for(let y of [13,12])dig(s,32,y,z);
 }
 walk(s,32.5,19.5);
 assert.equal(D.nearby(s),0);
 assert.equal(D.use(s).i,0);
 assert(!D.use(s).ok,'no double light');assert(s.lit&1);
 walk(s,32.5,34.5);
 return s;
}
function bridge(s,fail=true){
 walk(s,43.5,34.5);assert(!s.power);
 if(fail){
  walk(s,47.5,34.5,{death:true});run(s,1.3);assert(s.dead);assert.equal(s.falls,1);
  let pl=s.p.x;run(s,2,{right:1});assert.equal(s.p.x,pl);assert(!D.act(s,'dig').ok);
  assert.equal(save(s).p.x,D.start[0]);D.home(s);walk(s,32.5,34.5);walk(s,43.5,34.5);
 }
 D.chosen(s,2);assert(!D.aid(s).ok);
 D.chosen(s,1);
 for(let j=0;j<s.plan.rail.length;j++){
  let [x,y,z]=s.plan.rail[j];
  let v=D.snap(s);assert(v&&v[0]===x&&v[2]===z,'snap across gap '+[x,z]+' got '+v);assert(D.aid(s).ok);
  assert.equal(D.at(s,x,11,z),1);walk(s,x+.5,z+.5);
 }
 assert(s.power);
 assert(D.history(s).ok);assert(!s.power);assert(D.history(s,true).ok);assert(s.power);
 s=save(s);walk(s,50.5, s.slot===1?36.5:34.5);walk(s,54.5,34.5);assert.equal(D.nearby(s),1);assert.equal(D.use(s).i,1);
 walk(s,50.5,s.slot===1?36.5:34.5);for(let [x,y,z] of s.plan.rail.slice().reverse())walk(s,x+.5,z+.5);
 walk(s,32.5,34.5);return s;
}
function west(s,flight=false){
 if(flight){D.fly(s);height(s,16.2);walk(s,14.5,34.5);D.fly(s);run(s,.65)}
 else walk(s,14.5,34.5,{jumping:true});
 assert(Math.abs(s.p.y-16)<.01);
 assert.equal(D.nearby(s),2);assert(!D.use(s).ok,'unfinished window cannot be lit');
 for(const [x,y,z,b] of s.plan.panes){
  walk(s,14.5,z+.5);
  D.chosen(s,b);assert.equal(D.snap(s)[3],b);assert(D.aid(s).ok);
 }
 assert.equal(D.windowOK(s),s.plan.panes.length);walk(s,14.5,34.5);
 assert.equal(D.use(s).i,2);
 walk(s,32.5,34.5);return s;
}
function returnTrip(s){
 assert.equal(s.lit,7);walk(s,32.5,39.5);assert.equal(D.nearby(s),3);
 assert.equal(D.use(s).i,3);assert(s.complete);assert(!D.use(s).ok);
 const t=save(s);assert.equal(t.track,-1);assert.equal(t.dirty.size,2*s.plan.walls.length+s.plan.rail.length+s.plan.panes.length);
 assert.equal(D.at(t,32,12,26),0);assert.equal(D.at(t,32,13,26),0);
 assert(!D.collides(t,t.p.x,t.p.y,t.p.z));return t;
}
const seedHashes=new Set();
for(let i=0;i<3;i++){
 let s=D.generate(i);assert.deepEqual(s.g,D.generate(i).g);
 seedHashes.add(md(s.g));assert(s.g.every(b=>b>=0&&b<=40));
 assert.equal(D.nearby(s),-1);assert(!D.use(s).ok,'cannot remotely use the lamps');
 for(let cross of D.beacons)assert(s.lock[D.id(...cross.v)]);
 s=amber(s);s=bridge(s);s=west(s);s=returnTrip(s);
 console.log(D.worlds[i][0],s.dirty.size,'edits,',s.falls,'fall,',Math.round(s.minutes*60),'s');
 s=D.generate(i);walk(s,32.5,34.5);s=west(s,true);s=bridge(s,false);s=amber(s);s=returnTrip(s);assert.equal(s.falls,0);
 console.log('alternate order + flight',Math.round(s.minutes*60),'s');
}
assert.equal(seedHashes.size,3);
// Regular first-person operations: no socket assist, no direct mutation of geometry.
{
 let s=D.generate(0);
 walk(s,32.5,34.5);
 aim(s,34.5,11.96,34.5);
 let f=D.focus(s);assert.equal(f.face,2);assert.deepEqual(f.n,[0,1,0]);
 D.chosen(s,31);assert(D.act(s,'add').ok);assert.equal(D.at(s,34,12,34),31);
 aim(s,34.5,12.46,34.5);f=D.focus(s);
 assert.equal(f.face,1);assert.deepEqual(f.n,[-1,0,0]);
 D.chosen(s,24);assert(D.act(s,'add').ok);assert.equal(D.at(s,33,12,34),24);
 aim(s,33.5,12.10,34.5);f=D.focus(s);
 assert.deepEqual(f.n,[-1,0,0]);assert.equal(f.x,33);
 assert.match(D.act(s,'add').msg,/后/);assert.equal(D.at(s,32,12,34),0);
 D.chosen(s,27);assert(D.act(s,'pick').ok);assert.equal(s.palette[s.sel],24);
 dig(s,33,12,34);walk(s,33.5,34.5);
 assert(!D.history(s).ok,'undo cannot put a block inside the player');
 walk(s,32.5,34.5);assert(D.history(s).ok);assert(D.history(s,true).ok);
 let v=D.encode(s);s=save(s);assert.equal(D.at(s,34,12,34),31);
 assert.equal(s.dirty.size,1);assert.equal(D.at(s,33,12,34),0);
 dig(s,34,12,34);assert.equal(s.dirty.size,0);
 // Check all six target normals on one free-floating cube through normal add/remove.
 D.fly(s);height(s,13.5);
 aim(s,35.5,11.97,34.5);D.chosen(s,6);
 for(let h=12;h<=14;h++){
  aim(s,35.5,h-.04,34.5);assert(D.act(s,'add').ok);assert.equal(D.at(s,35,h,34),6);
 }
 aim(s,35.5,13.5,34.5);assert(D.act(s,'dig').ok);
 for(let i=0;i<6;i++){
  let dir=D.dirs[i],o=[35.5,14.5,34.5].map((v,j)=>v+dir[j]*1.3),hit=D.ray(s,o,dir.map(x=>-x),1.4);
  assert(hit);assert.equal(hit.face,i);assert.equal(hit.block,6);
  assert.equal(hit.tile,D.id(35,14,34));assert.deepEqual(hit.n,dir);
  assert(!D.ray(s,o,dir.map(x=>-x),.79));
 }
 assert(!D.ray(s,[2.5,31,2.5],[0,0,0]));
 const p=s.p;p.yaw=0;p.pitch=0;
 const c=D.camera(p,600,360);assert.deepEqual(D.project(c,[p.x,p.y+D.EYE,p.z-3]),[300,180,3]);
 assert(!D.project(c,[p.x,p.y+D.EYE,p.z+3]));assert(D.project(c,[p.x+1,p.y+D.EYE,p.z-3])[0]>300);
 // Recompute integrity tag as well: invalid contents are rejected, not just corrupted bytes.
 let rewrap=(change)=>{
  let record=JSON.parse(JSON.parse(v).data);change(record);let data=JSON.stringify(record);
  return JSON.stringify({data,sum:D.checksum(data)});
 };
 let bad=[null,'','{}','[1,2]','?'.repeat(1000001),v.substring(1),v.replace('changes','xchanges')];
 for(let edit of [r=>r.pos.x=-1,r=>r.pos.z=80,r=>r.pos.y=11,r=>r.pos.pitch=4,r=>r.pos.fly=1,r=>r.version=123,r=>r.slot=1,r=>r.lit=9,r=>r.complete=true,r=>r.palette[2]=40,r=>r.palette[2]=r.palette[5],r=>r.falls=-1,r=>r.minutes=1e12,r=>r.track=9,r=>r.sel=-1,r=>r.changes='bad!',r=>r.changes=btoa('123'),r=>r.changes=btoa(String.fromCharCode(255,255,255,0)),r=>r.changes=btoa(String.fromCharCode(0,0,0,100)),r=>{let j=D.id(...D.beacons[0].v);r.changes=btoa(String.fromCharCode(j&255,(j>>8)&255,(j>>16)&255,0))},r=>r.changes=btoa(atob(r.changes).repeat(2))])bad.push(rewrap(edit));
 for(let raw of bad)assert.equal(D.decode(0,raw),null,'accepted malformed data '+String(raw).slice(0,150));
 assert.equal(D.decode(2,v),null);
 console.log('PASS: six contact faces, placement, removal, reach, undo clipping, palette, '+bad.length+' invalid saves and cross-world rejection.');
}
{
 let s=D.generate(0);walk(s,32.5,34.5);walk(s,43.5,34.5);
 D.fly(s);height(s,14);walk(s,48.5,34.5);height(s,9.15);
 assert(!s.power);
 // Assisted windows are optional. Here edits use real adjacent face targets in mid-air.
 for(let x=45;x<=49;x++){
  walk(s,x+.5,34.5);
  aim(s,x-.5,11.9,34.5);let hit=D.focus(s);
  assert.equal(hit.face,0);assert.equal(hit.x,x-1);D.chosen(s,1);
  assert(D.act(s,'add').ok);
 }
 assert(s.power);assert.equal(s.dirty.size,5);
 assert(D.history(s).ok);assert(!s.power);assert(D.history(s,true).ok);assert(s.power);
 console.log('PASS: third bridge traversal using free flight and surface-normal targeting, without snap.');
}
{
 const s=D.generate(0),tex=D.atlas(),mesh=D.mesh(s);
 assert.equal(tex.length,128*128*4);assert(mesh.length>200000&&mesh.length%27===0);assert(mesh.every(Number.isFinite));
 const take=()=>D.softImage(s,D.camera(s.p,200,112),tex,new Uint8ClampedArray(200*112*4));
 const day=take();assert(new Set(new Uint32Array(day.buffer)).size>150);assert.equal(md(day),md(take()));
 s.night=true;const night=take();assert.notEqual(md(day),md(night));s.p.yaw+=1.2;assert.notEqual(md(night),md(take()));
 console.log('PASS: '+mesh.length/27+' finite mesh triangles; CPU 3D rendering, illumination and perspective.');
}
// Script wiring harness. This simulates inputs on JS listeners, not a DOM renderer or a real phone.
function setup(records){
 let ui,tm=0,raf,frames=0;
 const nop=()=>{},ctx=new Proxy({createImageData:(w,h)=>({width:w,height:h,data:new Uint8ClampedArray(w*h*4)}),putImageData:()=>frames++,createRadialGradient:()=>({addColorStop:nop})},{get:(o,k)=>o[k]||nop});
 function node(){
  const ev=new Map();
  return {style:{},classList:{toggle:nop,add:nop},firstElementChild:{style:{}},after:nop,focus:nop,querySelectorAll:()=>[],setAttribute:nop,setPointerCapture:nop,
   addEventListener:(k,f)=>ev.set(k,f),emit(k,e={}){assert(ev.has(k),k);ev.get(k)({target:this,preventDefault:nop,...e})},
   getBoundingClientRect:()=>({left:0,top:0,width:100,height:100}),getContext:k=>k==='2d'?ctx:null};
 }
 const els=new Map(),$=k=>{if(!els.has(k))els.set(k,node());return els.get(k)};
 const document={...node(),getElementById:$,querySelector:$,createElement:node},window=node();
 const env={document,window,localStorage:{getItem:k=>records.get(k)??null,setItem:(k,v)=>records.set(k,v)},performance:{now:()=>tm},innerWidth:390,innerHeight:844,devicePixelRatio:1,matchMedia:()=>({matches:true}),navigator:{maxTouchPoints:1},requestAnimationFrame:f=>raf=f,capture:q=>ui=q};
 let part=scripts[1].replace('initRenderer();size();title();requestAnimationFrame(frame);','$&capture({state:()=>s,mode:()=>mode,target,status,process});');
 Function(...Object.keys(env),scripts[0]+'\n'+part)(...Object.values(env));
 const btn=(kind,p={})=>({dataset:{do:kind,...p},closest:()=>null}),click=(kind,p)=>document.emit('click',{target:{closest:()=>btn(kind,p)},detail:1});
 const key=code=>{window.emit('keydown',{code});window.emit('keyup',{code})};
 const ptr=(q,x,y,id)=>({pointerId:id,clientX:x,clientY:y,pointerType:'touch',target:{closest:()=>btn(q)}});
 const step=seconds=>{for(let i=0;i<Math.round(seconds*60);i++){tm+=1000/60;ui.process(1/60,tm/1000)}};
 const paint=()=>{const f=frames;tm+=100;raf();assert.equal(frames,f+1)};
 return {...ui,$,window,document,click,key,ptr,step,paint};
}
{
 const records=new Map(),app=setup(records),{$,click,key,ptr,step,mode,document,window,paint}=app;
 assert.equal(mode(),'start');paint();click('begin');assert.equal(mode(),'brief');click('resume');assert.equal(mode(),'play');paint();
 let s=app.state(),p=s.p,z=p.z;
 $('stick').emit('pointerdown',ptr('',50,8,1));step(.5);assert(p.z<z-1);
 $('land').emit('pointerdown',ptr('',90,100,2));$('land').emit('pointermove',ptr('',148,81,2));assert(p.yaw>.2);
 document.emit('pointercancel',{pointerId:1});document.emit('pointercancel',{pointerId:2});step(.5);
 z=p.z;step(.5);assert(Math.abs(p.z-z)<.01);
 key('KeyB');assert.equal(mode(),'bag');click('choose',{id:30});assert.equal(s.palette[s.sel],30);
 key('KeyM');assert.equal(mode(),'map');click('track',{id:2});assert.equal(s.track,2);
 $('pad').emit('pointerdown',ptr('fly',0,0,3));document.emit('pointerup',{pointerId:3});assert(p.fly);
 let y=p.y;$('pad').emit('pointerdown',ptr('up',0,0,4));step(.5);document.emit('pointerup',{pointerId:4});assert(p.y>y+1);
 window.emit('blur');assert.equal(mode(),'pause');click('home');assert.equal(mode(),'play');
 walk(s,32.5,34.5);walk(s,14.5,34.5,{jumping:true});
 assert.equal(D.nearby(s),2);
 for(let [x,y,z,b] of s.plan.panes){
  walk(s,14.5,z+.5);assert.equal(app.target().a[3],b);key('KeyB');click('choose',{id:b});click('use');
 }
 assert.equal(D.windowOK(s),s.plan.panes.length);walk(s,14.5,34.5);key('KeyE');assert.equal(mode(),'lit');click('resume');paint();
 document.hidden=true;document.emit('visibilitychange');assert.equal(mode(),'pause');
 let newApp=setup(records);newApp.click('begin');assert.equal(newApp.mode(),'play');assert.equal(newApp.state().lit,4);assert.equal(D.windowOK(newApp.state()),3);
 let broken=setup(null);broken.click('free');assert.match(broken.status(),/不可用/);
 let corrupt=new Map([['cloud-quarry/v3/0','damaged']]),safe=setup(corrupt);safe.click('free');safe.click('pause');assert.equal(corrupt.get('cloud-quarry/v3/0'),'damaged');assert.match(safe.status(),/损坏/);
 console.log('PASS: simulated key, stick, simultaneous drag, cancellation, fly, pause, map, bag, context use, reload, and unavailable/corrupt storage.');
}
// Key event walk-through: use only real UI listeners and normal movement steps after a cold boot.
{
 const saves=new Map();let app=setup(saves);
 const key=k=>app.key(k),click=(k,p)=>app.click(k,p),s=()=>app.state();
 const hold=(k,t)=>{app.window.emit('keydown',{code:k});app.step(t);app.window.emit('keyup',{code:k});app.step(.23)};
 const on=(k)=>assert.equal(app.mode(),k);
 const boot=()=>{app=setup(saves);on('start');click('begin');on('play')};
 click('begin');click('resume');key('KeyM');click('travel',{id:0});on('play');
 key('KeyX');hold('ArrowDown',.18);key('KeyX');assert.equal(s().dirty.size,2);hold('KeyW',2.1);
 key('KeyE');on('lit');boot();assert.equal(s().lit,1);assert.equal(s().track,1);
 key('KeyM');click('travel',{id:1});key('Digit1');
 for(let n=0;n<3;n++)key('KeyE');
 assert.equal(s().dirty.size,5);
 // Walk off the unfinished bridge. The saved 3 rail cells survive the fall.
 hold('KeyW',1.12);app.step(1);on('lost');click('retry');on('play');assert.equal(s().falls,1);
 key('KeyM');click('travel',{id:1});hold('KeyW',.65);key('KeyE');key('KeyE');assert(s().power);
 hold('KeyW',1.7);key('KeyE');on('lit');click('travel',{id:2});
 for(let n of [3,2,4]){key('Digit'+n);key('KeyE')}
 assert.equal(s().dirty.size,10);key('KeyE');on('lit');click('travel',{id:3});key('KeyE');on('win');
 assert.equal(s().complete,true);assert.equal(s().falls,1);boot();
 assert.equal(s().complete,true);assert.equal(s().lit,7);assert.equal(s().dirty.size,10);assert.equal(s().track,-1);
 key('KeyR');assert.equal(s().brush,3);key('KeyR');assert.equal(s().brush,5);key('KeyP');boot();assert.equal(s().brush,5);
 key('KeyR');assert.equal(s().brush,1);
 console.log('PASS: key/click event journey, travel, reload after amber, intentional abyss fall/retry at 5 edits, bridge, window, return & complete reload.');
}
{
 // Long brush is atomic, undo/redo remain single actions, collision guards and blocked routes still apply.
 let s=D.generate(0);walk(s,32.5,34.5);aim(s,34.5,11.96,34.5);
 s.brush=5;D.chosen(s,7);assert(D.act(s,'add').ok);assert.equal(s.dirty.size,5);assert.equal(s.undo.length,1);
 assert(D.history(s).ok);assert.equal(s.dirty.size,0);assert(D.history(s,true).ok);assert.equal(s.dirty.size,5);
 assert.equal(save(s).brush,5);aim(s,34.5,12.55,34.5);let raw=D.encode(s);
 assert(!D.act(s,'add').ok);assert.equal(D.encode(s),raw);
 assert(D.travel(s,0));assert(!D.travel(s,3));assert(D.travel(s,1));assert(D.travel(s,2));assert(!D.travel(s,5));
 D.home(s);walk(s,32.5,33.5);aim(s,32.5,11.99,29.5);s.brush=1;
 assert(D.act(s,'add').ok);let p={...s.p};assert(!D.travel(s,0));assert.deepEqual(s.p,p);
 assert(D.history(s).ok);assert(D.travel(s,0));
 console.log('PASS: 5-cell beam placement, grouped undo/redo, atomic failure, route safety and locked return.');
}
// Exercise the real WebGL draw planner with a recording context. Compare each retained buffer
// against an independently built full-world mesh, including cross-chunk AO and lamp lighting.
{
 let next=0,cur=-1,n=0,upload=0,edits=0,elapsed=0,whole=0,bytesSaved=0,totalBytes=0;
 const payloads=[];
 const g=new Proxy({
  getShaderParameter:()=>true,getProgramParameter:()=>true,
  createBuffer:()=>next++,bindBuffer:(_,k)=>cur=k,
  bufferData:(_,v)=>{if(cur){n++;upload+=v.byteLength;payloads[cur-1]=Buffer.from(v.buffer,0,v.byteLength)}}
 },{get:(obj,k)=>k in obj?obj[k]:()=>{}})
 const draw=D.webgl({getContext:()=>g,width:1024,height:640},D.atlas());
 function check(s,kind){
  n=upload=0;
  let start=performance.now();draw.draw(s,D.camera(s.p,1024,640),1);
  let stop=performance.now();
  if(kind==='full')assert.equal(n,16);
  if(kind==='still'){assert.equal(n,0);return}
  if(kind==='edit')assert(n>0&&n<16);
  let amounts=0,light=D.lighting(s);
  for(let k=0;k<16;k++){
   const m=D.mesh(s,light,(k%4)*16,(k>>2)*16,16);
   assert(payloads[k].equals(Buffer.from(m.buffer,0,m.byteLength)), 'stale chunk '+k+' / '+s.slot+' : '+s.edits);
   amounts+=m.byteLength;
  }
  if(kind==='edit'){
   bytesSaved+=amounts-upload;totalBytes+=amounts;edits++;elapsed+=stop-start;whole+=n;
  }
 }
 for(let i=0;i<3;i++){
  let s=D.generate(i);check(s,'full');D.fly(s);check(s,'still');D.home(s);check(s,'still');
  D.travel(s,0);dig(s,32,13,26);check(s,'edit');dig(s,32,12,26);check(s,'edit');
  D.travel(s,1);D.chosen(s,1);
  while(D.snap(s)){assert(D.aid(s).ok);check(s,'edit')}
  D.travel(s,2);
  while(D.snap(s)){D.chosen(s,D.snap(s)[3]);assert(D.aid(s).ok);check(s,'edit')}
  assert(D.use(s).ok);check(s,'still');
  D.home(s);walk(s,32.5,34.5);D.chosen(s,7);s.brush=5;
  aim(s,31.5,11.93,31.5);assert(D.act(s,'add').ok);check(s,'edit');
  assert(D.history(s).ok);check(s,'edit');assert(D.history(s,true).ok);check(s,'edit');
  check(D.decode(s.slot,D.encode(s)),'full');
 }
 console.log('PASS: incremental mesh matches full rebuild:',edits,'edits;',whole+'/'+(16*edits),'chunk replacements;',Math.round(bytesSaved*100/totalBytes)+'% fewer geometry bytes submitted; recorded JS path '+(elapsed/edits).toFixed(2)+' ms/edit on this Node run (not FPS).');
}
console.log('SHA256',md(html));
