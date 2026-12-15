'use strict';
// Offline regression suite: run with Node. It tests the engine from the actual deliverable,
// not a fork of the physics. No browser state, files, timers, or network calls are needed.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const file=path.join(__dirname,'../web/games/platform.html');
const html=fs.readFileSync(file,'utf8'),app=html.split('<script>')[1].split('</script>')[0];
new vm.Script(app);assert(!/<script[^>]+src=|https?:\/\/|fetch\(|XMLHttpRequest|WebSocket\(/i.test(html));
const src=['physics','tapes'].map(name=>app.split('/* '+name+':start */')[1].split('/* '+name+':end */')[0]).join('\n');
const core=vm.runInNewContext(src+'\n;({newRoom,rooms,tick,tapes,valid,roof,faceWall,land,side,vertical,lose,keys,expand,HZ,DT,TRACE_LIMIT,traceKey,traceInput,savedTrace,advanceTrace})',{Math});
const {newRoom,rooms,tick,tapes,valid,roof,side,vertical,lose,keys,expand,HZ,DT}=core;
const eq=(a,b,tol=.00001,msg='')=>assert(Math.abs(a-b)<tol,msg+' '+a+' vs '+b);
const log=(s,m)=>s.log.includes(m), counts={};
function steps(s,n,w){for(let i=0;i<n;i++)tick(s,typeof w==='string'?keys(w):w);return s}
function off(id,x,y){return Object.assign(newRoom(id),{x,y,g:-1,grace:0})}
function bounds(s){
 assert(Number.isFinite(s.x+s.y+s.vx+s.vy+s.st)&&s.st>=0&&s.st<=100&&[0,1].includes(s.stock));
 assert(s.x>=4-.00001&&s.x<=380+.00001&&s.y>=12-.00001,JSON.stringify(s));
 assert(s.dead||valid(s,s.x,s.y),'inside solid '+JSON.stringify(s));
}
const summary=[];let realTicks=0;
function play(i,gold,hz){
 const trace=expand(tapes[i][+gold]),s=newRoom(i);let a=0,t=0,j=0,d=0,r=0;
 while(t<trace.length&&!s.done&&!s.dead){
  a+=HZ;
  while(a>=hz&&!s.done&&!s.dead&&t<trace.length){
   a-=hz;tick(s,keys(trace[t++]));bounds(s);realTicks++;
   for(let e of s.log){counts[e]=(counts[e]||0)+1;if(e==='dash')d++;if(e==='jump')j++;if(e==='ring')r++}
  }
 }
 assert(s.done&&!s.dead&&s.fails===0,'No legitimate arrival: '+JSON.stringify(s));
 assert.equal(s.mail,gold,'Incorrect optional mail '+i);
 assert(s.g>=0&&Math.abs(s.x-rooms[i].goal[0])<12&&s.y===rooms[i].goal[1]);
 assert(!rooms[i].switch||s.lever);if(i===5||i===9)assert.equal(r,2);
 if(!gold)assert(s.t<=rooms[i].par*HZ,'No valid time medal at '+i);
 let t0=s.t;tick(s,keys('lc'));assert.equal(s.t,t0,'completed timer must stop');
 return {t:t0,x:s.x,y:s.y,d,j,r,st:s.st}
}
assert.equal(rooms.length,10);assert.equal(tapes.length,rooms.length);
const expected=[[297,497],[289,496],[277,450],[468,675],[297,490],[206,311],[380,756],[403,611],[510,742],[226,572]];
for(let i=0;i<10;i++){
 const a=[];
 for(const gold of [false,true]){
  const base=play(i,gold,120);
  for(let rate of [30,60,90,144])assert.deepStrictEqual(play(i,gold,rate),base,'input trace diverged at '+rate);
  assert.equal(base.t,expected[i][+gold]);a.push(base)
 }
 summary.push({room:rooms[i].n,mainTicks:a[0].t,goldTicks:a[1].t,jumps:a[0].j,dashes:a[0].d,refills:a[0].r});
}
console.table(summary);
for(const e of ['vault','spring','switch','break','ring','mail','jump','dash','land','release','done'])assert(counts[e]>0,e);
assert.equal(counts.done,100);assert.equal(counts.mail,50);
// Counterfactual replays: this fixed route should fail or lose its optional
// mail if its critical input is removed. This does not prove every other
// possible route needs the same move.
const assertRouteBreak=(i,gold,change)=>{
 const route=expand(tapes[i][+gold]),s=newRoom(i);
 for(const key of route){tick(s,keys(change(key)));bounds(s);if(s.done||s.dead)break}
 assert(!s.done||s.mail!==gold,'no consequence in '+rooms[i].n+' '+gold);
};
const diag=w=>w.includes('x')&&/[rl]/.test(w)?w.replace('u',''):w,
  up=w=>w.includes('x')&&!/[rl]/.test(w)?w.replace('u',''):w,
  grip=w=>w.replace('c','');
for(const i of [1,2,4,8,9])for(const gold of [false,true])assertRouteBreak(i,gold,diag);
assertRouteBreak(5,true,diag);
for(const i of [0,1,2,6,9])assertRouteBreak(i,true,up);
for(const i of [3,8])for(const gold of [false,true])assertRouteBreak(i,gold,grip);
// The backtracking jobs in rooms 4 and 9 add horizontal reversals and a
// second climb or jump; they are not just a scoring dot on the normal line.
for(const i of [3,8]){
 const f=i===3?'l':'r';
 assert(!expand(tapes[i][0]).some(w=>w.includes(f)));
 assertRouteBreak(i,true,w=>w.replace(f,''));
}
// Real game input codec is bounded, encodes all 72 direction/action tuples
// without collisions, and a persisted fastest ghost follows each physics tick.
const {traceKey,traceInput,savedTrace,advanceTrace,TRACE_LIMIT}=core;
const codes=new Set();
for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)for(let b=0;b<8;b++){
 const cmd={x,y,j:!!(b&1),d:!!(b&2),c:!!(b&4)},k=traceKey(cmd);
 assert.deepEqual({...traceInput(k)},cmd);codes.add(k);
}
assert.equal(codes.size,72);
for(const item of [null,{best:2,trace:'A'},{best:1,trace:'x'},{best:1,trace:'/'},{best:1,trace:'\n'},{best:TRACE_LIMIT+1,trace:'1'.repeat(TRACE_LIMIT+1)}])assert.equal(savedTrace(item),'');
for(let i=0;i<10;i++)for(const gold of [false,true]){
 const frames=expand(tapes[i][+gold]).slice(0,expected[i][+gold]);
 const track=frames.map(w=>traceKey(keys(w))).join('');
 const e={runner:newRoom(i),track:savedTrace(JSON.parse(JSON.stringify({best:frames.length,trace:track})))};
 assert.equal(e.track,track);
 let g=newRoom(i);
 for(const w of frames){
  tick(g,keys(w));advanceTrace(e);assert.equal(e.runner.x,g.x);assert.equal(e.runner.y,g.y);assert.equal(e.runner.st,g.st);
  assert.equal(e.runner.mail,g.mail);assert.equal(e.runner.t,g.t)
 }
 assert(e.runner.done);assert.equal(e.runner.mail,gold);advanceTrace(e);assert.equal(e.runner.t,frames.length);
}
// From both sides, 100 subpixel offsets into the narrowest freestanding tower.
for(const sign of [-1,1])for(let k=0;k<100;k++){
 const edge=sign>0?232:268,s=off(8,edge-sign*(k+.5)/3,128);
 tick(s,keys(sign>0?'rx':'lx'));
 for(let n=0;n<21;n++){tick(s);bounds(s);assert((s.x-edge)*sign<=1e-6)}
 eq(s.x,edge);assert(!s.dead);
}
console.log('PASS: 22 route ablations, 20 saved ghost traces, 200 high-speed side-wall collisions.');
let mean=0,n=0;
for(const x of [-1,0,1])for(const y of [-1,0,1])if(x||y){
 let s=off(0,184,84);s.vy=-220;
 tick(s,{x,y,d:true});assert(log(s,'dash'));assert(!s.stock);
 steps(s,3);eq(s.x,184);eq(s.y,84);assert.equal(s.dash,17);
 steps(s,17);assert(log(s,'release'));assert.equal(s.dash,0);
 let d=Math.hypot(s.x-184,s.y-84);eq(d,392*17/HZ);
 mean+=d;n++;eq(s.vx,x/Math.hypot(x,y)*163);eq(s.vy,y/Math.hypot(x,y)*(y<0?138:222));
 if(x===0)eq(s.x,184);if(y===0)eq(s.y,84);
}
assert.equal(n,8);
for(let vy of [-220,200]){let s=off(0,184,84);s.vy=vy;tick(s,keys('rx'));steps(s,20);eq(s.vy,0)}
let s=newRoom(0);tick(s,keys('rx'));assert(log(s,'dash'));assert.equal(s.stock,0);
steps(s,12);assert(!s.stock);steps(s,9);assert(s.x>84);
s=off(0,170,100);tick(s,keys('x'));steps(s,33);tick(s,keys('x'));assert(!log(s,'dash')&&!s.stock);
s=off(5,156,130);tick(s);assert(!s.spent,'full dash should not consume a ring');s.stock=0;tick(s);assert(log(s,'ring')&&s.spent===1);s.stock=0;tick(s);assert(!s.stock,'no double refill');
s=off(5,150,130);tick(s,keys('rx'));steps(s,9);assert.equal(s.stock,1);tick(s,keys('ux'));assert(!log(s,'dash'),'refill should not cancel a running dash');
const jumpMeasures=[];
for(const hold of [1,120]){s=newRoom(0);let top=176;for(let t=0;t<125;t++){tick(s,{j:t<hold});top=Math.min(top,s.y);if(s.g===0)break}jumpMeasures.push({hold,height:176-top,landTick:s.t})}
assert(jumpMeasures[1].height>jumpMeasures[0].height*2);assert.equal(jumpMeasures[1].landTick,87);
for(let delay of [12,13]){
 s=newRoom(0);for(let t=0;t<110&&s.g===0;t++)tick(s,keys('r'));steps(s,delay-1,'r');tick(s,keys('rj'));assert.equal(log(s,'jump'),delay===12)
}
for(let early of [14,15]){
 s=newRoom(0);for(let k=1;k<=87;k++)tick(s,{j:k<72||k>=87-early});assert(log(s,'land'));assert.equal(log(s,'jump'),early===14);
 tick(s,{j:true});assert(!log(s,'jump'))
}
for(let delta of [3,4]){
 s=off(0,124,150+delta);s.dash=12;s.dx=1;
 assert.equal(side(s,.5),delta===3);assert.equal(log(s,'corner'),delta===3);bounds(s);
 s=off(1,152-delta,93);assert.equal(vertical(s,-.8,0),delta===3);assert.equal(log(s,'head'),delta===3);bounds(s)
}
s=off(3,135,128);tick(s,{c:true});assert.equal(s.hang,1);assert(s.st<100);
const startSt=s.st;tick(s,{c:true,j:true});assert(log(s,'climbJump'));eq(s.st,startSt-20);
steps(s,5,'j');tick(s,keys('lj'));assert(log(s,'rebound')&&s.vx<0);eq(s.st,startSt);tick(s,keys('lj'));assert(!log(s,'rebound'));
s=off(3,135,128);s.st=.04;tick(s,keys('c'));assert(log(s,'tired')&&s.st===0&&!s.hang);tick(s,keys('c'));assert(s.vy>0&&!s.hang);
for(let d of [2,3]){s=off(3,135-d,128);tick(s,{j:true,x:-1});assert.equal(log(s,'wallJump'),d===2,'near wall recognition at '+d)}
s=off(3,135,128);steps(s,60,'uc');eq(s.y,98.5);eq(s.st,80.5);assert(s.g<0);
s=off(6,158,roof(rooms[6].solid[1],273));s.gt=273;s.g=1;steps(s,10);tick(s,{j:true});assert(s.vy<-253,'short lift carry');
s=off(8,180,161);s.g=3;steps(s,74);assert(s.g<0&&s.y>161,'crumble did not release');
s=off(5,195,158);tick(s);assert(s.dead&&log(s,'lost'),'spike did not trigger');
s=off(4,139,182.5);s.vy=200;tick(s);assert(log(s,'spring')&&s.vy<-350);
s=off(7,350,65);tick(s);assert(!s.done,'switch bypassed');
let max=0;
for(let i=0;i<100;i++){
 s=newRoom(i%10);s.mail=true;s.spent=3;s.fault[1]=0;s.st=2;s.stock=0;s.lever=true;lose(s);let n=0;
 while(s.dead&&n<100){tick(s);n++}
 max=Math.max(max,n);assert(log(s,'home'));assert.equal(n,38);assert.equal(s.fails,1);assert.equal(s.t,38);
 assert(s.stock&&!s.mail&&!s.lever&&!s.spent&&Object.keys(s.fault).length===0&&s.st===100&&s.g===0);
 assert.deepStrictEqual([s.x,s.y],Array.from(rooms[s.id].start));tick(s,{j:true});assert(log(s,'jump'),'no control on respawn')
}
let seed=671039;const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
let fuzz=0;
for(let i=0;i<10;i++){
 s=newRoom(i);let cmd={};
 for(let j=0;j<3800;j++){
  if(s.done)s=newRoom(i);
  if(j%11===0)cmd={j:rnd()<.26,d:rnd()<.19,c:rnd()<.57,x:rnd()<.63?(rooms[i].start[0]>190?-1:1):rnd()<.5?1:-1,y:rnd()<.32?-1:rnd()<.33?1:0};
  tick(s,cmd);bounds(s);fuzz++
 }
}
console.log('Trace completions:',counts.done,'Physics ticks:',realTicks,'Randomized input steps:',fuzz);
console.log('Eight-way travel:',(mean/8).toFixed(4),'Jump:',jumpMeasures,'Respawn:',max,'ticks;',Math.round(max*DT*1000),'ms');
console.log('PASS: actual HTML engine and 20 real input tracks. No browser/physical-device claims.');
