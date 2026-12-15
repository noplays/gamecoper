'use strict';
/**
 * node arena.cjs [arena.html]
 * Offline Node verification of the exact inline simulation plus the DOM input adapter.
 * No test controls, external packages or staging hooks are included in the shipped page.
 */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const html=fs.readFileSync(process.argv[2]||path.join(__dirname,'../web/games/arena.html'),'utf8'),body=[...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map(m=>m[1]);
assert.equal(body.length,3);for(let v of body)new Function(v);
assert(!/<(?:script|iframe|img|link)\s+[^>]*(?:src|href)=|fetch\(|XMLHttpRequest|WebSocket|eval\(/i.test(html));
console.log('inline sha256',crypto.createHash('sha256').update(html).digest('hex'),'bytes',Buffer.byteLength(html));
const G=Function(body[0]+';return Forge')(),{waves,gear,mods}=G;
function plan(s,i){
 if(s.phase==='chip')G.chip(s,[0,2,2,1,0,1,1,2,0][i*3+s.w/3-1]);
 if(s.hp<G.stats(s).max*.63&&s.money>=10)G.repair(s);
 let chosen=['ACBLKPRV','DFELKPON','GIHLKPOQ'][i];
 for(let n=0;n<5;n++){
 let options=s.cards.map((c,j)=>{
 let q=G.quote(s,j);
 if(!q?.valid)return[-1000,j];
 let score=chosen.indexOf(c.k),a=s.gear.filter(Boolean);
 let fit=(score<0?G.gear[c.k]?(a.length<3||s.w>4?24:-2):-8:45-score);
 if(a.length>=4&&!q.join&&G.gear[c.k])fit-=4;
 if(q.join)fit+=3;
 return [fit,j]
 }).sort((a,b)=>b[0]-a[0]);
 if(options[0][0]>0)G.buy(s,options[0][1]);else if(s.money>16&&s.rolls<2)G.roll(s);else break
 }
}
function walk(s,i,tactic='loop'){
 if(tactic==='idle')return[0,0,false];
 let r=s.run,p=r.p,a=r.t*.65,
 dx=512+310*Math.cos(a)-p.x,dy=322+201*Math.sin(a)-p.y;
 if(r.t<1.45){dx=1;dy=0}
 let vx=dx/Math.hypot(dx,dy),vy=dy/Math.hypot(dx,dy),dash=0;
 if(tactic==='aware'){
 let sec=Math.min(1,r.t/2),dmax=1e4;
 for(let e of [...r.en,...r.bul.filter(a=>a.bad),...r.rings.filter(a=>a.bad)]){
 if(e.boot>.32)continue;
 let x=p.x-e.x,y=p.y-e.y,d=Math.hypot(x,y),g=d-(e.rad||e.sz||e.size);
 dmax=Math.min(dmax,g);
 if(g<88&&d>0){
 let l=(1-g/88)*(e.rad?.55:e.sz?1.95:.95);vx+=l*x/d;vy+=l*y/d
 }}
 if(p.x<65)vx+=1;if(p.y<65)vy+=1;if(p.x>959)vx-=1;if(p.y>579)vy-=1;
 dash=dmax<25;
 }
 return[vx,vy,dash]
}
function fromSave(s){let a=G.checkpoint(s),b=G.restore(JSON.stringify(a));assert.deepEqual(b,a);return b}
function exercise(i,seed,hard=0,purchase=true,tactic='aware',resume=true){
 let s=G.create(i,seed,hard),trace=[],shots=0,rounds=0;
 for(let w=1;w<=12;w++){
 if(s.phase==='shop'||s.phase==='chip'){
 if(resume)s=fromSave(s);
 if(purchase)plan(s,i);else if(s.phase==='chip')G.chip(s,0);
 if(resume)s=fromSave(s);
 }
 assert(G.start(s));assert.equal(s.w,w);
 if(resume){
 const saved=fromSave(s.anchor);assert(G.start(saved));assert.deepEqual(saved.run,s.run);
 s=saved
 }
 let hit=0;
 while(s.phase==='play'){
 let steer=walk(s,i,tactic);if(steer[2]&&s.run.p.cd<=0)shots++;
 G.step(s,...steer);
 if(!hit&&s.run.down)hit=+s.run.t.toFixed(1);
 assert(Number.isFinite(s.run.p.x)&&s.run.p.x>=31&&s.run.p.x<=G.W-31);
 assert(Number.isFinite(s.run.p.y)&&s.run.p.y>=30&&s.run.p.y<=G.H-30);
 assert(s.money>=0&&s.hp>=0&&s.hp<=s.st.max&&s.run.tick<=waves[w-1][1]*60+2)
 }
 if(s.phase==='dead')break;
 assert.equal(s.run.tick,waves[w-1][1]*60);assert.equal(s.done,w);assert.equal(s.last.earn,s.last.looted+s.last.scrap+s.last.tax);rounds++;
 if(w%4===0){assert(hit>0);trace.push(hit)}
 }
 return {s,trace,rounds,shots}
}
const diagnostics=[];
for(let i=0;i<3;i++){
 let {s,trace,rounds,shots}=exercise(i,29731);
 assert.equal(s.phase,'win');assert.equal(rounds,12);assert.equal(trace.length,3);assert(s.money>=0&&shots>0&&s.total>s.money);
 diagnostics.push({pilot:G.hull[i][0],seed:29731,stage:s.done,hp:s.hp,score:s.kill,earned:s.total,spent:s.total-s.money,loadout:s.gear.filter(Boolean).map(v=>v.k+v.lv).join(' '),chips:s.chips,dashes:shots,bossTimes:trace})
}
console.table(diagnostics);
let idle=0,noBuy=[];
for(let i=0;i<3;i++)for(let seed of [29731,7016,771,1212,15225,26100,52,12345,999,71]){
 let {s}=exercise(i,seed,0,false,'idle',false);
 assert.equal(s.phase,'dead');assert.equal(s.w,1);assert.equal(s.reason,'armor');idle++;
 if(seed===29731){
 const before=s.run.tick;assert(G.redo(s));assert.equal(s.tries,1);assert.equal(s.hp,G.hull[i][4]);assert.equal(s.run.tick,0);
 while(s.phase==='play')G.step(s);assert.equal(before,s.run.tick);
 const fail=exercise(i,seed,0,false,'aware',true);assert.equal(fail.s.phase,'dead');noBuy.push(fail.s.w)
 }
}
console.log('idle fails on wave one',idle,'active no shop: waves lost',noBuy);
function first(i=0,seed=29731){
 let s=G.create(i,seed);assert(G.start(s));while(s.phase==='play')G.step(s,...walk(s,i,'aware'));assert.equal(s.phase,'shop');return fromSave(s)
}
let s=first();assert(!G.sell(s,0));assert(!G.repair(s));
const old=s.money,card={...s.cards[0]};
assert(G.pin(s,0));assert(G.roll(s));assert.equal(s.money,old-2);assert.equal(s.cards[0].k,card.k);assert.equal(s.cards[0].pin,true);
s=fromSave(s);assert(G.buy(s,0));assert.equal(s.gear[0].lv,2);assert.equal(s.money,old-2-card.price);assert(!G.buy(s,0));assert(!G.sell(s,0));
s=first();assert(G.buy(s,0,1));assert.equal(G.stats(s).groups[0],2);assert(G.stats(s).rate>1.3);
let q=G.quote(s,1,1);assert(q.swap);assert.equal(q.price,s.cards[1].price-G.salvage(s.gear[1]));
let before=s.money;assert(G.buy(s,1,1));assert.equal(s.gear[1].k,'G');assert.equal(s.money,before-q.price);assert(G.sell(s,1));assert.equal(s.money,before-q.price+5);
s=first();assert(G.pin(s,1));let k=s.cards[1].k;assert(G.buy(s,0));assert(G.start(s));while(s.phase==='play')G.step(s,...walk(s,0,'aware'));assert.equal(s.cards[1].k,k);assert(s.cards[1].pin);assert(G.pin(s,1));assert(!s.cards[1].pin);
assert(!G.restore('not-json'));assert(!G.restore({}));assert(!G.restore({...G.checkpoint(s),last:{earn:'<i>'}}));assert(!G.restore({...G.checkpoint(s),hp:0}));
s=G.create();G.start(s);let x=s.run.p.x;G.step(s,1,0);let frameStride=s.run.p.x-x;G.step(s,1,0,true);assert(s.run.p.x>x+3*frameStride&&s.run.p.inv>0&&s.run.p.cd>1);
let oldCd=s.run.p.cd;G.step(s,0,1,true);assert(s.run.p.cd<oldCd);assert.equal(s.run.p.y,G.H/2);
console.log('economy, pin, reload, retry, invalid save, swap, merge, sell, cooldown OK');
// Hard-mode seeds selected after a search. This checks existence, not a player win rate.
for(let [i,seed] of [[0,7016],[1,26100],[2,29731]]){
 const {s,trace,rounds}=exercise(i,seed,1,true,'aware',true);
 assert.equal(s.phase,'win');assert.equal(rounds,12);assert.equal(trace.length,3);
 console.log('storm',G.hull[i][0],'seed',seed,'hp',s.hp,'boss times',trace)
}
{
 let s=G.create(0,29731);G.start(s);
 // Take two warned heat eruptions before moving to exercise repair with actual currency.
 while(s.phase==='play'){if(s.run.t<7.26)G.step(s);else G.step(s,...walk(s,0,'aware'))}
 console.log('repair fixture: wave',s.w,s.phase,s.hp,s.money);
 assert.equal(s.phase,'shop');assert(s.hp<G.stats(s).max);
 let hp=s.hp,balance=s.money;assert(G.repair(s));assert.equal(s.hp,Math.min(G.stats(s).max,hp+26));assert.equal(s.money,balance-6);
 const saved=fromSave(s);assert.equal(saved.taken,1);assert.equal(saved.hp,s.hp);assert.equal(saved.money,s.money);
}
// DOM-adapter smoke: only dispatch normal public control events. No access to app internals.
// Canvas pixels and layout are checked separately in graphical QA.
{
const events=new Map(),elms={},db=new Map(),noop=()=>{},win={},root={};
function listen(target){target.addEventListener=(k,cb)=>{let h=events.get(target)||{};(h[k]??=[]).push(cb);events.set(target,h)};target.fire=(k,ev={})=>{for(let cb of events.get(target)?.[k]||[])cb({target,preventDefault:noop,...ev})};return target}
function el(id){if(!elms[id]){
 let e=listen({id,innerHTML:'',textContent:'',style:{setProperty:noop},clientWidth:id==='well'?390:id==='pad'?120:390,clientHeight:id==='well'?562:id==='pad'?128:562,width:390,height:562,
 getBoundingClientRect:()=>({left:0,top:0}),focus:noop,querySelector:()=>null,querySelectorAll:()=>[],classList:{add:noop,toggle:noop},setPointerCapture:noop,getContext:()=>({drawImage:noop})});elms[id]=e
 }return elms[id]}
let doc=listen({body:el('body'),getElementById:el,documentElement:el('html'),querySelector:()=>root}),screen=listen({matchMedia:()=>({matches:false}),scrollTo:noop,devicePixelRatio:1,width:390,scrollY:0}),raf=null;
const gfx={poster:noop,floorplate:()=>({}),render:noop,icon:noop,view:()=>({x:0,y:0,w:390,h:562})};
Function('document','window','innerWidth','localStorage','requestAnimationFrame','Forge','Plates','setTimeout','clearTimeout',body[2])(doc,screen,390,{getItem:k=>db.get(k),setItem:(k,v)=>db.set(k,v),removeItem:k=>db.delete(k)},cb=>raf=cb,G,gfx,noop,noop);
let time=0;const frame=n=>{for(let i=0;i<n;i++)raf(time+=1000/60)},tap=(a)=>doc.fire('click',{target:{closest:()=>({dataset:{action:a}})}}),press=(code)=>doc.fire('keydown',{code}),lift=code=>doc.fire('keyup',{code});
tap('guide');assert(!el('modal').hidden);press('Escape');assert(el('modal').hidden);tap('begin');frame(5);assert.equal(el('cockpit').hidden,false);assert.equal(el('timer').textContent,'22s');
let timer=el('timer').textContent;
press('KeyP');frame(98);assert.equal(el('timer').textContent,timer);press('Escape');frame(110);assert.notEqual(el('timer').textContent,timer);
el('pad').fire('pointerdown',{pointerId:1,clientX:94,clientY:64,pointerType:'touch',button:0});assert(el('nub').style.transform.includes('24px'));
el('dash').fire('pointerdown',{pointerId:2});frame(5);assert(el('dashLabel').textContent.endsWith('s'));
el('pad').fire('pointerup',{pointerId:1});assert.equal(el('nub').style.transform,'');
el('field').fire('pointerdown',{clientX:200,clientY:160,pointerType:'touch',pointerId:9,button:0});el('field').fire('pointermove',{clientX:235,clientY:190,pointerId:9});frame(14);el('field').fire('pointerup',{pointerId:9});
screen.fire('blur');assert(!el('modal').hidden);tap('home');assert(!el('cover').hidden);assert(!el('resume').hidden);tap('resume');frame(1190);assert(el('dialog').innerHTML.includes('耗尽'));
press('KeyR');frame(4);assert(el('modal').hidden);
let codes=['KeyD','KeyS','KeyA','KeyW'];for(let j=0;j<22;j++){let key=codes[j%4];press(key);frame(60);lift(key)}
frame(4);assert(!el('dock').hidden);assert(el('dock').innerHTML.includes('熔舱工坊'));const game=()=>JSON.parse(db.get('crucible.game.v3')).s;
assert(game().phase==='shop');let before=game().money;tap('buy:0');assert.equal(game().money,before-10);assert.equal(game().gear[0].lv,2);
tap('home');tap('resume');assert(el('dock').innerHTML.includes('熔舱工坊'));tap('launch');frame(2);assert(game().w===2);assert(el('place').textContent.includes('双翼'));
console.log('mock DOM: guide, pause, resume, touch drag + dash, blur save, R, WASD, purchase, shop resume, next wave OK');
}
