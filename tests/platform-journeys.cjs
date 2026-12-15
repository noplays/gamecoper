#!/usr/bin/env node
'use strict';
/*
 * CPU-only input/screen test. Emulates markup and a monotonic frame clock.
 * Runs the real menu, input handlers, local-save logic and game rules.
 * Does not expose or mutate closure variables. Rasterization is skipped.
 * It cannot attest to physical-device touch, graphics, or frame latency.
 */
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const platformHTML=fs.readFileSync(path.join(__dirname,'../web/games/platform.html'),'utf8');
function shell(markup,store=new Map,disable=false){
 let time=1,raf;
 const elements={},listeners=new Map();
 const add=(evt,fn)=>{if(!listeners.has(evt))listeners.set(evt,[]);listeners.get(evt).push(fn)};
 const off=()=>{},context2D={};
 class Elem{
  constructor(tag='div',id=''){
   Object.assign(this,{tagName:tag.toUpperCase(),id,style:{},dataset:{},disabled:false,hidden:false,
    children:[],attributes:{},handlers:{},selectors:{},textContent:'',_html:'',open:false});
   const names=new Set();this.classList={add:k=>names.add(k),remove:k=>names.delete(k),
    toggle:(k,v)=>v?names.add(k):names.delete(k),contains:k=>names.has(k)};
  }
  get innerHTML(){return this._html}
  set innerHTML(s){
   this._html=s;this.children=[];this.selectors={};
   if(this.id==='siren')for(const _ of s.matchAll(/<div>/g)){
    const row=new Elem();row.append(new Elem('b'),new Elem('span'));this.append(row)
   }
   if(this.id==='sheet')for(const m of s.matchAll(/<button data-go="([^"]+)"([^>]*)>(.*?)<\/button>/g)){
    const b=new Elem('button');b.dataset.go=m[1];b.disabled=m[2].includes('disabled');b.textContent=m[3];this.append(b)
   }
  }
  get firstChild(){return this.children[0]}get lastChild(){return this.children.at(-1)}
  append(...els){this.children.push(...els)}prepend(...els){this.children.unshift(...els)}replaceChildren(...els){this.children=[...els]}
  querySelector(k){if(k.includes('button'))return this.children.find(b=>!b.disabled);return this.selectors[k]||=new Elem(k)}
  setAttribute(k,v){this.attributes[k]=String(v)}
  getAttribute(k){return this.attributes[k]}
  addEventListener(k,f){(this.handlers[k]??=[]).push(f)}
  dispatch(k,p={}){const ev={preventDefault:off,...p};for(const fn of this.handlers[k]||[])fn(ev);this['on'+k]?.(ev)}
  click(){if(!this.disabled){this.focus();this.dispatch('click',{target:this})}}
  focus(){doc.activeElement=this}
  showModal(){assert(!this.open);this.open=true}
  close(){this.open=false;this.dispatch('close')}
  closest(){return this}
  getContext(){return context2D}
  getBoundingClientRect(){return {left:0,top:0,width:this.id==='field'?1180:136,height:this.id==='field'?755:136}}
 }
 const doc={getElementById:id=>{assert(elements[id],'missing '+id);return elements[id]},
  createElement:tag=>new Elem(tag),activeElement:null,hidden:false,addEventListener:add};
 for(const m of markup.split('<script')[0].matchAll(/<(\w+)[^>]*?\bid="([^"]+)"([^>]*)>/g)){
   const x=elements[m[2]]=new Elem(m[1],m[2]);x.hidden=m[3].includes('hidden');
 }
 const app={document:doc,innerWidth:390,addEventListener:add,scrollTo:off,performance:{now:()=>time},
   requestAnimationFrame:f=>{raf=f},Math,
   localStorage:{getItem:k=>{if(disable)throw Error('offline');return store.get(k)??null},
    setItem:(k,v)=>{if(disable)throw Error('offline');store.set(k,v)}}};
 app.window=app;
 const context=vm.createContext(app);
 const trigger=(name,e={})=>{for(const fn of listeners.get(name)||[])fn({preventDefault:off,...e})};
 const key=(code,pressed=true)=>trigger(pressed?'keydown':'keyup',{code,key:code.replace(/^Digit|^Key/,'')});
 const hit=code=>{key(code);key(code,false)};
 function frame(n=1,step=50){for(let i=0;i<n;i++)raf(time+=step)}
 return {el:elements,run:src=>vm.runInContext(src,context),frame,key,hit,store,trigger,doc}
}
const pf=platformHTML.split('<script>')[1].split('</script>')[0];
const excerpts=['physics','tapes'].map(k=>pf.split('/* '+k+':start */')[1].split('/* '+k+':end */')[0]).join('\n');
const {tapes,expand,rooms}=vm.runInNewContext(excerpts+';({tapes,expand,rooms})');
const names={r:'ArrowRight',l:'ArrowLeft',u:'ArrowUp',b:'ArrowDown',j:'Space',x:'KeyX',c:'KeyC'};
function platformApp(store=new Map,disabled=false){
 const api=shell(platformHTML,store,disabled);
 // Remove only drawing, not stepping, menus, clocks, input handling, or persistence.
 api.run(pf.replace('function draw(){','function draw(){return;'));
 const {el,key,hit,frame}=api;
 const fps=n=>frame(n,1000/120+1e-6);fps(1);
 const action=id=>{
   const b=el.sheet.children.find(b=>b.dataset.go===id);
   assert(b&&!b.disabled&&el.shell.dataset.mode==='sheet','Unavailable '+id+' in '+el.sheet.innerHTML);
   el.sheet.dispatch('click',{target:b});
 };
 let prev='';
 function chord(w){
   for(const k of prev)if(names[k]&&!w.includes(k))key(names[k],false);
   for(const k of w)if(names[k]&&!prev.includes(k))key(names[k]);
   prev=w;
 }
 function tape(id,gold=0,practice=false){
   assert.equal(el.place.textContent,rooms[id].n);
   const seq=expand(tapes[id][gold]);
   for(const w of seq){
    chord(w);if(practice)frame(1,1000/90+1e-6);else fps(1);
    if(el.shell.dataset.mode!=='play'||el.place.textContent!==rooms[id].n)break
   }
   chord('');
 }
 const save=()=>JSON.parse(store.get('tideline.delivery.3')||'{}');
 return {...api,fps,action,chord,tape,save};
}
function courier(){
 const store=new Map();
 let p=platformApp(store),{el,hit,fps,action,chord,tape,save}=p;
 assert.equal(el.shell.dataset.mode,'home');el.index.click();
 assert(el.sheet.children.find(b=>b.dataset.go==='visit1').disabled);action('home');
 el.play.click();assert.equal(el.shell.dataset.mode,'play');
 el.pad.onpointerdown({pointerId:4,clientX:130,clientY:68,preventDefault(){}});
 fps(10);el.pad.onpointercancel({pointerId:4});assert(!el.pad.classList.contains('active'));
 assert.notEqual(el.clock.textContent,'0:00.00');hit('KeyR');assert.equal(el.clock.textContent,'0:00.00');
 el.climb.onpointerdown({pointerId:5,preventDefault(){}});assert(el.climb.classList.contains('on'));
 p.trigger('blur');assert(!el.climb.classList.contains('on'));assert.equal(el.shell.dataset.mode,'sheet');action('resume');
 hit('KeyH');const before=JSON.stringify(save());action('gold');fps(1250);
 assert.equal(el.shell.dataset.mode,'sheet');assert.equal(JSON.stringify(save()),before);action('resume');
 chord('r');fps(125);chord('');hit('Escape');assert.match(el.sheet.innerHTML,/<b>1<\/b>失误/);
 action('retry');assert.equal(el.clock.textContent,'0:00.00');
 for(let i=0;i<10;i++){
   tape(i,1);assert.equal(el.shell.dataset.mode,'sheet');assert.match(el.sheet.innerHTML,/金件入库/);
   const a=save().results[i];assert(a.done&&a.mail&&a.best===a.trace.length&&a.fast===a.best);
   if(i<8)action('visit'+(i+1));else if(i===8){action('ending');assert.match(el.sheet.innerHTML,/隐藏航路开放/);action('visit9')}
 }
 p=platformApp(store);({el,hit,fps,action,chord,tape,save}=p);
 el.index.click();assert(el.sheet.innerHTML.includes('10')||el.sheet.innerHTML.includes('EX'));action('visit0');
 assert.match(el.note.textContent,/蓝影/);hit('Escape');action('echo');assert.equal(save().echo,false);action('echo');
 action('resume');tape(0,0);assert.equal(save().results[0].best,297);assert.equal(save().results[0].fast,497);
 assert.equal(save().results[0].trace.length,297);
 action('visit0');hit('Escape');action('assist');assert.equal(save().easy,true);
 const best=JSON.stringify(save().results[0]);
 assert.equal(el.shell.dataset.mode,'play');tape(0,0,true);
 assert.match(el.sheet.innerHTML,/练习送达/);assert.equal(JSON.stringify(save().results[0]),best);
 action('visit0');
 // Reset practice back to normal before attempting the independent relay.
 hit('Escape');action('assist');assert.equal(save().easy,false);
 assert.equal(JSON.stringify(save().results[0]),best);
 hit('Escape');action('home');el.index.click();action('relay');
 for(let n=0;n<3;n++){hit('KeyR');fps(45)}
 assert.match(el.sheet.innerHTML,/第三次失误/);assert.equal(save().relay,0);action('relay');
 for(let i=0;i<9;i++)tape(i);
 assert.match(el.sheet.innerHTML,/九站连投成功/);assert.equal(save().relay,297+289+277+468+297+206+380+403+510);
 const pb=save().relay;assert.equal(platformApp(store).save().relay,pb);
 const noSave=platformApp(new Map,true);noSave.el.play.click();noSave.tape(0);
 assert.match(noSave.el.sheet.innerHTML,/已送达/);noSave.action('visit1');assert.equal(noSave.el.place.textContent,rooms[1].n);
}
function priorityAndMap(){
 let m=platformApp(),{el,frame,action,hit,chord,fps,tape,save,store}=m;
 el.manual.click();action('motion');assert.equal(save().motion,true);assert.match(el.sheet.innerHTML,/动效 精简/);
 action('home');el.index.click();action('log');assert.match(el.sheet.innerHTML,/尚未收报/);assert(!el.sheet.innerHTML.includes(rooms[0].letter));hit('Escape');
 assert(el.sheet.children.find(b=>b.dataset.go==='priority').disabled);
 action('visit0');
 for(let i=0;i<9;i++){
  tape(i);if(i<8)action('visit'+(i+1));else action('ending')
 }
 assert.match(el.sheet.innerHTML,/再送 3 件/);
 action('book');assert(el.sheet.children.find(b=>b.dataset.go==='visit9').disabled);
 assert(el.sheet.children.find(b=>b.dataset.go==='priority').disabled);
 action('visit0');for(let i=0;i<3;i++){tape(i,1);if(i<2)action('visit'+(i+1))}
 action('book');action('log');
 assert(el.sheet.innerHTML.includes(rooms[8].letter));
 assert(!el.sheet.innerHTML.includes(rooms[9].letter));action('book');
 action('priority');tape(0);assert.match(el.sheet.innerHTML,/没有附带金件/);
 assert.equal(save().priority,0);
 action('priority');chord('r');fps(200);chord('');
 assert.match(el.sheet.innerHTML,/专送不允许失误/);assert.equal(save().priority,0);
 action('priority');hit('KeyR');assert.match(el.sheet.innerHTML,/专送不允许失误/);
 action('priority');const before=JSON.stringify(save().results);
 for(let i=0;i<9;i++)tape(i,1);
 assert.match(el.sheet.innerHTML,/九件齐送，全程无失误/);
 assert.equal(save().priority,497+496+450+675+490+311+756+611+742);
 assert.equal(JSON.stringify(save().results),before,'priority must not change station progress');
 let v=platformApp(store);assert.equal(v.save().priority,save().priority);
 assert.equal(v.save().relay,0);assert.equal(v.save().motion,true);
 v.el.manual.click();assert.match(v.el.sheet.innerHTML,/动效 精简/);
 v.action('motion');assert.equal(v.save().motion,false);
 v.action('home');v.el.index.click();v.action('priority');v.hit('Escape');v.action('guide');v.action('demo');v.fps(800);
 assert.match(v.el.sheet.innerHTML,/半速按键回放/);v.action('resume');
 v.hit('KeyR');assert.match(v.el.sheet.innerHTML,/专送不允许失误/);
 assert.equal(v.save().priority,save().priority);
 const corrupt=platformApp(new Map([['tideline.delivery.3','<bad>']]));
 corrupt.el.play.click();corrupt.tape(0);assert(corrupt.save().results[0].done);
 const stall=platformApp();stall.el.play.click();stall.chord('r');stall.fps(15);
 const prior=stall.el.clock.textContent;stall.frame(1,880);
 assert.match(stall.el.sheet.innerHTML,/PAUSED/);assert.equal(stall.el.clock.textContent,prior);
 assert(stall.el.status.inert&&stall.el.touch.inert);
 stall.action('resume');assert(!stall.el.status.inert&&!stall.el.touch.inert);
}
courier();priorityAndMap();
console.log('PASS: all-gold relay unlock and result, priority missed envelope / fall / manual retry, record isolation, locked dispatches, reduced-motion persistence, corrupt save fallback.');
console.log('PASS: platformer DOM simulation, 10 gold deliveries, replay, retry, menu/save, relay fail/clear, no-storage. No browser claims.');
