#!/usr/bin/env node
/*
   Raincore: use node rain.cjs
   Only the production rules are executed: Chime.create, Chime.step(bitmask)
   and reloading the resulting record. No direct writes to actors, inventory,
   geometry, timers, room, enemies or flags. Frame scripts prove reachability;
   these runs are not browser tests, player win rates or typical play-times.
*/
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),A=require('node:assert/strict'),hash=require('node:crypto');
const data=fs.readFileSync(process.argv[2]||path.join(__dirname,'../web/games/rain.html'),'utf8');
console.log('HTML',hash.createHash('sha256').update(data).digest('hex'));
const C=vm.runInNewContext(data.split('<script id="engine">')[1].split('</script>')[0]+';Chime'),{K}=C;
const l=1,r=2,k=4,j=8,d=16,e=32,h=64,u=128,n=256;
let s,frames,trace,moves;
function fresh(save){s=C.create(save);frames=0;trace=[];moves=new Set()}
function debug(){return JSON.stringify({frame:frames,room:s.room,x:~~s.p.x,y:~~s.p.y,ground:s.p.ground,hp:s.p.hp,power:s.p.power,skill:s.r.skills,seals:s.r.seals,checkpoint:s.r.checkpoint,near:C.nearby(s)?.[0],at:s.phase,note:s.note,foes:s.enemies.map(e=>[e.type,e.hp,~~e.x,~~e.y,e.mode])})}
function log(where){if(process.env.TRACE)console.log(where,debug())}
function check(b,label){A.ok(b,label+' '+debug())}
function go(mask,t=1){
 for(let i=0;i<t;i++){
  trace.push(mask);frames++;
  if(s.boss&&s.boss.mode==='cue')moves.add(s.boss.type+'.'+s.boss.move);
  C.step(s,mask);
 }
}
function until(mask,fn,limit=400){
 for(let i=0;i<limit&&!fn();i++){if(s.phase!=='play')break;go(typeof mask==='function'?mask():mask)}
 check(fn(),'did not reach target with '+mask)
}
function halt(){go(0,9)}
function at(x,attack=false){
 let dir=x>s.p.x?r:l;until(dir|(attack?j:0),()=>dir===r?s.p.x>=x:s.p.x<=x);halt();log('x'+x)
}
function exit(dir,id,mask=j){
 until(dir|mask,()=>s.room===id);log('entered '+id)
}
function use(key){
 if(s.last&e)go(0);
 check(C.nearby(s)?.[0]===key,'not near '+key);go(e);go(0);log('used '+key)
}
function rise(dir,twice=false,glide=false,atk=0){
 let held=dir|atk;go(held|k,twice?21:24);
 if(twice){go(held);go(held|k,glide?12:20)}
 if(glide)go(held|d);
 until(held|k,()=>s.p.ground,124);go(held,1);log('land')
}
function walkTo(dir,x,atk=0){until(dir|atk,()=>dir===r?s.p.x>=x:s.p.x<=x)}
function boss(){
 let t=0;
 while(s.boss&&s.phase==='play'&&t++<3500){
  let a=s.boss,p=s.p,dx=a.x-p.x,dir=dx>0?r:l,move=Math.abs(dx)>110||p.dir!==Math.sign(dx)?dir:0,press=j;
  if(a.y<p.y-63&&Math.abs(dx)<99)press|=u;
  if(a.mode==='cue'&&a.tick===5&&a.move==='rush'&&Math.abs(dx)<193&&p.ground)press|=d;
  if(a.mode==='rush'&&Math.abs(dx)<115&&p.ground)press|=d;
  if(a.mode==='leap'&&a.tick<=12&&p.ground)press=k|j;
  if(a.mode==='cue'&&a.move==='storm'&&a.tick<20&&p.ground&&Math.abs(a.tx-p.x)<89)press|=d;
  if(!p.ground)press|=k;
  if(a.mode==='cue'&&a.move==='fan'&&a.tick<=8&&p.ground)press|=d;
  if(process.env.FIGHT&&t%20===0)log('duel');
  go(move|press)
 }
 log('boss fight');check(!s.boss&&s.phase==='play','boss standing');halt()
}
function west(){
 exit(l,1);walkTo(l,918,j);rise(l,false,false,j);walkTo(l,443,j);rise(l,false,false,j);exit(l,2);
 at(1024);use('rest');
 walkTo(l,840,j);rise(l,false,false,j);walkTo(l,594,j);rise(l,false,false,j);walkTo(l,376,j);rise(l,false,false,j);exit(l,3);
 boss();at(222);use('forge');at(74);use('toHubW');check(s.room===0&&s.r.skills&1,'west hub')
}
function east(){
 exit(r,4);walkTo(r,274,j);rise(r,false,false,j);walkTo(r,696,j);rise(r,false,false,j);exit(r,5);
 at(190);use('rest');walkTo(r,387,j);rise(r,false,false,j);walkTo(r,595,j);rise(r,false,false,j);walkTo(r,788,j);rise(r,false,false,j);exit(r,6);
 boss();at(965);use('plume');at(1125);use('toHubE');check(s.room===0&&s.r.skills&2,'east hub')
}
function crown(){at(602);rise(0,true);use('crown');check(s.room===7,'crown unlocked')}
function top(){
 crown();walkTo(r,277);rise(r,true,true);check(s.r.bridged,'new bridge');walkTo(r,834);rise(r);exit(r,8);
 at(1008,true);use('rest');exit(r,9);boss();at(966);use('ring');check(s.phase==='end'&&s.r.won,'end')
}
function optionalWest(){
 exit(l,1);walkTo(l,918,j);rise(l,false,false,j);at(619,true);rise(0,true,false,j);use('vaultW');
 walkTo(r,215,j);rise(r,false,false,j);walkTo(r,447,j);rise(r,false,false,j);
 walkTo(r,676,j);rise(r,false,false,j);halt();use('pearlW');
 walkTo(r,1025,j);until(0,()=>s.p.ground);at(1090);use('outW');check(s.room===10,'outW closed before 8');
 walkTo(l,1027);rise(l,true);walkTo(l,853);rise(l,false);walkTo(l,612);rise(l,false);walkTo(l,362);rise(l,false);halt();at(115);use('backW');
 go(n|k);until(0,()=>s.p.ground);walkTo(r,718,j);rise(r,false,false,j);exit(r,0);
}
function optionalEast(){
 exit(r,4);walkTo(r,274,j);rise(r,false,false,j);walkTo(r,546);rise(0,false,false,j);at(602);use('vaultE');
 walkTo(r,238,j);rise(r,false,true,j);walkTo(r,759,j);rise(r,false,false,j);halt();at(1051,true);rise(0);use('pearlE');
 go(n|k);until(0,()=>s.p.ground);at(1125);use('outE');check(s.room===11,'outE closed before 8');
 walkTo(l,976);rise(l,false,false,j);walkTo(l,645);rise(l,false,true,j);at(99);use('backE');
 go(n|k);until(0,()=>s.p.ground);walkTo(l,459,j);rise(l,false,false,j);exit(l,0);
}
function serialized(s){return JSON.parse(JSON.stringify(s.r))}
function proof(label){
 const run=trace.slice(),end=serialized(s);
 let duplicate=C.create();for(let b of run)C.step(duplicate,b);
 A.deepEqual(serialized(duplicate),end);A.equal(s.phase,duplicate.phase);
 check(s.phase==='end','not at ending');check(s.r.skills===3&&s.r.won,'abilities + win');
 for(let n of ['ram.rush','ram.leap','kite.leap','kite.fan','heart.rush','heart.fan','heart.storm','heart.leap'])check(moves.has(n),'missing '+n);
 console.log(label, 'frames',frames,'health',s.p.hp,'room mask',s.r.visited,'pearls',s.r.perls,'cue checks',moves.size,'replay',hash.createHash('sha256').update(JSON.stringify(run)).digest('hex').slice(0,16));
}
fresh();use('rest');west();east();top();proof('West → East → normal ending');check(s.r.perls===0&&s.r.visited===1023,'10 required rooms');
fresh();east();west();optionalWest();optionalEast();top();proof('East → West → both optional records → true ending');
check(C.maxhp(s)===8&&s.r.visited===4095&&s.r.checkpoint===8&&s.r.perls===3,'12 rooms and two upgrades');
const completed=serialized(s);
fresh(completed);check(s.room===8&&s.p.hp===8&&s.r.skills===3&&s.r.perls===3&&s.r.won,'record after completion');
walkTo(l,891,j);rise(0,true,false,j);halt();use('toE');check(s.room===11,'short path to 11');use('outE');check(s.room===8,'short path from 11');
walkTo(l,335,j);rise(0,true,false,j);halt();use('toW');check(s.room===10,'short path to 10');use('outW');check(s.room===8,'short path from 10');
console.log('Upper gates and restored completion OK');
fresh();at(604);let highest=524;
for(let i=0;i<76;i++){go(i===22?0:k);highest=Math.min(highest,s.p.y)}
check(highest>315&&highest<406&&s.p.ground&&s.p.y===524,'no double jump before feather');go(e);check(s.room===0,'no upper access');
go(r|k,13);go(r|d);check(s.p.roll===0&&!s.p.airUsed,'no air dodge before shuttle');
fresh();east();crown();walkTo(r,290);rise(r,true,true);
check(!s.r.bridged&&s.room===7&&s.p.x<310&&s.p.hp===5,'cannot cross without shuttle');
at(101);use('down');check(s.room===0&&s.p.y===314,'back from upper gate');
go(n|k);until(0,()=>s.p.ground);check(s.p.y===524,'drop through one-way');
exit(r,4);walkTo(r,274,j);rise(r,false,false,j);walkTo(r,546);rise(0,false,false,j);at(602);use('vaultE');check(s.room===4,'shuttle gate sealed');
console.log('Ability gates reject three missing inputs; no damage-free bypass');
fresh();exit(l,1);go(l,60);until(0,()=>s.p.hp<6);check(s.p.hp===5,'drop hit');
go(0,22);go(h,25);check(s.p.hp===5&&s.p.power===3&&s.p.heal>0,'no partial heal');
go(0);check(s.p.heal===0,'release interrupts healing');go(h,44);check(s.p.hp===6&&s.p.power===0,'one charge costs three');go(h,55);check(s.p.hp===6&&!s.p.power,'no over-heal');
console.log('Healing channel and charge cost OK');
fresh();exit(l,1);walkTo(l,918,j);rise(l,false,false,j);walkTo(l,443,j);rise(l,false,false,j);exit(l,2);at(1024);use('rest');
until(l,()=>s.phase==='down',850);check(s.r.deaths===1,'death recorded');let retry=serialized(s);go(e|k|j,16);A.deepEqual(serialized(s),retry);
fresh(retry);check(s.room===2&&s.p.hp===6&&s.p.power===3&&s.r.deaths===1,'checkpoint retry full');
console.log('Failure, frozen defeat, saved checkpoint and retry OK');
const missing=C.create(null),bad=C.create({v:2,skills:99,seals:91,checkpoint:8,perls:-100,won:true,visited:99999});
A.equal(missing.room,0);A.equal(bad.room,0);A.equal(bad.r.skills,0);A.equal(bad.r.won,false);
console.log('Save validation OK');
// A minimal damage race has real failure conditions. This specific route is
// not a claim that all possible greedy or speedrun strategies will fail.
fresh();west();east();crown();walkTo(r,277);rise(r,true,true);walkTo(r,834);rise(r);exit(r,8);at(1008,true);use('rest');exit(r,9);
for(let t=0;s.boss&&s.phase==='play'&&t<1800;t++){
 const dx=s.boss.x-s.p.x,dir=dx>0?r:l,m=Math.abs(dx)>103||s.p.dir!==Math.sign(dx)?dir:0;go(m|j)
}
check(s.phase==='down'&&s.boss.hp>0,'greedy test no longer fails; recheck balance');console.log('Attack-only pursuer lost to final boss at',s.boss.hp,'HP');
fresh(serialized(s));exit(r,9);boss();at(966);use('ring');check(s.phase==='end','replay from last beacon');
console.log('Replay from last beacon using dodge and jump reached ending');
