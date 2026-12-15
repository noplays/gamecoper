'use strict';
/* Offline tests: node tests/sling.cjs */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const file=process.argv[2]||path.join(__dirname,'../web/games/sling.html'),html=fs.readFileSync(file,'utf8');
const body=Array.from(html.matchAll(/<script>([\s\S]*?)<\/script>/g),v=>v[1]);
assert.equal(body.length,3);body.forEach(b=>new Function(b));
assert(!/<(?:iframe|link|img|script|audio|video)\b[^>]*(?:href|src)=|fetch\(|new WebSocket|eval\(|XMLHttpRequest|https?:\/\//i.test(html));
console.log(path.basename(file),Buffer.byteLength(html),'bytes',crypto.createHash('sha256').update(html).digest('hex'));
const G=Function(body[0]+';return Port')(),{fresh,fire,skill,stars,tick,preview,point,fall,L,quota}=G;
const aliases={b:'铜轮',p:'风泡',d:'折翼'};
const solutions=[
 [['b',26,89]],
 [['b',29,89]],
 [['b',44,77]],
 [['p',35,95],['b',26,98]],
 [['p',41,65]],
 [['p',38,95],['d',38,86]],
 [['b',32,98]],
 [['p',29,83],['b',26,74]],
 [['b',23,98]],
 [['p',38,89],['d',23,68],['d',35,86]],
 [['p',35,86],['d',47,95]],
 [['b',38,80],['d',53,74]]
];
function take(s,t,a,p,stop){
 const j=s.bag.indexOf(t);assert(j>=0);
 const before=JSON.stringify(s),trace=preview(s,a,p,j);
 assert.equal(before,JSON.stringify(s),'preview mutates world');
 assert.ok(fire(s,a,p,j));assert(!fire(s,a,p,0));let fired=false,contact;
 while(s.phase==='fly'){
   if(s.age===stop){fired=skill(s);assert(!skill(s))}
   tick(s);assert(s.age<=848);
   if(!contact)contact=s.events.find(e=>e.t==='bump');
   if(s.ball)for(let key of ['x','y','vx','vy'])assert(Number.isFinite(s.ball[key]));
 }
 const e=trace.at(-1);
 if(e?.impact&&!fired){
   assert(contact,'preview had no corresponding hit');
   assert.ok(Math.hypot(contact.x-e.x,contact.y-e.y)<.001,JSON.stringify([s.i,t,a,p,contact,e]))
 }
 return s.events.splice(0);
}
let targets=0,sim=0;
function route(i){
 let s=fresh(i);let events=[];
 for(let shot of solutions[i])events.push(...take(s,...shot));
 assert.equal(s.phase,'won',L[i].name);
 assert.equal(s.saved,L[i].n);assert.ok(s.stamp);assert.equal(stars(s),3);
 assert(s.shots<=quota[i]);assert(s.score>0);
 if(i===6)assert(events.some(e=>e.t==='in')&&events.some(e=>e.t==='out'),'portal not exercised');
 if(i===8)assert(events.filter(e=>e.t==='land').length>=2,'collapse not exercised');
 return {s,events}
}
for(let i=0;i<L.length;i++){
 const z=L[i],u=fresh(i),orig=JSON.stringify(u);targets+=z.n;
 for(let b of u.blocks)for(let c of u.blocks)if(b.id<c.id){
  assert(!(b.x+b.w>c.x&&c.x+c.w>b.x&&b.y+b.h>c.y&&c.y+c.h>b.y),'overlap at '+z.name)
 }
 for(let n=0;n<260;n++)assert(!fall(u),'unsettled layout '+z.name);
 assert.equal(orig,JSON.stringify(u));
 let run=route(i);assert.deepEqual(run,route(i),'simulation not deterministic');
 console.log(i+1,z.name,z.n+' locks',solutions[i].map(v=>aliases[v[0]]+v[1]+'°/'+v[2]+'%').join(' → '),'★3',run.s.score);
 while(u.phase==='aim')take(u,u.bag[0],4,26);
 assert.equal(u.phase,'lost');assert.equal(u.bag.length,0);assert.equal(stars(u),0);
 assert(!fire(u,33,87));assert.equal(JSON.stringify(fresh(i)),orig);
 for(let t of new Set(z.bag))for(let a=5;a<=80;a+=5)for(let p of [26,51,70,89,100]){
   let trial=fresh(i);take(trial,t,a,p);sim++;
   assert(['aim','won','lost'].includes(trial.phase));
   for(let b of trial.blocks)assert(Number.isFinite(b.y+b.vy));
   assert.equal(trial.bag.length,z.bag.length-1);
   assert.equal(trial.blocks.filter(b=>b.m==='c'&&!b.live).length,trial.saved)
 }
}
assert.equal(L.length,12);assert.equal(new Set(L.map(z=>z.name)).size,12);
let ex=fresh(0),[a,p]=point(ex,943,346,0,false);take(ex,'b',a,p);assert.equal(ex.phase,'won');
let drop=fresh(5),fx=take(drop,'d',45,81,142);assert(fx.some(e=>e.t==='fold')&&fx.some(e=>e.t==='pulse'));assert.equal(drop.saved,1);
let pulse=fresh(2),pl=take(pulse,'p',42,82,80);assert(pl.some(e=>e.t==='pulse'&&e.a===137));assert(!pl.some(e=>e.t==='bump'));
let stamped=fresh(0);take(stamped,'b',4,26);take(stamped,'b',26,89);assert.equal(stars(stamped),2);
console.log('locks:',targets,'deterministic clears:',L.length*2,'forced losses:',L.length,'preview/contact simulations:',sim,'active pulse and dive: pass');
const dummy=new Proxy({canvas:{width:1280,height:640},createImageData(w,h){return {data:new Uint8Array(w*h*4)}},createLinearGradient(){return dummy},createRadialGradient(){return dummy}},{get(o,k){return o[k]||(()=>{})}});
class Node{
 constructor(tag='div'){this.tagName=tag.toUpperCase();this.children={};this.dataset={};this.ls={};this.classList={add(){},toggle(){},remove(){}};this.disabled=false;this.value=0;this.textContent='';this.open=false}
 addEventListener(n,f){(this.ls[n]??=[]).push(f)}
 dispatch(n,v={}){let e={target:this,preventDefault(){},...v};for(let f of this.ls[n]||[])f(e)}
 querySelector(k){return this.children[k]??=(k==='canvas'?canvas():new Node())}
 querySelectorAll(k){return k==='.charts button'?Array.from(this.innerHTML.matchAll(/<button data-level="(\d+)" class=/g),m=>{let b=new Node('button');b.dataset.level=m[1];return b}):[]}
 getBoundingClientRect(){return {left:0,top:0,width:1280,height:640}}
 getContext(){return dummy}click(){if(!this.disabled)this.onclick?.({target:this})}
 setAttribute(k,v){this[k]=v}focus(){}close(){this.open=false}showModal(){this.open=true}setPointerCapture(){}
}
function canvas(){
 let b=new Node('canvas');b.width=1280;b.height=640;
 return b
}
const store=new Map();
function boot(fail=false){
 let doc=new Node(),win=new Node(),now=0,raf=null;
 let els=Object.fromEntries([...html.matchAll(/\bid="(\w+)"/g)].map(m=>[m[1],new Node()]));
 doc.getElementById=k=>{assert(els[k],'missing element '+k);return els[k]};
 doc.createElement=k=>k==='canvas'?canvas():new Node(k);doc.hidden=false;
 win.matchMedia=()=>({matches:false});win.devicePixelRatio=1;
 let ls={getItem(k){if(fail)throw Error('blocked');return store.get(k)},setItem(k,v){if(fail)throw Error('blocked');store.set(k,v)}};
 els.sea=canvas();
 Function('window','document','localStorage','requestAnimationFrame','setTimeout','clearTimeout',body.join('\n'))(win,doc,ls,f=>raf=f,()=>0,()=>{});
 const step=(n=1)=>{for(let k=0;k<n;k++)raf(now+=50)};
 const command=(cmd,v)=>els.modal.dispatch('click',{target:{closest(){return {dataset:{[cmd]:String(v)}}}}});
 const key=k=>doc.dispatch('keydown',{key:k});
 function pointer(evt,x,y){els.sea.dispatch('pointer'+evt,{clientX:x,clientY:y,button:0,pointerId:3})}
 return {els,step,key,command,pointer,doc,win}
}
let j=boot(),{els,step,key,command,pointer}=j;
assert.equal(els.levelName.textContent,'初航许可');assert.equal(els.left.textContent,3);
key('h');assert(els.modal.open);command('cmd','close');assert(!els.modal.open);
key('m');command('tab',2);assert(els.modal.innerHTML.includes('灯塔收班'));command('cmd','close');
pointer('down',196,436);pointer('move',80,496);pointer('cancel',80,496);assert.equal(els.left.textContent,3);
pointer('down',943,346);pointer('up',943,346);assert.equal(+els.angle.value,a);assert.equal(+els.power.value,p);
key(' ');step(4);key('p');let score=els.score.textContent;step(12);assert.equal(els.score.textContent,score);key('p');step(97);assert(els.modal.innerHTML.includes('货舱全部起飞'));
command('cmd','next');assert.equal(els.levelName.textContent,L[1].name);
els.angle.value=4;els.power.value=26;els.angle.oninput();els.action.click();step(90);
assert.equal(els.left.textContent,2);assert(!els.undo.disabled);
j=boot();assert.equal(j.els.left.textContent,2);j.key('z');assert.equal(j.els.left.textContent,3);assert(j.els.undo.disabled);j.key('r');assert.equal(j.els.angle.value,L[1].aim[0]);
j.pointer('down',196,436);j.pointer('move',88.58,495.55);j.pointer('up',88.58,495.55);j.step(110);assert(j.els.modal.innerHTML.includes('货舱全部起飞'));
j.command('cmd','next');
for(let i=2;i<L.length;i++){
 assert.equal(j.els.levelName.textContent,L[i].name);
 for(let [kind,angle,power] of solutions[i]){
  j.els['type'+kind].click();j.els.angle.value=angle;j.els.power.value=power;j.els.angle.oninput();j.key(' ');j.step(135)
 }
 assert(j.els.modal.innerHTML.includes(i===11?'全线通航':'货舱全部起飞'));
 if(i<11)j.command('cmd','next')
}
j=boot();assert.equal(j.els.levelName.textContent,L[11].name);assert(j.els.stars.textContent.includes('36'));
j.key('m');j.command('level',0);j.key('r');assert.equal(j.els.levelName.textContent,L[0].name);
store.set('kestrel.post/1','{no');assert.equal(boot().els.left.textContent,3);assert.equal(boot(true).els.left.textContent,3);
console.log('UI harness: pointer targeting, pull/release, cancel, sliders, keys, pause, modal, all 12 clears, save/restore, undo cap and blocked/corrupt storage pass. Canvas adapter: stub.');
