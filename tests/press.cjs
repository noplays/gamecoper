const fs=require('fs'),assert=require('assert/strict'),vm=require('vm');
const source=fs.readFileSync(require('node:path').join(__dirname,'../web/games/press.html'),'utf8');
const core=source.split('<script id="press-engine">')[1].split('</script>')[0];
const P=Function(core+'\nreturn Press;')();
const expect=(x,v)=>assert.deepEqual(x,v);
let g=P.create('FOUNDRY');
const as=s=>Array.from({length:52},(_,i)=>i).find(i=>P.label(i)===s);
function match(str){return str.split(' ').map(s=>{const i=as(s);assert.notEqual(i,undefined,s);return i})}
for(const [str,k,n] of [['♠2',0,1],['♠A ♠K ♥2',0,1],['♣3 ♦3 ♠2',1,2],['♣3 ♦3 ♠2 ♣2 ♦A',2,4],['♣3 ♦3 ♠3 ♠A ♣K',3,3],['♠A ♠2 ♣3 ♣4 ♣5',4,5],['♥10 ♠J ♣Q ♠K ♥A',4,5],['♠2 ♠3 ♠4 ♠5 ♠Q',5,5],['♠2 ♣2 ♥2 ♠3 ♥3',6,5],['♠3 ♣3 ♥3 ♦3 ♣A',7,4],['♠10 ♠J ♠Q ♠K ♠A',8,5],['♠A ♠2 ♠3 ♠4 ♠5',8,5],['♦K ♦A ♣2 ♦3 ♦4',0,1]]){let h=P.classify(match(str));expect([h.k,h.ids.length],[k,n])}
assert.equal(P.classify([2,2]),null);assert(P.restore(JSON.stringify(g)));assert(!P.restore('{bad'));assert(!P.restore(JSON.stringify({...g,hand:[g.hand[0],g.hand[0]]})));
let first=match('♦10 ♥9 ♣8 ♥7 ♠6');let t=P.play(g,first);assert.equal(t.points,425);assert.equal(g.phase,'shop');assert.equal(g.bank,13);assert.deepEqual(g.shop.items,[3,8,14]);console.log('first:',first.map(P.label),g.bank,t.points);
assert(P.buy(g,0));assert(!P.buy(g,0));assert(P.buy(g,2));assert(!P.reroll(g));P.next(g);assert(P.swap(g,1,1));assert(!P.swap(g,3,1));assert(!P.sell(g,0));assert(!P.teach(g,1));
let q=P.create('press');q.hand=match('♠Q ♥Q ♠K ♠2 ♦3 ♠7 ♥6 ♣J');q.tools=[0,8,14];let qq=P.score(q,match('♠Q ♥Q'));assert.equal(qq.m,24.75);assert.equal(qq.points,891);assert(P.swap(q,1,1));let qt=P.score(q,match('♠Q ♥Q'));assert.equal(qt.m,15);assert.equal(qt.points,540);console.log('order pair Q',qq.points,qt.points);
let controls=P.create('PRESS');assert.equal(P.afford(controls,3),false);let hand=controls.hand.slice();assert(P.discard(controls,hand.slice(0,2)));assert.equal(controls.hand.length,8);assert.equal(controls.disc,2);assert.equal(controls.pile.length,42);assert(!P.discard(controls,hand.slice(0,2)));assert.equal(P.restore(JSON.stringify(controls)).hand.length,8);
let missed=P.create('COLD');missed.tools=[];for(let k=0;k<4;k++)P.play(missed,[missed.hand[0]]);assert.equal(missed.phase,'loss');assert(!P.next(missed));assert(P.restore(JSON.stringify(missed)));let firstg=P.create();P.play(firstg,first);let orig=JSON.stringify(firstg.shop.items);assert(P.reroll(firstg));assert.notEqual(orig,JSON.stringify(firstg.shop.items));assert.equal(firstg.bank,10);assert(P.edit(firstg,0,4));assert(!P.edit(firstg,1,4));assert(P.teach(firstg,1));assert(!P.teach(firstg,2));assert(P.restore(JSON.stringify(firstg)));assert(P.sell(firstg,0));assert(P.next(firstg));assert(!firstg.hand.includes(0)&&!firstg.pile.includes(0));
let set=new Set;for(let i=0;i<8;i++){let m=P.create('FOUNDRY');m.round=3*i+2;P.open(m);const {rule}=P.info(m);set.add(rule);const a=m.hand.slice(0,1);if(rule===1)assert(P.score(m,a).error);if(rule===3)assert.equal(m.left,3);if(rule===5){P.play(m,a);assert(P.score(m,m.hand.slice(0,1)).error)}if(rule===6){m.ink=[3,3];assert(!P.afford(m,1))}if(rule===7){let h=m.hand.slice(0,1);let z=P.score(m,h);m.patterns=[0];assert.equal(P.score(m,h).m,z.m/2)}}assert.equal(set.size,8);
const subsets={};for(let n=1;n<=9;n++){subsets[n]=[];for(let k=1;k<(1<<n);k++){const ids=[];for(let x=0;x<n;x++)if(k&(1<<x))ids.push(x);if(ids.length<=5)subsets[n].push(ids)}}
function best(g,style){
 let b,weight=-1;const skills=[0,1,2,3].filter(i=>P.afford(g,i));for(const set of subsets[g.hand.length]){let ids=set.map(x=>g.hand[x]);for(let skill of skills){let z=P.score(g,ids,skill,false);if(z.error)continue;let t=Math.max(1,Math.min(z.points,P.info(g).target-g.score))+(P.proof(g,z.k)&&!P.proof(g)&&g.round===2&&g.patterns.length?9000:0)*100-([0,1,1,2][skill])*20-ids.length;if(style==='short'&&z.k===0)t+=12;if(style==='pair'&&z.k===1)t+=12;if(t>weight){b=z;weight=t}}}return b
}
function run(seed,style,show=false,contracts=false){
 let g=P.create(seed,style==='short'?0:style==='pair'?1:2), bought=[],swaps=0,edits=0,lessons=0,rolls=0,skills=0,judges=new Set();
 const p=style==='short'? [13,30,14,4,28,3,8,17,25,16,10,0,15,20,18,7,6,5]:style==='pair'?[9,30,14,4,28,0,8,25,3,17,15,16,20,5,18,7,6,10]:[14,4,25,30,28,8,16,12,3,18,5,9,17,20,2,15,6,7,0];
 const rank=t=>p.includes(t)?p.indexOf(t):100;
 for(let guard=0;guard<220;guard++){
  if(g.phase==='desk'){
   if(P.info(g).p===2)judges.add(g.round);
   let z=best(g,style);if(!z){if(g.disc&&g.pile.length&&P.discard(g,g.hand.slice(0,5)))continue;throw Error('no legal hand '+g.round)}
   if(g.disc&&g.pile.length&&z.points<.92*(P.info(g).target-g.score)/g.left){if(P.discard(g,g.hand.filter(i=>!z.ids.includes(i)).sort((a,b)=>P.rank(a)-P.rank(b)).slice(0,5)))continue}
   let z2=P.play(g,z.chosen,z.skill);assert(!z2.error);assert.equal(z2.points,z.points);if(z.skill)skills++;
  }else if(g.phase==='shop'){
   if(show)console.log(g.round+1,g.score,P.info(g).target,g.bank,g.tools.map(i=>P.plates[i][0]),g.left);
   let k=style==='short'?0:style==='pair'?1:g.uses.indexOf(Math.max(...g.uses));
   function purchase(){
    for(let t of p){
     let index=g.shop.items.indexOf(t);if(index<0||g.bank<P.plates[t][2])continue;
     if(g.tools.length===5){let worst=Math.max(...g.tools.map(rank));if(worst<=rank(t))continue;assert(P.sell(g,g.tools.findIndex(x=>rank(x)===worst)))}
     if(P.buy(g,index)){bought.push(t);return true}
    }
    return false
   }
   purchase();
   if(g.bank>=P.lessonPrice(g,k)&&P.teach(g,k))lessons++;
   if(g.bank>=11&&P.reroll(g)){rolls++;purchase()}
   if(g.bank>=6&&P.edit(g,g.marks.findIndex(v=>v===0),4))edits++;
   for(let i=0;i<5;i++)for(let j=1;j<g.tools.length;j++)if(P.plates[g.tools[j-1]][3]===2&&P.plates[g.tools[j]][3]!==2){assert(P.swap(g,j,-1));swaps++}
   const bids=P.tender(g),signing=contracts&&bids.length>0;
   const pref=style==='short'?[1,7,3,4,2,0,5,6]:style==='pair'?[1,7,4,3,5,2,0,6]:[6,4,7,3,1,0,5,2];
   if(P.info(g,g.round+(signing?2:1)).rule===2){for(let i=0;i<5;i++)for(let j=1;j<g.tools.length;j++)if(P.plates[g.tools[j-1]][3]!==2&&P.plates[g.tools[j]][3]===2){assert(P.swap(g,j,-1));swaps++}}
   if(signing){
    const {bank,completed,printed,round}=g;assert(P.sign(g,pref.find(x=>bids.includes(x))));
    assert.deepEqual([g.bank,g.completed,g.printed,g.round],[bank,completed,printed,round+2]);
   }else assert(P.next(g));
   g=P.restore(JSON.stringify(g));assert(g,'restore');
  }else{
   const win=g.phase==='win';assert(P.restore(JSON.stringify(g)),'valid end');
   if(win){assert.equal(judges.size,8);assert.equal(g.slips.length+g.completed,24);if(contracts)assert.equal(g.slips.length,3)}
   return {seed,style,win,done:g.completed,slips:g.slips.map(x=>x.kind).join('/'),judges:judges.size,peak:g.peak,printed:g.printed,discard:g.waste,skills,bought:bought.length,edits,rolls,lessons,swaps};
  }
 }
 throw Error('guard')
}
let runs=[];for(const style of ['short','pair','mix'])for(const seed of ['FOUNDRY','PRESS','ROSETTE'])runs.push(run(seed,style,!!process.env.SHOW));console.table(runs);assert(runs.filter(x=>x.win).length>=2,'two full clears');console.log('PASS: nine hand types, legal subsets, 8 judges, archive validation, economy and shop, discard and loss, complete runs.');
const ui=source.split('<script id="press-ui">')[1].split('</script>')[0];
function uiSession(reduced=true,m=new Map()){
 let els={},ev={},queue=new Map(),idx=0;
 function el(id){return els[id]??=({innerHTML:'',textContent:'',open:false,showModal(){this.open=true},close(){this.open=false},querySelectorAll(){return []},addEventListener(n,fn){ev[id+':'+n]=fn}})}
 const ctx={console,document:{getElementById:el,addEventListener(n,f){ev['doc:'+n]=f}},location:{pathname:'/games/press.html'},window:{scrollTo(){}},matchMedia:()=>({matches:reduced}),localStorage:{getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,v)},setTimeout(fn){queue.set(++idx,fn);return idx},clearTimeout(k){queue.delete(k)},performance:{now:()=>0}};
 vm.runInNewContext(core+';'+ui,ctx);
 const s=()=>JSON.parse(m.get('blacktide.ink.v3'));
 function click(a,id=el('window').open?'window':'app'){
  let button=el(id).innerHTML.split('data-a="'+a+'"')[1]?.split('>')[0];
  assert.notEqual(button,undefined,a+' does not exist on '+id);
  assert(!button.includes('disabled'),a+' should be enabled');
  ev[id+':click']({target:{closest:()=>({disabled:false,dataset:{a}})}})
 }
 function key(k){ev['doc:keydown']({key:k,target:{tagName:'BODY'},preventDefault(){}})}
 function tick(){let f=queue.keys().next().value;if(!f)return false;let fn=queue.get(f);queue.delete(f);fn();return true}
 return {s,click,key,tick,el,ev,m}
}
{
 const u=uiSession(),{click,key,el,s}=u;
 assert(el('app').innerHTML.includes('黑潮印务'));
 for(const n of ['book','deck','tools','log','help','inkhelp','route','pause']){click(n);assert(el('window').open);click('close')}
 for(let k of '34567')key(k);assert(el('app').innerHTML.includes('425'));
 click('preview');assert(el('window').innerHTML.includes('425'));click('close');key('Enter');
 assert(s().phase==='shop'&&s().bank===13);click('buy:1');click('buy:2');assert.deepEqual(s().tools,[0,8,14]);click('next');
 key('2');key('3');assert(el('app').innerHTML.includes('891'));
 click('tools');click('move:2:-1');click('doneMod');assert.deepEqual(s().tools,[0,14,8]);
 assert(el('app').innerHTML.includes('540'));click('play');assert.equal(s().score,540);
 const v=uiSession(true,u.m);assert.deepEqual(v.s(),s());v.click('next');
 assert.equal(P.info(v.s()).rule,5);
 v.click('card:'+v.s().hand[0]);v.click('discard');assert.equal(v.s().disc,2);
 v.click('pause');v.click('new');v.el('seedIn').value='fresh';v.el('hard').checked=true;v.click('studio:1');v.click('start');assert(v.s().hard);assert.equal(v.s().seed,'FRESH');assert.equal(v.s().hand.length,9);assert.equal(P.info(v.s()).target,465);
}
{
 const u=uiSession(false);
 for(let i of first)u.click('card:'+i);u.click('play');assert(u.el('hint').innerHTML.includes('基础'));assert(u.s().phase==='shop');
 let n=0;while(u.tick())assert(++n<10);assert.equal(n,6);assert(u.el('app').innerHTML.includes('换版工坊'));
 u.click('edit');u.click('pick:12');u.click('stamp:2');assert.equal(u.s().marks[12],2);u.ev['app:change']({target:{id:'lesson',value:'4'}});u.click('teach');assert.equal(u.s().level[4],2);u.click('roll');assert.equal(u.s().shop.roll,1);u.click('next');u.click('card:'+u.s().hand[0]);u.click('play');u.key('Escape');assert.equal(u.s().left,3);assert(!u.el('window').open);
}
{
 let g=P.create();g.round=2;P.open(g);g.hand=match('♠A ♦2 ♣5 ♥8');g.pile=[];g.left=4;
 P.play(g,[g.hand[0]]);assert.equal(g.phase,'loss','locked rank must conclude round');
}
console.log('PASS: UI JS in mock DOM incl. modal, generated hand 891→540, buy, play, pointer & keyboard input, animation steps, persistence, upgrades, hard mode, locked hand.');
if(process.env.ALL_FIVE==='1'){
 const tally=Array(9).fill(0);
 for(let a=0;a<48;a++)for(let b=a+1;b<49;b++)for(let c=b+1;c<50;c++)for(let d=c+1;d<51;d++)for(let e=d+1;e<52;e++)tally[P.classify([a,b,c,d,e]).k]++;
 assert.deepEqual(tally,[1302540,1098240,123552,54912,10200,5108,3744,624,40]);
 console.log('PASS: all',tally.reduce((a,b)=>a+b,0),'different five-card selections including 40 straight flushes.',tally);
}
// Contract mechanics checked against the pre-existing game at zero-plate baselines.
{
 const old=P.create();delete old.slips;expect(P.restore(JSON.stringify(old)).slips,[]);
 let x=P.create();
 assert.deepEqual(P.tender(x),[]);assert(!P.sign(x,2));
 P.play(x,first);expect(P.tender(x),[2,4]);
 assert(!P.sign(x,6));assert(!P.sign(x,'2'));
 assert(P.reroll(x));expect(P.tender(x),[2,4]);
 assert(P.sign(x,4));assert.equal(x.phase,'desk');assert.equal(x.round,2);
 expect([x.completed,x.bank,x.ink],[1,10,[2,1]]);assert(!P.sign(x,2));
 assert(P.restore(JSON.stringify(x)));assert(!P.restore(JSON.stringify({...x,slips:[{round:1,kind:5}]})));
 assert(!P.restore(JSON.stringify({...x,slips:[{round:2,kind:4}]})));
 assert(!P.restore(JSON.stringify({...x,slips:[{round:1,kind:4},{round:1,kind:2}]})));
 const hand=match('♦A ♠9');
 assert(!P.recycle(x,match('♦A ♥K')));
 assert(P.recycle(x,hand));assert(P.discard(x,hand));expect(x.ink,[3,2]);
 const nextDiscard=match('♥K ♠Q');
 assert(!P.recycle(x,nextDiscard));assert(P.discard(x,nextDiscard));expect(x.ink,[3,2]);
 let plain=P.create();P.play(plain,first);P.next(plain);
 // Force no fabricated opening of the second workshop. Once won, no boss may be bypassed.
 while(plain.phase==='desk'){
  const z=best(plain,'short');assert(z);
  P.play(plain,z.chosen,z.skill);
 }
 assert.equal(plain.phase,'shop');expect(P.tender(plain),[]);assert(!P.sign(plain,0));
 function unit(kind){
  const f=P.create();f.tools=[];f.slips=[{round:1,kind}];f.hand=match('♠Q ♥Q ♣K ♦3 ♠10 ♠9 ♠8 ♠7 ♠6');return f
 }
 let a=unit(0);let pair=match('♠Q ♥Q');
 a.marks[pair[0]]=1;a.marks[pair[1]]=2;
 expect(P.score(a,pair).points,644);expect(P.score(a,pair.slice().reverse()).points,768);
 assert.equal(P.score(a,pair).steps.filter(s=>s.name.includes('复写纸')).length,1);
 let b=unit(1);expect(P.score(b,pair).m,7);expect(P.score(b,match('♠Q ♥Q ♣K')).m,2);
 let c=unit(2);c.left=1;expect(P.score(c,pair).m,2);c.disc=0;expect(P.score(c,pair).m,3.2);
 let d=P.create();P.play(d,first);d.slips=[{round:1,kind:3}];expect(P.rerollCost(d),1);assert(P.reroll(d));expect(d.bank,12);expect(P.rerollCost(d),2);
 let e=unit(5);expect(P.score(e,match('♠Q ♥Q ♦3')).c,45);expect(P.score(e,pair).c,36);
 let f=unit(6);expect(P.score(f,match('♠10 ♠9 ♠8 ♠7 ♠6')).m,13.05);expect(P.score(f,pair).m,2);
 let h=unit(7);h.patterns=[1];expect(P.score(h,pair).m,2.5);expect(P.score(h,match('♠10')).m,1);
 console.log('PASS: all eight active/inactive contracts, choice-dependent 644/768, ink recycling, reroll economics, failed tamper/duplicate/forbidden and migration checks.');
}
{
 const u=uiSession();for(let k of '34567')u.key(k);u.key('Enter');
 u.click('tender');u.click('viewSlip:2');u.click('tender');u.click('viewSlip:4');u.click('close');
 assert.equal(u.s().phase,'shop');u.click('tender');u.click('viewSlip:4');u.click('sign:4');
 let v=uiSession(true,u.m);expect([v.s().round,v.s().bank,v.s().completed,v.s().slips],[2,13,1,[{round:1,kind:4}]]);
 v.click('contracts');v.click('route');assert(v.el('window').innerHTML.includes('代印 1 轮'));v.click('close');
 for(const id of match('♦A ♠9'))v.click('card:'+id);
 assert(v.el('app').innerHTML.includes('弃牌 +墨'));v.click('discard');expect(v.s().ink,[3,2]);
 u.m.set('blacktide.ink.v3','{bad state');
 const restored=uiSession(true,u.m);
 expect([restored.s().round,restored.s().ink,restored.s().disc],[2,[2,1],3]);
 assert(restored.el('toast').textContent.includes('上个有效操作'));
 const blocked=uiSession(true,{get(){throw Error('no storage')},set(){throw Error('no storage')}});
 assert(blocked.el('app').innerHTML.includes('本机无法保存'));for(const k of '34567')blocked.key(k);blocked.key('Enter');assert(blocked.el('app').innerHTML.includes('换版工坊'));
 console.log('PASS: UI confirmation/cancel, signed run reload, corrupted-save recovery, and storage denial.');
}
const branches=[];
for(const style of ['short','pair','mix'])for(const seed of ['FOUNDRY','PRESS','ROSETTE'])branches.push(run(seed,style,false,true));
console.table(branches);assert(branches.filter(z=>z.win).length>=2);
console.log('PASS: voluntary early contracting, eight mandatory judges in every completed run, and skipped orders excluded from clears.');
// Record *only* successful semantic inputs. Replay them using real UI handlers,
// without replacing or patching the fresh in-VM copy of the game's engine.
function finishViaControls(seed,style,branch){
 const actions=[],hooks=['buy','sell','next','reroll','play','discard','teach','edit','swap','sign'],originals={};
 let summary;
 try{
  for(const name of hooks){
   const impl=originals[name]=P[name];P[name]=(g,...a)=>{
    const ret=impl(g,...a);if(ret&&!ret.error)actions.push({name,a,round:g.round,phase:g.phase,bank:g.bank,score:g.score,ink:g.ink.slice(),slips:g.slips.length});
    return ret;
   };
  }
  summary=run(seed,style,false,branch);
 }finally{Object.assign(P,originals)}
 let u=uiSession();
 u.click('pause');u.click('new');u.el('seedIn').value=seed;u.el('hard').checked=false;u.click('studio:'+(style==='short'?0:style==='pair'?1:2));u.click('start');
 let resumed=0;
 for(const {name,a,round,phase,bank,score,ink,slips} of actions){
  const [x,y]=a;
  switch(name){
   case 'buy':u.click('buy:'+x);break;
   case 'sell':u.click('tools');u.click('sell:'+x);u.click('doneMod');break;
   case 'swap':u.click('tools');u.click('move:'+x+':'+y);u.click('doneMod');break;
   case 'sign':u.click('tender');u.click('viewSlip:'+x);u.click('sign:'+x);break;
   case 'reroll':u.click('roll');break;
   case 'next':u.click('next');break;
   case 'teach':u.ev['app:change']({target:{id:'lesson',value:String(x)}});u.click('teach');break;
   case 'edit':u.click('edit');u.click('pick:'+x);u.click('stamp:'+y);break;
   case 'play':case 'discard':
    for(const id of x)u.click('card:'+id);
    if(y>0)u.click('skill:'+y);
    u.click(name);break;
   default:throw Error(name);
  }
  const state=u.s();
  expect([state.round,state.phase,state.bank,state.score,state.ink,state.slips.length],[round,phase,bank,score,ink,slips]);
  if(name==='next'||name==='sign'){
   u=uiSession(true,u.m);resumed++;expect(u.s().round,round);expect(u.s().bank,bank);
  }
 }
 assert.equal(u.s().phase,summary.win?'win':'loss');
 const text=u.el('app').innerHTML;
 assert(text.includes(summary.win?'八期付梓，终版封存':'停印 · 差'));
 if(summary.win&&branch)assert(text.includes('亲自达标 21 轮，分社代印 3 轮'));
 const log=JSON.parse(u.m.get('blacktide.ink.v3.records'));
 assert.equal(log.length,1);expect([log[0].ok,log[0].done,log[0].outsourced],[summary.win,summary.done,branch?3:0]);
 u.click('again');expect([u.s().round,u.s().slips.length,u.s().seed,u.s().completed],[0,0,seed,0]);
 console.log('PASS: mock UI from first deal through',summary.win?'victory':'defeat','and retry;',seed,style,branch?'contracts':'direct',actions.length,'transactions,',resumed,'restarts,',summary.printed,'hands');
 return summary.win;
}
assert(finishViaControls('FOUNDRY','pair',false));
assert(finishViaControls('FOUNDRY','pair',true));
assert(!finishViaControls('ROSETTE','pair',true));
assert(!finishViaControls('ROSETTE','pair',false));
{
 const stops=[];
 for(const seed of ['FOUNDRY','PRESS','ROSETTE'])for(const studio of [0,1,2]){
  const g=P.create(seed,studio);
  for(let guard=0;guard<260&&['desk','shop'].includes(g.phase);guard++){
   if(g.phase==='shop'){assert(P.next(g));continue}
   const z=best(g,'mix');
   if(g.disc&&g.pile.length&&(!z||z.points<.92*(P.info(g).target-g.score)/g.left)){
    const discards=g.hand.filter(i=>!z||!z.ids.includes(i)).sort((a,b)=>P.rank(a)-P.rank(b)).slice(0,5);
    if(P.discard(g,discards))continue;
   }
   assert(z);P.play(g,z.chosen,z.skill);
  }
  assert.equal(g.phase,'loss');stops.push(g.completed);
 }
 console.log('PASS: no shop, no contracts, optimize the immediate hand only; none of nine completed; orders completed:',stops.join('/'));
}
{
 const g=P.create();P.play(g,first);P.buy(g,1);P.buy(g,2);P.next(g);
 let a=P.play(g,match('♥Q ♣Q'));assert.equal(a.points,891);P.next(g);
 const order=P.info(g);assert.equal(order.rule,5);
 console.log(g.hand.map(P.label),g.tools,g.ink,g.bank)
 let b=P.play(g,match('♥K'),2);assert.equal(b.points,910);
 assert.equal(g.phase,'desk');assert.equal(P.proof(g),false);
 let r=P.restore(JSON.stringify(g));assert.equal(r.score,910);assert.equal(r.phase,'desk');
 assert(P.score(r,match('♦A')).error);
 console.log(r.hand.map(P.label),r.ink);
 const c=best(r,'pair'); assert(c); assert(c.k!==0); P.play(r,c.chosen,c.skill);assert.equal(r.phase,'shop'); console.log(c.chosen.map(P.label),r.score);
}
{
 const u=uiSession(false);
 for(const k of '34567')u.key(k);
 u.click('play');assert.equal(u.s().score,425);assert.equal(u.s().history.length,1);
 // An action dispatched while the machine is scoring isn't committed twice.
 for(let k=0;k<25;k++)u.click('play');
 assert.equal(u.s().bank,13);assert.equal(u.s().history.length,1);assert.equal(u.s().total,425);
 const entry=uiSession(true,u.m);
 assert.equal(entry.s().phase,'shop');assert.equal(entry.s().total,425);assert.equal(entry.s().printed,1);
 u.key('Enter');assert.equal(u.s().total,425);
 console.log('PASS: rapid resubmission and reload during settlement awards earnings only once');
}
{
 const visited=new Set();
 for(let i=0;i<96;i++)for(let st=0;st<3;st++){
  const g=P.create('MONO'+i,st);g.round=2;g.completed=2;
  P.open(g);visited.add(P.info(g).rule);
  g.ink=[3,3];g.level.fill(8);
  const z=best(g,'mix');assert(z);
  P.play(g,z.chosen,z.skill);assert(g.score>=P.info(g).target);
  assert(!P.proof(g));assert.equal(g.phase,'desk');assert(P.restore(JSON.stringify(g)));
 }
 assert.equal(visited.size,7);
 console.log('PASS: 288 high-scoring first hands, 7 opening audit rules: none bypassed 2-type objective');
}
{
 for(const hard of [false,true]){
  const g=P.create('FOUNDRY',0,hard),targets=Array.from({length:24},(_,i)=>P.info(g,i).target);
  assert(targets.every((x,j)=>j===0||x>targets[j-1]));
  console.log('PASS: ascending targets',hard?'expert':'normal',targets.join(','));
 }
}
{
 for(let i=0;i<40;i++){
  const g=P.create('FAIL'+i,0);g.round=2;g.completed=2;P.open(g);g.level.fill(12);g.left=1;
  const z=best(g,'mix');assert(z);
  P.play(g,z.chosen,z.skill);assert.equal(g.phase,'loss');assert(!P.proof(g));
  const ui=uiSession(true,new Map([['blacktide.ink.v3',JSON.stringify(g)]]));
  assert.equal(ui.s().phase,'loss');
  assert(!ui.el('app').innerHTML.includes('差 -'));
  assert(ui.el('app').innerHTML.includes('两种牌型'));
 }
 console.log('PASS: high-score loss never displays negative points remaining');
}
