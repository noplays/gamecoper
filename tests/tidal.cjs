#!/usr/bin/env node
// Run from any directory: node tidal.cjs
// No dependencies. All logic is extracted from the shipped game, not a port.
// Active routes are deterministic, authored with knowledge of the schedule;
// each 0.9 s can collect, open a gate, or place exactly one rig under normal rules.
// Their success demonstrates reachability, not a human win-rate or a difficulty estimate.
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const html=fs.readFileSync(path.join(__dirname,'../web/games/tidal.html'),'utf8');
const js=id=>html.split('<script id="'+id+'">')[1].split('</script>')[0];
for(let id of ['lockwork','copperplate','pilot'])new vm.Script(js(id));
assert(!/<script[^>]+src=|https?:\/\/|fetch\(|XMLHttpRequest|WebSocket\(|\.innerHTML|eval\(/i.test(html));
const G=vm.runInNewContext(js('lockwork')+';Lock'),{maps,P,E}=G;
const copy=x=>JSON.parse(JSON.stringify(x)),same=(x,y)=>assert.deepEqual(copy(x),copy(y));
const fingerprint=crypto.createHash('sha256').update(html).digest('hex');
assert.equal(maps.length,15);assert.equal(Object.keys(E).length,7);assert.equal(Object.keys(P).length,8);
const tests=[],allPlans={};

const alt=['DEWTS','EWLTB','DBWES','BWEFS','DLEFW','BEWFS','DLWES','BWELS','DLEWF','BEWLS'];
const orders=['31524','24351','24135','42135','32415','15234','42351','24153','32415','31524'];
function run(i,b=0,pick=true,stop=999,debug=false){
 let j=i/3|0;j=2*j+(i%3===2);
 const m=maps[i],deck=b?[...alt[j]]:m.deck,s=G.create(i,deck),list=[],events=[];
 const roles=[...orders[j]].map(q=>+q-1);
 const cands=(r,k)=>{
  const all=[0,1,2,3,4,5,6,7];
  let a=all.slice();
  if(m.ridge[r]&&k==='E')a=[m.ridge[r],...all.filter(q=>q>=m.ridge[r])];
  else if(k==='S')a=[5,4,6,3,7];
  else if(k==='T')a=[5,6,4,7,3];
  else if(k==='W'&&m.tide[r]<999)a=[6,7,3,2,1,0];
  else if(k==='L')a=[0,1,2,3,4];
  return a.find(c=>!G.cell(s,r,c)&&!m.rocks.includes(''+(r+1)+(c+1))&&(P[k].wet||!G.wet(s,r,c)));
 };
 function count(r,k){return s.rigs.filter(p=>p.k===k&&(r<0||p.r===r)).length}
 function push(k,r){
  if(!deck.includes(k))return;
  let c=cands(r,k);if(c!=null)list.push({k,r,c})
 }
 function action(tick){
  if(s.t>stop)return;
  if(pick&&s.drops.length&&(s.drops[0].end-s.t<5.8||s.oil<95)){
   events.push([tick,'+'+G.pick(s)]);return;
  }
  if(s.next<=s.t){
   let v=s.foes.filter(e=>e.x<3.45||e.x<6.3&&(G.wet(s,e.r,0)||G.mist(s,e.r))||e.k==='z').sort((a,b)=>a.x-b.x);
   if(v.length){G.drain(s,v[0].r);events.push([tick,'R'+(v[0].r+1)]);return}
  }
  list.length=0;
  if(deck.includes('F')&&s.oil>65&&!((s.cd.F||0)>s.t)){
   let e=s.foes.filter(e=>e.x<3.2||'gz'.includes(e.k)&&e.x<7.45).sort((a,b)=>a.x-b.x)[0];
   if(e){
    for(let r of [e.r,e.r-1,e.r+1])for(let c of [Math.floor(e.x),Math.floor(e.x)-1,Math.floor(e.x)+1])if(!G.can(s,'F',r,c))list.push({k:'F',r,c});
   }
  }
  if(!m.final)for(let n of roles)if(!count(n,'D'))push('D',n);
  for(let n of roles){
   const has=!!count(n,'E')||!!count(n,'B')||!!count(n,'L');
   if(has)continue;
   if(m.ridge.length&&deck.includes('L'))push('L',n);
   else if(b===0&&deck.includes('B')&&m.port===0)push('B',n);
   else if(b===1&&deck.includes('L')&&m.tide[n]>999-1)push('L',n);
   else if(deck.includes('E'))push('E',n);
   else if(deck.includes('L'))push('L',n);
   else push('B',n);
  }
  let f=m.events.slice(s.events).filter(e=>e.k==='f');const air=[...new Set([...s.foes.filter(e=>e.k==='f'),...f].map(e=>e.r))];
  for(let n of air)if(!count(n,'W'))push('W',n);
  for(let n of roles)if(!count(n,'W'))push('W',n);
  for(let n of roles){
   if(deck.includes('E')&&!count(n,'E'))push('E',n);
   else if(deck.includes('L')&&!count(n,'L'))push('L',n);
   else if(deck.includes('B')&&count(n,'B')===1)push('B',n);
  }
  for(let n of roles){
   if(!count(n,'S'))push('S',n);
   if(!count(n,'T'))push('T',n);
  }
  for(let n of roles){
   if(count(n,'E')<3)push('E',n);
   if(count(n,'W')<2)push('W',n);
   if(count(n,'L')<3)push('L',n);
  }
  const a=(m.idx===12)?list.filter(({k})=>s.t>65||!'STE'.includes(k)).find(({k,r,c})=>!G.can(s,k,r,c)):list.find(({k,r,c})=>!G.can(s,k,r,c));
  if(a){const {k,r,c}=a;G.place(s,k,r,c);events.push([tick,k+(r+1)+(c+1)]);}
 }
 for(let tick=0;tick<8000&&!s.outcome;tick++){
  if(tick%27===0)action(tick);G.step(s)
 }
 if(s.outcome==='victory'&&stop===Infinity)allPlans[i+'-'+b]={deck,input:events.map(([tick,v])=>({tick,v})),stats:s.stats,gates:s.gates,rating:G.rating(s)};
 return [i,b,s.outcome,G.rating(s),~~s.t,s.lost+1,s.stats.placed,s.stats.lost,s.stats.washed,s.oil]
}


// Independently replay each route including dropping out and restoring mid-battle.
// Restore omits the static scenario and transient drawings, as in the client.
function replay(m,b,plan){
 let s=G.create(m.idx,plan.deck),n=0,restored=false;
 for(let t=0;t<8400&&!s.outcome;t++){
  if(n<plan.input.length&&plan.input[n].tick===t){
   const v=plan.input[n++].v;
   if(v[0]==='+')assert.equal(G.pick(s),+v.slice(1));
   else if(v[0]==='R')assert.equal(G.drain(s,+v[1]-1),'');
   else assert.equal(G.place(s,v[0],v[1]-1,v[2]-1),'');
  }
  if(t===Math.floor(m.end*15)){
   const {m:old,fx,...state}=s;s={...copy(state),m,fx:[]};restored=true
  }
  G.step(s);
  assert(s.oil>=0&&s.gates.length===5);
  assert.equal(s.oil,m.initial+(m.final?s.skyId*50:0)+s.stats.picked-s.stats.spent);
  assert.equal(s.rigs.length,new Set(s.rigs.map(p=>p.r*8+p.c)).size)
 }
 assert(restored);assert.equal(n,plan.input.length);assert.equal(s.outcome,'victory');
 same(s.stats,plan.stats);same(s.gates,plan.gates);
 assert.equal(G.rating(s),plan.rating);
 const final=JSON.stringify(s);G.step(s);assert.equal(final,JSON.stringify(s),'terminal state must be stable');
 return s
}
// Gift exactly one complete same-rig column at zero elapsed time, even
// overriding price, ordinary kit and cooldown. Respect rocks and flooded cells.
// This is deliberately stronger than any legal opening. Then, no input.
function staticColumn(m,k,c){
 const s=G.create(m.idx);s.oil=4000;s.deck=Object.keys(P);
 for(let r=0;r<5;r++){s.cd={};G.place(s,k,r,c)}
 for(let t=0;t<2450&&!s.outcome;t++)G.step(s,.0833333333);
 return s.outcome
}
let idle=0,puzzles=0,battles=0;
for(const m of maps){
 if(m.lock){
  const s=G.create(m.idx),p=G.plan(m);puzzles++;
  assert.equal(m.best,[5,7,9,10,12][m.port]);assert.equal(p.length,m.best);
  assert(new Set(m.link).size===5);assert(m.link.every((x,i)=>x!==i));
  for(let r of p){
   assert(G.press(s,r));assert(s.now.every(v=>v>=0&&v<=4));
   assert.equal(s.now.reduce((a,b)=>a+b),s.m.now.reduce((a,b)=>a+b))
  }
  assert.equal(s.outcome,'victory');assert.equal(G.rating(s),3);assert(!G.press(s,p[0]));
  const wrong=G.create(m.idx);
  while(!wrong.outcome){
   const r=wrong.now.findIndex((_,r)=>{const n=G.transfer(wrong.now,m,r);return n&&n.join('')!==m.want.join('')});
   assert(r>=0);assert(G.press(wrong,r))
  }
  assert.equal(wrong.outcome,'defeat');assert.equal(G.rating(wrong),0);
  tests.push({level:m.idx,name:m.name,shortest:p.map(x=>x+1).join('')});continue
 }
 battles++;assert(G.legal(m,m.deck));
 assert(m.events.length>=23&&m.peaks.length>=3);
 assert(m.events.every((e,n)=>e.r>=0&&e.r<5&&Object.hasOwn(E,e.k)&&(!n||e.t>=m.events[n-1].t)));
 assert(m.rocks.every(p=>/^[1-5][1-8]$/.test(p)));
 const report={level:m.idx,name:m.name,scheduled:m.events.length,routes:[]};
 for(let b of [0,1]){
  const x=run(m.idx,b,true,Infinity);assert.equal(x[2],'victory',m.name+' fails '+b);
  const plan=allPlans[m.idx+'-'+b],s=replay(m,b,plan);
  assert(plan.input.length>15);
  assert(plan.input.some(v=>v.v[0]==='+'));
  report.routes.push({kit:plan.deck.join(''),actions:plan.input.length,placed:s.stats.placed,opened:s.stats.drained,seconds:+s.t.toFixed(1),lost:s.stats.lost,gates:s.gates.filter(Boolean).length,medals:G.rating(s)});
  assert.equal(run(m.idx,b,true,12)[2],'defeat','12-second idle should fail '+m.name);
  assert.equal(run(m.idx,b,true,30)[2],'defeat','30-second idle should fail '+m.name);
 }
 const a=allPlans[m.idx+'-0'],b=allPlans[m.idx+'-1'];
 assert.notEqual([...a.deck].sort().join(''),[...b.deck].sort().join(''));
 const used=t=>[...new Set(t.input.map(q=>q.v[0]).filter(x=>x in P))].sort().join('');
 assert.notEqual(used(a),used(b),m.name+' both paths use same kit');
 if(m.idx)for(let k of Object.keys(P))for(let c=0;c<8;c++){
  assert.equal(staticColumn(m,k,c),'defeat',m.name+' static column '+k+c);idle++
 }
 tests.push(report)
}
assert.equal(battles,10);assert.equal(puzzles,5);assert.equal(idle,576);
const progress=G.medals([3,2,0,3,3]);same(progress.slice(0,6),[3,2,0,0,0,0]);assert(G.allowed(progress,2));assert(!G.allowed(progress,3));
for(const bad of [-1,1.5,15,NaN])assert.equal(G.allowed(progress,bad),false);
{
 const s=G.create(0);assert.equal(G.place(s,'D',2,0),'');assert(G.place(s,'D',0,0));
 assert.equal(G.place(s,'B',2,1),'');assert(G.place(s,'W',2,1));
 assert(G.place(s,'S',0,6));assert(G.remove(s,2,1));assert(!G.remove(s,2,1));
 assert.equal(s.oil,s.m.initial-35-60+30);
 for(let j=0;j<166;j++)G.step(s);
 assert(s.drops.length===2);assert.equal(G.pick(s),55);assert.equal(G.pick(s),0);
}
{
 const s=G.create(3);
 for(let q=0;q<300;q++)G.step(s);
 assert.equal(s.skyId,0);assert.equal(s.drops.length,0);
 const t=G.create(2);for(let q=0;q<244;q++)G.step(t);
 assert.equal(t.oil,t.m.initial+50);assert.equal(t.stats.missed,60);assert.equal(G.pick(t),0)
}
{
 const s=G.create(6);
 assert(G.wet(s,1,0));assert(!G.wet(s,3,0));assert(G.can(s,'B',1,1));
 assert.equal(G.drain(s,1),'');assert.equal(G.place(s,'B',1,1),'');assert(G.drain(s,2));
 const rig=G.cell(s,1,1);assert(!G.sleep(s,rig));s.t=20.01;assert(G.sleep(s,rig));s.t=32.01;assert(G.wet(s,3,0));
 assert.equal(G.drain(s,1),'');assert(!G.sleep(s,rig))
}
{
 const s=G.create(9),e=G.spawn(s,'r',1,7.5);
 assert(!G.visible(s,e));assert(G.mist(s,1));assert.equal(G.place(s,'W',1,0),'');assert(G.visible(s,e));assert(!G.mist(s,1));
 G.remove(s,1,0);assert(!G.visible(s,e));G.drain(s,1);assert(G.visible(s,e));s.t=22;assert(!G.visible(s,e));
}
{
 const s=G.create(14),e=G.spawn(s,'r',2,7.6);
 assert.equal(G.place(s,'E',2,0),'');for(let j=0;j<65;j++)G.step(s);assert.equal(e.hp,E.r.hp);
 assert.equal(G.place(s,'L',2,1),'');for(let j=0;j<48;j++)G.step(s);assert(e.hp<E.r.hp)
}
{
 const s=G.create(0);G.spawn(s,'r',1,0);G.spawn(s,'r',1,7);G.spawn(s,'r',3,7);
 G.defend(s);assert.equal(s.stats.washed,2);assert.equal(s.gates.filter(Boolean).length,4);
 s.t=2;G.spawn(s,'r',3,0);G.defend(s);assert.equal(s.gates.filter(Boolean).length,3);assert(!s.outcome);
 s.t=4;G.spawn(s,'r',1,.001);G.defend(s);assert.equal(s.outcome,'defeat');assert.equal(s.lost,1)
}
{
 const s=G.create(14),z=G.spawn(s,'z',2,3.9);G.hurt(s,z,E.z.hp*.51,'L');G.step(s);
 assert(z.rage);assert.equal(s.foes.filter(v=>v.k==='f').length,2);
 z.x=0;G.defend(s);assert.equal(s.outcome,'defeat');assert(s.gates[2])
}
// Browser-facing tests use a deliberately tiny DOM and Canvas stand-in;
// these exercise the shipped pointer controller, dialogs, save and restore,
// but do not claim raster quality, real browser timings, or physical devices.
function harness(store=new Map(),compact=true,blocked=false){
 let frame,ms=0,activeElement;
 const events={},nodes={},ctx=new Proxy({createRadialGradient:()=>({addColorStop(){}}),createLinearGradient:()=>({addColorStop(){}})},{get:(o,p)=>o[p]||(()=>{})});
 class Element{
  constructor(tag,id){this.tagName=tag;this.id=id;this.children=[];this.style={};this.hidden=false;this.open=false;this.dataset={};this.listeners={};this.textContent='';this.offsetWidth=compact?380:0;
   const tokens=new Set();this.classList={toggle:(name,on)=>on?tokens.add(name):tokens.delete(name),contains:s=>tokens.has(s)}
  }
  append(...a){this.children.push(...a)}
  get firstElementChild(){return this.children[0]}
  replaceChildren(...a){this.children=a}
  setAttribute(k,v){this[k]=v}
  getContext(){return ctx}
  getBoundingClientRect(){return {width:380,height:380*866/1320,left:4,top:51}}
  addEventListener(k,f){this.listeners[k]=f}
  click(){if(!this.disabled&&this.onclick)this.onclick()}
  focus(){activeElement=this}
  showModal(){this.open=true}
  close(){this.open=false}
 }
 for(const line of html.matchAll(/<([a-z]+)[^>]*id="([^"]+)"[^>]*>/g)){nodes[line[2]]=new Element(line[1],line[2])}
 nodes.progress.append(new Element('i'));
 const env={document:{getElementById:id=>nodes[id],createElement:t=>new Element(t),addEventListener:(k,v)=>events[k]=v,get activeElement(){return activeElement}},localStorage:{getItem:k=>{if(blocked)throw Error();return store.get(k)},setItem:(k,v)=>{if(blocked)throw Error();store.set(k,v)}},matchMedia:()=>({matches:compact}),window:{addEventListener:(k,v)=>events[k]=v},performance:{now:()=>ms},requestAnimationFrame:f=>{frame=f},Path2D:class{},console};
 // Expose read-only snapshots to check user-visible progress without adding any
 // debug hooks or extra capabilities to the delivered file.
 const inspect='globalThis.state=()=>JSON.parse(JSON.stringify({s,mode,i,practice,paused,stars,sel}));';
 const pilot=js('pilot').replace('read();audioLabel();',inspect+'read();audioLabel();');
 vm.runInNewContext(js('lockwork')+'\n'+js('copperplate')+'\n'+pilot,env);
 const tick=n=>{for(let i=0;i<n;i++){ms+=1000/30+1e-6;frame(ms)}};
 function point(r,c,type='touch'){const ev={clientX:4+380*(144+128*(c+.5))/1320,clientY:51+380*(248+114*(r+.5))/1320,button:0,isPrimary:true,pointerType:type};nodes.field.listeners.pointerdown(ev)}
 const btn=(root,n)=>{for(let v of root.children){if(v.tagName==='button'&&v.textContent.startsWith(n))return v;let sub=btn(v,n);if(sub)return sub}};
 return {n:nodes,store,btn:n=>{const q=btn(nodes.body,n);assert(q,'control missing '+n);q.click()},point,tick,events,state:env.state,env}
}
{
 let h=harness();h.n.start.click();assert.equal(h.state().mode,'fight');assert(h.n.radar.children.every(b=>b.firstElementChild.textContent.length>0));
 h.tick(120);assert.equal(h.state().s.t,0);h.point(2,0);assert.equal(h.state().s.rigs.length,1);assert.equal(h.state().sel,'B');
 h.point(2,1);assert.equal(h.state().s.rigs.length,2);h.point(2,1);assert.equal(h.state().s.rigs.length,2);
 h.tick(180);const n=h.state().s.oil;h.n.collect.click();assert(h.state().s.oil>n);h.n.collect.click();assert.equal(h.state().s.drops.length,0);
 h.n.radar.children[2].click();assert.equal(h.state().s.stats.drained,1);h.n.radar.children[1].click();assert.equal(h.state().s.stats.drained,1);
 h.events.pagehide();const a=h.state();assert(a.paused);h.tick(90);assert.equal(h.state().s.t,a.s.t);
 h=harness(h.store);assert(!h.n.resume.hidden);h.n.resume.click();assert(h.state().paused);assert.equal(h.state().s.t,a.s.t);assert.equal(h.state().s.oil,a.s.oil);
 h.n.continue.click();h.tick(6);assert(h.state().s.t>a.s.t);
 h.n.chart.click();h.btn('查看航图');h.btn('5-3');assert(h.state().practice);
 const snapshot=Array.from(h.store.values())[0];
 h.n.start.click();h.point(2,5);h.tick(72);assert.equal(h.state().s.rigs.length,1);
 h.events.pagehide();assert.equal(Array.from(h.store.values())[0],snapshot,'practice altered saved campaign');
 h=harness(h.store);h.n.resume.click();assert.equal(h.state().i,0);h.n.continue.click();h.tick(4100);
 assert.equal(h.state().s.outcome,'defeat');assert(!h.state().stars[0]);h.btn('再来一次');assert.equal(h.state().s.t,0)
}
{
 let h=harness(new Map(),false);h.n.start.click();const plan=allPlans['0-0'];let previous=0;
 for(const {v,tick} of plan.input){
  h.tick(tick-previous);previous=tick;
  if(v[0]==='+')h.n.collect.click();
  else if(v[0]==='R')h.point(v[1]-1,-1,'mouse');
  else{
   const btn=h.n.cards.children.find(x=>x.dataset.rig===v[0]);assert(btn);btn.click();h.point(v[1]-1,v[2]-1,'mouse')
  }
 }
 h.tick(1300);assert.equal(h.state().s.outcome,'victory');assert.equal(h.state().stars[0],3);
 assert(h.n.status.textContent.includes('已退 27'));h.btn('下一关');assert.equal(h.state().i,1);h.n.start.click();
 const route=G.plan(maps[1]),send=r=>h.n.locks.children[r].children[3].click();
 h.n.hint.click();assert.equal(h.state().s.hint,route[0]);send(route[0]);h.n.undo.click();assert.equal(h.state().s.history.length,0);
 send(route[0]);h.events.pagehide();h=harness(h.store);h.n.resume.click();h.n.continue.click();assert.equal(h.state().s.history.length,1);
 for(let r of route.slice(1))send(r);
 assert.equal(h.state().stars[1],3);h.btn('下一关');assert.equal(h.state().i,2);assert(!h.state().practice);
 h.n.start.click();h.n.cards.children[0].click();h.point(1,0);h.tick(120);assert.equal(h.state().s.oil,maps[2].initial-P.B.price+50);h.n.collect.click();assert.equal(h.state().s.oil,maps[2].initial-P.B.price+110)
}
{
 const h=harness(new Map(),true,true);h.n.start.click();h.point(2,0);h.tick(20);assert.equal(h.state().s.rigs.length,1)
}
console.log(JSON.stringify({file:'tidal.html',fingerprint,summary:{battles,activeWins:battles*2,midfightRestores:battles*2,earlyIdleFailures:40,nonTutorialStaticColumnFailures:idle,puzzles,mock:'PASS'},levels:tests},null,2));
